// Resolve public catalog skill names only. Never send saved plans or character data.
const { readFile, writeFile, mkdir } = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const compatibilityDate = '2026-12-31';

function catalogSkills(html) {
  const marker = 'skillInfo=';
  const start = html.indexOf(marker) + marker.length;
  if (start < marker.length || html[start] !== '{') throw Error('Missing skillInfo');
  let depth = 0, quoted = false, escaped = false;
  for (let i = start; i < html.length; i++) {
    const c = html[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return JSON.parse(html.slice(start, i + 1));
  }
  throw Error('Invalid skillInfo JSON');
}

async function update() {
  const names = Object.keys(catalogSkills(await readFile(path.join(root, 'index.html'), 'utf8'))).sort();
  const mapped = {};
  for (let i = 0; i < names.length; i += 500) {
    const response = await fetch('https://esi.evetech.net/universe/ids', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Compatibility-Date': compatibilityDate,
        'User-Agent': 'eve-skill-plans development (github.com/mcaydru-alt/eve-skill-plans)' },
      body: JSON.stringify(names.slice(i, i + 500)), signal: AbortSignal.timeout(30000)
    });
    if (!response.ok) throw Error('Public ESI name lookup failed: HTTP ' + response.status);
    const result = await response.json();
    for (const entry of result.inventory_types || []) {
      if (!names.includes(entry.name) || !Number.isSafeInteger(entry.id) || entry.id < 1 || mapped[entry.name]) {
        throw Error('Unexpected or ambiguous ESI skill name');
      }
      mapped[entry.name] = entry.id;
    }
  }
  const skills = Object.fromEntries(names.filter(n => mapped[n]).map(n => [n, mapped[n]]));
  const unresolved = names.filter(n => !mapped[n]);
  if (new Set(Object.values(skills)).size !== Object.keys(skills).length) throw Error('Duplicate type ID');
  await mkdir(path.join(root, 'prototype'), { recursive: true });
  await writeFile(path.join(root, 'prototype/catalog-skills.json'), JSON.stringify({
    source: 'https://esi.evetech.net/universe/ids', reviewed: compatibilityDate, skills, unresolved
  }, null, 2) + '\n');
  console.log(`Resolved ${Object.keys(skills).length}/${names.length} catalog skill names. Unresolved: ${unresolved.join(', ') || 'none'}`);
}
module.exports = { catalogSkills };
if (require.main === module) update().catch(() => { console.error('Could not update the public skill map. Existing map retained.'); process.exitCode = 1; });
