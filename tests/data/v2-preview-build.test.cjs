const assert = require('node:assert/strict');
const test = require('node:test');
const { preparePreview } = require('../../scripts/lib/preview.cjs');

const template = '<html lang="ja" data-factions=""><link rel="stylesheet" href="src/preview.css"><script src="data.js"></script></html>';
const factions = { '薩摩藩': 'satsuma', "A'&amp;<B>$&": 'example' };
const assets = {
  'schema/v2/id-mappings.json': JSON.stringify({ factions }),
  'src/preview.css': 'body {}',
  'data.js': 'const data = {};'
};

test('preview embeds a lossless faction map and versions both stylesheet and script', () => {
  const { html, version } = preparePreview(template, file => assets[file]);
  const json = html.match(/data-factions='([^']+)'/)[1];
  assert.doesNotMatch(json, /[&<>]/);
  assert.deepEqual(JSON.parse(json), factions);
  assert.ok(html.includes(`href="src/preview.css?v=${version}"`));
  assert.ok(html.includes(`src="data.js?v=${version}"`));
});

test('preview fails the build if a placeholder or copied asset is missing', () => {
  for (const invalid of [template.replace('data-factions=""', ''), template + template]) {
    assert.throws(() => preparePreview(invalid, file => assets[file]), /data-factions/);
  }
  for (const absent of Object.keys(assets)) {
    assert.throws(() => preparePreview(template, file => {
      if (file === absent) throw new Error('Missing ' + file);
      return assets[file];
    }), { message: 'Missing ' + absent });
  }
});
