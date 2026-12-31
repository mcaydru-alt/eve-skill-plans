# Home page — development preview

The base URL now opens Home with search and four entry points: CORE foundations, catalog browsing, activity paths and saved training plans. Home's lower career list, activity accordion and help section are removed. Its activity entry now opens the catalog, where all ten activity buttons sit in a bordered, labeled group below the career buttons. The existing navy, mint and gold styling is retained, with a gold accent separating activities from careers.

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

The full Home and activity-button revision passed **27 tests in Edge and 27 in Chrome**, with no browser script errors. The source comparison confirmed that the course, progression, activity, skill, resource-focus and mastery data are identical to v1.2.1. Desktop, tablet and narrow screenshots were visually reviewed, and local documentation links resolve.

The follow-up layout changes move the existing subject/path row below How to Use This Catalog and place the Unofficial pilot guide notice inside that guide, after optional mastery guidance. The notice's wording is preserved. Source comparison confirms that application JavaScript and data are unchanged. The eight relevant search, filter, activity, offline and responsive regressions passed in each browser:

```powershell
$env:CATALOG_URL = ''
$filterLayoutTests = 'search, filters|Home search|catalog career|Home activity|offline Home|Home and its entry points'
$env:CATALOG_BROWSER = 'msedge'
node --test --test-name-pattern=$filterLayoutTests tests/planner.test.cjs
$env:CATALOG_BROWSER = 'chrome'
node --test --test-name-pattern=$filterLayoutTests tests/planner.test.cjs
git diff --check
```

A browser layout and DOM inspection at 1,440, 760 and 360 pixels also confirmed that the notice is inside the guide, the dropdowns follow the complete guide in visual and reading order, and the page has no horizontal overflow. Clean screenshots of the latest layout are saved as `test-results/catalog-notice-WIDTH.png`.

The suite includes the original planner regressions and the following Home checks:

- Root loading and reload stay on Home with no course fragment or automatic storage write. The four entry cards remain and the three redundant lower sections are absent.
- Home search opens the matching catalog specialization. Empty searches and no-match searches remain usable, and direct links recover from a filtered-out course.
- Home, catalog and planner navigation follows the URL through Back, Forward and reload.
- All 297 current course/SOE-role links open correctly, with periodic fresh reloads. All seven legacy aliases are checked from fresh navigation.
- Existing catalog career controls remain above the separate activity group and clear a selected activity. All ten activity buttons open their existing paths, highlight the selected activity and leave saved plans unchanged. Home's activity link, direct `#activities`, Back, Forward and reload all open the catalog rather than a Home submenu.
- Home's saved-plan selector defaults to the active plan. Changing the selection alone leaves stored data untouched; Open plan changes the active plan. Renaming and adding goals are reflected on Home and survive reload.
- Invalid links show a useful Home message. Unavailable storage shows a visible warning, retains access to export, and protects an invalid existing save from being overwritten.
- Offline Home search, course links, saved-plan selection and reload work with networking disabled.
- Home, catalog activity controls and long saved-plan names fit 1,440-, 760- and 360-pixel widths. At each width the activity group is below and separated from the career row. The destination chooser still adds only to the selected plan.

Tests use isolated browser contexts, disposable plans and mocked clipboard writes. The original planner checks still cover overlapping routes, reordering, prerequisite-goal removal, optional mastery, independent plans, reload, JSON round trips, invalid imports, full/batched clipboard output, both course queue scopes and all four Mining 302 resource choices.

Screenshots are written to `test-results/home-WIDTH.png`, `test-results/home-saved-plans-WIDTH.png` and `test-results/catalog-navigation-WIDTH.png`. The preview ZIP is created from the tested development commit, identified in its filename, and excludes dependencies, browser profiles and generated test output.

## Review checklist

1. Extract the preview ZIP and open `index.html`. Confirm it opens Home and the address has no `#CORE-101` fragment.
2. Confirm Home ends after its entry cards and small disclaimer. Search for Ishtar or try Start with CORE 101. Return Home and choose Explore activity paths: it should open the catalog's separate Activity paths button group below the career row. Choose an activity, then a career, and check the selected state. Confirm the Unofficial pilot guide notice is inside How to Use This Catalog and the dropdowns sit below that guide.
3. Create two disposable plans or import a backup as a separate copy. Return Home, choose a plan and open it. Add a course through the destination pop-up and confirm the other plan is unchanged.
4. Open `index.html#SOE-201-Combat` and `index.html#Exploration-320` directly. Check Back, Forward, Home and reload.

Opening an extracted file may use different storage from the hosted catalog. Export real plans before moving files or clearing browser data.

## Limits

Narrow layouts are tested in desktop browser viewports. Physical mobile devices, touch interactions, screen readers, Firefox and Safari were not tested. Clipboard checks verify generated text through a mock; importing into the EVE client was not tested. This change does not independently audit current CCP requirements. The production Pages site is unchanged during preview review.
