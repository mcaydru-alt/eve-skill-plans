const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { readFile, mkdir } = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { createPreviewServer } = require('../scripts/preview.cjs');
const { catalogSkills } = require('../scripts/update-skill-map.cjs');
const catalog = require('../prototype/catalog-skills.json');
const siteConfig = require('../prototype/site-config.json');
const root = path.resolve(__dirname, '..');
const planKey = 'eve.personalPlans.v1', clientKey = 'eve.esi.prototype.client.v1', pendingKey = 'eve.esi.prototype.oauth.v1';
const clientId = 'prototype-public-client';
const scopes = ['esi-skills.read_skills.v1', 'esi-skills.read_skillqueue.v1'];
const issuer = 'https://login.eveonline.com';
const skillId = catalog.skills['Spaceship Command'];
const savedBook = JSON.stringify({ index: 1, plans: [
  { name: 'Fleet', goals: [{ route: [['CORE 101', '']], focus: '', mastery: [] }] },
  { name: 'Industry', goals: [] }
] }, null, 2);
let browser, server, base, jose, privateKey, otherKey, jwk, ecKey, ecJwk, dataHelpers;
before(async () => {
  jose = await import('jose'); dataHelpers = await import('../prototype/eve-data.mjs');
  ({ privateKey, publicKey: jwk } = await jose.generateKeyPair('RS256', { extractable: true }));
  jwk = { ...await jose.exportJWK(jwk), kid: 'prototype-test', alg: 'RS256', use: 'sig' };
  otherKey = (await jose.generateKeyPair('RS256')).privateKey;
  const ec = await jose.generateKeyPair('ES256', { extractable: true }); ecKey = ec.privateKey;
  ecJwk = { ...await jose.exportJWK(ec.publicKey), kid: 'prototype-ec-test', alg: 'ES256', use: 'sig' };
  server = createPreviewServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://localhost:${server.address().port}`;
  browser = await chromium.launch({ channel: process.env.CATALOG_BROWSER || undefined, headless: true });
});
after(async () => { await browser?.close(); if (server) await new Promise(resolve => server.close(resolve)); });

