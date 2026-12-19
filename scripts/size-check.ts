import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST_ASSETS = path.resolve(process.cwd(), 'dist', 'assets');
const MAX_ENTRY_GZIP_KB = Number(process.env.MAX_ENTRY_GZIP_KB ?? '250');

if (!fs.existsSync(DIST_ASSETS)) {
  console.error('size:check failed: dist/assets does not exist. Run npm run build first.');
  process.exit(1);
}

interface ChunkInfo {
  name: string;
  rawBytes: number;
  gzipBytes: number;
}

const files = fs.readdirSync(DIST_ASSETS);
const jsChunks: ChunkInfo[] = [];
const cssChunks: ChunkInfo[] = [];

for (const name of files) {
  if (!name.endsWith('.js') && !name.endsWith('.css')) continue;
  const buf = fs.readFileSync(path.join(DIST_ASSETS, name));
  const gzipBytes = zlib.gzipSync(buf, { level: 9 }).length;
  const info: ChunkInfo = { name, rawBytes: buf.length, gzipBytes };
  if (name.endsWith('.js')) jsChunks.push(info);
  else cssChunks.push(info);
}

jsChunks.sort((a, b) => b.gzipBytes - a.gzipBytes);
const fmtKb = (b: number) => `${(b / 1024).toFixed(2)} kB`;

const entryChunk =
  jsChunks.find((c) => /^index-.*\.js$/.test(c.name)) ?? jsChunks[0];

const totalCssGzip = cssChunks.reduce((acc, c) => acc + c.gzipBytes, 0);

console.log('=== MIZANUTRA Bundle Size Check ===');
console.log(`Budget (main entry gzip): <= ${MAX_ENTRY_GZIP_KB} kB`);
console.log('Top 5 JS chunks (gzip):');
for (const chunk of jsChunks.slice(0, 5)) {
  console.log(`  - ${chunk.name}: ${fmtKb(chunk.rawBytes)} raw | ${fmtKb(chunk.gzipBytes)} gzip`);
}
console.log(`Total CSS gzip (${cssChunks.length} file(s)): ${fmtKb(totalCssGzip)}`);

if (!entryChunk) {
  console.error('size:check failed: no JS entry chunk found in dist/assets.');
  process.exit(1);
}

const entryGzipKb = entryChunk.gzipBytes / 1024;
console.log(`Main entry (${entryChunk.name}): ${entryGzipKb.toFixed(2)} kB gzip`);

if (entryGzipKb > MAX_ENTRY_GZIP_KB) {
  console.error(
    `FAIL: main entry chunk (${entryGzipKb.toFixed(2)} kB gzip) exceeds budget of ${MAX_ENTRY_GZIP_KB} kB gzip.`
  );
  process.exit(1);
}

console.log('PASS: bundle size budget satisfied.');
