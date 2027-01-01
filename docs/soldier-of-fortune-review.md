# Soldier of Fortune — v1.2.4 ordering and SOE review

The maintainer approved tested development preview `c6e6a657bbbd` for release as v1.2.4 on 31 December 2026. Release preparation updates the displayed version and documentation only; application behavior matches the approved preview.

## Decision

Keep the SOE courses available as specialist PvP and fleet-support options, and make the normal Soldier of Fortune list start with Combat 101. Follow the career's existing subject sequence: Combat, Tackle, EWAR, Logistics, Fleet Command, then its other advanced and faction groups. Preserve the current order inside each subject.

The previous list followed the raw course-data order, where all eight SOE entries precede Combat. The subject dropdown already put Combat first, but did not control the course list. Since v1.2.4, this ordering applies to the unsearched Soldier of Fortune view only. Ship search, selected training paths and other career lists retain their existing behavior. Desktop and mobile use the same ordered results.

## Do SOE courses belong here?

Yes, as specialist choices. [EVE Academy's Soldier of Fortune guide](https://www.eveonline.com/eve-academy/careers/soldier-of-fortune) describes PvP roles including covert hunting and fleet support. An exploration-oriented faction can also provide ships for these roles. This is a career filter, not a requirement to train every listed course.

| Courses | Assessment |
| --- | --- |
| SOE 101 and 110 — Astero | Keep the Combat route and drone upgrade elective for covert hunting and tackle. UniWiki identifies the [Astero's PvP role](https://wiki.eveuniversity.org/Astero), despite its exploration focus. |
| SOE 201 and 210 — Stratios | Keep Combat and its weapons/drone elective as a covert combat option. The [Stratios](https://wiki.eveuniversity.org/Stratios) combines a covert cloak, drones and armor resistances; these support the catalog's combat specialization. |
| SOE 301 — Odysseus | Keep Combat Support as an optional command-burst branch. The [Odysseus](https://wiki.eveuniversity.org/Odysseus) supports armor bursts as well as expedition bursts. |
| SOE 310 — Odysseus advanced command | Keep as a niche advanced support option: the existing course includes Tech II armor bursts and burst specialization. It also includes expedition training and follows SOE 301 Exploration. It is a mixed-purpose route, not a short general PvP recommendation or a continuation of SOE 301 Combat Support. |
| SOE 302 and 320 — Nestor | Keep combat and logistics choices for specialized armor fleets. UniWiki explicitly identifies a [Nestor PvP fleet-logistics niche](https://wiki.eveuniversity.org/Nestor). |

Soldier of Fortune already defaults the multi-role SOE courses to Combat or Combat Support. SOE 310 has only Expedition Support, so it retains that role and its stated exploration prerequisite. Exploration specializations remain accessible for pilots who deliberately switch roles; saved routes preserve their own choices.

All eight SOE career memberships are retained. The review does not establish that these hulls suit a particular corporation doctrine or that their queues cover a particular fit. It does not change or independently audit skill prerequisites, SP, clone eligibility, copied descriptions or mastery recommendations.

## Verification

Run the existing suite from this checkout:

```powershell
$env:CATALOG_URL = ''
$env:CATALOG_BROWSER = 'msedge'
node --test tests/planner.test.cjs
$env:CATALOG_BROWSER = 'chrome'
node --test tests/planner.test.cjs
git diff --check
```

The complete suite passed **31 tests in Edge and 31 in Chrome**, without browser script errors. Logs are `test-results/soldier-order-msedge.log` and `test-results/soldier-order-chrome.log`. Tests use isolated contexts, disposable plans and mocked clipboard writes.

After version finalization, the v1.2.4 release build passed the complete **31-test suite in each browser** again. An exact source comparison confirmed that version labels are the only application changes since the approved preview. Release logs are `test-results/v1.2.4-local-msedge.log` and `test-results/v1.2.4-local-chrome.log`; generated logs and screenshots are excluded from Git.

During preview validation, an exact comparison with v1.2.3 confirmed that the four-line sort was the only application change; course data, queues and existing logic were identical. Browser inspection confirmed the other seven career/collection lists retain their original order. Offline screenshots at 1,440, 760 and 360 pixels were visually reviewed, with Combat 101 selected, no horizontal overflow and no storage writes. Images are `test-results/soldier-order-WIDTH.png`. Local documentation links and git diff --check pass.

The added regression checks all 13 Combat courses appear first, Combat 101 is selected on entering the career, and Tackle, EWAR and Logistics precede SOE. It checks matching desktop/mobile order, mobile selection, all eight SOE entries and their default roles, exact Astero/Nestor/Ishtar search, clearing search, a direct SOE Combat link, reload and unchanged disposable plans. The career still has 185 courses; the catalog retains 292 courses, 854 training options and ten activities.

## Review checklist

1. Extract the source or preview ZIP and open index.html. Open Skill Catalog, then Soldier of Fortune. Confirm Combat 101 is selected and the Combat courses appear first.
2. Select Sisters of EVE in the subject dropdown. Review the Combat and Combat Support defaults, and note SOE 310's Expedition Support role and SOE 301 Exploration prerequisite.
3. Return to all subjects and search for Astero, Nestor and Ishtar. Check a narrow window's course dropdown, an existing direct course link, and a saved plan.

## Production verification

After publishing, verify that the successful Pages build references the merged main commit and that the public HTML matches that commit. Run the suite against the deployed site using isolated browser storage:

```powershell
$env:CATALOG_URL = 'https://mcaydru-alt.github.io/eve-skill-plans/'
$env:CATALOG_BROWSER = 'msedge'
node --test tests/planner.test.cjs
```

Offline cases continue to use the repository's index.html. Confirm the latest release resolves to v1.2.4 and the source ZIP contains the tagged app.

## Limits

Browser checks use disposable data; physical mobile devices, touch, screen readers, Firefox, Safari and importing into the EVE client are not covered.
