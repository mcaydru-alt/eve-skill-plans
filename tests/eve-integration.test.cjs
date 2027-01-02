const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { readFile, mkdir } = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { createPreviewServer } = require('../scripts/preview.cjs');
const { catalogSkills } = require('../scripts/update-skill-map.cjs');
const catalog = require('../prototype/catalog-skills.json');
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
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage(); page.setDefaultTimeout(7000);
  const errors = [], requests = [], checks = [];
  const state = { status: 200, malformed: false, delay: 0, emptyQueue: false, ...options };
  let authParams, accessToken;
  page.on('pageerror', error => errors.push(error.message));
  await context.addInitScript(({ planKey, savedBook, clientKey, clientId, blocked }) => {
    if (!sessionStorage.getItem('fixture-initialized')) {
      localStorage.setItem(planKey, savedBook); localStorage.setItem(clientKey, clientId);
      sessionStorage.setItem('fixture-initialized', '1');
    }
    if (blocked) Object.defineProperty(window, 'sessionStorage', { get() { throw Error('Storage blocked'); } });
  }, { planKey, savedBook, clientKey, clientId, blocked: options.blocked });
  await context.route('https://**/*', async route => {
    const req = route.request(), url = new URL(req.url());
    requests.push({ origin: url.origin, path: url.pathname, method: req.method(), bearer: !!req.headers().authorization });
    const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Content-Type': 'application/json' };
    const json = (body, status = 200, extra = {}) => route.fulfill({ status, headers: { ...headers, ...extra }, body: JSON.stringify(body) });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { ...headers, 'Access-Control-Allow-Methods': 'GET, POST' } });
    if (url.origin === issuer && url.pathname === '/v2/oauth/authorize') {
      authParams = url.searchParams;
      checks.push(() => {
        assert.equal(authParams.get('client_id'), clientId);
        assert.equal(authParams.get('response_type'), 'code');
        assert.equal(authParams.get('redirect_uri'), base + '/eve-prototype.html');
        assert.deepEqual(authParams.get('scope').split(' '), scopes);
        assert.equal(authParams.get('code_challenge_method'), 'S256');
        assert.match(authParams.get('code_challenge'), /^[\w-]{43}$/);
      });
      const callback = new URL(base + '/eve-prototype.html');
      callback.searchParams.set('state', state.wrongState ? 'wrong-state' : authParams.get('state'));
      if (state.cancel) callback.searchParams.set('error', 'access_denied');
      else callback.searchParams.set('code', 'synthetic-one-time-code');
      return route.fulfill({ status: 302, headers: { Location: callback.href } });
    }
    if (url.origin === issuer && url.pathname === '/v2/oauth/token') {
      const body = new URLSearchParams(req.postData());
      const challenge = await require('node:crypto').webcrypto.subtle.digest('SHA-256', new TextEncoder().encode(body.get('code_verifier')));
      const expectedChallenge = authParams.get('code_challenge');
      checks.push(() => {
        assert.equal(req.method(), 'POST'); assert.equal(req.headers().authorization, undefined);
        assert.equal(body.get('client_secret'), null); assert.equal(body.get('client_id'), clientId);
        assert.equal(body.get('grant_type'), 'authorization_code');
        assert.equal(body.get('redirect_uri'), base + '/eve-prototype.html');
        assert.equal(Buffer.from(challenge).toString('base64url'), expectedChallenge);
      });
      if (state.tokenFailure) return json({ error: 'invalid_grant', error_description: 'Do not render this private provider text' }, 400);
      const now = Math.floor(Date.now() / 1000);
      accessToken = await new jose.SignJWT({ sub: 'CHARACTER:EVE:90000001', name: state.name || 'Prototype Pilot',
        scp: state.scopes || scopes, iss: state.issuer || issuer, aud: state.audience || [clientId, 'EVE Online'],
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
    if (url.origin === 'https://esi.evetech.net' && /^\/characters\/90000001\/(skills|skillqueue)$/.test(url.pathname)) {
      const expectedToken = accessToken;
      checks.push(() => {
        assert.equal(req.method(), 'GET'); assert.equal(req.headers().authorization, 'Bearer ' + expectedToken);
        assert.equal(req.headers()['x-compatibility-date'], '2026-12-31');
      });
      if (state.networkFailure) return route.abort('internetdisconnected');
      if (state.delay) await new Promise(resolve => setTimeout(resolve, state.delay));
      if (state.status !== 200) return json({ error: 'Do not render private ESI error details' }, state.status, { 'Retry-After': '5' });
      if (state.malformed) return json({ unexpected: true });
      if (url.pathname.endsWith('/skills')) return json({ total_sp: 12345, unallocated_sp: 55, skills: [
        { skill_id: skillId, trained_skill_level: 4, active_skill_level: 3, skillpoints_in_skill: 45255 },
        { skill_id: 99999999, trained_skill_level: 1, active_skill_level: 1, skillpoints_in_skill: 250 }
      ] });
      const now = Date.now();
      return json(state.emptyQueue ? [] : [
        { queue_position: 1, skill_id: skillId, finished_level: 5 },
        { queue_position: 0, skill_id: skillId, finished_level: 4,
          start_date: new Date(now - 60000).toISOString(), finish_date: new Date(now + 3600000).toISOString() }
      ]);
    }
    errors.push('Unexpected external request: ' + url.origin + url.pathname); return route.abort();
  });
  try {
    await page.goto(base + '/eve-prototype.html');
    await page.waitForFunction(() => !document.querySelector('#connect').disabled);
    await fn(page, state, requests, async () => {
      const data = await page.evaluate(({ planKey, pendingKey }) => ({ book: localStorage.getItem(planKey),
        pending: sessionStorage.getItem(pendingKey), storage: JSON.stringify({ ...localStorage, ...sessionStorage }),
        body: document.body.textContent, url: location.href }), { planKey, pendingKey });
      assert.equal(data.book, savedBook, 'Existing saved book is byte-for-byte unchanged');
      assert.equal(data.pending, null, 'One-time sign-in state is consumed');
      assert.doesNotMatch(data.storage + data.body + data.url, /synthetic-refresh-token|synthetic-one-time-code|Do not render/);
      if (accessToken) assert.ok(!data.storage.includes(accessToken) && !data.body.includes(accessToken) && !data.url.includes(accessToken));
    });
    checks.forEach(check => check()); assert.deepEqual(errors, []);
  } finally { await context.close(); }
}
async function connect(page) {
  await page.locator('#connect').click();
  await page.waitForURL(base + '/eve-prototype.html');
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
