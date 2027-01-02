# Read-only EVE integration prototype

Development preview only. The maintainer authorized this prototype on `development`, with no merge into `main` and no release yet. The public release remains v1.2.5.

The maintainer subsequently reported that all live prototype checks passed and approved character assignment and progress on development. This document continues to describe the standalone page. For the current integrated planner and its new callback, use [Character assignments and training progress](character-progress.md).

## What you can review

From **My Training Plans**, follow **Try the read-only EVE connection prototype** beneath the Training progress placeholder. You can also open `eve-prototype.html` directly through the included local server.

The separate page connects one character through EVE SSO and reads their trained skills and skill queue. It shows the verified character name and ID, total and unallocated SP, trained versus active levels, queue order, supplied timing, snapshot fetch time and connection expiry. Search filters returned skills. Missing queue dates do not imply that training is active; an empty queue is supported. Unrecognized skills display their EVE type ID.

This proves the connection and data reading before attaching profiles to plans. It does not yet calculate plan completion, filter copied queues, assign plan ownership or fill the planner's progress bar. It makes no writes to EVE. There is no manual progress tracker.

## Set up sign-in

1. Sign in to [EVE Developer Applications](https://developers.eveonline.com/applications) and create an application you control, for example **EVE Skill Plan Catalog – Development**. The prototype uses Authorization Code with PKCE, as described in the [current EVE SSO documentation](https://developers.eveonline.com/docs/services/sso/).
2. Enable exactly these API scopes:

   ```text
   esi-skills.read_skills.v1
   esi-skills.read_skillqueue.v1
   ```

3. Register this callback exactly, including port and filename:

   ```text
   http://localhost:8765/eve-prototype.html
   ```

4. Extract the development preview ZIP, open a terminal in the extracted folder, then run:

   ```sh
   node scripts/preview.cjs
   ```

   This needs Node.js 20 or newer. The browser bundle is included; no package installation or build is needed to review it. The server listens only on your computer. Leave the terminal open while testing.
5. Open [the local prototype](http://localhost:8765/eve-prototype.html). Enter the application's **public Client ID**, then choose **Log in with EVE Online**. Complete sign-in, select a character and approve the two read permissions on EVE's website.

Do not share a client secret, password, token, callback URL containing a code, or browser network capture. There is no client-secret field. You can enter the public Client ID directly in the preview without sending it through chat or committing it to Git.

Use `localhost` consistently. `127.0.0.1`, a different port, an added trailing slash, a different folder or filename is a different callback and needs its own registration. Do not open the sign-in page as a `file://` URL. For a future HTTPS development deployment, register its exact displayed callback separately; production sign-in hosting is not part of this prototype.

If the port is occupied, stop the previous preview or choose another `PORT` environment variable and register that exact callback. If sign-in fails, check the Client ID, callback and scopes first. Temporary session storage and internet access must be allowed. The real registered-client consent and token exchange have not been tested yet; that requires the maintainer's developer application and character consent.

## Existing plans and storage

- `eve.personalPlans.v1` is unchanged. The prototype never reads, writes, migrates, assigns or deletes it. Existing names, selected plan, course variants, mastery, priorities and queues remain as saved.
- The legacy `eve-plan-1` export/import format is unchanged. Export still contains one plan and import still creates a copy. No authentication or character data is added to backups.
- Localhost and the hosted catalog have separate browser storage. A local preview starts with its own plans; this does not mean hosted plans have been lost. Use JSON export/import for copies you want to move between them.
- Connecting to EVE does not store website plans at EVE or sync them between devices. Continue using JSON backups for plans you want to keep.
- Profile ownership and migration are deferred. The intended approach is to leave old plans unassigned until the pilot chooses a character. Any future storage change must retain the old book for recovery, verify existing exports and support legacy imports before release.

## Connection lifetime and privacy

The access token and character snapshot exist only in module memory. Reloading, leaving, disconnecting or expiry clears them. The prototype discards the returned refresh token and has no automatic refresh, polling, analytics or server-side character storage. **Refresh snapshot** uses the current access token until it expires. Then sign in again. Browser Back/Forward does not restore a live connection from the page cache.

The public Client ID is remembered under `eve.esi.prototype.client.v1`. A one-time random state and PKCE verifier are held in `sessionStorage` under `eve.esi.prototype.oauth.v1` for the redirect, for at most ten minutes. Callback handling consumes them and removes callback parameters before network requests. An abandoned sign-in can leave that temporary entry until the tab closes or the prototype opens again; its ten-minute limit is enforced on use. Tokens never enter either store, URLs, the DOM, JSON backups or application logs. The preview server does not log requests or callback query strings.

The page verifies the access token's signature against EVE's discovered JWKS using `jose`, checks its documented issuer forms, expiry, character identity, both EVE and client audiences and the two read scopes. `oauth4webapi` handles the authorization response, state check and PKCE code exchange. Runtime dependencies are pinned and bundled locally; there is no third-party runtime CDN. A restrictive content security policy and no-referrer policy apply to the prototype page. No client secret is distributed.

The browser necessarily sends the access token to ESI over HTTPS to authorize the two character GET requests. These requests use compatibility date **2026-12-31**, checked against the current [ESI schema](https://esi.evetech.net/meta/openapi.json?compatibility_date=2026-12-31). ESI may return cached data, so the page explicitly labels snapshots. A failed refresh never replaces a good snapshot with partial data. HTTP 401/403 ends the connection; 429 temporarily disables Refresh according to Retry-After. Other errors allow retry. Disconnect also cancels outstanding reads.

Disconnect clears local access; it does not withdraw the application's consent at EVE. To revoke it there, use [EVE Authorized Applications](https://developers.eveonline.com/authorized-apps). Never post real pilot data or private queue screenshots in a public issue.

## Development

The core catalog is still the self-contained `index.html`. Its only prototype change is a link under the existing progress placeholder. The prototype lives in `eve-prototype.html` and `prototype/`, with no planner code changes. The local server serves an explicit file list and does not expose repository metadata, dependencies or source modules.

After changing prototype source, run:

```sh
npm ci
npm run build:prototype
npm test
```

Commit the generated bundle and third-party notices along with source. The build uses esbuild. Newer npm versions may require approving esbuild's install script or running `node node_modules/esbuild/install.js` before building; do not disable installation safeguards globally.

To update the public skill-name mapping intentionally, run `node scripts/update-skill-map.cjs`, review the diff and rebuild. It sends catalog skill names only to the public ESI name lookup. All **493 of 493** names resolved exactly to distinct inventory type IDs on the reviewed compatibility date. This lookup is not an audit of course requirements or current doctrine fits. The generator leaves unknown names unresolved rather than guessing; no character data is involved.

Tests use synthetic signed tokens and intercepted provider requests in disposable browser contexts. They do not contact real character endpoints or use a player's plans. See [validation and review checklist](eve-integration-validation.md) for tested behavior and remaining live checks.
