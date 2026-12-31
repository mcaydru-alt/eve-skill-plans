# Use Offline — v1.2.3 validation

Use Offline appears beside Report a Bug and Suggest a Skill Plan in Home, Skill Catalog, Doctrine Fits and My Training Plans. It opens a native modal dialog with the latest stable release link, Source code (zip) download instructions, extraction and startup steps, manual update guidance, and JSON export/import advice for each named plan. Downloads and external links still need internet; the instructions themselves work offline.

The maintainer approved tested development preview `420f9802b3ed` for release as v1.2.3 on 31 December 2026. Release preparation updates the displayed version and documentation only; all application behavior matches that approved preview.

## Commands and results

```powershell
$env:CATALOG_URL = ''
$env:CATALOG_BROWSER = 'msedge'
node --test tests/planner.test.cjs
$env:CATALOG_BROWSER = 'chrome'
node --test tests/planner.test.cjs
git diff --check
```

The complete suite passed **30 tests in Edge and 30 in Chrome**, without browser script errors. Test output was captured in `test-results/use-offline-msedge.log` and `test-results/use-offline-chrome.log`. Tests use isolated browser contexts, disposable plans and mocked clipboard writes.

After version finalization, the v1.2.3 release build passed the complete **30-test suite in each browser** again. An exact source comparison confirmed that version labels are the only application changes since the approved preview. Release logs are `test-results/v1.2.3-local-msedge.log` and `test-results/v1.2.3-local-chrome.log`; generated logs and screenshots are excluded from Git.

- The guide opens by mouse and Enter from all four views. Tab and Shift+Tab reach the release link and Close; background controls cannot take focus while the dialog is modal. Close and Escape restore focus to Use Offline.
- Opening and closing preserve the URL, selected course queue and existing two-plan book. Reading the guide from an offline file leaves empty storage unchanged.
- The release link points to the repository's latest release in a separate tab with `noopener noreferrer`.
- GitHub's latest-release endpoint resolved to v1.2.2 during validation. Its source ZIP downloaded successfully, and its index.html exactly matched that release after line-ending normalization.
- At 1,440, 760 and 360 pixels, the header controls and dialog fit without horizontal overflow. Screenshots `test-results/use-offline-WIDTH.png` were visually reviewed.
- Additional Edge inspection confirmed the guide scrolls internally at 360 × 640, Close stays reachable, and reading it leaves browser storage unchanged. Header layouts were checked in all four views at 1,161, 1,160, 990, 721, 720, 481, 480 and 360 pixels.
- An exact script comparison with v1.2.2 confirmed that the sole JavaScript addition opens the dialog. All existing application logic and catalog data remain unchanged. Local documentation links resolve.

The existing suite still covers current and legacy course links, search and filters, activity paths, both queue scopes, optional mastery, overlapping routes, independent named plans, reload, full/batched clipboard output, JSON round trips, invalid imports, unavailable storage and offline use.

## Review checklist

1. Extract the source or preview ZIP, open `index.html`, and select Use Offline beside the feedback links. Review the download, extraction, startup and update instructions and the plan-transfer note.
2. Follow the latest-release link and confirm the Source code (zip) option under Assets. Return to the preview and try Close and Escape; the original view and plans should stay intact.
3. Try the window at a narrow width and short height. Its content should scroll within the window, with Close reachable. Open the guide from Skill Catalog, Doctrine Fits and My Training Plans as well as Home.

The preview ZIP is generated from the tested development commit and excludes dependencies, browser profiles, generated output and older previews. Opening an extracted file may use separate storage from the hosted catalog; keep JSON backups of real plans before moving files.

## Production verification

After publishing, verify the successful Pages build references the merged main commit and compare the public HTML with that commit. Run the suite against the public site using isolated browser storage:

```powershell
$env:CATALOG_URL = 'https://mcaydru-alt.github.io/eve-skill-plans/'
$env:CATALOG_BROWSER = 'msedge'
node --test tests/planner.test.cjs
```

Offline cases continue to use the repository's index.html. Confirm that the guide's latest-release link now resolves to v1.2.3 and that the release source ZIP contains the same index.html as the tagged main commit.

## Limits

Narrow layouts use desktop browser viewports. Physical mobile devices, touch interactions, screen readers, Firefox and Safari were not tested. Clipboard output is mocked; importing into the EVE client was not tested. This is a help and layout change, with no skill-data audit or storage migration.
