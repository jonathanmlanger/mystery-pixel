// Copies only the public files into dist/, which is all Cloudflare Pages serves.
// The API code in src/ runs as the Worker and is never served as a file.
import { rmSync, mkdirSync, cpSync } from 'node:fs';

const PUBLIC = ['index.html', 'engine.js', 'samples/balloon.png', 'samples/lighthouse.png', 'samples/pine.png'];
rmSync('dist', { recursive: true, force: true });
for (const f of PUBLIC) {
  mkdirSync('dist/' + f.split('/').slice(0, -1).join('/'), { recursive: true });
  cpSync(f, 'dist/' + f);
}
console.log('Built dist/ with ' + PUBLIC.length + ' files');
