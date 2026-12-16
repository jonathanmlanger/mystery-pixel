// Draws the built-in sample images from code, so they're 100% original.
// Run: node samples/make-samples.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const here = path.dirname(fileURLToPath(import.meta.url));

function canvas(w, h) {
  const png = new PNG({ width: w, height: h });
  const set = (x, y, [r, g, b]) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = (y * w + x) * 4;
    png.data[i] = r; png.data[i + 1] = g; png.data[i + 2] = b; png.data[i + 3] = 255;
  };
  const fill = (test, color) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (test(x, y)) set(x, y, color);
  };
  return { png, set, fill };
}

// Hot-air balloon over hills.
function balloon() {
  const W = 160, H = 160;
  const { png, fill } = canvas(W, H);

  fill(() => true, [140, 200, 240]);                                                              // sky
  fill((x, y) => (x - 128) ** 2 + (y - 30) ** 2 < 15 ** 2, [255, 214, 90]);                     // sun
  fill((x, y) => y > 118 + 10 * Math.sin(x / 22), [120, 180, 90]);                                // back hill
  fill((x, y) => y > 132 + 8 * Math.sin(x / 15 + 2), [70, 140, 70]);                              // front hill
  const cx = 72, cy = 58, r = 34;
  const inBalloon = (x, y) => ((x - cx) / r) ** 2 + ((y - cy) / (r * 1.12)) ** 2 < 1 || (y >= cy && y < cy + 46 && Math.abs(x - cx) < r * (1 - (y - cy) / 50) * 0.95 && ((x - cx) / r) ** 2 + ((y - cy) / (r * 1.12)) ** 2 < 1.6);
  fill((x, y) => inBalloon(x, y) && Math.floor((x - cx + r) / 13) % 2 === 0, [225, 60, 60]);    // red stripes
  fill((x, y) => inBalloon(x, y) && Math.floor((x - cx + r) / 13) % 2 === 1, [250, 245, 235]);  // cream stripes
  fill((x, y) => (Math.abs(x - (cx - 9)) < 1 || Math.abs(x - (cx + 8)) < 1) && y > 96 && y < 108, [80, 60, 40]); // ropes
  fill((x, y) => Math.abs(x - cx) < 10 && y >= 108 && y < 120, [150, 95, 50]);                    // basket
  return png;
}


// Lighthouse on rocks.
function lighthouse() {
  const W = 160, H = 160;
  const { png, fill } = canvas(W, H);
  fill(() => true, [150, 205, 238]);                                                      // sky
  fill((x, y) => y > 112, [40, 110, 170]);                                                // sea
  fill((x, y) => y > 112 && (y + Math.floor(x / 9)) % 9 === 0, [120, 175, 215]);          // wave lines
  fill((x, y) => y > 104 + 0.004 * (x - 70) ** 2 && x > 30 && x < 120, [110, 100, 92]);   // rocks
  const cx = 76;
  const half = (y) => 11 + (y - 44) * 0.11;                                               // tower widens downward
  fill((x, y) => y >= 44 && y < 108 && Math.abs(x - cx) < half(y), [245, 245, 240]);
  fill((x, y) => y >= 44 && y < 108 && Math.abs(x - cx) < half(y) && Math.floor((y - 44) / 13) % 2 === 0, [210, 50, 45]); // stripes
  fill((x, y) => y >= 30 && y < 44 && Math.abs(x - cx) < 9, [255, 220, 80]);              // lamp room
  fill((x, y) => y >= 22 && y < 30 && Math.abs(x - cx) < 12 - (30 - y) * 1.4, [60, 60, 66]); // roof
  fill((x, y) => y >= 43 && y < 46 && Math.abs(x - cx) < 14, [60, 60, 66]);               // balcony
  fill((x, y) => (x - 128) ** 2 + (y - 26) ** 2 < 10 ** 2, [255, 250, 225]);              // moon-ish sun
  return png;
}

// Snowy pine with a star.
function pine() {
  const W = 160, H = 160;
  const { png, fill } = canvas(W, H);
  fill(() => true, [190, 220, 240]);                                                      // sky
  fill((x, y) => y > 128 + 4 * Math.sin(x / 18), [250, 252, 255]);                        // snow ground
  const cx = 80;
  const tiers = [[40, 70, 26], [62, 96, 38], [86, 124, 50]];                              // top y, bottom y, half width
  for (const [t, b, w] of tiers) {
    fill((x, y) => y >= t && y < b && Math.abs(x - cx) < ((y - t) / (b - t)) * w, [40, 120, 70]);
    fill((x, y) => y >= t && y < t + 6 && Math.abs(x - cx) < ((y - t) / (b - t)) * w, [250, 252, 255]); // snow caps
  }
  fill((x, y) => y >= 124 && y < 140 && Math.abs(x - cx) < 7, [120, 80, 45]);             // trunk
  const star = Array.from({ length: 10 }, (_, i) => {                                     // five-point star
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 5 : 12;
    return [cx + r * Math.cos(a), 32 + r * Math.sin(a)];
  });
  const inside = (x, y) => {
    let c = false;
    for (let i = 0, j = star.length - 1; i < star.length; j = i++) {
      const [xi, yi] = star[i], [xj, yj] = star[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  fill(inside, [255, 205, 50]);
  return png;
}

for (const [name, draw] of [['balloon', balloon], ['lighthouse', lighthouse], ['pine', pine]]) {
  const out = path.join(here, `${name}.png`);
  fs.writeFileSync(out, PNG.sync.write(draw()));
  console.log('wrote', out);
}
