const { updateAssetVersions } = require('../prepare-content.cjs');

function preparePreview(template, read) {
  const marker = 'data-factions=""';
  if (template.split(marker).length !== 2) throw new Error(`preview.html must contain exactly one ${marker}.`);
  const { factions } = JSON.parse(read('schema/v2/id-mappings.json'));
  // Keep JSON.parse lossless even for names containing HTML syntax or entities.
  const json = JSON.stringify(factions).replace(/[&'<>]/g, char =>
    '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'));
  const html = template.replace(marker, () => `data-factions='${json}'`);
  return updateAssetVersions(html, read);
}

module.exports = { preparePreview };
