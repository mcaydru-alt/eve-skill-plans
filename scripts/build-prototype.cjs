const { build } = require('esbuild');
const { readFile, writeFile } = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
async function main() {
  await build({ absWorkingDir: root, entryPoints: ['prototype/eve-auth.js'],
    outfile: 'prototype/eve-auth.bundle.js', bundle: true, format: 'esm', platform: 'browser',
    target: ['es2022'], minify: true, legalComments: 'linked', loader: { '.png': 'dataurl' } });
  const integrated = await build({ absWorkingDir: root, entryPoints: ['prototype/eve-auth.js'],
    write: false, bundle: true, format: 'iife', platform: 'browser', target: ['es2022'],
    minify: true, legalComments: 'inline', loader: { '.png': 'dataurl' } });
  const start = '<!-- EVE_INTEGRATION_START -->', end = '<!-- EVE_INTEGRATION_END -->';
  let html = await readFile(path.join(root, 'index.html'), 'utf8');
  if (!html.includes(start)) html = html.replace('</script></html>', '</script>\n' + start + '\n' + end + '\n</html>');
  if (!html.includes(start) || !html.includes(end)) throw Error('Missing integration build markers');
  const code = integrated.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  html = html.slice(0, html.indexOf(start)) + start + '\n<script>\n' + code + '\n</script>\n' + html.slice(html.indexOf(end));
  await writeFile(path.join(root, 'index.html'), html);
  const licenses = await Promise.all(['oauth4webapi', 'jose'].map(async name =>
    `## ${name}\n\n` + await readFile(path.join(root, 'node_modules', name, 'LICENSE.md'), 'utf8')));
  await writeFile(path.join(root, 'prototype/THIRD_PARTY_NOTICES.md'),
    '# Prototype dependencies\n\n' + licenses.join('\n\n') + '\n\nThe EVE Online SSO button is provided by CCP Games at https://web.ccpgamescdn.com/eveonlineassets/developers/eve-sso-login-white-large.png for use with EVE SSO. EVE Online and its marks belong to CCP Games.\n');
  console.log('Built standalone sign-in and the self-contained planner integration.');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
