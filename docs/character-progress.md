# Character assignments and training progress

Included in v1.3.0. The maintainer reported all integrated real-character assignment and progress checks passed and approved tested build `d6aded7` for main and release on 2 January 2027.

## Use the published planner

Open [My Training Plans](https://mcaydru-alt.github.io/eve-skill-plans/index.html#plans), expand **Connect or refresh an EVE character**, then choose **Log in with EVE Online**. The shared site supplies its public Client ID; pilots do not create developer applications or enter credentials in this tool. Select a character and approve only the skill and skill-queue read permissions on EVE's website.

Choose that character under **Track progress for** for each plan you want to track. Signing in never assigns plans automatically. Existing, new and imported plans start unassigned. Use Refresh snapshot for a new read; collapse the connection section while planning.

## Local development setup

Run `node scripts/preview.cjs` and open [My Training Plans](http://localhost:8765/index.html#plans). The catalog still works as a self-contained offline `index.html`; only sign-in and fresh EVE reads require the local server or HTTPS and an internet connection. No dependency installation is needed for the preview ZIP.

1. In your EVE developer application, register **`http://localhost:8765/index.html`** as the callback for the integrated planner. The separate prototype's `eve-prototype.html` callback remains usable for that page, but the planner now handles its own sign-in so its token and progress can remain in the same page. If the application settings allow only one callback, replace the old development callback for this test.
2. Keep the same public Client ID and only `esi-skills.read_skills.v1` and `esi-skills.read_skillqueue.v1`. No secret or additional permissions are needed. The remembered public Client ID is reused on the same browser origin.
3. Open **Connect or refresh an EVE character**, sign in and select a character. Then use **Track progress for** to assign that character to the active plan. Signing in does not assign any plan automatically.
4. Repeat the assignment for other plans that belong to that character. Each plan compares its own goals with the same in-memory snapshot. New and imported plans start **Unassigned**.
5. Check **Training progress** at the bottom of the planner. Use **Refresh snapshot** in the connection section for a new read. You can collapse that section while planning.

Only one character is connected at a time. To switch, Disconnect and sign in with the other character. Assignments for every character remain saved. A plan assigned to a different character asks you to connect its owner instead of displaying another character's progress.

The site owner's production callback is `https://mcaydru-alt.github.io/eve-skill-plans/index.html`, registered exactly. `prototype/site-config.json` contains only the public Client ID and allowed site origin/path; never add a client secret there. Rebuild after changing it. The shared site uses its configured ID and hides developer setup; localhost keeps the development controls and remembered local ID. See the [EVE SSO documentation](https://developers.eveonline.com/docs/services/sso/) for PKCE and callback registration.

## What the bar means

- **Trained SP** is SP already earned toward the plan's required levels, including partially trained levels. It uses trained levels and skill points, not temporary active levels. Expert systems and clone restrictions do not create permanent trained progress. Unallocated SP is not applied automatically.
- **In EVE queue** is the remaining SP of required levels explicitly present in the returned queue. It includes paused or unscheduled entries, so blue does not claim that all those skills are training now. Queue entries whose finish time has already passed are excluded from blue until a fresh skills response confirms completion.
- **Not queued** is the remaining required SP outside that queue coverage.

The percentage is weighted by SP rather than a count of skills. Shared levels count once, prerequisites and selected mastery remain included, and changing/removing/reordering goals recalculates the result. Empty plans and disconnected or unassigned plans show an explanation instead of a fabricated percentage.

The separate **Training at snapshot** line identifies an entry with a start and finish time enclosing the fetch time, and says whether it belongs to the plan. Missing timing does not imply active training. Nothing advances automatically from the local clock. ESI can return cached data, so the snapshot time and refresh guidance stay visible.

SP weights use the catalog's existing ranks and cumulative thresholds: `ceil(rank × 250 × 2^(2.5 × (level − 1)))`, with zero at level zero. This follows the [documented rank/level formula](https://developers.eveonline.com/docs/guides/useful-formulae/#skillpoints-needed-per-level) and preserves the catalog's existing rounding. Trained level is authoritative for completed levels; in-game displays and reference tables can differ slightly in SP rounding. No new audit of course ranks or mechanical requirements is claimed. This feature does not estimate character-specific completion dates or infer subscription status.

## Copying queues and backups

The original **Copy queue**, full queue, prerequisite order and batches are unchanged. **Copy remaining queue** omits levels already trained by the assigned character; partially trained and queued levels stay included. It offers ordered batches of at most 150 levels when needed. No EVE queue is changed by this site: import the copied queue in game and review it there.

Plan JSON files remain `eve-plan-1` with exactly the plan's name and goals. Character assignments, names, snapshots and tokens are not included in plan exports. Import always creates a separate unassigned plan, preserving generic sharing and old backups. Assign its character locally after importing.

## Saving and recovery

Existing `eve.personalPlans.v1` data is validated and copied into a separate `eve.personalPlans.v2` book. Every plan keeps its name, goal order, routes, variants, resource focus, optional mastery and active selection. Each receives a stable local ID and starts unassigned. The original v1 value is left byte-for-byte unchanged as recovery data; it is not kept in sync with subsequent edits.

The v2 book saves plan IDs, character IDs/names and assignments. It never contains skill snapshots, queues returned by EVE, tokens or credentials. Migration verifies the new write. An invalid newer save is protected from overwrite; a valid older save can be shown for recovery without replacing the newer data. Storage/quota failures keep in-memory editing and legacy export available with a visible warning. If another tab has changed the saved book, a stale tab keeps its edits temporary rather than overwriting that saved version; export its edits or reload before continuing.

Localhost, the public site and downloaded files may have different browser storage. A local preview cannot erase plans on the public site's origin. Export plans before clearing site data or moving between copies.

## Connection privacy

Character names and assignments persist locally. Skills and EVE queues stay only in this page's memory and clear on Disconnect, reload, leaving or expiry. The bar then asks you to reconnect the assigned character. No offline skill snapshot is saved. Plans remain usable offline, including the original full queue and exports.

**Forget character** asks before removing that character's local name and unassigning all of their plans. Plan goals remain intact; an active connection for that character is disconnected. This does not revoke consent at EVE; use [Authorized Applications](https://developers.eveonline.com/authorized-apps) for that.

Authentication keeps the tested read-only PKCE flow and two scopes. Refresh tokens are discarded; access tokens remain in module memory. Callback codes are removed before outgoing authentication requests, and the page uses a no-referrer policy. The catalog does not upload saved plans or profile assignments, and EVE sign-in does not sync or back up website plans.

See [development validation](character-progress-validation.md) for tests and the live review checklist.
