import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';
const root = new URL('../', import.meta.url);
// Generate a crisp application icon from the existing F monogram without external assets.
function png(size) {
  const crc = (bytes) => {
    let c = 0xffffffff;
    for (const b of bytes) {
      c ^= b;
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (name, data) => {
    const type = Buffer.from(name),
      length = Buffer.alloc(4),
      sum = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc(Buffer.concat([type, data])));
    return Buffer.concat([length, type, data, sum]);
  };
  const pixels = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const px = x / size,
        py = y / size;
      const f =
        (px > 0.28 && px < 0.4 && py > 0.24 && py < 0.76) ||
        (px > 0.28 && px < 0.72 && py > 0.24 && py < 0.35) ||
        (px > 0.28 && px < 0.64 && py > 0.45 && py < 0.56);
      const i = y * (size * 4 + 1) + 1 + x * 4;
      pixels.set(f ? [246, 248, 238, 255] : [23, 61, 54, 255], i);
    }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
let html = await readFile(new URL('dist/FOP-Studio.html', root), 'utf8');
const client = await readFile(new URL('pwa/client.js', root), 'utf8');
html = html
  .replace('worker-src blob:', "worker-src 'self' blob:")
  .replace("connect-src 'none'", "connect-src 'self'; manifest-src 'self'")
  .replace('img-src data: blob:', "img-src 'self' data: blob:");
html = html.replace(
  /<\/head>(?=\s*<body)/,
  '<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#173d36"><link rel="icon" href="icon-192.png"></head>',
);
const end = html.lastIndexOf('</body>');
html = html.slice(0, end) + '<script>' + client + '</script>' + html.slice(end);
await writeFile(new URL('site/app.html', root), html);
const manifest = {
  id: './app.html',
  name: 'FOP Studio',
  short_name: 'FOP Studio',
  description: 'Offline editor for abas FOP',
  start_url: './app.html',
  scope: './',
  display: 'standalone',
  background_color: '#f5f5f0',
  theme_color: '#173d36',
  icons: [192, 512].map((size) => ({
    src: 'icon-' + size + '.png',
    sizes: size + 'x' + size,
    type: 'image/png',
    purpose: 'any maskable',
  })),
};
const manifestText = JSON.stringify(manifest, null, 2);
await writeFile(new URL('site/manifest.webmanifest', root), manifestText);
for (const size of [192, 512]) await writeFile(new URL('site/icon-' + size + '.png', root), png(size));
const worker = await readFile(new URL('pwa/sw.js', root), 'utf8');
const version = createHash('sha256')
  .update(html + manifestText + worker)
  .digest('hex')
  .slice(0, 16);
await writeFile(new URL('site/sw.js', root), worker.replace('__VERSION__', version));