async function withPrototype(options, fn) {
  const legacyRaw = options.legacyRaw || savedBook;
  const appBase = options.published ? siteConfig.origin + siteConfig.path.replace(/\/$/, '') : base;
  const loginClient = options.published ? siteConfig.clientId : clientId;
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage(); page.setDefaultTimeout(7000);
  const errors = [], requests = [], checks = [];
  const state = { status: 200, malformed: false, delay: 0, emptyQueue: false, ...options };
  let authParams, accessToken;
  page.on('pageerror', error => errors.push(error.message));
  const callbackPath = options.planner ? '/index.html' : '/eve-prototype.html';
  await context.addInitScript(({ planKey, savedBook, clientKey, clientId, blocked, seedV2, quota }) => {
    if (!sessionStorage.getItem('fixture-initialized')) {
      localStorage.setItem(planKey, savedBook); localStorage.setItem(clientKey, clientId);
      sessionStorage.setItem('fixture-initialized', '1');
      if (seedV2 !== undefined) localStorage.setItem('eve.personalPlans.v2', seedV2);
    }
    if (blocked) Object.defineProperty(window, 'sessionStorage', { get() { throw Error('Storage blocked'); } });
    if (quota) {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key, value) {
        if (key === 'eve.personalPlans.v2') throw new DOMException('Quota exceeded', 'QuotaExceededError');
        return set.call(this, key, value);
      };
    }
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.testClipboard = text; } } });
  }, { planKey, savedBook: legacyRaw, clientKey, clientId, blocked: options.blocked, seedV2: options.seedV2, quota: options.quota });
  await context.route('https://**/*', async route => {
    const req = route.request(), url = new URL(req.url());
    requests.push({ origin: url.origin, path: url.pathname, method: req.method(), bearer: !!req.headers().authorization });
    const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Content-Type': 'application/json' };
    const json = (body, status = 200, extra = {}) => route.fulfill({ status, headers: { ...headers, ...extra }, body: JSON.stringify(body) });
    if (options.published && url.origin === siteConfig.origin && url.pathname === siteConfig.path + 'index.html') {
      return route.fulfill({ status: 200, contentType: 'text/html', body: await readFile(path.join(root, 'index.html'), 'utf8') });
    }
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { ...headers, 'Access-Control-Allow-Methods': 'GET, POST' } });
    if (url.origin === issuer && url.pathname === '/v2/oauth/authorize') {
      authParams = url.searchParams;
      checks.push(() => {
        assert.equal(authParams.get('client_id'), loginClient);
        assert.equal(authParams.get('response_type'), 'code');
        assert.equal(authParams.get('redirect_uri'), appBase + callbackPath);
        assert.deepEqual(authParams.get('scope').split(' '), scopes);
        assert.equal(authParams.get('code_challenge_method'), 'S256');
        assert.match(authParams.get('code_challenge'), /^[\w-]{43}$/);
      });
      const callback = new URL(appBase + callbackPath);
      callback.searchParams.set('state', state.wrongState ? 'wrong-state' : authParams.get('state'));
      if (state.cancel) callback.searchParams.set('error', 'access_denied');
      else callback.searchParams.set('code', 'synthetic-one-time-code');
      // A fresh navigation keeps the public callback inside the fixture router.
      // Redirect-chain continuations can bypass Playwright routing and hit the old live release.
      if (options.published) return route.fulfill({ status: 200, contentType: 'text/html',
        body: '<!doctype html><script>location.replace(' + JSON.stringify(callback.href) + ')</script>' });
      return route.fulfill({ status: 302, headers: { Location: callback.href } });
    }
    if (url.origin === issuer && url.pathname === '/v2/oauth/token') {
      const body = new URLSearchParams(req.postData());
      const challenge = await require('node:crypto').webcrypto.subtle.digest('SHA-256', new TextEncoder().encode(body.get('code_verifier')));
      const expectedChallenge = authParams.get('code_challenge');
      checks.push(() => {
        assert.equal(req.method(), 'POST'); assert.equal(req.headers().authorization, undefined);
        assert.equal(body.get('client_secret'), null); assert.equal(body.get('client_id'), loginClient);
        assert.equal(body.get('grant_type'), 'authorization_code');
        assert.equal(body.get('redirect_uri'), appBase + callbackPath);
        assert.equal(Buffer.from(challenge).toString('base64url'), expectedChallenge);
      });
      if (state.tokenFailure) return json({ error: 'invalid_grant', error_description: 'Do not render this private provider text' }, 400);
      const now = Math.floor(Date.now() / 1000);
      accessToken = await new jose.SignJWT({ sub: 'CHARACTER:EVE:' + (state.characterId || 90000001), name: state.name || 'Prototype Pilot',
        scp: state.scopes || scopes, iss: state.issuer || issuer, aud: state.audience || [loginClient, 'EVE Online'],
        iat: now, exp: state.expired ? now - 30 : now + 1200 })
        .setProtectedHeader({ alg: state.ec ? 'ES256' : 'RS256', kid: state.ec ? 'prototype-ec-test' : 'prototype-test' })
        .sign(state.ec ? ecKey : state.badSignature ? otherKey : privateKey);
      return json({ access_token: accessToken, token_type: 'Bearer', expires_in: state.shortExpiry ? 1 : 1200,
        refresh_token: 'synthetic-refresh-token-must-not-be-stored' });
    }
    if (url.origin === issuer && url.pathname === '/.well-known/oauth-authorization-server') {
      return json({ issuer, jwks_uri: issuer + '/oauth/jwks' });
    }
    if (url.origin === issuer && url.pathname === '/oauth/jwks') return json({ keys: [jwk, ecJwk] });
    if (url.origin === 'https://esi.evetech.net' && /^\/characters\/9000000[12]\/(skills|skillqueue)$/.test(url.pathname)) {
      const expectedToken = accessToken;
      checks.push(() => {
        assert.equal(req.method(), 'GET'); assert.equal(req.headers().authorization, 'Bearer ' + expectedToken);
        assert.equal(req.headers()['x-compatibility-date'], '2026-12-31');
      });
      if (state.networkFailure) return route.abort('internetdisconnected');
      if (state.delay) await new Promise(resolve => setTimeout(resolve, state.delay));
      if (state.status !== 200) return json({ error: 'Do not render private ESI error details' }, state.status, { 'Retry-After': '5' });
      if (state.malformed) return json({ unexpected: true });
      if (url.pathname.endsWith('/skills')) return json({ total_sp: 12345, unallocated_sp: 55, skills: state.skillEntries || [
        { skill_id: skillId, trained_skill_level: 4, active_skill_level: 3, skillpoints_in_skill: 45255 },
        { skill_id: 99999999, trained_skill_level: 1, active_skill_level: 1, skillpoints_in_skill: 250 }
      ] });
      const now = Date.now();
      return json(state.queueEntries || (state.emptyQueue ? [] : [
        { queue_position: 1, skill_id: skillId, finished_level: 5 },
        { queue_position: 0, skill_id: skillId, finished_level: 4,
          start_date: new Date(now - 60000).toISOString(), finish_date: new Date(now + 3600000).toISOString() }
      ]));
    }
    errors.push('Unexpected external request: ' + url.origin + url.pathname); return route.abort();
  });
  try {
    await page.goto(appBase + callbackPath + (options.planner ? '#plans' : ''));
    if (options.planner) await page.locator('#eveConnection>summary').click();
    await page.waitForFunction(() => !document.querySelector('#connect').disabled);
    await fn(page, state, requests, async () => {
      const data = await page.evaluate(({ planKey, pendingKey }) => ({ book: localStorage.getItem(planKey),
        pending: sessionStorage.getItem(pendingKey), storage: JSON.stringify({ ...localStorage, ...sessionStorage }),
        body: document.body.textContent, url: location.href }), { planKey, pendingKey });
      assert.equal(data.book, legacyRaw, 'Existing saved book is byte-for-byte unchanged');
      assert.equal(data.pending, null, 'One-time sign-in state is consumed');
      assert.doesNotMatch(data.storage + data.body + data.url, /synthetic-refresh-token|synthetic-one-time-code|Do not render/);
      if (accessToken) assert.ok(!data.storage.includes(accessToken) && !data.body.includes(accessToken) && !data.url.includes(accessToken));
    });
    checks.forEach(check => check()); assert.deepEqual(errors, []);
  } catch (error) {
    if (options.published) throw new Error('Public fixture flow failed: ' + JSON.stringify({ errors, requests,
      currentPath: new URL(page.url()).pathname,
      status: await page.locator('#status').textContent({ timeout: 500 }).catch(() => 'No app status') }), { cause: error });
    throw error;
  } finally { await context.close(); }
}
async function connect(page) {
  const planner = !!await page.locator('#eveConnection').count();
  const callbackUrl = new URL(planner ? 'index.html#plans' : 'eve-prototype.html', page.url()).href;
  if (planner && !await page.locator('#eveConnection').evaluate(e => e.open)) await page.locator('#eveConnection>summary').click();
  await page.locator('#connect').click();
  await page.waitForURL(callbackUrl);
  await page.waitForFunction(() => !document.querySelector('#status').textContent.includes('Validating'));
}
async function loaded(page) { await page.locator('#character').waitFor({ state: 'visible' }); }

