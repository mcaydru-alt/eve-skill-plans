# Home and Doctrine Fits — v1.2.2 validation

The base URL now opens Home with search and four entry points: CORE foundations, catalog browsing, activity paths and saved training plans. Home's lower career list, activity accordion and help section are removed. Its activity entry opens the catalog, where all ten activity buttons sit in a bordered, labeled, collapsible group below the career buttons. The group starts expanded. Its title, description and activity content are unchanged. The existing navy, mint and gold styling is retained, with a gold accent separating activities from careers.

The app is still one offline-capable `index.html`. Saved plans and JSON backups keep their existing formats, and all course, progression, activity, skill, resource-focus and mastery data match v1.2.1 exactly. The maintainer approved tested development preview `a96e0463c8a6` for release as v1.2.2 on 31 December 2026. Release preparation updates the version and documentation and removes the preview badge; application behavior is unchanged from that approved preview.

Doctrine Fits is a fourth navigation button, beside Skill Catalog. Its `#doctrines` view contains only the agreed heading and explanation of future corporation doctrine fits and training requirements. The navigation uses two columns on narrow screens to fit all four buttons.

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

The approved Doctrine Fits preview passed **29 tests in Edge and 29 in Chrome**, with no browser script errors. Source comparison confirmed that course, progression, activity, skill, resource-focus and mastery data remain unchanged. The activity title, description and button content are preserved. Desktop, tablet and narrow screenshots were visually reviewed, and local documentation links resolve.

The final v1.2.2 release build passed the complete **29-test suite in each browser** again after version finalization and badge removal. An exact source comparison confirmed that these are the only application changes since the approved preview. Release logs are `test-results/v1.2.2-local-msedge.log` and `test-results/v1.2.2-local-chrome.log`; generated logs and screenshots are excluded from Git.

After removing automatic focus from the noninteractive Doctrine Fits heading, all four affected navigation and responsive-layout tests passed again in each browser:

```powershell
$env:CATALOG_URL = ''
$env:CATALOG_BROWSER = 'msedge'
node --test --test-name-pattern='Doctrine Fits|Home and its entry points fit' tests/planner.test.cjs
$env:CATALOG_BROWSER = 'chrome'
node --test --test-name-pattern='Doctrine Fits|Home and its entry points fit' tests/planner.test.cjs
git diff --check
```

The My Training Plans guidance panel covers local saving, normal website updates and JSON backups for each named plan. Expandable notes explain privacy, device/browser/profile limits, private browsing and other copies of the site. Its earlier read-only inspection at 1,440, 760 and 360 pixels confirmed that the core guidance is visible, all four storage/privacy notes expand with Enter and collapse with Space, neither state overflows, and reading the panel leaves browser storage untouched. Screenshots use `test-results/planner-storage-WIDTH.png` and `test-results/planner-storage-expanded-WIDTH.png`.

The guide now has compact footer spacing around Optional Mastery Training and the unchanged Unofficial pilot guide notice. A browser layout and DOM inspection at 1,440, 760 and 360 pixels confirmed zero paragraph margins, an 8-pixel row gap, containment of the notice, dropdowns below the guide, and no horizontal overflow. Expanded and collapsed activity layouts were also checked at each width.

The suite includes the original planner regressions and the following Home checks:

