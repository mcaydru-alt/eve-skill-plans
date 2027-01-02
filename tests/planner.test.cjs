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
  const { book, offline, blockedStorage, hash = 'CORE-101', ...contextOptions } = options;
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
    const url = offline ? pathToFileURL(path.join(root, 'index.html')).href : base;
    await page.goto(url + (hash ? '#' + hash : ''));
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

const readBook = page => page.evaluate(key => {
  const saved = JSON.parse(localStorage.getItem('eve.personalPlans.v2') || localStorage.getItem(key));
  return saved && { index: saved.index, plans: saved.plans.map(({ name, goals }) => ({ name, goals })) };
}, storageKey);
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
    await page.locator('#browsePlan').click();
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

const expectView = (page, view) => page.waitForFunction(view => document.body.dataset.view === view, view);

test('root opens Home without selecting a course or writing saved data', async () => {
  await withPage({ hash: '' }, async page => {
    await expectView(page, 'home');
    assert.equal(new URL(page.url()).hash, '');
    assert.equal(await page.locator('#homeTab').getAttribute('aria-current'), 'page');
    assert.equal(await page.locator('#catalogView').isVisible(), false);
    assert.equal(await page.locator('#planner').isVisible(), false);
    assert.equal(await page.locator('#search').isVisible(), false);
    assert.equal(await page.locator('#homeSearch').isVisible(), true);
    assert.equal(await page.locator('#homeView .homeCard').count(), 4);
    assert.equal(await page.locator('#homeCareers, #homeActivities, #homeHelp').count(), 0);
    assert.equal(await page.locator('#homePlanChoice').isVisible(), false);
    assert.equal(await page.locator('#homePlanOpen').textContent(), 'Create your first plan');
    assert.equal(await readBook(page), null);
    await page.reload();
    assert.equal(new URL(page.url()).hash, '');
    assert.equal(await page.locator('#homeView').isVisible(), true);
    assert.equal(await readBook(page), null);
  });
});

test('Home search supports keyboard submission, ship specialization, empty results, and empty searches', async () => {
  await withPage({ hash: '' }, async page => {
    await page.locator('#homeSearch').fill('Ishtar');
    await page.locator('#homeSearch').press('Enter');
    await expectView(page, 'catalog');
    assert.equal(new URL(page.url()).hash, '#catalog');
    assert.match(await page.locator('#code').textContent(), /^Combat 410/);
    assert.equal(await page.locator('#hull').inputValue(), 'Gallente Drones');
    assert.equal(await page.locator('#search').inputValue(), 'Ishtar');
    await page.locator('#homeTab').click();
    await page.locator('#homeSearch').fill('a course that does not exist 123456');
    await page.locator('#homeSearchForm button').click();
    await page.locator('#empty').waitFor({ state: 'visible' });
    assert.equal(new URL(page.url()).hash, '#catalog');
    await course(page, 'Combat-410');
    await page.locator('#card').waitFor({ state: 'visible' });
    assert.match(await page.locator('#code').textContent(), /^Combat 410/);
    await page.locator('#homeTab').click();
    await page.locator('#homeSearch').fill('');
    await page.locator('#homeSearchForm button').click();
    await expectView(page, 'catalog');
    assert.equal(await page.locator('#list button').count(), 292);
    assert.match(await page.locator('#code').textContent(), /^CORE 101/);
  });
});

test('Home, catalog, planner, Back, Forward, and reload follow their URL views', async () => {
  await withPage({ hash: '' }, async page => {
    await page.getByRole('link', { name: 'Start with CORE 101', exact: true }).click();
    await expectView(page, 'catalog');
    assert.equal(new URL(page.url()).hash, '#CORE-101');
    await page.locator('#planTab').click();
    await expectView(page, 'plans');
    assert.equal(new URL(page.url()).hash, '#plans');
    await page.reload();
    await expectView(page, 'plans');
    await page.goBack();
    await expectView(page, 'catalog');
    assert.equal(new URL(page.url()).hash, '#CORE-101');
    await page.goBack();
    await expectView(page, 'home');
    assert.equal(new URL(page.url()).hash, '');
    await page.goForward();
    await expectView(page, 'catalog');
    await page.locator('#homeTab').click();
    await expectView(page, 'home');
    assert.equal(new URL(page.url()).hash, '');
    await page.goBack();
    await expectView(page, 'catalog');
    await page.locator('#catalogTab').click();
    await page.waitForURL('**/#catalog');
    await page.reload();
    await expectView(page, 'catalog');
    assert.equal(new URL(page.url()).hash, '#catalog');
    await page.locator('#homeTab').click();
    await page.locator('#homePlanOpen').click();
    await expectView(page, 'plans');
    await page.locator('#browsePlan').click();
    await expectView(page, 'catalog');
    assert.equal(await page.locator('#card').isVisible(), true);
  });
});

