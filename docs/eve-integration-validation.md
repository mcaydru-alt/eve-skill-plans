# EVE integration prototype validation

Development-only prototype following v1.2.5. No merge or release is authorized. Review [setup and privacy](eve-integration-prototype.md) before connecting a real character.

The maintainer has now reported that all real-character checks below passed. This records the earlier standalone prototype validation; the subsequent integrated planner, protected migration and progress checks are documented in [Character progress validation](character-progress-validation.md).

## Automated checks

The final development build has **31 planner regression tests and 26 prototype tests**. All planner regressions passed in installed Edge and Chrome. The final rebuilt prototype's 26 tests also passed in both browsers. Tests use isolated contexts, disposable plans, synthetic JWTs and intercepted EVE requests; they do not use a real character or existing browser profile.

Commands run from this checkout, with `CATALOG_URL` unset:

```powershell
node scripts/build-prototype.cjs
$env:CATALOG_URL = ''
$env:CATALOG_BROWSER = 'msedge'
node --test tests/planner.test.cjs tests/eve-integration.test.cjs
$env:CATALOG_BROWSER = 'chrome'
node --test tests/planner.test.cjs tests/eve-integration.test.cjs
# Final prototype verification after privacy cleanup and current-key compatibility:
node --test tests/eve-integration.test.cjs
git diff --check
```

The Chrome combined run passed all 56 tests then present, and the subsequent final prototype run passed all 26. The final Edge combined run passed all 57. No planner JavaScript, storage, queue generation or course data changed between these runs.

Prototype checks cover:

- No provider requests before pressing sign-in; exact two scopes, S256 PKCE, matching verifier, no client secret, and public-client code exchange.
- Signed identity with verified issuer, client and EVE audiences, expiry, scopes and character ID. Both RS256 and ES256 keys currently published by EVE are supported through `jose`; synthetic keys exercise both.
- Cancellation, bad/missing/expired state, duplicate callback parameters, mismatched callback, replay, failed exchange, expired JWT, wrong issuer/audience/signature and missing/extra scopes. Rejected authentication never reads character endpoints.
- Skills and ordered queue reads; independent trained and active levels; unknown skill IDs; empty queue; missing dates; malformed data; schema limits and duplicate rejection.
- HTTP 401/403/429/503, network failures, refresh retry, atomic snapshot replacement and unchanged previous data on failure.
- Disconnect during a request, token expiry and reload. Tokens and refresh tokens are absent from storage, URLs, rendered content and legacy plan exports. Pilot fields and rows are removed from the DOM on disconnect and expiry, including hidden content.
- The original saved book remains byte-for-byte unchanged through success and failure. Returning to the planner retains named plans, selected plan, valid goals and the exact `eve-plan-1` export shape.
- Unavailable session storage shows a clear failure without changing plans. File mode supplies local-server instructions. The core catalog remains usable offline.
- Layouts at 1440, 760 and 360 pixels without page overflow, text-safe rendering of character names, and skill search.
- The local server rejects repository metadata, dependency/source files, traversal and non-GET methods; callback responses are not cached or logged.

The unchanged planner suite checks independent plans, overlapping routes, removal/reordering/mastery, JSON round trips and invalid imports, full/batched clipboard queues, all 297 current course/role links, seven legacy links, search/filters/activities, Home/Doctrine Fits/Use Offline, mobile layouts, offline use and unavailable storage.

Screenshots are generated under ignored `test-results/`. Connected screenshots contain a synthetic test pilot only. `eve-prototype-review-desktop.png` and `eve-prototype-review-mobile.png` show the actual unconfigured localhost preview.

## Public service checks

- Fetched the current EVE OAuth metadata and JWKS in the localhost Edge page: HTTP 200 for both, with working browser CORS. The published key set contains RS256 and ES256 signing algorithms. This uses no credentials.
- Public OPTIONS checks returned HTTP 204 with the expected CORS allow headers for the token POST and character-skill GET. No character GET was made during these public checks.
- Reviewed the current ESI OpenAPI schema at compatibility date 2026-12-31 for the skills and queue endpoints, scope requirements and response fields.
- Resolved all 493 catalog skill names exactly to distinct ESI inventory type IDs through the public name lookup. No names remain unresolved; course data is unchanged. This is a name-mapping check, not a mechanical course audit.
- Dependency installation audit reported zero known vulnerabilities for the locked packages. Runtime libraries are bundled locally with their MIT notices.

## Maintainer review checklist

- [ ] Open `http://localhost:8765/eve-prototype.html` after starting `node scripts/preview.cjs`; review the layout and setup explanation.
- [ ] Register a developer application with that exact callback and only the two documented read scopes. Enter its public Client ID directly in the preview.
- [ ] Complete real EVE sign-in and consent. Confirm the expected character and compare returned skill levels and queue against the game. Do not post private pilot details publicly.
- [ ] Try cancellation, Refresh, Disconnect, reload and sign-in again. Confirm the page has no character snapshot after disconnect or expiry.
- [ ] Return to My Training Plans and confirm normal planning/export/offline behavior. Hosted and localhost plans remain separate; use JSON copies if testing locally.
- [ ] Decide whether to proceed with plan-to-character ownership and progress calculations in v1.3.0. Approve a tested version separately before any main merge or release.

Real developer-application registration, character selection/consent, production callback hosting, real Alpha/Omega/expert-system cases, revoked grants and real queue/SP reconciliation remain untested. Firefox, Safari and mobile devices have not been tested; the narrow-width checks used desktop Chromium browsers. Profile persistence/migration, remaining-skill queues and calculated plan progress are intentionally outside this first prototype.
