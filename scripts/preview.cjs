// Local-only preview. Deliberately no request logging: callbacks contain one-time codes.
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const files = new Map([
  ['/', ['index.html', 'text/html']], ['/index.html', ['index.html', 'text/html']],
  ['/eve-prototype.html', ['eve-prototype.html', 'text/html']],
  ['/prototype/eve-auth.bundle.js', ['prototype/eve-auth.bundle.js', 'text/javascript']],
  ['/prototype/eve-auth.bundle.js.LEGAL.txt', ['prototype/eve-auth.bundle.js.LEGAL.txt', 'text/plain']],
  ['/prototype/THIRD_PARTY_NOTICES.md', ['prototype/THIRD_PARTY_NOTICES.md', 'text/plain']],
  ['/docs/eve-integration-prototype.md', ['docs/eve-integration-prototype.md', 'text/plain']],
  ['/docs/character-progress.md', ['docs/character-progress.md', 'text/plain']],
  ['/docs/character-progress-validation.md', ['docs/character-progress-validation.md', 'text/plain']]
]);
function createPreviewServer() {
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const file = files.get(new URL(req.url, 'http://localhost').pathname);
    if (req.method !== 'GET' || !file) { res.writeHead(404); return res.end('Not found'); }
    try {
      const body = await readFile(path.join(root, file[0]));
      res.writeHead(200, { 'Content-Type': file[1] + '; charset=utf-8' }); res.end(body);
    } catch { res.writeHead(404); res.end('Not found'); }
  });
}
module.exports = { createPreviewServer };
if (require.main === module) {
  const port = Number(process.env.PORT || 8765);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid PORT');
  const server = createPreviewServer();
  server.on('error', () => { console.error('Preview could not start. Is its port already in use?'); process.exitCode = 1; });
  server.listen(port, '127.0.0.1', () => console.log(`Preview: http://localhost:${port}/eve-prototype.html`));
}