test('no provider calls before consent; map covers every existing catalog skill', async () => {
  const html = await readFile(path.join(root, 'index.html'), 'utf8');
  assert.deepEqual(Object.keys(catalog.skills).sort(), Object.keys(catalogSkills(html)).sort());
  assert.equal(new Set(Object.values(catalog.skills)).size, 493); assert.deepEqual(catalog.unresolved, []);
  await withPrototype({}, async (page, state, requests, preserved) => {
    assert.deepEqual(requests, []); await preserved();
    assert.equal(await page.locator('#callbackUri').textContent(), base + '/eve-prototype.html');
  });
});
test('PKCE sign-in reads identity, skills and ordered queue without changing plans or storing tokens', async () => {
  await withPrototype({}, async (page, state, requests, preserved) => {
    await connect(page); await loaded(page);
    assert.equal(await page.locator('#characterName').textContent(), 'Prototype Pilot');
    assert.match(await page.locator('#status').textContent(), /read-only snapshot loaded/);
    assert.deepEqual(await page.locator('#skillRows tr').first().locator('td').allTextContents(), ['Skill type 99999999', '1', '1', '250']);
    assert.match(await page.locator('#queueRows tr').first().textContent(), /Training now \(snapshot\)/);
    assert.match(await page.locator('#queueRows tr').last().textContent(), /timing unavailable/);
    await page.locator('#skillSearch').fill('Spaceship');
    assert.equal(await page.locator('#skillRows tr').count(), 1);
    assert.deepEqual(await page.locator('#skillRows tr td').allTextContents(), ['Spaceship Command', '4', '3', '45,255']);
    await preserved();
    await page.locator('#disconnect').click();
    assert.equal(await page.locator('#character').isVisible(), false); await preserved();
    assert.doesNotMatch(await page.locator('body').textContent(), /Prototype Pilot|90000001|45,255|12,345/);
    assert.ok(requests.filter(r => r.origin === 'https://esi.evetech.net').every(r => r.method === 'GET'));
  });
});
test('both currently published EVE signing algorithms work with documented legacy issuer spelling', async () => {
  await withPrototype({ ec: true, issuer: 'login.eveonline.com' }, async (page, state, requests, preserved) => {
    await connect(page); await loaded(page); await preserved();
  });
});
for (const [label, option] of [
  ['cancelled consent', { cancel: true }], ['incorrect state', { wrongState: true }],
  ['failed code exchange', { tokenFailure: true }], ['expired token', { expired: true }],
  ['incorrect token issuer', { issuer: 'https://example.invalid' }],
  ['incorrect audience', { audience: ['other-client', 'EVE Online'] }],
  ['missing EVE audience', { audience: [clientId] }], ['incorrect signature', { badSignature: true }],
  ['missing scope', { scopes: [scopes[0]] }], ['unexpected additional scope', { scopes: [...scopes, 'esi-wallet.read_character_wallet.v1'] }]
]) test(label + ' leaves plans untouched and does not read character endpoints', async () => {
  await withPrototype(option, async (page, state, requests, preserved) => {
    await connect(page);
    await page.waitForFunction(() => !document.querySelector('#connect').disabled);
    assert.equal(await page.locator('#character').isVisible(), false);
    assert.match(await page.locator('#status').textContent(), option.cancel ? /cancelled/ : /Could not complete/);
    assert.ok(!requests.some(r => r.origin === 'https://esi.evetech.net')); await preserved();
  });
});
test('missing, expired, duplicate, mismatched and replayed callbacks are consumed before network access', async () => {
  await withPrototype({}, async (page, state, requests, preserved) => {
    for (const pending of [null, { createdAt: Date.now() - 660000 }, { createdAt: Date.now(), redirectUri: 'http://other.invalid/' }]) {
      await page.evaluate(({ pendingKey, pending, base, clientId }) => {
        if (pending) sessionStorage.setItem(pendingKey, JSON.stringify({ clientId, state: 's'.repeat(43), verifier: 'v'.repeat(43), redirectUri: base + '/eve-prototype.html', ...pending }));
      }, { pendingKey, pending, base, clientId });
      await page.goto(base + '/eve-prototype.html?code=synthetic-one-time-code&state=' + 's'.repeat(43));
      await page.waitForFunction(() => !document.querySelector('#connect').disabled); await preserved();
    }
    await page.evaluate(({ pendingKey, base, clientId }) => sessionStorage.setItem(pendingKey, JSON.stringify({ clientId,
      state: 's'.repeat(43), verifier: 'v'.repeat(43), redirectUri: base + '/eve-prototype.html', createdAt: Date.now() })), { pendingKey, base, clientId });
    await page.goto(base + '/eve-prototype.html?code=one&code=two&state=' + 's'.repeat(43));
    await page.waitForFunction(() => !document.querySelector('#connect').disabled); await preserved();
    assert.deepEqual(requests, []);
    await connect(page); await loaded(page); await preserved();
    const count = requests.length;
    await page.goto(base + '/eve-prototype.html?code=synthetic-one-time-code&state=' + 's'.repeat(43));
    await page.waitForFunction(() => !document.querySelector('#connect').disabled);
    assert.equal(requests.length, count); await preserved();
  });
});
for (const status of [401, 403, 429, 503]) test('ESI HTTP ' + status + ' handles refresh safely and preserves the previous snapshot', async () => {
  await withPrototype({}, async (page, state, requests, preserved) => {
    await connect(page); await loaded(page); state.status = status;
    await page.locator('#refresh').click();
    await page.waitForFunction(() => !document.querySelector('#status').textContent.includes('Reading EVE'));
    assert.equal(await page.locator('#character').isVisible(), ![401, 403].includes(status));
    if (status === 429) assert.equal(await page.locator('#refresh').isDisabled(), true);
    await preserved();
  });
});
test('invalid snapshots do not replace good data; empty queues and active/trained differences are supported', async () => {
  await withPrototype({ emptyQueue: true }, async (page, state, requests, preserved) => {
    await connect(page); await loaded(page); assert.equal(await page.locator('#emptyQueue').isVisible(), true);
    const before = await page.locator('#fetched').textContent(); state.malformed = true;
    await page.locator('#refresh').click(); await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Could not read'));
    assert.equal(await page.locator('#fetched').textContent(), before); await preserved();
  });
});
test('a failed network refresh retains a good snapshot and can be retried', async () => {
  await withPrototype({}, async (page, state, requests, preserved) => {
    await connect(page); await loaded(page); state.networkFailure = true;
    const before = await page.locator('#fetched').textContent();
    await page.locator('#refresh').click();
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Could not read'));
    assert.equal(await page.locator('#fetched').textContent(), before); await preserved();
    state.networkFailure = false; await page.locator('#refresh').click();
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('snapshot loaded')); await preserved();
  });
});
test('returning to the planner preserves selected plan, course goals and legacy export format', async () => {
  await withPrototype({}, async (page, state, requests, preserved) => {
    await connect(page); await loaded(page); await preserved();
    await page.locator('a[href="index.html#plans"]').click();
    await page.waitForFunction(() => document.querySelector('#plans')?.options.length === 2);
    assert.equal(await page.locator('#plans').inputValue(), '1');
    assert.deepEqual(await page.locator('#plans option').allTextContents(), ['Fleet', 'Industry']);
    await page.locator('#plans').selectOption('0');
    assert.match(await page.locator('#planQueue').textContent(), /Spaceship Command/);
    const downloadPromise = page.waitForEvent('download'); await page.locator('#exportPlan').click();
    const download = await downloadPromise;
    const content = await readFile(await download.path(), 'utf8');
    assert.deepEqual(JSON.parse(content), { format: 'eve-plan-1', plan: JSON.parse(savedBook).plans[0] });
  });
});
test('disconnect aborts pending reads; page reload clears the connection without background calls', async () => {
  await withPrototype({}, async (page, state, requests, preserved) => {
    await connect(page); await loaded(page); state.delay = 300;
    await page.locator('#refresh').click(); await page.locator('#disconnect').click();
    await page.waitForTimeout(400); assert.equal(await page.locator('#character').isVisible(), false);
    assert.match(await page.locator('#status').textContent(), /^Disconnected/); await preserved();
    state.delay = 0; await connect(page); await loaded(page); const count = requests.length;
    await page.reload(); await page.waitForFunction(() => !document.querySelector('#connect').disabled);
    assert.equal(requests.length, count); assert.equal(await page.locator('#character').isVisible(), false); await preserved();
  });
});
test('expiry clears the token and snapshot; browser storage denial prevents sign-in visibly', async () => {
  await withPrototype({ shortExpiry: true }, async (page, state, requests, preserved) => {
    await connect(page); await loaded(page); await page.waitForFunction(() => document.querySelector('#status').textContent.includes('has expired'));
    assert.equal(await page.locator('#character').isVisible(), false); await preserved();
    assert.doesNotMatch(await page.locator('body').textContent(), /Prototype Pilot|90000001|45,255|12,345/);
  });
  await withPrototype({ blocked: true }, async (page, state, requests) => {
    await page.locator('#connect').click(); await page.waitForFunction(() => document.querySelector('#status').textContent.includes('session storage'));
    assert.deepEqual(requests, []);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), planKey), savedBook);
  });
});
test('names render as text, layouts fit narrow screens, and file mode gives server instructions', async () => {
  await withPrototype({ name: '<img src=x onerror=alert(1)> Pilot' }, async (page, state, requests, preserved) => {
    await mkdir(path.join(root, 'test-results'), { recursive: true });
    for (const width of [1440, 760, 360]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: path.join(root, `test-results/eve-prototype-setup-${width}.png`), fullPage: true });
    }
    await connect(page); await loaded(page);
    assert.equal(await page.locator('#characterName img').count(), 0);
    for (const width of [1440, 760, 360]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: path.join(root, `test-results/eve-prototype-connected-${width}.png`), fullPage: true });
    }
    await preserved();
    await page.goto(pathToFileURL(path.join(root, 'eve-prototype.html')).href);
    assert.match(await page.locator('#status').textContent(), /node scripts\/preview.cjs/);
    assert.equal(await page.locator('#connect').isDisabled(), true);
  });
});
test('queue timing never guesses active training from missing dates; schema rejects invalid levels and duplicates', () => {
  const { queueStatus, validateSnapshot } = dataHelpers;
  const now = Date.now();
  assert.equal(queueStatus({}, now), 'Queued · timing unavailable');
  assert.equal(queueStatus({ finish_date: new Date(now + 1000).toISOString() }, now), 'Queued · timing unavailable');
  const s = { total_sp: 0, skills: [{ skill_id: 1, active_skill_level: 0, trained_skill_level: 1, skillpoints_in_skill: 250 }] };
  assert.equal(validateSnapshot(s, []).skills.length, 1);
  assert.throws(() => validateSnapshot({ ...s, skills: [...s.skills, ...s.skills] }, []));
  assert.throws(() => validateSnapshot(s, [{ skill_id: 1, finished_level: 6, queue_position: 0 }]));
  assert.throws(() => validateSnapshot(s, [{ skill_id: 1, finished_level: 1, queue_position: 0, finish_date: 'invalid' }]));
});
test('local preview exposes only the app, never repository, dependencies or source files', async () => {
  for (const file of ['.git/config', 'node_modules/jose/package.json', 'prototype/eve-auth.js', 'AGENTS.md', '../package.json']) {
    assert.equal((await fetch(base + '/' + file)).status, 404);
  }
  assert.equal((await fetch(base + '/eve-prototype.html', { method: 'POST' })).status, 404);
  assert.equal((await fetch(base + '/eve-prototype.html?code=one')).headers.get('referrer-policy'), 'no-referrer');
});