test('Use Offline opens a keyboard-accessible guide from every view without changing courses or saved plans', async () => {
  await withPage({ hash: 'SOE-201-Combat', book: twoPlans() }, async page => {
    const originalUrl = page.url();
    const originalQueue = await page.locator('#queue').textContent();
    await page.locator('#useOffline').focus();
    await page.locator('#useOffline').press('Enter');
    await page.locator('#offlineDialog').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#offlineDialog').evaluate(e => e.matches(':modal')), true);
    assert.equal(await page.locator('#offlineDialog').getAttribute('aria-labelledby'), 'offlineTitle');
    const releaseLink = page.locator('#offlineReleaseLink');
    assert.equal(await releaseLink.getAttribute('href'), 'https://github.com/mcaydru-alt/eve-skill-plans/releases/latest');
    assert.equal(await releaseLink.getAttribute('target'), '_blank');
    assert.match(await releaseLink.getAttribute('rel'), /noopener/);
    assert.equal(await releaseLink.evaluate(e => e === document.activeElement), true);
    await page.locator('#homeTab').focus();
    assert.equal(await page.evaluate(() => document.activeElement.closest('dialog')?.id), 'offlineDialog', 'Background controls cannot take modal focus');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('#closeOffline').evaluate(e => e === document.activeElement), true);
    await page.keyboard.press('Shift+Tab');
    assert.equal(await releaseLink.evaluate(e => e === document.activeElement), true);
    await page.keyboard.press('Escape');
    await page.locator('#offlineDialog').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#useOffline').evaluate(e => e === document.activeElement), true);
    assert.equal(page.url(), originalUrl);
    assert.equal(await page.locator('#queue').textContent(), originalQueue);
    assert.deepEqual(await readBook(page), twoPlans());
    for (const [tab, view] of [['homeTab', 'home'], ['catalogTab', 'catalog'], ['doctrineTab', 'doctrines'], ['planTab', 'plans']]) {
      await page.locator('#' + tab).click();
      await expectView(page, view);
      const url = page.url();
      await page.locator('#useOffline').click();
      await page.locator('#offlineDialog').waitFor({ state: 'visible' });
      await page.locator('#closeOffline').click();
      await page.locator('#offlineDialog').waitFor({ state: 'hidden' });
      await expectView(page, view);
      assert.equal(page.url(), url);
      assert.equal(await page.locator('#useOffline').evaluate(e => e === document.activeElement), true);
      assert.deepEqual(await readBook(page), twoPlans());
    }
  });
  await withPage({ hash: '', offline: true }, async page => {
    await page.locator('#useOffline').click();
    await page.locator('#offlineDialog').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#offlineReleaseLink').isVisible(), true);
    await page.locator('#closeOffline').click();
    await page.locator('#offlineDialog').waitFor({ state: 'hidden' });
    assert.equal(await readBook(page), null, 'Reading the offline guide does not create a plan');
    await expectView(page, 'home');
  });
});

