// Engine tests: build a real .xlsx from a sample image, then let LibreOffice
// recalculate it and check every formula result against the JS math.
// Run: npm test
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';

const require = createRequire(import.meta.url);
const ExcelJS = require('exceljs');
const MP = require('../engine.js');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'tests', 'out');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ✓', name);
  } catch (e) {
    console.log('  ✗', name);
    throw e;
  }
}

// ------------------------------------------------------------ pure JS --
console.log('\nJS engine');

check('normalize matches LOWER(TRIM())', () => {
  assert.equal(MP.normalize('  Des    MOINES  '), 'des moines');
  assert.equal(MP.normalize(56), '56');
  assert.equal(MP.normalize(''), '');
  assert.equal(MP.normalize('a\tb'), 'a\tb'); // TRIM only touches spaces
});

check('validation catches bad answers', () => {
  const v = MP.validateQuestions([
    { text: 'Q1', answer: '' },
    { text: 'Q2', answer: 'café' },
    { text: 'Q3', answer: 'x'.repeat(41) },
    { text: 'Q4', answer: 'Dog', alsoAccept: [] },
    { text: 'Q5', answer: 'dog ' },
  ]);
  assert.ok(!v.ok);
  assert.match(v.perQuestion[0].errors.join(), /empty/);
  assert.match(v.perQuestion[1].errors.join(), /special characters/);
  assert.match(v.perQuestion[2].errors.join(), /over 40/);
  assert.match(v.perQuestion[4].errors.join(), /question 4/);
});

const png = PNG.sync.read(fs.readFileSync(path.join(root, 'samples', 'balloon.png')));
const grid = MP.imageToGrid({ width: png.width, height: png.height, data: png.data }, { detail: 32, colors: 8 });

check('image → 32×32 grid with ≤ 8 colors', () => {
  assert.equal(grid.width, 32);
  assert.equal(grid.height, 32);
  assert.equal(grid.pixels.length, 32 * 32);
  assert.ok(grid.palette.length >= 6 && grid.palette.length <= 8, `palette ${grid.palette.length}`);
  assert.ok(grid.pixels.every((p) => p >= 0 && p < grid.palette.length));
});

const questions = [
  { text: 'What is 7 × 8?', answer: '56' },
  { text: 'What is the capital of Iowa?', answer: 'Des Moines' },
  { text: 'Which planet is the largest in our solar system?', answer: 'Jupiter' },
  { text: 'What is the chemical symbol for gold?', answer: 'Au' },
  { text: 'What gas do plants take in from the air to make food?', answer: 'carbon dioxide', alsoAccept: ['CO2'] },
];
const regions = MP.makeRegions(grid.width, grid.height, questions.length, 7);

check('5 Voronoi regions, none empty', () => {
  const counts = new Array(5).fill(0);
  regions.forEach((r) => counts[r]++);
  assert.ok(counts.every((c) => c > 0), counts.join(','));
  console.log('      region sizes:', counts.join(', '));
});

const puzzle = MP.buildPuzzle({
  grid, regions, questions,
  title: 'Mystery Picture: Review Mix',
  instructions: 'Type each answer in a yellow box. Right answers reveal part of the picture!',
});

check('puzzle stores no answers', () => {
  const json = JSON.stringify(puzzle).toLowerCase();
  for (const w of ['jupiter', 'des moines', 'carbon', 'co2']) assert.ok(!json.includes(w), w);
});

check('practice mode: right answers reveal exact colors, wrong reveal nothing', () => {
  const right = MP.revealGrid(puzzle, ['56', 'des moines', 'JUPITER', ' au ', 'co2']);
  right.forEach((v, i) => assert.equal(v, grid.pixels[i] + 1));
  const wrong = MP.revealGrid(puzzle, ['54', 'iowa city', 'saturn', '', 'oxygen']);
  assert.ok(wrong.every((v) => v === 0));
});

// ------------------------------------------------------------ workbook --
console.log('\nWorkbook');
const L = MP.layout(puzzle);

const blankFile = path.join(OUT, 'mystery-picture-sample.xlsx');
await MP.buildWorkbook(ExcelJS, puzzle).xlsx.writeFile(blankFile);
console.log('  wrote', path.relative(root, blankFile));

check('formulas in the file contain no answers', () => {
  const xml = execFileSync('unzip', ['-p', blankFile], { maxBuffer: 64 << 20 }).toString().toLowerCase();
  for (const w of ['jupiter', 'des moines', 'carbon dioxide', 'co2']) assert.ok(!xml.includes(w), w);
});

