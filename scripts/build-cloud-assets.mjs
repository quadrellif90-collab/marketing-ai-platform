import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { protectedHTML } from '../src/studio-csp.mjs';

const root = new URL('../cloud-assets/', import.meta.url);
await mkdir(new URL('laboratorio/', root), { recursive: true });
await copyFile(new URL('../src/studio-native.html', import.meta.url), new URL('laboratorio/index.html', root));
await copyFile(new URL('../src/studio-native.css', import.meta.url), new URL('laboratorio/studio.css', root));
await writeFile(new URL('_headers', root), [
  '/laboratorio/',
  '  Content-Security-Policy: ' + protectedHTML,
  '  X-Content-Type-Options: nosniff',
  '  Referrer-Policy: no-referrer',
  '  Cache-Control: no-store',
  '/laboratorio/studio.css',
  '  X-Content-Type-Options: nosniff',
  '  Cache-Control: no-store',
  ''
].join('\n'));
console.log('Studio55 Cloud assets pronti in cloud-assets/laboratorio/.');