test('Doctrine Fits is a heading-and-explanation placeholder with working navigation and no saved-data changes', async () => {
  await withPage({ hash: '', book: twoPlans() }, async page => {
    assert.deepEqual(await page.locator('#planNav > button').evaluateAll(buttons => buttons.map(b => b.id)), ['homeTab', 'catalogTab', 'doctrineTab', 'planTab']);
    await page.locator('#doctrineTab').focus();
    await page.locator('#doctrineTab').press('Enter');
    await expectView(page, 'doctrines');
    assert.equal(new URL(page.url()).hash, '#doctrines');
    assert.equal(await page.locator('#doctrineTab').getAttribute('aria-current'), 'page');
    assert.equal(await page.locator('#doctrineHeading').textContent(), 'Doctrine Fits');
    assert.equal(await page.locator('#doctrineView > p').textContent(), 'Corporation doctrine fits and their training requirements are planned for a future update. This section will help pilots find a doctrine, review its fits, and build the required training queue.');
    assert.equal(await page.locator('#doctrineView > *').count(), 2);
    assert.equal(await page.locator('#doctrineView button, #doctrineView input, #doctrineView select, #doctrineView a, #doctrineView form').count(), 0);
    for (const id of ['homeView', 'catalogView', 'planner', 'search']) assert.equal(await page.locator('#' + id).isVisible(), false);
    assert.deepEqual(await readBook(page), twoPlans());
    await page.reload();
    await expectView(page, 'doctrines');
    await page.goBack();
    await expectView(page, 'home');
    await page.goForward();
    await expectView(page, 'doctrines');
    await page.locator('#catalogTab').click();
    await expectView(page, 'catalog');
    await course(page, 'SOE-201-Combat');
    const queue = await page.locator('#queue').textContent();
    await page.locator('#doctrineTab').click();
    await expectView(page, 'doctrines');
    await page.goBack();
    await expectView(page, 'catalog');
    assert.equal(new URL(page.url()).hash, '#SOE-201-Combat');
    assert.equal(await page.locator('#queue').textContent(), queue);
    await page.locator('#doctrineTab').click();
    await page.locator('#planTab').click();
    await expectView(page, 'plans');
    await page.locator('#homeTab').click();
    await expectView(page, 'home');
    assert.deepEqual(await readBook(page), twoPlans());
  });
  await withPage({ offline: true, hash: 'doctrines' }, async page => {
    await expectView(page, 'doctrines');
    await page.reload();
    await expectView(page, 'doctrines');
    assert.equal(await page.locator('#doctrineHeading').isVisible(), true);
    assert.equal(await readBook(page), null);
    await page.locator('#homeTab').click();
    await expectView(page, 'home');
  });
});

test('every current course and SOE role link opens the correct catalog course', async () => {
  await withPage({ hash: '' }, async page => {
    const links = await page.evaluate(() => data.flatMap(x => Object.values(x.specializations || { default: x }).map(v => ({
      id: x.id, hash: courseHash({ ...x, ...v }), combat: x.specializations ? !!v.combatSOE : null
    }))));
    assert.equal(links.length, 297);
    for (const [i, link] of links.entries()) {
      await page.evaluate(hash => { location.hash = hash; }, link.hash);
      await page.waitForFunction(link => document.body.dataset.view === 'catalog' &&
        document.querySelector('#code').textContent.startsWith(link.id) &&
        (link.combat === null || !!selected.combatSOE === link.combat), link);
      assert.equal(new URL(page.url()).hash, '#' + link.hash);
      if (i % 50 === 0) {
        await page.reload();
        await expectView(page, 'catalog');
        assert.match(await page.locator('#code').textContent(), new RegExp('^' + link.id));
      }
    }
  });
});

test('all seven legacy links still open their expected SOE course and role directly', async () => {
  await withPage({ hash: '' }, async page => {
    for (const [alias, id, combat] of [
      ['SOE-102', 'SOE 101', true], ['SOE-202', 'SOE 201', true],
      ['SOE-303', 'SOE 301', true], ['SOE-304', 'SOE 302', true],
      ['SOE-330', 'SOE 320', true], ['Exploration-220', 'SOE 101', false],
      ['Exploration-320', 'SOE 201', false]
    ]) {
      await page.goto(base + '#' + alias);
      await expectView(page, 'catalog');
      assert.match(await page.locator('#code').textContent(), new RegExp('^' + id));
      assert.equal(await page.evaluate(() => !!selected.combatSOE), combat);
      assert.equal(new URL(page.url()).hash, '#' + id.replace(/ /g, '-') + (combat ? '-Combat' : ''));
    }
  });
});

