const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { preparePreview } = require('./lib/preview.cjs');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'dist');
const entries = [
  '404.html',
  'LICENSE',
  'README.md',
  'SOURCES.md',
  '_headers',
  'assets',
  'data',
  'data.js',
  'data.json',
  'favicon.svg',
  'index.html',
  'map-data.js',
  'og-image.png',
  'portrait-manifest.json',
  'robots.txt',
  'schema',
  'sitemap.xml',
  'src'
];

if (path.dirname(output) !== root || path.basename(output) !== 'dist') {
  throw new Error(`Refusing unsafe output path: ${output}`);
}

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });
for (const entry of entries) {
  const source = path.join(root, entry);
  const destination = path.join(output, entry);
  if (entry === '404.html') {
    fs.writeFileSync(destination, fs.readFileSync(source, 'utf8').replace(/\r\n/g, '\n'), 'utf8');
  } else {
    fs.cpSync(source, destination, { recursive: true });
  }
}

// Resolve the preview against the files actually copied into dist.
const preview = preparePreview(fs.readFileSync(path.join(root, 'preview.html'), 'utf8'),
  file => fs.readFileSync(path.join(output, file), 'utf8'));
fs.writeFileSync(path.join(output, 'preview.html'), preview.html, 'utf8');

execFileSync(process.execPath, [path.join(__dirname, 'check-release.cjs'), '--root=dist'], {
  cwd: root,
  stdio: 'inherit'
});
console.log(`Static site built: dist/ (${entries.length} release entries + preview.html, preview assets ${preview.version}).`);
