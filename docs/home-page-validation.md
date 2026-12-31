# Home page — development preview

The base URL now opens Home with four entry points: CORE foundations, catalog browsing, activity paths and saved training plans. A prominent search field and career shortcuts reuse the existing catalog. Help is expandable, and the existing navy, mint and gold styling is retained.

The app is still one offline-capable `index.html`. Saved plans and JSON backups keep their existing formats, and all course, progression, activity, skill, resource-focus and mastery data match v1.2.1 exactly. The header identifies this as a development preview; no new release version or date is assigned. Main must wait for explicit maintainer approval of this tested preview.

## Commands

From the checkout, after installing the development dependencies:

```powershell
$env:CATALOG_URL = ''
$env:CATALOG_BROWSER = 'msedge'
node --test tests/planner.test.cjs
$env:CATALOG_BROWSER = 'chrome'
node --test tests/planner.test.cjs
git diff --check
```

Result: **27 tests passed in Edge and 27 in Chrome**, with no browser script errors. The source comparison confirmed that the course, progression, activity, skill, resource-focus and mastery data are identical to v1.2.1. Desktop, tablet and narrow screenshots were visually reviewed, and local documentation links resolve.

The suite includes the original planner regressions and the following Home checks:

- Root loading and reload stay on Home with no course fragment or automatic storage write.
- Home search opens the matching catalog specialization. Empty searches and no-match searches remain usable, and direct links recover from a filtered-out course.
- Home, catalog and planner navigation follows the URL through Back, Forward and reload.
- All 297 current course/SOE-role links open correctly, with periodic fresh reloads. All seven legacy aliases are checked from fresh navigation.
- Each of the six Home career shortcuts applies its existing catalog filter. Each of the ten activity shortcuts opens its existing activity path without changing saved plans.
- Home's saved-plan selector defaults to the active plan. Changing the selection alone leaves stored data untouched; Open plan changes the active plan. Renaming and adding goals are reflected on Home and survive reload.
- Invalid links show a useful Home message. Unavailable storage shows a visible warning, retains access to export, and protects an invalid existing save from being overwritten.
- Offline Home search, course links, saved-plan selection and reload work with networking disabled.
- Home and its controls fit 1,440-, 760- and 360-pixel widths, including long saved-plan names. The destination chooser still adds only to the selected plan at those widths.

Tests use isolated browser contexts, disposable plans and mocked clipboard writes. The original planner checks still cover overlapping routes, reordering, prerequisite-goal removal, optional mastery, independent plans, reload, JSON round trips, invalid imports, full/batched clipboard output, both course queue scopes and all four Mining 302 resource choices.

Screenshots are written to `test-results/home-WIDTH.png` and `test-results/home-saved-plans-WIDTH.png`. The preview ZIP is created from the tested development commit, identified in its filename, and excludes dependencies, browser profiles and generated test output.

## Review checklist

1. Extract the preview ZIP and open `index.html`. Confirm it opens Home and the address has no `#CORE-101` fragment.
2. Search for Ishtar, try Start with CORE 101, open an activity path, and use the career shortcuts.
3. Create two disposable plans or import a backup as a separate copy. Return Home, choose a plan and open it. Add a course through the destination pop-up and confirm the other plan is unchanged.
4. Open `index.html#SOE-201-Combat` and `index.html#Exploration-320` directly. Check Back, Forward, Home and reload.

Opening an extracted file may use different storage from the hosted catalog. Export real plans before moving files or clearing browser data.

## Limits

Narrow layouts are tested in desktop browser viewports. Physical mobile devices, touch interactions, screen readers, Firefox and Safari were not tested. Clipboard checks verify generated text through a mock; importing into the EVE client was not tested. This change does not independently audit current CCP requirements. The production Pages site is unchanged during preview review.