const readV2 = page => page.evaluate(() => JSON.parse(localStorage.getItem('eve.personalPlans.v2')));
const assign = (page, id = 90000001) => page.locator('#planCharacter').selectOption(String(id));
async function selectPlan(page, index) { await page.locator('#plans').selectOption(String(index)); }
async function exportPlan(page) {
  const download = page.waitForEvent('download'); await page.locator('#exportPlan').click();
  return JSON.parse(await readFile(await (await download).path(), 'utf8'));
}

test('legacy migration preserves every goal and selected plan, retaining the original raw save', async () => {
  await withPrototype({ planner: true }, async (page, state, requests, preserved) => {
    const book = await readV2(page), legacy = JSON.parse(savedBook);
    assert.equal(book.version, 2); assert.equal(book.index, legacy.index); assert.deepEqual(book.characters, []);
    assert.deepEqual(book.plans.map(({ name, goals }) => ({ name, goals })), legacy.plans);
    assert.ok(book.plans.every(p => p.characterId === null));
    assert.equal(new Set(book.plans.map(p => p.id)).size, book.plans.length);
    assert.equal(await page.locator('#planCharacter').inputValue(), '');
    assert.equal(await page.locator('#planProgressTrack').getAttribute('role'), null);
    const ids = book.plans.map(p => p.id); await page.reload();
    assert.deepEqual((await readV2(page)).plans.map(p => p.id), ids); await preserved();
  });
});
test('published planner uses the site Client ID and callback without developer setup for pilots', async () => {
  assert.match(siteConfig.clientId, /^[a-zA-Z0-9_-]{8,128}$/, 'A public Client ID must be configured before release');
  await withPrototype({ planner: true, published: true }, async (page, state, requests, preserved) => {
    assert.equal(await page.locator('#clientSetup').isVisible(), false);
    assert.equal(await page.locator('#developerSetup').isVisible(), false);
    assert.equal(await page.locator('#clientId').inputValue(), siteConfig.clientId);
    assert.equal(await page.locator('#callbackUri').textContent(), 'https://mcaydru-alt.github.io/eve-skill-plans/index.html');
    assert.match(await page.locator('#status').textContent(), /Sign in with EVE/);
    await connect(page); await loaded(page);
    await selectPlan(page, 0); await assign(page); await preserved();
    assert.match(await page.locator('#planProgressState').textContent(), /% trained/);
  });
});
test('real v1.2.5 exports migrate with SOE roles, Mining focus, mastery and active selection intact', async () => {
  const fixture = require('./fixtures/legacy-v1.2.5-plans.json');
  await withPrototype({ planner: true, legacyRaw: JSON.stringify(fixture.book) }, async (page, state, requests, preserved) => {
    const book = await readV2(page);
    assert.equal(book.index, fixture.book.index);
    assert.deepEqual(book.plans.map(({ name, goals }) => ({ name, goals })), fixture.book.plans);
    assert.equal(book.plans[0].goals[2].focus, 'Mercoxit');
    assert.ok(book.plans[0].goals[0].mastery.length > 0 && book.plans[0].goals[2].mastery.length > 0);
    for (let i = 0; i < fixture.exports.length; i++) {
      await selectPlan(page, i); assert.deepEqual(await exportPlan(page), fixture.exports[i]);
    }
    await preserved(); assert.deepEqual(requests, []);
  });
});
test('assignment is explicit, survives rename/reload, and does not persist skills or tokens', async () => {
  await withPrototype({ planner: true }, async (page, state, requests, preserved) => {
    await connect(page); await loaded(page);
    assert.ok((await readV2(page)).plans.every(p => p.characterId === null));
    await selectPlan(page, 0); await assign(page);
    assert.equal((await readV2(page)).plans[0].characterId, 90000001);
    assert.equal((await readV2(page)).plans[1].characterId, null);
    assert.match(await page.locator('#planProgressState').textContent(), /% trained/);
    page.once('dialog', d => d.accept('Renamed Fleet')); await page.locator('#renamePlan').click();
    assert.equal((await readV2(page)).plans[0].characterId, 90000001);
    const raw = await page.evaluate(() => localStorage.getItem('eve.personalPlans.v2'));
    assert.doesNotMatch(raw, /skill_id|skillpoints|access_token|refresh_token|fetchedAt|totalSP/);
    await preserved(); await page.reload();
    assert.equal(await page.locator('#planCharacter').inputValue(), '90000001');
    assert.match(await page.locator('#planProgressState').textContent(), /Awaiting Prototype Pilot/);
    assert.equal(await page.locator('#planProgressTrack').getAttribute('role'), null);
    assert.equal(await page.locator('#progressActions').isVisible(), false);
  });
});
test('remaining copy omits trained levels while full queues and legacy exports remain complete', async () => {
  await withPrototype({ planner: true }, async (page, state, requests, preserved) => {
    await selectPlan(page, 0); const full = await page.locator('#planQueue').textContent();
    await connect(page); await loaded(page); await assign(page);
    assert.equal(await page.locator('#planQueue').textContent(), full);
    await page.locator('#copyRemaining').click();
    const remaining = await page.evaluate(() => window.testClipboard);
    assert.ok(remaining.length > 0); assert.ok(remaining.length < full.length);
    assert.ok(!remaining.split('\n').some(l => l.startsWith('Spaceship Command ')));
    await page.locator('#planCopy').click(); assert.equal(await page.evaluate(() => window.testClipboard), full);
    assert.deepEqual(await exportPlan(page), { format: 'eve-plan-1', plan: JSON.parse(savedBook).plans[0] });
    await preserved();
    await page.locator('#planFile').setInputFiles({ name: 'old-backup.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ format: 'eve-plan-1', plan: JSON.parse(savedBook).plans[0] })) });
    assert.equal((await readV2(page)).plans.length, 3);
    assert.equal((await readV2(page)).plans[2].characterId, null);
    assert.deepEqual((await readV2(page)).plans[2].goals, JSON.parse(savedBook).plans[0].goals);
    page.once('dialog', d => d.accept('New role')); await page.locator('#newPlan').click();
    assert.equal((await readV2(page)).plans[3].characterId, null);
  });
});
test('one shared snapshot updates assigned plans independently and never crosses characters', async () => {
  await withPrototype({ planner: true }, async (page, state, requests, preserved) => {
    await connect(page); await loaded(page); await selectPlan(page, 0); await assign(page);
    const first = await page.locator('#progressMetrics').textContent();
    await selectPlan(page, 1); await assign(page);
    assert.equal(await page.locator('#planProgressState').textContent(), 'No goals');
    await selectPlan(page, 0); assert.equal(await page.locator('#progressMetrics').textContent(), first);
    await page.locator('#disconnect').click(); state.characterId = 90000002; state.name = 'Other Pilot';
    state.skillEntries = []; state.queueEntries = [];
    await connect(page); await loaded(page);
    assert.match(await page.locator('#planProgressState').textContent(), /Awaiting Prototype Pilot/);
    await selectPlan(page, 1); await assign(page, 90000002);
    const book = await readV2(page); assert.equal(book.plans[0].characterId, 90000001); assert.equal(book.plans[1].characterId, 90000002);
    assert.equal(book.characters.length, 2); await preserved();
  });
});
test('goal changes recalculate progress and overlapping prerequisites stay counted once', async () => {
  await withPrototype({ planner: true }, async (page, state, requests, preserved) => {
    await selectPlan(page, 0); await connect(page); await loaded(page); await assign(page);
    assert.match(await page.locator('#progressMetrics').textContent(), /224,265 SP trained/);
    await page.evaluate(() => { location.hash = 'CORE-102'; });
    await page.locator('#addGoal').click(); await page.locator('#addPlanTarget').selectOption('0');
    await page.locator('#addPlanForm button[type=submit]').click(); await page.locator('#planTab').click();
    assert.match(await page.locator('#progressMetrics').textContent(), /973,804 SP trained/);
    await page.locator('#progressActions details>summary').click();
    const batches = await page.locator('#remainingBatches button').all(); assert.equal(batches.length, 2);
    const copied = [];
    for (const btn of batches) { await btn.click(); copied.push(await page.evaluate(() => window.testClipboard)); }
    assert.equal(copied[0].split('\n').length, 150);
    assert.equal(copied.join('\n'), await page.locator('#remainingQueue').textContent());
    const before = await page.locator('#progressMetrics').textContent();
    await page.locator('#planGoals .goal').last().getByRole('button', { name: /^Move up/ }).click();
    assert.equal(await page.locator('#progressMetrics').textContent(), before);
    await page.locator('#planGoals .goal').first().getByRole('button', { name: /^Remove/ }).click();
    assert.match(await page.locator('#progressMetrics').textContent(), /224,265 SP trained/); await preserved();
  });
});
test('partial SP, queued SP, active-level differences and deduplication have exact independent totals', async () => {
  const { calculateProgress } = await import('../prototype/plan-progress.mjs');
  const now = Date.now(), ids = { Test: 1 }, ranks = { Test: [1, 5] };
  const snapshot = { fetchedAt: now, skills: [{ skill_id: 1, trained_skill_level: 1, active_skill_level: 5, skillpoints_in_skill: 500 }],
    queue: [{ skill_id: 1, finished_level: 2 }, { skill_id: 1, finished_level: 3, finish_date: new Date(now + 10000).toISOString() }] };
  const result = calculateProgress(['Test 1', 'Test 2', 'Test 3', 'Test 2'], ranks, ids, snapshot);
  assert.deepEqual(result, { total: 8000, trained: 500, inQueue: 7500, notQueued: 0, remainingSP: 7500,
    completeLevels: 1, queuedLevels: 2, levels: 3, remaining: ['Test 2', 'Test 3'], unavailable: [] });
  snapshot.queue[1].finish_date = new Date(now - 1).toISOString();
  assert.equal(calculateProgress(['Test 1', 'Test 2', 'Test 3'], ranks, ids, snapshot).inQueue, 915);
  assert.deepEqual(calculateProgress(['Unknown 1'], {}, {}, snapshot).unavailable, ['Unknown']);
});
test('partial trained SP and queued SP drive both bar segments and update after refresh', async () => {
  await withPrototype({ planner: true, skillEntries: [{ skill_id: catalog.skills.Science,
    trained_skill_level: 1, active_skill_level: 5, skillpoints_in_skill: 500 }], queueEntries: [
      { skill_id: catalog.skills.Science, finished_level: 2, queue_position: 0 },
      { skill_id: catalog.skills.Science, finished_level: 3, queue_position: 1 }
    ] }, async (page, state, requests, preserved) => {
    await selectPlan(page, 0); await connect(page); await loaded(page); await assign(page);
    assert.match(await page.locator('#progressMetrics').textContent(), /500 \/ 224,265 SP trained/);
    assert.match(await page.locator('#progressMetrics').textContent(), /7,500 SP in queue/);
    const queuedWidth = await page.locator('#progressQueued').evaluate(e => parseFloat(e.style.width));
    assert.ok(Math.abs(queuedWidth - 7500 / 224265 * 100) < 0.00001);
    assert.match(await page.locator('#remainingQueue').textContent(), /Science 2\nScience 3/);
    state.skillEntries[0].trained_skill_level = 2; state.skillEntries[0].skillpoints_in_skill = 1415;
    await page.locator('#refresh').click();
    await page.waitForFunction(() => document.querySelector('#progressMetrics').textContent.startsWith('1,415'));
    assert.match(await page.locator('#progressMetrics').textContent(), /6,585 SP in queue/);
    assert.doesNotMatch(await page.locator('#remainingQueue').textContent(), /Science 2/);
    await preserved();
  });
});
test('fully trained and empty plans have truthful progress and no remaining copy', async () => {
  await withPrototype({ planner: true }, async (page, state, requests, preserved) => {
    await selectPlan(page, 0);
    const lines = (await page.locator('#planQueue').textContent()).split('\n');
    const { threshold } = await import('../prototype/plan-progress.mjs');
    const ranks = await page.evaluate(() => window.catalogPlanner.state().ranks);
    state.skillEntries = [...new Set(lines.map(l => l.slice(0, -2)))].map(name => ({ skill_id: catalog.skills[name],
      trained_skill_level: 5, active_skill_level: 0, skillpoints_in_skill: threshold(ranks[name][0], 5) }));
    state.queueEntries = []; await connect(page); await loaded(page); await assign(page);
    assert.equal(await page.locator('#planProgressTrack').getAttribute('aria-valuenow'), '100');
    assert.equal(await page.locator('#copyRemaining').isDisabled(), true);
    assert.equal(await page.locator('#remainingSummary').textContent(), 'All required levels are trained.'); await preserved();
    await selectPlan(page, 1); await assign(page);
    assert.equal(await page.locator('#planProgressState').textContent(), 'No goals');
    assert.equal(await page.locator('#planProgressTrack').getAttribute('role'), null);
  });
});
test('failed refresh keeps progress; refused access and disconnect clear it while retaining assignments', async () => {
  await withPrototype({ planner: true }, async (page, state, requests, preserved) => {
    await connect(page); await loaded(page); await selectPlan(page, 0); await assign(page);
    const fetched = await page.locator('#progressFetched').textContent();
    state.status = 503; await page.locator('#refresh').click();
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Could not read'));
    assert.equal(await page.locator('#progressFetched').textContent(), fetched);
    state.status = 401; await page.locator('#refresh').click();
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('refused'));
    assert.equal(await page.locator('#progressMetrics').textContent(), '');
    assert.equal((await readV2(page)).plans[0].characterId, 90000001); await preserved();
    state.status = 200; await connect(page); await loaded(page); await page.locator('#disconnect').click();
    assert.equal(await page.locator('#progressMetrics').textContent(), '');
    assert.equal(await page.locator('#skillRows tr').count(), 0); await preserved();
  });
});
test('forgetting a character unassigns all of their plans and preserves every goal', async () => {
  await withPrototype({ planner: true }, async (page, state, requests, preserved) => {
    await connect(page); await loaded(page); await assign(page); await selectPlan(page, 0); await assign(page);
    const goals = (await readV2(page)).plans.map(p => p.goals);
    assert.equal(await page.locator('#disconnect').isDisabled(), false);
    page.once('dialog', d => d.accept()); await page.locator('#forgetCharacter').click();
    const book = await readV2(page); assert.deepEqual(book.characters, []);
    assert.ok(book.plans.every(p => p.characterId === null)); assert.deepEqual(book.plans.map(p => p.goals), goals);
    assert.equal(await page.locator('#character').isVisible(), false, await page.locator('#status').textContent()); await preserved();
  });
});
test('corrupt newer saves and migration quota failures preserve recovery data and keep export usable', async () => {
  for (const options of [{ seedV2: '{invalid newer save' }, { quota: true }]) {
    await withPrototype({ planner: true, ...options }, async (page, state, requests, preserved) => {
      await selectPlan(page, 0);
      assert.match(await page.locator('#planStatus').textContent(), /temporary/);
      assert.deepEqual(await exportPlan(page), { format: 'eve-plan-1', plan: JSON.parse(savedBook).plans[0] });
      if (options.seedV2) assert.equal(await page.evaluate(() => localStorage.getItem('eve.personalPlans.v2')), options.seedV2);
      else assert.equal(await readV2(page), null);
      await preserved();
    });
  }
});
test('a concurrent save from another tab is retained instead of being overwritten', async () => {
  await withPrototype({ planner: true }, async (page, state, requests, preserved) => {
    const changed = await readV2(page); changed.plans[0].name = 'Changed in other tab';
    const raw = JSON.stringify(changed); await page.evaluate(raw => localStorage.setItem('eve.personalPlans.v2', raw), raw);
    page.once('dialog', d => d.accept('Local temporary edit')); await page.locator('#renamePlan').click();
    assert.equal(await page.evaluate(() => localStorage.getItem('eve.personalPlans.v2')), raw);
    assert.match(await page.locator('#planStatus').textContent(), /temporary/); await preserved();
  });
});
test('owned plans work offline without a live connection, and progress fits desktop and mobile widths', async () => {
  let saved;
  await withPrototype({ planner: true }, async (page, state, requests, preserved) => {
    await selectPlan(page, 0); await connect(page); await loaded(page); await assign(page);
    saved = JSON.stringify(await readV2(page));
    for (const width of [1440, 760, 360]) {
      await page.setViewportSize({ width, height: 1000 });
      const overflow = await page.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().width && e.getBoundingClientRect().right > innerWidth + 1).slice(0, 12).map(e => [e.tagName, e.id, e.className, Math.round(e.getBoundingClientRect().right)]));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), JSON.stringify({ width, overflow }));
      await page.screenshot({ path: path.join(root, `test-results/character-progress-${width}.png`), fullPage: true });
    }
    await preserved();
  });
  await withPrototype({ planner: true, seedV2: saved }, async (page, state, requests, preserved) => {
    await page.context().setOffline(true);
    await page.goto(pathToFileURL(path.join(root, 'index.html')).href + '#plans');
    assert.equal(await page.locator('#planCharacter').inputValue(), '90000001');
    assert.match(await page.locator('#planProgressState').textContent(), /Awaiting/);
    await page.locator('#planCopy').click(); assert.match(await page.evaluate(() => window.testClipboard), /Spaceship Command/);
    assert.equal(await page.locator('#connect').isDisabled(), true); await preserved();
  });
});