test('catalog career buttons remain above the separate activity group and clear selected activities', async () => {
  await withPage({ hash: '', book: twoPlans() }, async page => {
    await page.locator('#homeBrowse').click();
    await expectView(page, 'catalog');
    const careers = await page.locator('#tabs').boundingBox();
    const activities = await page.locator('#catalogActivities').boundingBox();
    assert.ok(activities.y >= careers.y + careers.height + 12, 'Activity group is separated below careers');
    assert.equal(await page.locator('#catalogActivities').getAttribute('aria-labelledby'), 'activityChoicesTitle');
    for (const group of ['CORE', 'Enforcer', 'Soldier of Fortune', 'Industrialist', 'Explorer', 'Ships', 'Support']) {
      await page.locator('#activityLinks').getByRole('button', { name: 'Abyssal Deadspace', exact: true }).click();
      await page.locator('#tabs').getByRole('button', { name: group, exact: true }).click();
      await expectView(page, 'catalog');
      assert.equal(await page.locator('#tabs button.active').textContent(), group);
      assert.ok(await page.locator('#list button').count());
      assert.equal(await page.locator('#activityLinks button').count(), 10);
      assert.equal(await page.locator('#activityLinks button[aria-pressed=true]').count(), 0);
      assert.equal(await page.locator('#activityPanel').isVisible(), false);
    }
    assert.deepEqual(await readBook(page), twoPlans());
  });
});

test('Soldier of Fortune starts with Combat, keeps specialist SOE roles, and preserves exact ship search and saved plans', async () => {
  await withPage({ hash: 'catalog', book: twoPlans() }, async page => {
    await page.locator('#tabs').getByRole('button', { name: 'Soldier of Fortune', exact: true }).click();
    const ids = await page.locator('#list button').evaluateAll(buttons => buttons.map(b => b.value));
    const combat = ['Combat 101', 'Combat 102', 'Combat 201', 'Combat 210', 'Combat 301', 'Combat 302', 'Combat 303', 'Combat 310', 'Combat 401', 'Combat 402', 'Combat 403', 'Combat 410', 'Combat 420'];
    assert.equal(ids.length, 185);
    assert.deepEqual(ids.slice(0, combat.length), combat);
    assert.ok(ids.indexOf('Tackle 101') > ids.indexOf('Combat 420'));
    assert.ok(ids.indexOf('EWAR 101') > ids.indexOf('Tackle 101'));
    assert.ok(ids.indexOf('Logistics 101') > ids.indexOf('EWAR 101'));
    assert.ok(ids.indexOf('SOE 101') > ids.indexOf('Logistics 101'));
    assert.deepEqual(await page.locator('#mobile option').evaluateAll(options => options.map(o => o.value)), ids);
    assert.match(await page.locator('#code').textContent(), /^Combat 101/);
    assert.equal(new URL(page.url()).hash, '#Combat-101');
    await page.setViewportSize({ width: 360, height: 900 });
    await page.locator('#mobile').selectOption('Combat 201');
    assert.match(await page.locator('#code').textContent(), /^Combat 201/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.locator('#area').selectOption('Sisters of EVE');
    assert.equal(await page.locator('#list button').count(), 8);
    assert.match(await page.locator('#code').textContent(), /^SOE 101 \/ Combat/);
    await page.locator('#list button[value="SOE 301"]').click();
    assert.equal(await page.locator('#hull').inputValue(), 'Combat Support');
    await page.locator('#list button[value="SOE 310"]').click();
    assert.match(await page.locator('#code').textContent(), /^SOE 310 \/ Expedition Support/);
    assert.match(await page.locator('#desc').textContent(), /SOE 301 \(Exploration\)/);
    await page.locator('#area').selectOption('All');
    await page.locator('#search').fill('Astero');
    assert.match(await page.locator('#code').textContent(), /^SOE 101 \/ Combat/);
    await page.locator('#search').fill('Nestor');
    assert.match(await page.locator('#code').textContent(), /^SOE 302 \/ Combat/);
    await page.locator('#search').fill('Ishtar');
    assert.match(await page.locator('#code').textContent(), /^Combat 410/);
    assert.equal(await page.locator('#hull').inputValue(), 'Gallente Drones');
    await page.locator('#search').fill('');
    assert.deepEqual(await page.locator('#list button').evaluateAll(buttons => buttons.map(b => b.value)), ids);
    await course(page, 'SOE-201-Combat');
    assert.match(await page.locator('#code').textContent(), /^SOE 201 \/ Combat/);
    await page.reload();
    assert.match(await page.locator('#code').textContent(), /^SOE 201 \/ Combat/);
    assert.deepEqual(await readBook(page), twoPlans());
  });
});

test('Home activity entry opens the catalog and all ten activity buttons select their existing paths', async () => {
  await withPage({ hash: '', book: twoPlans() }, async page => {
    await page.getByRole('link', { name: 'Explore activity paths', exact: true }).click();
    await expectView(page, 'catalog');
    assert.equal(await page.locator('#homeView').isVisible(), false);
    assert.equal(await page.locator('#catalogActivities').isVisible(), true);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'activityChoicesTitle');
    assert.equal(new URL(page.url()).hash, '#activities');
    await page.reload();
    await expectView(page, 'catalog');
    assert.equal(new URL(page.url()).hash, '#activities');
    await page.goBack();
    await expectView(page, 'home');
    await page.goForward();
    await expectView(page, 'catalog');
    const names = await page.locator('#activityLinks button').allTextContents();
    assert.equal(names.length, 10);
    for (const name of names) {
      await page.locator('#activityLinks').getByRole('button', { name, exact: true }).click();
      await expectView(page, 'catalog');
      assert.equal(await page.locator('#paths').inputValue(), name);
      assert.equal(await page.locator('#activityPanel').isVisible(), true);
      assert.ok(await page.locator('#pathSteps button').count());
      assert.equal(await page.locator('#activityLinks button[aria-pressed=true]').count(), 1);
      assert.equal(await page.locator('#activityLinks').getByRole('button', { name, exact: true }).getAttribute('aria-pressed'), 'true');
      await page.locator('#homeTab').click();
      await expectView(page, 'home');
      await page.getByRole('link', { name: 'Explore activity paths', exact: true }).click();
      await expectView(page, 'catalog');
    }
    assert.deepEqual(await readBook(page), twoPlans());
  });
});

