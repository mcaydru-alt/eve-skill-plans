import * as oauth from 'oauth4webapi';
import { createRemoteJWKSet, jwtVerify, customFetch as joseFetch } from 'jose';
import catalog from './catalog-skills.json';
import buttonImage from './eve-sso-login.png';
import { installPlannerTracking } from './planner-tracking.js';
import siteConfig from './site-config.json';
import { SCOPES, COMPATIBILITY_DATE, PENDING_KEY, CONFIG_KEY, validateSnapshot, queueStatus, validPending } from './eve-data.mjs';

const ISSUER = 'https://login.eveonline.com';
const AS = Object.freeze({ issuer: ISSUER, authorization_endpoint: ISSUER + '/v2/oauth/authorize', token_endpoint: ISSUER + '/v2/oauth/token' });
const $ = id => document.getElementById(id);
const plannerMode = !!window.catalogPlanner;
const configuredClient = plannerMode && location.origin === siteConfig.origin && location.pathname.startsWith(siteConfig.path) &&
  /^[a-zA-Z0-9_-]{8,128}$/.test(siteConfig.clientId) ? siteConfig.clientId : '';
const callback = plannerMode ? new URL('index.html', location.href).href.split(/[?#]/)[0] : location.origin + location.pathname;
// Consume sensitive URL parameters before the first await or outgoing request.
const responseParams = new URLSearchParams(location.search);
const isCallback = ['code', 'state', 'error', 'access_token'].some(k => responseParams.has(k)) || /(?:^|[&#])access_token=/.test(location.hash);
if (isCallback) {
  history.replaceState(null, '', location.pathname + (plannerMode ? '#plans' : ''));
  if (plannerMode) window.dispatchEvent(new Event('hashchange'));
}
const tracking = plannerMode ? installPlannerTracking(window.catalogPlanner) : null;

let connection = null, snapshot = null, generation = 0, controller = null, expiryTimer = null, retryAt = 0, busy = false;
const names = new Map(Object.entries(catalog.skills).map(([name, id]) => [id, name]));
const secure = location.protocol === 'https:' || (location.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname));
const setStatus = (message, error = false) => { $('status').textContent = message; $('status').classList.toggle('error', error); };
const skillName = id => names.get(id) || 'Skill type ' + id;
const number = v => v.toLocaleString('en-US');
const when = value => new Date(value).toLocaleString();
const cleanPending = () => { try { sessionStorage.removeItem(PENDING_KEY); } catch { /* No pilot data stored here. */ } };
function controls() {
  $('connect').disabled = busy || !secure || !!connection;
  $('clientId').disabled = busy || !!connection;
  $('refresh').disabled = busy || !connection || Date.now() < retryAt;
  $('disconnect').disabled = !busy && !connection && !snapshot;
}
function clearSnapshot() {
  snapshot = null; $('character').hidden = true;
  $('skillRows').replaceChildren(); $('queueRows').replaceChildren(); $('skillSearch').value = '';
  for (const id of ['characterName', 'characterId', 'totalSP', 'unallocatedSP', 'fetched', 'expires', 'mapSummary', 'skillCount', 'queueCount']) $(id).textContent = '';
  tracking?.clear();
}
function stop() {
  generation++; controller?.abort(); controller = null; clearTimeout(expiryTimer);
  connection = null; busy = false; retryAt = 0;
  clearSnapshot(); cleanPending(); controls();
}
function expire() { stop(); setStatus('This connection has expired. Sign in again to read a fresh snapshot.'); }
function begin() {
  controller?.abort(); controller = new AbortController(); busy = true; controls();
  return { id: ++generation, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]) };
}
const current = op => generation === op.id && !op.signal.aborted;
function safeFetch(url, options = {}) {
  const target = new URL(url);
  if (target.origin !== ISSUER && target.origin !== 'https://esi.evetech.net') throw Error('Unexpected endpoint');
  return fetch(target, { ...options, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store' });
}
function cell(row, value, tag = 'td') {
  const node = document.createElement(tag); node.textContent = value; row.append(node); return node;
}
function drawSkills() {
  if (!snapshot) return;
  const search = $('skillSearch').value.trim().toLocaleLowerCase();
  const rows = document.createDocumentFragment();
  const filtered = snapshot.skills.filter(s => skillName(s.skill_id).toLocaleLowerCase().includes(search))
    .sort((a, b) => skillName(a.skill_id).localeCompare(skillName(b.skill_id)));
  for (const s of filtered) {
    const row = document.createElement('tr'); cell(row, skillName(s.skill_id));
    cell(row, s.trained_skill_level); cell(row, s.active_skill_level); cell(row, number(s.skillpoints_in_skill)); rows.append(row);
  }
  $('skillRows').replaceChildren(rows);
  $('skillCount').textContent = `${filtered.length} of ${snapshot.skills.length} returned skills`;
}
function draw() {
  $('characterName').textContent = connection.name;
  $('characterId').textContent = 'Character ID ' + connection.id;
  $('totalSP').textContent = number(snapshot.totalSP) + ' trained SP';
  $('unallocatedSP').textContent = snapshot.unallocatedSP === undefined ? 'Unallocated SP not returned' : number(snapshot.unallocatedSP) + ' unallocated SP';
  $('fetched').textContent = 'Fetched ' + when(snapshot.fetchedAt) + '. ESI may return cached data.';
  $('expires').textContent = 'Connection expires ' + when(connection.expiresAt) + '. Reloading this page also ends the connection.';
  $('mapSummary').textContent = `${snapshot.skills.filter(s => names.has(s.skill_id)).length} returned skills match the catalog’s ${names.size} verified skill names. Other skills show their EVE type ID.`;
  const rows = document.createDocumentFragment();
  for (const q of snapshot.queue) {
    const row = document.createElement('tr'); cell(row, q.queue_position + 1); cell(row, skillName(q.skill_id));
    cell(row, q.finished_level); cell(row, queueStatus(q, snapshot.fetchedAt));
    cell(row, q.finish_date ? when(q.finish_date) : 'Not supplied'); rows.append(row);
  }
  $('queueRows').replaceChildren(rows); $('emptyQueue').hidden = !!snapshot.queue.length;
  $('queueCount').textContent = snapshot.queue.length + ' queued levels';
  $('character').hidden = false; drawSkills();
  tracking?.snapshot({ id: connection.id, name: connection.name }, snapshot);
}
class EsiFailure extends Error {
  constructor(status, wait) { super('ESI request failed'); this.status = status; this.wait = wait; }
}
async function readEsi(path, op) {
  const result = await safeFetch(`https://esi.evetech.net/characters/${connection.id}/${path}`, {
    method: 'GET', signal: op.signal,
    headers: { Authorization: 'Bearer ' + connection.token, Accept: 'application/json',
      'X-Compatibility-Date': COMPATIBILITY_DATE, 'X-User-Agent': 'eve-skill-plans development (github.com/mcaydru-alt/eve-skill-plans)' }
  });
  if (!result.ok) {
    const retry = result.headers.get('Retry-After');
    const seconds = retry && /^\d+$/.test(retry) ? Number(retry) : (Date.parse(retry) - Date.now()) / 1000;
    throw new EsiFailure(result.status, Math.min(3600, Math.max(5, seconds || 60)));
  }
  return result.json();
}
async function load(op) {
  const [skills, queue] = await Promise.all([readEsi('skills', op), readEsi('skillqueue', op)]);
  const result = validateSnapshot(skills, queue);
  if (!current(op)) return;
  if (!connection || Date.now() >= connection.expiresAt) { expire(); return; }
  snapshot = { ...result, fetchedAt: Date.now() }; draw();
  setStatus('Connected · read-only snapshot loaded. Your saved plans have not changed.');
}
function handleFailure(error, op, authenticating) {
  if (generation !== op.id) return;
  controller?.abort();
  if (error instanceof EsiFailure && [401, 403].includes(error.status)) {
    stop(); setStatus('EVE access expired or was refused. Sign in again and approve the two read permissions.', true); return;
  }
  if (authenticating) {
    stop(); setStatus('Could not complete EVE sign-in or validate its response. Check the Client ID, exact callback and two read scopes, then try again.', true); return;
  }
  if (error instanceof EsiFailure && error.status === 429) {
    retryAt = Date.now() + error.wait * 1000;
    setStatus(`EVE is limiting requests. Wait ${Math.ceil(error.wait)} seconds before refreshing. Any displayed snapshot is unchanged.`, true);
    const id = generation; setTimeout(() => { if (id === generation) controls(); }, error.wait * 1000 + 100);
  } else {
    setStatus('Could not read a complete EVE snapshot. Check your connection and try Refresh. Any displayed snapshot is unchanged.', true);
  }
}
async function connect() {
  const clientId = configuredClient || $('clientId').value.trim();
  if (!/^[a-zA-Z0-9_-]{8,128}$/.test(clientId)) { setStatus('Enter the public Client ID from your EVE developer application.', true); $('clientId').focus(); return; }
  stop(); const op = begin();
  try {
    const verifier = oauth.generateRandomCodeVerifier(), state = oauth.generateRandomState();
    const challenge = await oauth.calculatePKCECodeChallenge(verifier);
    if (!current(op)) return;
    // Only the one-time verifier and state survive the redirect. Access tokens never enter storage.
    sessionStorage.setItem(PENDING_KEY, JSON.stringify({ clientId, redirectUri: callback, verifier, state, createdAt: Date.now() }));
    let remembered = true;
    try { localStorage.setItem(CONFIG_KEY, clientId); } catch { remembered = false; }
    const url = new URL(AS.authorization_endpoint);
    url.search = new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: callback,
      scope: SCOPES.join(' '), state, code_challenge: challenge, code_challenge_method: 'S256' }).toString();
    setStatus(remembered ? 'Opening EVE sign-in…' : 'Client ID cannot be remembered. Opening EVE sign-in…');
    location.assign(url.href);
  } catch {
    if (generation !== op.id) return;
    stop(); setStatus('Sign-in needs temporary browser session storage. Allow it for this preview and try again. Your saved plans are unaffected.', true);
  }
}
async function finishSignIn() {
  const op = begin(); setStatus('Validating EVE sign-in…');
  try {
    let pending;
    try { pending = JSON.parse(sessionStorage.getItem(PENDING_KEY)); } finally { cleanPending(); }
    if (!validPending(pending, callback, Date.now()) || (configuredClient && pending.clientId !== configuredClient)) throw Error('No matching sign-in');
    $('clientId').value = pending.clientId;
    const client = { client_id: pending.clientId };
    const params = oauth.validateAuthResponse(AS, client, responseParams, pending.state);
    const response = await oauth.authorizationCodeGrantRequest(AS, client, oauth.None(), params, callback, pending.verifier,
      { signal: op.signal, [oauth.customFetch]: safeFetch });
    const token = await oauth.processAuthorizationCodeResponse(AS, client, response);
    if (token.token_type !== 'bearer' || !Number.isFinite(token.expires_in) || token.expires_in <= 0) throw Error('Unexpected token response');
    // Discover the JWKS location from the trusted provider, never from token-controlled data.
    const metadata = await (await safeFetch(ISSUER + '/.well-known/oauth-authorization-server', { signal: op.signal })).json();
    const jwksUrl = new URL(metadata.jwks_uri);
    if (metadata.issuer !== ISSUER || jwksUrl.origin !== ISSUER || jwksUrl.username || jwksUrl.password || jwksUrl.hash) throw Error('Invalid provider metadata');
    const jwks = createRemoteJWKSet(jwksUrl, { timeoutDuration: 10000,
      [joseFetch]: (url, options) => safeFetch(url, { ...options, signal: op.signal }) });
    const { payload } = await jwtVerify(token.access_token, jwks, {
      algorithms: ['RS256', 'ES256'], issuer: [ISSUER, ISSUER + '/', 'login.eveonline.com'], audience: pending.clientId,
      requiredClaims: ['exp', 'iat', 'sub', 'name', 'scp', 'aud'], clockTolerance: 0
    });
    if (!Array.isArray(payload.aud) || !payload.aud.includes('EVE Online') ||
        typeof payload.sub !== 'string' || !/^CHARACTER:EVE:[1-9]\d{0,14}$/.test(payload.sub) ||
        typeof payload.name !== 'string' || !payload.name.trim() || payload.name.length > 200 ||
        !Array.isArray(payload.scp) || !SCOPES.every(s => payload.scp.includes(s)) ||
        payload.scp.some(s => ![...SCOPES, 'publicData'].includes(s)) ||
        (token.scope !== undefined && (typeof token.scope !== 'string' || !SCOPES.every(s => token.scope.split(' ').includes(s)) ||
          token.scope.split(' ').some(s => ![...SCOPES, 'publicData'].includes(s))))) throw Error('Unexpected identity or permissions');
    const id = Number(payload.sub.split(':')[2]);
    if (!Number.isSafeInteger(id) || !current(op)) return;
    // Deliberately discard refresh_token. There is no silent/background refresh in this prototype.
    connection = { token: token.access_token, id, name: payload.name,
      expiresAt: Math.min(payload.exp * 1000, Date.now() + token.expires_in * 1000) };
    expiryTimer = setTimeout(expire, Math.min(connection.expiresAt - Date.now(), 2147483647));
    try { await load(op); } catch (error) { handleFailure(error, op, false); }
  } catch (error) {
    if (error instanceof oauth.AuthorizationResponseError && error.error === 'access_denied') {
      if (generation === op.id) { stop(); setStatus('EVE sign-in was cancelled. Your saved plans have not changed.'); }
    } else handleFailure(error, op, true);
  } finally {
    for (const key of [...responseParams.keys()]) responseParams.delete(key);
    if (generation === op.id) { busy = false; controls(); }
  }
}

$('ssoImage').src = buttonImage;
$('callbackUri').textContent = secure ? callback : 'http://localhost:8765/' + (plannerMode ? 'index.html' : 'eve-prototype.html');
$('connect').addEventListener('click', connect);
$('disconnect').addEventListener('click', () => { stop(); setStatus('Disconnected. The character snapshot and local access token have been cleared. Your saved plans are unchanged.'); });
$('skillSearch').addEventListener('input', drawSkills);
$('refresh').addEventListener('click', async () => {
  if (!connection || busy || Date.now() < retryAt) return;
  if (Date.now() >= connection.expiresAt) return expire();
  const op = begin(); setStatus('Reading EVE skills and queue…');
  try { await load(op); } catch (error) { handleFailure(error, op, false); }
  finally { if (generation === op.id) { busy = false; controls(); } }
});
// Returning from the browser's page cache must not restore a live bearer token or pilot data.
addEventListener('pagehide', () => { generation++; controller?.abort(); clearTimeout(expiryTimer); connection = null; clearSnapshot(); });
addEventListener('pageshow', event => { if (event.persisted) { stop(); setStatus('This page was restored. Sign in again to connect a character.'); } });
try { $('clientId').value = configuredClient || localStorage.getItem(CONFIG_KEY) || ''; }
catch { $('storageWarning').hidden = false; }
if (configuredClient) { $('clientSetup').hidden = true; $('developerSetup').hidden = true; }
controls();
if (!secure) {
  cleanPending(); setStatus('To use EVE sign-in, run node scripts/preview.cjs and open http://localhost:8765/' + (plannerMode ? 'index.html#plans' : 'eve-prototype.html') + '. The catalog and saved plans still work offline.', true);
} else if (isCallback) { if (plannerMode) $('eveConnection').open = true; finishSignIn(); }
else { cleanPending(); setStatus(configuredClient ? 'Not connected. Sign in with EVE, then choose a character for this plan.' : 'Not connected. Set up your developer application below, then sign in with EVE.'); }
