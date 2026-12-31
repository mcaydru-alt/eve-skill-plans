const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { readFile, mkdir } = require('node:fs/promises');
const { createServer } = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const storageKey = 'eve.personalPlans.v1';
const twoPlans = () => ({ index: 0, plans: [{ name: 'Fleet', goals: [] }, { name: 'Industry', goals: [] }] });
let browser, server, base;

before(async () => {
  const html = await readFile(path.join(root, 'index.html'));
  server = createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = process.env.CATALOG_URL || `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch({ channel: process.env.CATALOG_BROWSER || undefined, headless: true });
});

after(async () => {
  await browser?.close();
  if (server) await new Promise(resolve => server.close(resolve));
});

async function withPage(options, fn) {
  const { book, offline, blockedStorage, ...contextOptions } = options;
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, ...contextOptions });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  page.setDefaultNavigationTimeout(10000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  // Keep all clipboard assertions inside the disposable browser context.
  await context.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async text => { window.testClipboard = text; } }
  }));
  if (blockedStorage) await context.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('Storage disabled'); } });
  });
  try {
    if (offline) await context.setOffline(true);
    await page.goto(offline ? pathToFileURL(path.join(root, 'index.html')).href : base);
    if (book) {
      await page.evaluate(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), { key: storageKey, value: book });
      await page.reload();
    }
    await fn(page, context);
    assert.deepEqual(errors, [], 'No browser script errors');
  } finally {
    await context.close();
  }
}

const readBook = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), storageKey);
async function course(page, hash) {
  await page.evaluate(hash => { location.hash = hash; }, hash);
  await page.waitForFunction(hash => document.querySelector('#code').textContent.startsWith(hash.replace(/-/g, ' ')), hash.replace(/-Combat$/, ''));
}
async function openChooser(page) {
  await page.locator('#addGoal').click();
  await page.locator('#addPlanDialog').waitFor({ state: 'visible' });
}
async function submitChooser(page, index) {
  await page.locator('#addPlanTarget').selectOption(String(index));
  await page.locator('#addPlanForm button[type=submit]').click();
  await page.locator('#addPlanDialog').waitFor({ state: 'hidden' });
}
async function newPlan(page, name) {
  page.once('dialog', dialog => dialog.accept(name));
  await page.locator('#newPlan').click();
}

test('one plan adds immediately and duplicate routes stay unique', async () => {
  await withPage({}, async page => {
    await page.locator('#addGoal').click();
    assert.equal(await page.locator('#addPlanDialog').isVisible(), false);
    assert.equal((await readBook(page)).plans[0].goals.length, 1);
    await page.locator('#addGoal').click();
    assert.equal((await readBook(page)).plans[0].goals.length, 1);
    assert.match(await page.locator('#toast').textContent(), /Already in My first plan/);
  });
});

test('multiple plans require confirmation, default to active, and add only to the destination', async () => {
  await withPage({ book: twoPlans() }, async page => {
    await openChooser(page);
    assert.equal(await page.locator('#addPlanTarget').inputValue(), '0');
    assert.equal(await page.locator('#addPlanTarget').evaluate(e => document.activeElement === e), true);
    assert.deepEqual(await readBook(page), twoPlans(), 'Opening the chooser makes no saved change');
    await submitChooser(page, 1);
    const saved = await readBook(page);
    assert.equal(saved.index, 1);
    assert.equal(saved.plans[0].goals.length, 0);
    assert.equal(saved.plans[1].goals.length, 1);
    assert.deepEqual(saved.plans[1].goals[0].route, [['CORE 101', '']]);
    assert.equal(await page.locator('#catalogView').isVisible(), true);
    assert.equal(await page.locator('#addGoal').evaluate(e => document.activeElement === e), true);
    await page.locator('#viewPlan').click();
    assert.equal(await page.locator('#plans').inputValue(), '1');
    assert.match(await page.locator('#planGoals').textContent(), /CORE 101/);
    await page.reload();
    assert.deepEqual(await readBook(page), saved, 'Destination and plan survive reload');
    await openChooser(page);
    assert.equal(await page.locator('#addPlanTarget').inputValue(), '1');
  });
});

test('Cancel, Escape, and keyboard focus containment leave plans untouched', async () => {
  await withPage({ book: twoPlans() }, async page => {
    await openChooser(page);
    await page.locator('#addPlanTarget').selectOption('1');
    await page.locator('#cancelAddPlan').click();
    assert.deepEqual(await readBook(page), twoPlans());
    await openChooser(page);
    assert.equal(await page.locator('#addPlanTarget').inputValue(), '0', 'Cancelled destination is discarded');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'cancelAddPlan');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('#addPlanForm button[type=submit]').evaluate(e => document.activeElement === e), true);
    assert.equal(await page.locator('#addPlanDialog').evaluate(e => e.matches(':modal')), true);
    await page.locator('#planTab').evaluate(e => e.focus());
    assert.equal(await page.evaluate(() => document.activeElement.closest('dialog')?.id), 'addPlanDialog', 'Background controls cannot take focus');
    await page.keyboard.press('Escape');
    await page.locator('#addPlanDialog').waitFor({ state: 'hidden' });
    assert.deepEqual(await readBook(page), twoPlans());
    assert.equal(await page.locator('#addGoal').evaluate(e => document.activeElement === e), true);
  });
});

test('keyboard selection and submit add to the chosen plan', async () => {
  await withPage({ book: twoPlans() }, async page => {
    await page.locator('#addGoal').focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.locator('#addPlanDialog').waitFor({ state: 'hidden' });
    assert.equal((await readBook(page)).plans[1].goals.length, 1);
  });
});

test('overlap, reorder, removal, and full versus batched clipboard output stay consistent', async () => {
  await withPage({ book: twoPlans() }, async page => {
    await openChooser(page);
    await submitChooser(page, 1);
    await course(page, 'CORE-102');
    await openChooser(page);
    await submitChooser(page, 1);
    await page.locator('#viewPlan').click();
    const queue = await page.locator('#planQueue').textContent();
    assert.equal(queue.split('\n').length, 163);
    assert.match(await page.locator('#planTotals').textContent(), /64 repeated levels removed/);
    assert.match(await page.locator('#planTotals').textContent(), /973,804/);
    await page.locator('#planCopy').click();
    assert.equal(await page.evaluate(() => window.testClipboard), queue);
    const batches = [];
    for (const button of await page.locator('#planBatches button').all()) {
      await button.click();
      batches.push(await page.evaluate(() => window.testClipboard));
    }
    assert.deepEqual(batches.map(text => text.split('\n').length), [150, 13]);
    assert.equal(batches.join('\n'), queue);
    await page.getByRole('button', { name: 'Move up CORE 102', exact: true }).click();
    assert.equal((await readBook(page)).plans[1].goals[0].route.at(-1)[0], 'CORE 102');
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Remove CORE 101', exact: true }).click();
    assert.equal(await page.locator('#planQueue').textContent(), queue);
    assert.equal((await readBook(page)).plans[0].goals.length, 0);
  });
});

test('mastery updates and duplicates are checked within the destination plan', async () => {
  await withPage({ book: twoPlans() }, async page => {
    await course(page, 'SOE-201');
    await page.locator('#mastery').evaluate(e => { e.open = true; });
    await page.locator('#mRows input[type=checkbox]').first().check();
    const mastery = (await page.locator('#mPreview').textContent()).split('\n').filter(Boolean);
    assert.ok(mastery.length);
    await openChooser(page);
    await submitChooser(page, 0);
    await openChooser(page);
    await submitChooser(page, 1);
    assert.deepEqual((await readBook(page)).plans.map(p => p.goals[0].mastery), [mastery, mastery]);
    await page.locator('#mClear').click();
    await openChooser(page);
    page.once('dialog', dialog => dialog.dismiss());
    await page.locator('#addPlanForm button[type=submit]').click();
    assert.equal(await page.locator('#addPlanDialog').isVisible(), true);
    assert.deepEqual((await readBook(page)).plans[1].goals[0].mastery, mastery);
    page.once('dialog', dialog => dialog.accept());
    await submitChooser(page, 1);
    assert.deepEqual((await readBook(page)).plans[0].goals[0].mastery, mastery);
    assert.deepEqual((await readBook(page)).plans[1].goals[0].mastery, []);
    await openChooser(page);
    await submitChooser(page, 1);
    assert.equal((await readBook(page)).plans[1].goals.length, 1);
    assert.match(await page.locator('#toast').textContent(), /Already in Industry/);
  });
});

test('new, renamed, and imported plans appear in the chooser; JSON round trips and invalid imports preserve data', async () => {
  await withPage({}, async page => {
    await page.locator('#addGoal').click();
    await page.locator('#planTab').click();
    await newPlan(page, 'Mining');
    page.once('dialog', dialog => dialog.accept('Industry'));
    await page.locator('#renamePlan').click();
    await page.locator('#browsePlan').click();
    await openChooser(page);
    assert.deepEqual(await page.locator('#addPlanTarget option').allTextContents(), ['My first plan', 'Industry']);
    await submitChooser(page, 1);
    await page.locator('#viewPlan').click();
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#exportPlan').click();
    const download = await downloadPromise;
    const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
    assert.equal(exported.format, 'eve-plan-1');
    assert.deepEqual(exported.plan, (await readBook(page)).plans[1]);
    await page.locator('#planFile').setInputFiles({ name: 'round-trip.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(exported)) });
    await page.waitForFunction(() => document.querySelector('#planStatus').textContent.includes('Imported Industry (2)'));
    const saved = await readBook(page);
    assert.equal(saved.plans.length, 3);
    assert.deepEqual(saved.plans[2].goals, exported.plan.goals);
    await page.locator('#planFile').setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"eve-plan-1","plan":{"name":"Invalid","goals":[{}]}}') });
    await page.waitForFunction(() => document.querySelector('#planStatus').textContent.includes('Import failed'));
    assert.deepEqual(await readBook(page), saved);
    await page.locator('#browsePlan').click();
    await openChooser(page);
    assert.deepEqual(await page.locator('#addPlanTarget option').allTextContents(), ['My first plan', 'Industry', 'Industry (2)']);
  });
});

test('search, filters, specialization, activity paths, legacy links, and both course queue scopes remain usable', async () => {
  await withPage({ book: twoPlans() }, async page => {
    await page.locator('#search').fill('Ishtar');
    await page.waitForFunction(() => document.querySelector('#code').textContent.startsWith('Combat 410'));
    assert.match(await page.locator('#hull').inputValue(), /Gallente Drones/);
    await openChooser(page);
    await submitChooser(page, 1);
    const goal = (await readBook(page)).plans[1].goals[0];
    assert.deepEqual(goal.route.at(-1), ['Combat 410', 'Gallente Drones']);
    await page.locator('#hull').selectOption('Amarr Lasers');
    assert.deepEqual((await readBook(page)).plans[1].goals[0], goal, 'Browsing a faction does not change the saved route');
    await page.locator('#search').fill('');
    await page.getByRole('button', { name: 'Explorer', exact: true }).click();
    assert.equal(await page.locator('#tabs button.active').textContent(), 'Explorer');
    await page.locator('#paths').selectOption('Abyssal Deadspace');
    assert.equal(await page.locator('#activityPanel').isVisible(), true);
    await course(page, 'SOE-201-Combat');
    await openChooser(page);
    await submitChooser(page, 1);
    const combat = (await readBook(page)).plans[1].goals.at(-1);
    assert.deepEqual(combat.route.map(ref => ref[0]), ['SOE 101', 'SOE 201']);
    assert.ok(combat.route.every(ref => /Combat/.test(ref[1])));
    await course(page, 'CORE-102');
    await page.locator('#mode').selectOption('one');
    const only = await page.locator('#queue').textContent();
    await page.locator('#mode').selectOption('all');
    const all = await page.locator('#queue').textContent();
    assert.ok(all.split('\n').length > only.split('\n').length);
    await page.locator('#copyQ').click();
    assert.equal(await page.evaluate(() => window.testClipboard), all);
  });
});

test('all four Mining 302 resource selections and their mastery reach only the chosen plan', async () => {
  await withPage({ book: twoPlans() }, async page => {
    await course(page, 'Mining-302');
    for (const focus of ['Asteroid crystals', 'Ice harvesting', 'Moon ore crystals', 'Mercoxit']) {
      await page.locator('#focus').selectOption(focus);
      await page.locator('#mastery').evaluate(e => { e.open = true; });
      await page.locator('#mAll').click();
      const mastery = (await page.locator('#mPreview').textContent()).split('\n').filter(Boolean);
      await openChooser(page);
      await submitChooser(page, 1);
      const saved = await readBook(page);
      assert.equal(saved.plans[0].goals.length, 0);
      assert.equal(saved.plans[1].goals.at(-1).focus, focus);
      assert.deepEqual(saved.plans[1].goals.at(-1).mastery, mastery);
    }
    await page.reload();
    assert.equal((await readBook(page)).plans[1].goals.length, 4);
  });
});

test('offline file loading supports multiple plans and the chooser', async () => {
  await withPage({ offline: true }, async page => {
    await page.locator('#planTab').click();
    await newPlan(page, 'Offline fleet');
    await page.locator('#browsePlan').click();
    await openChooser(page);
    await submitChooser(page, 1);
    await page.reload();
    assert.equal((await readBook(page)).plans[1].goals.length, 1);
  });
});

test('unavailable storage keeps a visible warning and an export option after adding', async () => {
  await withPage({ blockedStorage: true }, async page => {
    await page.locator('#planTab').click();
    await newPlan(page, 'Temporary fleet');
    await page.locator('#browsePlan').click();
    await openChooser(page);
    await submitChooser(page, 1);
    assert.match(await page.locator('#toast').textContent(), /Changes are temporary/);
    await page.locator('#viewPlan').click();
    assert.match(await page.locator('#planStatus').textContent(), /Changes are temporary/);
    assert.match(await page.locator('#planGoals').textContent(), /CORE 101/);
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#exportPlan').click();
    const download = await downloadPromise;
    const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
    assert.equal(exported.plan.goals.length, 1);
  });
});

for (const width of [1440, 360]) {
  test(`chooser fits at ${width}px with a long plan name`, async () => {
    const book = twoPlans();
    book.plans[1].name = 'Industry and exploration training '.repeat(2).slice(0, 70);
    await withPage({ book, viewport: { width, height: 900 } }, async page => {
      await openChooser(page);
      await page.locator('#addPlanTarget').selectOption('1');
      const bounds = await page.locator('#addPlanDialog').boundingBox();
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width);
      assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= 900);
      assert.equal(await page.locator('#addPlanDialog').evaluate(e => e.scrollWidth <= e.clientWidth), true);
      assert.equal(await page.locator('#addPlanDialog').getAttribute('aria-labelledby'), 'addPlanTitle');
      await mkdir(path.join(root, 'test-results'), { recursive: true });
      await page.screenshot({ path: path.join(root, 'test-results', `plan-chooser-${width}.png`) });
      await submitChooser(page, 1);
      assert.equal((await readBook(page)).plans[1].goals.length, 1);
    });
  });
}