test('Activity paths collapses by mouse and keyboard, preserves the selected path, and opens from Home', async () => {
  await withPage({ book: twoPlans() }, async page => {
    const chooser = page.locator('#catalogActivities');
    const toggle = page.locator('#activityChoicesTitle');
    const hint = page.locator('#activityChoicesHint');
    assert.equal(await chooser.evaluate(el => el.open), true, 'Activities start expanded');
    assert.equal(await hint.textContent(), 'Follow a sequence of courses for a specific activity.');
    const names = await page.locator('#activityLinks button').allTextContents();
    assert.equal(names.length, 10);
    await page.locator('#activityLinks').getByRole('button', { name: 'Abyssal Deadspace', exact: true }).click();
    const queue = await page.locator('#pathQueue').textContent();
    const saved = await readBook(page);
    const expanded = await chooser.boundingBox();
    await toggle.click();
    assert.equal(await chooser.evaluate(el => el.open), false);
    assert.equal(await hint.isVisible(), true, 'Subtitle stays visible when collapsed');
    assert.equal(await page.locator('#activityLinks').isVisible(), false);
    assert.ok((await chooser.boundingBox()).height < expanded.height);
    assert.equal(await page.locator('#paths').inputValue(), 'Abyssal Deadspace');
    assert.equal(await page.locator('#activityPanel').isVisible(), true);
    assert.equal(await page.locator('#pathQueue').textContent(), queue);
    assert.deepEqual(await readBook(page), saved);
    await toggle.press('Enter');
    assert.equal(await chooser.evaluate(el => el.open), true);
    assert.deepEqual(await page.locator('#activityLinks button').allTextContents(), names);
    await toggle.press('Space');
    assert.equal(await chooser.evaluate(el => el.open), false);
    await page.locator('#homeTab').click();
    await page.getByRole('link', { name: 'Explore activity paths', exact: true }).click();
    await expectView(page, 'catalog');
    assert.equal(await chooser.evaluate(el => el.open), true, 'Home opens the activity choices');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'activityChoicesTitle');
    assert.equal(await page.locator('#pathQueue').textContent(), queue);
    assert.deepEqual(await readBook(page), saved);
    await toggle.click();
    await page.reload();
    await expectView(page, 'catalog');
    assert.equal(await chooser.evaluate(el => el.open), true, 'The activity URL opens expanded after reload');
  });
});

