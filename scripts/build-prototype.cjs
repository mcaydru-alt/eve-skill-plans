const { build } = require('esbuild');
const { readFile, writeFile } = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
async function main() {
  await build({ absWorkingDir: root, entryPoints: ['prototype/eve-auth.js'],
    outfile: 'prototype/eve-auth.bundle.js', bundle: true, format: 'esm', platform: 'browser',
    target: ['es2022'], minify: true, legalComments: 'linked', loader: { '.png': 'dataurl' } });
  const licenses = await Promise.all(['oauth4webapi', 'jose'].map(async name =>
    `## ${name}\n\n` + await readFile(path.join(root, 'node_modules', name, 'LICENSE.md'), 'utf8')));
  await writeFile(path.join(root, 'prototype/THIRD_PARTY_NOTICES.md'),
    '# Prototype dependencies\n\n' + licenses.join('\n\n') + '\n\nThe EVE Online SSO button is provided by CCP Games at https://web.ccpgamescdn.com/eveonlineassets/developers/eve-sso-login-white-large.png for use with EVE SSO. EVE Online and its marks belong to CCP Games.\n');
  console.log('Built the standalone EVE prototype.');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