// Each scenario = what a student typed. `expect` = which questions should count as right.
const scenarios = {
  'all-right-messy': {
    answers: [56 /* typed as a number */, '  DES   moines ', 'JUPITER', 'au', 'co2' /* also-accept */],
    expect: [true, true, true, true, true],
  },
  'mixed': {
    answers: ['54', 'Des Moines', '', 'Saturn', 'Carbon  Dioxide'],
    expect: [false, true, false, false, true],
  },
  'blank': {
    answers: ['', '', '', '', ''],
    expect: [false, false, false, false, false],
  },
};

const SOFFICE = ['/Applications/LibreOffice.app/Contents/MacOS/soffice', '/usr/bin/soffice', '/opt/homebrew/bin/soffice']
  .find((p) => fs.existsSync(p));
if (!SOFFICE) {
  console.log('\n⚠ LibreOffice not found: skipped the recalculation tests.');
  process.exit(0);
}

const inDir = path.join(OUT, 'scenarios');
const calcDir = path.join(OUT, 'recalculated');
fs.mkdirSync(inDir, { recursive: true });
for (const [name, s] of Object.entries(scenarios)) {
  const wb = MP.buildWorkbook(ExcelJS, puzzle);
  const ws = wb.getWorksheet(MP.SHEET_NAME);
  s.answers.forEach((a, q) => { if (a !== '') ws.getCell(L.answerCell(q)).value = a; });
  await wb.xlsx.writeFile(path.join(inDir, `${name}.xlsx`));
}

console.log('\nLibreOffice recalculation');
const profile = 'file://' + path.join(OUT, 'lo-profile');
execFileSync(SOFFICE, [
  `-env:UserInstallation=${profile}`, '--headless', '--calc',
  '--convert-to', 'xlsx', '--outdir', calcDir,
  ...Object.keys(scenarios).map((n) => path.join(inDir, `${n}.xlsx`)),
], { stdio: 'pipe', timeout: 180000 });

const val = (cell) => {
  const v = cell.value;
  if (v && typeof v === 'object' && 'formula' in v) return v.result ?? '';
  if (v && typeof v === 'object' && 'sharedFormula' in v) return v.result ?? '';
  return v ?? '';
};

for (const [name, s] of Object.entries(scenarios)) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(path.join(calcDir, `${name}.xlsx`));
  const ws = wb.getWorksheet(MP.SHEET_NAME);
  const ks = wb.getWorksheet(MP.KEY_SHEET);

  check(`[${name}] sheet H1/H2 = JS hashes`, () => {
    s.answers.forEach((a, q) => {
      const norm = MP.normalize(a);
      const js = MP.hashPair(norm, puzzle);
      assert.equal(String(val(ks.getCell(`A${q + 2}`))), norm, `normalized text q${q + 1}`);
      assert.equal(Number(val(ks.getCell(`B${q + 2}`))), js.h1, `H1 q${q + 1}`);
      assert.equal(Number(val(ks.getCell(`C${q + 2}`))), js.h2, `H2 q${q + 1}`);
    });
  });

  check(`[${name}] Check column shows ✓ / ✗ / blank`, () => {
    s.answers.forEach((a, q) => {
      const want = String(a).trim() === '' ? '' : s.expect[q] ? '✓' : '✗ try again';
      assert.equal(val(ws.getCell(L.checkCell(q))), want, `q${q + 1}`);
    });
  });

  check(`[${name}] every pixel: right color or blank`, () => {
    let shown = 0;
    for (let i = 0; i < grid.pixels.length; i++) {
      const got = val(ws.getCell(L.pixelCell(i % grid.width, Math.floor(i / grid.width))));
      if (s.expect[regions[i]]) {
        assert.equal(Number(got), grid.pixels[i] + 1, `pixel ${i}`);
        shown++;
      } else {
        assert.equal(got, '', `pixel ${i} should be blank`);
      }
    }
    console.log(`      ${shown}/${grid.pixels.length} pixels revealed`);
  });

  check(`[${name}] score line`, () => {
    const n = s.expect.filter(Boolean).length;
    assert.equal(val(ws.getCell(`B${L.scoreRow}`)), `Correct: ${n} / 5`);
    assert.equal(val(ws.getCell(`B${L.scoreRow + 1}`)), n === 5 ? '🎉 You revealed the whole picture!' : '');
  });
}

console.log(`\nAll ${passed} checks passed.`);
console.log(`Google Sheets test file: ${blankFile}`);
