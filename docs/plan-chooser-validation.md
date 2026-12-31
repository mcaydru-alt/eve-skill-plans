# Plan destination chooser — v1.2.1 validation

Version 1.2.1 adds a pop-up with a destination dropdown when **Add to Training Plan** is used with multiple plans. It defaults to the active plan. A confirmed addition or mastery update makes the destination active. Cancel and Escape discard the pending selection. A single plan retains immediate adding.

No course data, storage schema, or JSON export format changed. The maintainer approved tested preview `441f9a2` for release as v1.2.1 on 31 December 2026. Finalization changes the displayed version and release documentation, and lets the same tests target a deployment with `CATALOG_URL`.

## Repeatable checks

Run from the checkout after `npm ci`, with installed Edge and Chrome:

```powershell
$env:CATALOG_BROWSER = 'msedge'
node --test tests/planner.test.cjs
$env:CATALOG_BROWSER = 'chrome'
node --test tests/planner.test.cjs
git diff --check
```

Result: **13 tests passed in Edge and 13 in Chrome**, with no browser script errors. All browser storage and clipboard assertions use disposable contexts, preserving existing pilot plans and the system clipboard. A source comparison also confirmed that all catalog data and pre-planner JavaScript match the v1.2.0 development baseline exactly; local documentation links resolve.

- Single-plan direct adding; duplicate routes remain unique.
- Multiple-plan confirmation; active-plan default; only the destination receives the goal; View plan and reload follow the destination.
- Cancel and Escape preserve saved data and selection; keyboard selection, submission, background focus blocking, and focus return work.
- CORE 101 plus 102: 163 unique levels, 64 repeats removed, 973,804 SP; complete clipboard output matches batches of 150 and 13. Reorder and prerequisite-goal removal retain the required queue.
- Optional mastery is captured for each destination. Replacing mastery requires confirmation and leaves the other plan unchanged.
- New, renamed, and imported plans appear in the dropdown. JSON export/import round trips create an independent copy; invalid imports preserve existing data.
- Ishtar search, career filter, specialization switching, activity paths, the SOE combat deep link, and both course queue scopes still work. Browsing a different faction preserves saved routes.
- Each Mining 302 resource focus and its selected mastery reaches the chosen plan and survives reload.
- Offline `file:` loading supports the chooser and reload persistence.
- Unavailable storage keeps a visible temporary-data warning and a working JSON export.
- The pop-up fits at 1,440-pixel desktop and 360-pixel narrow widths, including long plan names. Screenshots are saved in `test-results/` for visual inspection.

## Review checklist

1. Extract the release source archive and open `index.html`, or open the live catalog. Create two disposable plans using **My Training Plan → New plan**.
2. Return to a course and click **Add to Training Plan**. Choose a different plan in the pop-up and confirm. Use **View plan** to inspect the result.
3. Try Cancel and Escape, selected mastery, and a reload. Confirm that only the intended plan changes.

The original approved preview archive identifies its tested development commit in its filename. The release source archive comes from the v1.2.1 tag on the merged main commit. Opening an extracted file may use separate browser storage from the hosted catalog.

To repeat the browser tests against the public deployment after Pages succeeds:

```powershell
$env:CATALOG_URL = 'https://mcaydru-alt.github.io/eve-skill-plans/'
$env:CATALOG_BROWSER = 'msedge'
node --test tests/planner.test.cjs
```

These checks use isolated contexts on the public origin. The offline test still uses the local `index.html`. Release notes record the deployed commit and the observed deployment checks.

## Limits

Automated narrow-width checks use a desktop browser viewport. Physical mobile devices, touch interactions, screen readers, Firefox, and Safari were not tested. Clipboard tests verify generated text through a mock; pasting the resulting queue into the EVE client was not tested. This change does not independently audit current CCP skill requirements.