- Root loading and reload stay on Home with no course fragment or automatic storage write. The four entry cards remain and the three redundant lower sections are absent.
- Home search opens the matching catalog specialization. Empty searches and no-match searches remain usable, and direct links recover from a filtered-out course.
- Home, catalog and planner navigation follows the URL through Back, Forward and reload.
- Doctrine Fits opens by keyboard or mouse, direct link and offline file. Back, Forward and reload preserve the URL view; returning to a course preserves its link and queue. The view has exactly a heading and explanation, with no fit controls, and opening it leaves existing or empty browser storage unchanged.
- All 297 current course/SOE-role links open correctly, with periodic fresh reloads. All seven legacy aliases are checked from fresh navigation.
- Existing catalog career controls remain above the separate activity group and clear a selected activity. All ten activity buttons open their existing paths, highlight the selected activity and leave saved plans unchanged. Home's activity link, direct `#activities`, Back, Forward and reload all open the catalog rather than a Home submenu.
- Activity paths opens expanded and toggles with the mouse, Enter or Space. Collapsing hides only the activity buttons; its title and subtitle remain visible. The selected path, its course queue and saved plans remain unchanged. Home's activity link and a reload of `#activities` open the choices again. No collapse preference is written to storage.
- Home's saved-plan selector defaults to the active plan. Changing the selection alone leaves stored data untouched; Open plan changes the active plan. Renaming and adding goals are reflected on Home and survive reload.
- Invalid links show a useful Home message. Unavailable storage shows a visible warning, retains access to export, and protects an invalid existing save from being overwritten.
- Offline Home search, course links, saved-plan selection and reload work with networking disabled.
- Home, catalog activity controls and long saved-plan names fit 1,440-, 760- and 360-pixel widths. At each width the activity group is below and separated from the career row. The destination chooser still adds only to the selected plan.

Tests use isolated browser contexts, disposable plans and mocked clipboard writes. The original planner checks still cover overlapping routes, reordering, prerequisite-goal removal, optional mastery, independent plans, reload, JSON round trips, invalid imports, full/batched clipboard output, both course queue scopes and all four Mining 302 resource choices.

Screenshots are written to `test-results/home-WIDTH.png`, `test-results/home-saved-plans-WIDTH.png`, `test-results/catalog-navigation-WIDTH.png`, `test-results/catalog-navigation-collapsed-WIDTH.png` and `test-results/doctrine-placeholder-WIDTH.png`. Clean review images use `catalog-activity-expanded-WIDTH.png`, `catalog-activity-collapsed-WIDTH.png`, `catalog-guide-spacing-WIDTH.png` and `doctrine-placeholder-clean-WIDTH.png` in the same folder. The preview ZIP is created from the tested development commit, identified in its filename, and excludes dependencies, browser profiles and generated test output.

## Review checklist

1. Extract the source or preview ZIP and open `index.html`. Confirm it opens Home and the address has no `#CORE-101` fragment.
2. Confirm Home ends after its entry cards and small disclaimer. Search for Ishtar or try Start with CORE 101. Return Home and choose Explore activity paths: it should open the catalog's separate Activity paths button group below the career row. Choose an activity, then a career, and check the selected state. Confirm the Unofficial pilot guide notice is inside How to Use This Catalog and the dropdowns sit below that guide.
3. Collapse and expand Activity paths using its heading and the keyboard. Confirm its title and subtitle stay visible, and an already selected activity and its queue stay intact. Check the tighter spacing around the usage guide's optional mastery text.
4. In My Training Plans, read How your plans are saved and expand its privacy/storage notes. Create two disposable plans or import a backup as a separate copy. Return Home, choose a plan and open it. Add a course through the destination pop-up and confirm the other plan is unchanged.
5. Open `index.html#SOE-201-Combat` and `index.html#Exploration-320` directly. Check Back, Forward, Home and reload.
6. Choose Doctrine Fits beside Skill Catalog. Confirm it shows only the heading and explanation, then return to the catalog. Try `index.html#doctrines`, reload and Back/Forward, including at a narrow window width.

Opening an extracted file may use different storage from the hosted catalog. Export real plans before moving files or clearing browser data.

## Production verification

After merging, verify that the successful Pages build references the merged main commit and that the public HTML matches that commit. Run the suite against the public site in an isolated browser context:

```powershell
$env:CATALOG_URL = 'https://mcaydru-alt.github.io/eve-skill-plans/'
$env:CATALOG_BROWSER = 'msedge'
node --test tests/planner.test.cjs
```

The hosted checks still use disposable browser storage and mock clipboard writes. Offline cases continue to use the repository's `index.html`.

## Limits

Narrow layouts are tested in desktop browser viewports. Physical mobile devices, touch interactions, screen readers, Firefox and Safari were not tested. Clipboard checks verify generated text through a mock; importing into the EVE client was not tested. This change does not independently audit current CCP requirements.
