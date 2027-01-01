# Training progress placeholder — v1.2.5 validation

The maintainer approved tested development preview `f29e6e397b0a` for release as v1.2.5 on 31 December 2026. Release preparation updates the displayed version and documentation only; application behavior matches the approved preview.

The maintainer requested a progress bar inspired by the in-game plan display and explicitly selected a placeholder until EVE integration is available. My Training Plans now ends with a Training progress panel, an unfilled rail and a Completed, In training and Remaining legend. Awaiting EVE integration and a short explanation make the missing data explicit. The panel is visible for empty and populated plans.

This is static HTML and CSS. It records no completion, queued skills, training status or percentages. The rail is decorative and hidden from assistive technology; the containing note has a heading and readable explanation. No ARIA numeric progress value is reported. Existing estimates remain estimates from zero.

All application JavaScript, catalog data, saved-plan storage and JSON export/import code exactly match v1.2.4. There is no migration or new data format. Character-profile implementation and integration timing remain planning decisions.

## Checks and results

The eight relevant planner regressions passed in both Edge and Chrome:

```powershell
$env:CATALOG_URL = ''
$taskRelevantTests = 'multiple plans require confirmation|overlap, reorder|new, renamed|unavailable storage|Home saved-plan|offline'
$env:CATALOG_BROWSER = 'msedge'
node --test --test-name-pattern=$taskRelevantTests tests/planner.test.cjs
$env:CATALOG_BROWSER = 'chrome'
node --test --test-name-pattern=$taskRelevantTests tests/planner.test.cjs
git diff --check
```

Logs are `test-results/progress-placeholder-msedge.log` and `test-results/progress-placeholder-chrome.log`. These checks cover destination selection, overlapping routes, reorder/removal, full/batched clipboard output, named plans, JSON round trips and invalid imports, unavailable storage, Home's saved-plan selection and offline use. Test data is disposable, clipboard writes are mocked, and browser contexts are isolated.

After version finalization, the same eight regressions passed again in each browser for v1.2.5. An exact comparison confirmed that version labels are the only application changes since the approved preview, and all JavaScript remains identical to v1.2.4. Release logs are `test-results/v1.2.5-local-msedge.log` and `test-results/v1.2.5-local-chrome.log`; generated output is excluded from Git.

Additional offline Edge inspection at 1,440, 760 and 360 pixels confirmed:

- The panel is visible on initial empty plans without creating browser storage.
- Populated and independent named plans retain the placeholder through selection, reload and returning from other views.
- Reading the panel leaves the selected plan book and combined queue unchanged.
- The rail contains no filled segment, percentage, numeric progress value or input controls.
- The panel fits without horizontal overflow, and no browser script errors occur.

Screenshots use `test-results/progress-placeholder-panel-WIDTH.png`, `progress-placeholder-empty-WIDTH.png` and `progress-placeholder-plan-WIDTH.png`. Desktop, tablet and narrow views were visually reviewed. No new automated test was added for this reversible markup-only placeholder; relevant existing regressions and direct browser inspection were used.

## Review checklist

1. Extract the source or preview ZIP and open index.html. Open My Training Plans and review the placeholder at the bottom, including the explanation and legend.
2. Open a populated plan or add a disposable course. Confirm the same placeholder appears below its goals and combined queue; it should not display an invented percentage or training status.
3. Try a narrow window, switch between named plans, and reload. Existing plans, priorities, mastery choices and copied queues should retain their behavior.

The preview ZIP is generated from the tested development commit and excludes dependencies, generated output, browser profiles and older previews. Downloaded files may use separate browser storage from the hosted site; keep JSON backups when moving copies.

## Production verification

After publishing, verify the successful Pages build references the merged main commit and compare the public HTML with that commit. Run the relevant regressions against the public site using disposable browser storage:

```powershell
$env:CATALOG_URL = 'https://mcaydru-alt.github.io/eve-skill-plans/'
$taskRelevantTests = 'multiple plans require confirmation|overlap, reorder|new, renamed|unavailable storage|Home saved-plan|offline'
$env:CATALOG_BROWSER = 'msedge'
node --test --test-name-pattern=$taskRelevantTests tests/planner.test.cjs
```

Offline cases continue to use the repository's index.html. Inspect the placeholder at desktop, tablet and narrow widths with empty and populated plans. Verify it shows no numeric progress or controls and leaves saved data unchanged. Confirm the latest release is v1.2.5 and its source ZIP contains the tagged app.

## Limits

Physical mobile devices, touch interactions, screen readers, Firefox, Safari and EVE client import were not tested. This placeholder does not read or verify in-game character progress or audit skill requirements.
