const { copyFileSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { resolve, join } = require('node:path');

const project = resolve(__dirname, '..');
const assets = require('../web-assets.json');
const output = join(project, 'build-web');
mkdirSync(output, { recursive: true });
const hash = createHash('sha256');

for (const file of assets) {
  const source = join(project, file);
  hash.update(file).update(readFileSync(source));
  if (file !== 'sw.js') copyFileSync(source, join(output, file));
}

const serviceWorker = readFileSync(join(project, 'sw.js'), 'utf8');
const cacheRevision = hash.digest('hex').slice(0, 12);
writeFileSync(join(output, 'sw.js'), serviceWorker.replace('shell-v1', 'shell-' + cacheRevision));
