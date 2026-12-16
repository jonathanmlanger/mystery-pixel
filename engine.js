/*
 * Mystery Pixel engine
 * --------------------
 * Everything needed to turn a picture + questions into a self-checking
 * Google-Sheets-ready .xlsx. Runs in the browser (window.MysteryPixel)
 * and in Node (require('./engine.js')).
 *
 * Nothing here touches the DOM or the file system: images come in as raw
 * RGBA pixels ({width, height, data}) and the workbook goes out as an
 * ExcelJS Workbook object. The caller supplies the ExcelJS library.
 *
 * How the sheet hides things (see CLAUDE.md for the long version):
 *   - Answers are never stored. The sheet stores H1 fingerprints only.
 *   - The picture is never stored. Each pixel is encrypted with its
 *     region's secret key K, and K is only computable from a right answer.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MysteryPixel = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const HASH_LEN = 40;          // characters fingerprinted (and max answer length)
  const MAX_GRID = 40;          // max width/height in pixels
  const SHEET_NAME = 'Mystery Picture';
  const KEY_SHEET = 'k';
  const GRID_COL = 7;           // column G
  const TOP_ROW = 4;            // first question row / first picture row

  // ---------------------------------------------------------------- math --

  /** Modulo that matches spreadsheet MOD(): result has the sign of the divisor. */
  function mod(a, n) {
    return ((a % n) + n) % n;
  }

  /** Cryptographically random integer in [lo, hi] (inclusive), no modulo bias. */
  function secureRandomInt(lo, hi) {
    const range = hi - lo + 1;
    const limit = Math.floor(0x100000000 / range) * range;
    const buf = new Uint32Array(1);
    let x;
    do {
      globalThis.crypto.getRandomValues(buf);
      x = buf[0];
    } while (x >= limit);
    return lo + (x % range);
  }

  /** Small deterministic RNG (mulberry32), used only for layout (regions), never secrets. */
  function seededRng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function isPrime(n) {
    if (n < 2) return false;
    if (n % 2 === 0) return n === 2;
    for (let i = 3; i * i <= n; i += 2) if (n % i === 0) return false;
    return true;
  }

  function randomPrime(lo, hi) {
    for (;;) {
      const c = secureRandomInt(lo, hi) | 1;
      if (c <= hi && isPrime(c)) return c;
    }
  }

  // ----------------------------------------------------------- answers --

  /**
   * Normalize exactly like the sheet's LOWER(TRIM(x)):
   * TRIM strips leading/trailing spaces and collapses inner runs of spaces
   * (only the plain space character, not tabs), then lowercase.
   */
  function normalize(s) {
    return String(s == null ? '' : s)
      .replace(/ +/g, ' ')
      .replace(/^ | $/g, '')
      .toLowerCase();
  }

  /** Character codes of the first 40 characters, space-padded (matches CODE(MID(s&REPT(" ",40),{1..40},1))). */
  function charCodes(normalized) {
    const padded = (normalized + ' '.repeat(HASH_LEN)).slice(0, HASH_LEN);
    const out = new Array(HASH_LEN);
    for (let i = 0; i < HASH_LEN; i++) out[i] = padded.charCodeAt(i);
    return out;
  }

  /** H1 (check) and H2 (key part) fingerprints of an already-normalized answer. */
  function hashPair(normalized, secrets) {
    const codes = charCodes(normalized);
    let s1 = 0;
    let s2 = 0;
    for (let i = 0; i < HASH_LEN; i++) {
      s1 += codes[i] * secrets.w1[i];
      s2 += codes[i] * secrets.w2[i];
    }
    return { h1: mod(s1, secrets.p1), h2: mod(s2, secrets.p2) };
  }

  const ASCII_PRINTABLE = /^[\x20-\x7e]*$/;

  /**
   * Check a question list. Returns one entry per question:
   *   { errors: [...], warnings: [...] }   plus overall { errors, warnings }.
   * Errors block building; warnings are advice for the teacher.
   */
  function validateQuestions(questions) {
    const perQuestion = questions.map(() => ({ errors: [], warnings: [] }));
    const overall = { errors: [], warnings: [] };
    const seen = new Map(); // normalized answer -> question index

    if (questions.length < 1) overall.errors.push('Add at least one question.');
    if (questions.length > 20) overall.errors.push('Use 20 questions or fewer.');
    else if (questions.length < 5) overall.warnings.push('5 to 20 questions works best.');

    questions.forEach((q, i) => {
      const r = perQuestion[i];
      if (!String(q.text || '').trim()) r.errors.push('Question text is empty.');
      const variants = [q.answer, ...(q.alsoAccept || [])];
      variants.forEach((raw, vi) => {
        const isMain = vi === 0;
        const v = normalize(raw);
        if (!v) {
          if (isMain) r.errors.push('Answer is empty.');
          return;
        }
        if (v.length > HASH_LEN) r.errors.push(`"${raw}" is over ${HASH_LEN} characters.`);
        if (!ASCII_PRINTABLE.test(v)) {
          r.errors.push(`"${raw}" has special characters (like accents or curly quotes). Use plain letters, numbers and punctuation.`);
        }
        if (seen.has(v) && seen.get(v) !== i) {
          r.errors.push(`"${raw}" is also an answer to question ${seen.get(v) + 1}.`);
        }
        seen.set(v, i);
        if (isMain && (v.split(' ').length > 3 || v.length > 24)) {
          r.warnings.push('Short, exact answers work best: one word or a number.');
        }
        if (isMain && /^-?\d*\.\d+$/.test(v) && !(q.alsoAccept || []).some((a) => normalize(a))) {
          r.warnings.push('Decimal answer: consider an "also accept" (e.g. 3.5 and 3.50).');
        }
      });
    });
    return { perQuestion, overall, ok: !overall.errors.length && perQuestion.every((r) => !r.errors.length) };
  }

  // ------------------------------------------------------------- image --

  /** Pick grid size from the image shape. detail = target width (24, 32 or 40). */
  function gridSize(imgW, imgH, detail) {
    let w = Math.min(detail, MAX_GRID);
    let h = Math.max(1, Math.round((w * imgH) / imgW));
    if (h > MAX_GRID) {
      h = MAX_GRID;
      w = Math.max(1, Math.round((MAX_GRID * imgW) / imgH));
    }
    return { w, h };
  }

  /** Box-filter downsample to w×h, compositing transparency onto white. Returns [[r,g,b], ...]. */
  function downsample(img, w, h) {
    const out = [];
    for (let gy = 0; gy < h; gy++) {
      const y0 = Math.floor((gy * img.height) / h);
      const y1 = Math.max(y0 + 1, Math.floor(((gy + 1) * img.height) / h));
      for (let gx = 0; gx < w; gx++) {
        const x0 = Math.floor((gx * img.width) / w);
        const x1 = Math.max(x0 + 1, Math.floor(((gx + 1) * img.width) / w));
        let r = 0, g = 0, b = 0, n = 0;
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const i = (y * img.width + x) * 4;
            const a = img.data[i + 3] / 255;
            r += img.data[i] * a + 255 * (1 - a);
            g += img.data[i + 1] * a + 255 * (1 - a);
            b += img.data[i + 2] * a + 255 * (1 - a);
            n++;
          }
        }
        out.push([r / n, g / n, b / n]);
      }
    }
    return out;
  }

  function dist2(a, b) {
    // Weighted RGB distance: closer to how eyes see colour than plain RGB.
    const dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
    return 2 * dr * dr + 4 * dg * dg + 3 * db * db;
  }

  /** k-means colour quantizing with deterministic farthest-point start. */
  function quantize(points, k) {
    k = Math.max(1, Math.min(k, points.length));
    // Start from the point nearest the mean, then keep adding the farthest point.
    const mean = [0, 1, 2].map((c) => points.reduce((s, p) => s + p[c], 0) / points.length);
    let first = 0;
    points.forEach((p, i) => { if (dist2(p, mean) < dist2(points[first], mean)) first = i; });
    const centers = [points[first].slice()];
    const nearest = points.map((p) => dist2(p, centers[0]));
    while (centers.length < k) {
      let far = 0;
      for (let i = 1; i < points.length; i++) if (nearest[i] > nearest[far]) far = i;
      if (nearest[far] === 0) break; // fewer distinct colours than k
      centers.push(points[far].slice());
      points.forEach((p, i) => { nearest[i] = Math.min(nearest[i], dist2(p, centers[centers.length - 1])); });
    }
    const labels = new Array(points.length).fill(0);
    for (let iter = 0; iter < 20; iter++) {
      let changed = false;
      points.forEach((p, i) => {
        let best = 0;
        for (let c = 1; c < centers.length; c++) if (dist2(p, centers[c]) < dist2(p, centers[best])) best = c;
        if (labels[i] !== best) { labels[i] = best; changed = true; }
      });
      const sums = centers.map(() => [0, 0, 0, 0]);
      points.forEach((p, i) => { const s = sums[labels[i]]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; });
      sums.forEach((s, c) => { if (s[3]) centers[c] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
      if (!changed && iter > 0) break;
    }
    // Drop unused colours and sort dark → light so numbering is stable.
    const used = [...new Set(labels)];
    used.sort((a, b) => lum(centers[a]) - lum(centers[b]));
    const remap = new Map(used.map((c, i) => [c, i]));
    return {
      palette: used.map((c) => centers[c].map((v) => Math.round(v))),
      indices: labels.map((l) => remap.get(l)),
    };
  }

  function lum(c) {
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  }

  function toHex(rgb) {
    return rgb.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  /**
   * Image → pixel grid.
   * img: {width, height, data: RGBA Uint8(Clamped)Array} (a canvas ImageData works as-is)
   * opts: {detail: 24|32|40, colors: 6..12}
   * Returns {width, height, palette: ['RRGGBB', ...], pixels: [colorIndex 0..n-1, ...]}
   */
  function imageToGrid(img, opts) {
    const o = Object.assign({ detail: 32, colors: 8 }, opts);
    const { w, h } = gridSize(img.width, img.height, o.detail);
    const { palette, indices } = quantize(downsample(img, w, h), o.colors);
    return { width: w, height: h, palette: palette.map(toHex), pixels: indices };
  }

  // ----------------------------------------------------------- regions --

  /**
   * Split a w×h grid into `count` Voronoi blobs, numbered roughly in reading
   * order. Deterministic for a given seed so the preview matches the sheet.
   * Returns an array of region indices (0..count-1), one per pixel.
   */
  function makeRegions(w, h, count, seed) {
    if (count > w * h) throw new Error('More questions than pixels.');
    const rng = seededRng(seed == null ? 12345 : seed);
    const cells = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cells.push([x + 0.5, y + 0.5]);
    const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;

    // Spread-out seeds: random first point, then farthest-point sampling.
    let seeds = [cells[Math.floor(rng() * cells.length)]];
    const near = cells.map((c) => d2(c, seeds[0]));
    while (seeds.length < count) {
      let far = 0;
      for (let i = 1; i < cells.length; i++) if (near[i] > near[far] || (near[i] === near[far] && rng() < 0.3)) far = i;
      seeds.push(cells[far]);
      cells.forEach((c, i) => { near[i] = Math.min(near[i], d2(c, cells[far])); });
    }

    const assign = (pts) => cells.map((c) => {
      let best = 0;
      for (let s = 1; s < pts.length; s++) if (d2(c, pts[s]) < d2(c, pts[best])) best = s;
      return best;
    });

    // A few rounds of Lloyd relaxation evens out region sizes.
    let labels = assign(seeds);
    for (let iter = 0; iter < 6; iter++) {
      const sums = seeds.map(() => [0, 0, 0]);
      labels.forEach((l, i) => { sums[l][0] += cells[i][0]; sums[l][1] += cells[i][1]; sums[l][2]++; });
      if (sums.some((s) => !s[2])) break;
      const next = sums.map((s) => [s[0] / s[2], s[1] / s[2]]);
      const nextLabels = assign(next);
      const counts = new Array(count).fill(0);
      nextLabels.forEach((l) => counts[l]++);
      if (counts.some((c) => !c)) break; // keep the last version where every region has pixels
      seeds = next;
      labels = nextLabels;
    }

    // Renumber in reading order (top band first, left to right).
    const bands = Math.max(1, Math.round(Math.sqrt(count * (h / w))));
    const order = seeds
      .map((s, i) => ({ i, band: Math.floor((s[1] / h) * bands), x: s[0] }))
      .sort((a, b) => a.band - b.band || a.x - b.x);
    const renum = new Array(count);
    order.forEach((o, n) => { renum[o.i] = n; });
    return labels.map((l) => renum[l]);
  }

  // ------------------------------------------------------------ puzzle --

  /**
   * Turn grid + regions + questions into the encrypted puzzle data.
   * questions: [{text, answer, alsoAccept: [..]}]
   * The result holds no answers, no keys and no readable picture, only the
   * numbers that go into the sheet. Practice mode uses the same numbers.
   */
  function buildPuzzle({ grid, regions, questions, title, instructions }) {
    const check = validateQuestions(questions);
    if (!check.ok) {
      const msgs = [...check.overall.errors];
      check.perQuestion.forEach((r, i) => r.errors.forEach((e) => msgs.push(`Q${i + 1}: ${e}`)));
      throw new Error('Questions need fixing:\n' + msgs.join('\n'));
    }
    if (regions.length !== grid.pixels.length) throw new Error('Regions do not match the grid.');

    for (let attempt = 0; attempt < 20; attempt++) {
      const p1 = randomPrime(1000003, 1099997);
      let p2;
      do { p2 = randomPrime(1000003, 1099997); } while (p2 === p1);
      const secrets = {
        p1, p2,
        w1: Array.from({ length: HASH_LEN }, () => secureRandomInt(1000, 999999)),
        w2: Array.from({ length: HASH_LEN }, () => secureRandomInt(1000, 999999)),
      };

      const keys = [];
      const qs = [];
      const allH1 = new Set();
      let collision = false;
      questions.forEach((q) => {
        const K = secureRandomInt(0, p2 - 1);
        keys.push(K);
        const variants = [...new Set([q.answer, ...(q.alsoAccept || [])].map(normalize).filter(Boolean))];
        const targets = variants.map((v) => {
          const { h1, h2 } = hashPair(v, secrets);
          if (allH1.has(h1)) collision = true; // two answers share a fingerprint: reroll
          allH1.add(h1);
          return { t: h1, d: mod(K - h2, p2) };
        });
        qs.push({ text: String(q.text).trim(), targets });
      });
      // A blank answer must never unlock anything.
      if (allH1.has(hashPair('', secrets).h1)) collision = true;
      if (collision) continue;

      const n = grid.palette.length;
      const cells = grid.pixels.map((color, i) => {
        const q = regions[i];
        const m = secureRandomInt(2, p2 - 1);
        return { q, m, enc: mod(color + mod(keys[q] * m, p2), n) };
      });

      return {
        version: 1,
        title: String(title || 'Mystery Picture').trim(),
        instructions: String(instructions || 'Type each answer in a yellow box. Right answers reveal part of the picture!').trim(),
        width: grid.width,
        height: grid.height,
        palette: grid.palette.slice(),
        p1, p2, w1: secrets.w1, w2: secrets.w2,
        questions: qs,
        cells,
      };
    }
    throw new Error('Could not build a puzzle (fingerprint collision). Try again.');
  }

  /** Practice mode: the key a typed answer unlocks for question q, or null. Same math as the sheet. */
  function unlockKey(puzzle, q, typed) {
    const s = normalize(typed);
    if (!s) return null;
    const { h1, h2 } = hashPair(s, puzzle);
    const hit = puzzle.questions[q].targets.find((t) => t.t === h1);
    return hit ? mod(h2 + hit.d, puzzle.p2) : null;
  }

  /** Practice mode: color number (1..n) per pixel, or 0 where still hidden. */
  function revealGrid(puzzle, answers) {
    const keys = puzzle.questions.map((_, q) => unlockKey(puzzle, q, answers[q]));
    const n = puzzle.palette.length;
    return puzzle.cells.map((c) => {
      const key = keys[c.q];
      return key == null ? 0 : mod(c.enc - mod(key * c.m, puzzle.p2), n) + 1;
    });
  }

  // ---------------------------------------------------------- workbook --

  function colLetter(n) {
    let s = '';
    while (n > 0) {
      const r = (n - 1) % 26;
      s = String.fromCharCode(65 + r) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function hashFormula(cellRef, weights, p) {
    const idx = Array.from({ length: HASH_LEN }, (_, i) => i + 1).join(',');
    return `MOD(SUMPRODUCT(CODE(MID(${cellRef}&REPT(" ",${HASH_LEN}),{${idx}},1)),{${weights.join(',')}}),${p})`;
  }

  /** Where things live on the visible sheet (shared with tests). */
  function layout(puzzle) {
    const N = puzzle.questions.length;
    // Square size in screen pixels: as big as possible (max 16) while the whole
    // picture stays under ~420 px tall, so it fits a 1366×768 Chromebook in Sheets.
    const cellPx = Math.max(10, Math.min(16, Math.floor(420 / puzzle.height)));
    // Each question spans enough rows for two lines of text (~32 px), more if the picture is tall.
    const rowsPerQ = Math.max(Math.ceil(32 / cellPx), Math.min(4, Math.floor(puzzle.height / N)));
    const answerRow = (q) => TOP_ROW + q * rowsPerQ;
    const scoreRow = TOP_ROW + N * rowsPerQ + 1;
    const lastRow = Math.max(TOP_ROW + puzzle.height - 1, scoreRow + 1);
    return {
      N, cellPx, rowsPerQ, answerRow, scoreRow, lastRow,
      answerCell: (q) => `C${answerRow(q)}`,
      checkCell: (q) => `D${answerRow(q)}`,
      pixelCell: (x, y) => `${colLetter(GRID_COL + x)}${TOP_ROW + y}`,
    };
  }

  /**
   * Build the ExcelJS workbook. Pass the ExcelJS library in
   * (window.ExcelJS in the browser, require('exceljs') in Node).
   */
  function buildWorkbook(ExcelJS, puzzle) {
    const L = layout(puzzle);
    const { N } = L;
    const n = puzzle.palette.length;
    const p2 = puzzle.p2;
    const sheetRef = `'${SHEET_NAME}'`;

    const wb = new ExcelJS.Workbook();
    wb.creator = 'Mystery Pixel Builder';
    wb.created = new Date();
    wb.calcProperties.fullCalcOnLoad = true;

    const ws = wb.addWorksheet(SHEET_NAME, {
      views: [{ showGridLines: false }],
      // Prints on one landscape page, questions and picture together.
      pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 1 },
    });
    const ks = wb.addWorksheet(KEY_SHEET, { state: 'hidden' });

    // ---- column widths and row heights
    ws.getColumn(1).width = 4;    // #
    ws.getColumn(2).width = 42;   // Question
    ws.getColumn(3).width = 20;   // Your answer
    ws.getColumn(4).width = 11;   // Check
    ws.getColumn(5).width = 1.5;  // gap
    ws.getColumn(6).width = 1.5;  // gap
    // Google Sheets converts a column width w (characters) to floor(7w - 1) px and
    // row height in points to pt × 4/3 px; these make the squares exactly square there.
    // (Excel desktop adds ~5 px padding per column, so squares look slightly wide in Excel.)
    const colWidth = Math.round(((L.cellPx + 1.5) / 7) * 1000) / 1000;
    const rowPt = L.cellPx * 0.75;
    for (let x = 0; x < puzzle.width; x++) ws.getColumn(GRID_COL + x).width = colWidth;
    ws.getRow(1).height = 26;
    ws.getRow(2).height = puzzle.instructions.length > 90 ? 32 : 20; // two lines when a standards line is added
    ws.getRow(3).height = 16;
    for (let r = TOP_ROW; r <= L.lastRow; r++) ws.getRow(r).height = rowPt;

    // ---- title, instructions, headers
    const edge = { style: 'thin', color: { argb: 'FFBDBDBD' } };
    const box = { top: edge, left: edge, bottom: edge, right: edge };
    ws.mergeCells('A1:D1');
    ws.getCell('A1').value = puzzle.title;
    ws.getCell('A1').font = { bold: true, size: 16 };
    ws.getCell('A1').alignment = { vertical: 'middle' };
    ws.mergeCells('A2:D2');
    ws.getCell('A2').value = puzzle.instructions;
    ws.getCell('A2').font = { italic: true, size: 10, color: { argb: 'FF555555' } };
    ws.getCell('A2').alignment = { vertical: 'middle', wrapText: true };
    ['#', 'Question', 'Your answer', 'Check'].forEach((h, i) => {
      const c = ws.getCell(3, i + 1);
      c.value = h;
      c.font = { bold: true, size: 10 };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEEEEE' } };
      c.border = box;
      c.alignment = { vertical: 'middle', horizontal: i === 1 ? 'left' : 'center' };
    });

    // ---- hidden key sheet headers
    ['text', 'h1', 'h2', 'key', 'ok'].forEach((h, i) => { ks.getCell(1, i + 1).value = h; });

    // ---- questions
    puzzle.questions.forEach((q, i) => {
      const r0 = L.answerRow(i);
      const r1 = r0 + L.rowsPerQ - 1;
      const kr = i + 2; // row on the key sheet
      ['A', 'B', 'C', 'D'].forEach((col) => ws.mergeCells(`${col}${r0}:${col}${r1}`));

      const num = ws.getCell(`A${r0}`);
      num.value = i + 1;
      num.font = { bold: true, size: 10 };
      num.alignment = { vertical: 'middle', horizontal: 'center' };
      num.border = box;

      const text = ws.getCell(`B${r0}`);
      text.value = q.text;
      text.font = { size: 9 };
      text.alignment = { vertical: 'middle', wrapText: true };
      text.border = box;

      const ans = ws.getCell(`C${r0}`);
      ans.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF59D' } };
      ans.numFmt = '@'; // keep "3.50" and "007" as typed instead of turning them into numbers
      ans.font = { size: 10 };
      ans.alignment = { vertical: 'middle' };
      ans.border = box;

      const chk = ws.getCell(`D${r0}`);
      chk.value = { formula: `IF(TRIM(C${r0})="","",IF(${KEY_SHEET}!$D$${kr}<>"","✓","✗ try again"))` };
      chk.font = { bold: true, size: 9 };
      chk.alignment = { vertical: 'middle', horizontal: 'center' };
      chk.border = box;

      // Key sheet row: normalized text, H1, H2, key (K only if right), solved flag.
      ks.getCell(`A${kr}`).value = { formula: `LOWER(TRIM(${sheetRef}!C${r0}))` };
      ks.getCell(`B${kr}`).value = { formula: hashFormula(`A${kr}`, puzzle.w1, puzzle.p1) };
      ks.getCell(`C${kr}`).value = { formula: hashFormula(`A${kr}`, puzzle.w2, p2) };
      let keyF = '""';
      for (let t = q.targets.length - 1; t >= 0; t--) {
        keyF = `IF(B${kr}=${q.targets[t].t},MOD(C${kr}+${q.targets[t].d},${p2}),${keyF})`;
      }
      ks.getCell(`D${kr}`).value = { formula: `IF(A${kr}="","",${keyF})` };
      ks.getCell(`E${kr}`).value = { formula: `IF(D${kr}="",0,1)` };
    });

    // ---- score
    const sum = `SUM(${KEY_SHEET}!$E$2:$E$${N + 1})`;
    const score = ws.getCell(`B${L.scoreRow}`);
    score.value = { formula: `"Correct: "&${sum}&" / ${N}"` };
    score.font = { bold: true, size: 11 };
    const party = ws.getCell(`B${L.scoreRow + 1}`);
    party.value = { formula: `IF(${sum}=${N},"🎉 You revealed the whole picture!","")` };
    party.font = { bold: true, size: 11, color: { argb: 'FF2E7D32' } };

    // ---- picture grid
    const white = { style: 'thin', color: { argb: 'FFFFFFFF' } };
    const pixelStyle = {
      numFmt: ';;;',
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E0E0' } },
      border: { top: white, left: white, bottom: white, right: white },
      font: { size: 6 },
    };
    puzzle.cells.forEach((c, i) => {
      const x = i % puzzle.width;
      const y = Math.floor(i / puzzle.width);
      const key = `${KEY_SHEET}!$D$${c.q + 2}`;
      const cell = ws.getCell(L.pixelCell(x, y));
      cell.value = { formula: `IF(${key}="","",MOD(${c.enc}-MOD(${key}*${c.m},${p2}),${n})+1)` };
      cell.style = pixelStyle;
    });

    // Colour 1..n → fill. Only the palette is visible in these rules, not the layout.
    const gridRef = `${L.pixelCell(0, 0)}:${L.pixelCell(puzzle.width - 1, puzzle.height - 1)}`;
    ws.addConditionalFormatting({
      ref: gridRef,
      rules: puzzle.palette.map((hex, k) => ({
        type: 'cellIs',
        operator: 'equal',
        formulae: [String(k + 1)],
        priority: k + 1,
        style: {
          fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FF' + hex } },
          font: { color: { argb: 'FF' + hex } },
        },
      })),
    });

    return wb;
  }

  return {
    HASH_LEN, SHEET_NAME, KEY_SHEET,
    mod, normalize, charCodes, hashPair,
    validateQuestions, imageToGrid, makeRegions,
    buildPuzzle, unlockKey, revealGrid,
    layout, buildWorkbook,
    // exposed for tests / preview
    _internal: { gridSize, quantize, seededRng, isPrime, colLetter, hashFormula },
  };
});