test('Home saved-plan selection opens only the chosen plan and follows edits made in the planner', async () => {
  const book = twoPlans();
  book.plans[0].goals.push({ route: [['CORE 101', '']], focus: '', mastery: [] });
  await withPage({ hash: '', book }, async page => {
    assert.equal(await page.locator('#homePlanChoice').isVisible(), true);
    assert.match(await page.locator('#homePlanSummary').textContent(), /1 goal in this plan/);
    await page.locator('#homePlanSelect').selectOption('1');
    assert.match(await page.locator('#homePlanSummary').textContent(), /No goals added yet/);
    assert.deepEqual(await readBook(page), book, 'Choosing a destination does not save until Open plan');
    await page.locator('#homePlanOpen').click();
    await expectView(page, 'plans');
    assert.equal(await page.locator('#plans').inputValue(), '1');
    assert.deepEqual((await readBook(page)).plans, book.plans);
    page.once('dialog', dialog => dialog.accept('Industry and exploration'));
    await page.locator('#renamePlan').click();
    await page.locator('#homeTab').click();
    assert.equal(await page.locator('#homePlanSelect').inputValue(), '1');
    assert.deepEqual(await page.locator('#homePlanSelect option').allTextContents(), ['Fleet', 'Industry and exploration']);
    await page.getByRole('link', { name: 'Start with CORE 101', exact: true }).click();
    await openChooser(page);
    await submitChooser(page, 1);
    await page.locator('#homeTab').click();
    assert.match(await page.locator('#homePlanSummary').textContent(), /1 goal in this plan/);
    await page.reload();
    await expectView(page, 'home');
    assert.equal(await page.locator('#homePlanSelect').inputValue(), '1');
    assert.equal((await readBook(page)).plans[0].goals.length, 1);
  });
});

test('unknown links show a useful Home message and normal navigation clears it', async () => {
  await withPage({ hash: 'unknown-course' }, async page => {
    await expectView(page, 'home');
    assert.equal(await page.locator('#homeLinkNotice').isVisible(), true);
    await page.locator('#homeTab').click();
    assert.equal(new URL(page.url()).hash, '');
    assert.equal(await page.locator('#homeLinkNotice').isVisible(), false);
    await page.locator('#homeBrowse').click();
    await expectView(page, 'catalog');
    assert.equal(await page.locator('#list button').count(), 292);
  });
});

test('Home shows unavailable storage and protects an invalid existing save', async () => {
  await withPage({ hash: '', blockedStorage: true }, async page => {
    assert.match(await page.locator('#homeStorageNotice').textContent(), /Changes are temporary/);
    assert.equal(await page.locator('#homeStorageNotice').isVisible(), true);
    await page.locator('#homePlanOpen').click();
    await expectView(page, 'plans');
    assert.equal(await page.locator('#exportPlan').isVisible(), true);
    await page.locator('#homeTab').click();
    assert.equal(await page.locator('#homeStorageNotice').isVisible(), true);
  });
  const invalid = { index: 0, plans: [{ name: 'Existing data', goals: [{}] }] };
  await withPage({ hash: '', book: invalid }, async page => {
    assert.equal(await page.locator('#homeStorageNotice').isVisible(), true);
    await page.locator('#homePlanOpen').click();
    await expectView(page, 'plans');
    assert.deepEqual(await readBook(page), invalid);
  });
});

test('offline Home, search, course deep links, and saved plans work from the extracted file', async () => {
  await withPage({ hash: '', offline: true, book: twoPlans() }, async page => {
    await expectView(page, 'home');
    assert.equal(new URL(page.url()).hash, '');
    await page.locator('#homeSearch').fill('Ishtar');
    await page.locator('#homeSearch').press('Enter');
    await expectView(page, 'catalog');
    assert.match(await page.locator('#code').textContent(), /^Combat 410/);
    await course(page, 'SOE-201-Combat');
    await page.reload();
    await expectView(page, 'catalog');
    assert.equal(await page.evaluate(() => !!selected.combatSOE), true);
    await page.locator('#homeTab').click();
    await page.locator('#homePlanSelect').selectOption('1');
    await page.locator('#homePlanOpen').click();
    await expectView(page, 'plans');
    await page.reload();
    await expectView(page, 'plans');
    assert.equal((await readBook(page)).index, 1);
  });
});

