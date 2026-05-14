import { copyFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const src = resolve('dist/index.html');
const dst = resolve('dist/gerencia.html');

copyFileSync(src, dst);
const bytes = statSync(dst).size;
const kb = (bytes / 1024).toFixed(1);
console.log(`\n✓ Empacotado: dist/gerencia.html (${kb} kB)`);
console.log('  Distribua este arquivo. Ele roda offline em qualquer Edge moderno (file://).');