for (const width of [1440, 760, 360]) {
  test(`Home and its entry points fit at ${width}px`, async () => {
    await withPage({ hash: '', viewport: { width, height: 1000 } }, async page => {
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      for (const selector of ['#homeSearch', '#homeSearchForm button', '.homeCard']) {
        for (const item of await page.locator(selector).all()) {
          const box = await item.boundingBox();
          assert.ok(box.x >= 0 && box.x + box.width <= width, selector + ' fits the viewport');
        }
      }
      await mkdir(path.join(root, 'test-results'), { recursive: true });
      await page.screenshot({ path: path.join(root, 'test-results', `home-${width}.png`), fullPage: true });
      for (const control of await page.locator('.feedback > *').all()) {
        const box = await control.boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= width, 'Feedback and offline controls fit');
      }
      await page.locator('#useOffline').click();
      const guide = await page.locator('#offlineDialog').boundingBox();
      assert.ok(guide.x >= 0 && guide.x + guide.width <= width, 'Offline guide fits horizontally');
      assert.ok(guide.y >= 0 && guide.y + guide.height <= 1000, 'Offline guide fits vertically');
      assert.equal(await page.locator('#offlineDialog').evaluate(e => e.scrollWidth <= e.clientWidth), true);
      await page.screenshot({ path: path.join(root, 'test-results', `use-offline-${width}.png`) });
      await page.locator('#closeOffline').scrollIntoViewIfNeeded();
      await page.locator('#closeOffline').click();
      await page.locator('#offlineDialog').waitFor({ state: 'hidden' });
      assert.equal(await readBook(page), null);
      const book = twoPlans();
      book.plans[1].name = 'Long plan name '.repeat(5).slice(0, 70);
      book.index = 1;
      await page.evaluate(({ key, book }) => localStorage.setItem(key, JSON.stringify(book)), { key: storageKey, book });
      await page.reload();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'Long plan names fit');
      assert.equal(await page.locator('#homePlanChoice').isVisible(), true);
      await page.screenshot({ path: path.join(root, 'test-results', `home-saved-plans-${width}.png`), fullPage: true });
      await page.locator('#homeSearch').fill('Ishtar');
      await page.locator('#homeSearchForm button').click();
      await expectView(page, 'catalog');
      await page.locator('#addGoal').click();
      await page.locator('#addPlanDialog').waitFor({ state: 'visible' });
      await submitChooser(page, 1);
      assert.equal((await readBook(page)).plans[0].goals.length, 0);
      assert.deepEqual((await readBook(page)).plans[1].goals[0].route.at(-1), ['Combat 410', 'Gallente Drones']);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'Catalog activity buttons fit');
      const careers = await page.locator('#tabs').boundingBox();
      const activities = await page.locator('#catalogActivities').boundingBox();
      assert.ok(activities.y >= careers.y + careers.height + 12, 'Activities are separated below careers');
      for (const item of await page.locator('#activityLinks button').all()) {
        const box = await item.boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= width, 'Activity button fits the viewport');
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: path.join(root, 'test-results', `catalog-navigation-${width}.png`) });
      const openHeight = (await page.locator('#catalogActivities').boundingBox()).height;
      await page.locator('#activityChoicesTitle').click();
      assert.equal(await page.locator('#activityLinks').isVisible(), false);
      assert.equal(await page.locator('#activityChoicesHint').isVisible(), true);
      assert.ok((await page.locator('#catalogActivities').boundingBox()).height < openHeight);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: path.join(root, 'test-results', `catalog-navigation-collapsed-${width}.png`) });
      await page.locator('#activityChoicesTitle').press('Enter');
      assert.equal(await page.locator('#activityLinks').isVisible(), true);
      await page.locator('#doctrineTab').click();
      await expectView(page, 'doctrines');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      const placeholder = await page.locator('#doctrineView').boundingBox();
      assert.ok(placeholder.x >= 0 && placeholder.x + placeholder.width <= width);
      await page.screenshot({ path: path.join(root, 'test-results', `doctrine-placeholder-${width}.png`), fullPage: true });
    });
  });
}
