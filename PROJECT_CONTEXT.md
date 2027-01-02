# EVE Online Skill Plan Catalog — project handoff

Last reviewed 31 December 2026 for v1.2.5 and the subsequent development-only read-only EVE prototype. This records the decisions behind the project. Consult Git history and GitHub for later changes.

[Live catalog](https://mcaydru-alt.github.io/eve-skill-plans/) · [Repository](https://github.com/mcaydru-alt/eve-skill-plans) · [Releases](https://github.com/mcaydru-alt/eve-skill-plans/releases) · [Milestones](https://github.com/mcaydru-alt/eve-skill-plans/milestones)

## What we are building

Help EVE University members and other pilots decide what to train, understand why, and assemble a queue they can import into EVE. The catalog grew out of E-UNI training plans and now includes community-designed extensions. Keep the unofficial disclaimer. Pilots should check current corporation plans, fits and doctrine requirements in game.

The audience includes brand-new pilots. Avoid assumptions based on the maintainer's own characters, preferred factions, existing skills or number of accounts. Preserve the quick path from ship search to a usable queue even as the planner grows.

## Release baseline

| Release | Decisions and changes |
| --- | --- |
| [v1.0.0](https://github.com/mcaydru-alt/eve-skill-plans/releases/tag/v1.0.0) | First public release with 290 courses and ten activity paths. |
| [v1.1.0](https://github.com/mcaydru-alt/eve-skill-plans/releases/tag/v1.1.0) | Grouped 13 Sisters of EVE options into eight courses. Moved seven combat options out of Pirate Ships. Revised career filters and added direct feedback links. |
| [v1.2.0](https://github.com/mcaydru-alt/eve-skill-plans/releases/tag/v1.2.0) | Added My Training Plan. [PR #7](https://github.com/mcaydru-alt/eve-skill-plans/pull/7) merged into main at `14e469e`. [Milestone #1](https://github.com/mcaydru-alt/eve-skill-plans/milestone/1) closed. Pages and the live planner were verified. |
| [v1.2.1](https://github.com/mcaydru-alt/eve-skill-plans/releases/tag/v1.2.1) | Added a destination dropdown pop-up when adding to multiple plans. The maintainer approved tested preview `441f9a2` for release. [Milestone #10](https://github.com/mcaydru-alt/eve-skill-plans/milestone/10) tracks this patch separately from v1.3.0. Saved-plan and export formats are unchanged. |
| [v1.2.2](https://github.com/mcaydru-alt/eve-skill-plans/releases/tag/v1.2.2) | Added Home, catalog navigation and layout improvements, local-save guidance, and a heading-and-explanation Doctrine Fits placeholder. The maintainer explicitly approved tested preview `a96e046` for release through [milestone #11](https://github.com/mcaydru-alt/eve-skill-plans/milestone/11). Course data, saved-plan and export formats are unchanged. |
| [v1.2.3](https://github.com/mcaydru-alt/eve-skill-plans/releases/tag/v1.2.3) | Added the Use Offline button and download, startup, update and plan-transfer guide beside the feedback controls. The maintainer explicitly approved tested preview `420f980` for release through [milestone #12](https://github.com/mcaydru-alt/eve-skill-plans/milestone/12). Course data, queues, saved-plan and export formats are unchanged. |
| [v1.2.4](https://github.com/mcaydru-alt/eve-skill-plans/releases/tag/v1.2.4) | Ordered Soldier of Fortune's unsearched list with Combat first, followed by core fleet roles and other advanced and faction groups. All eight SOE courses remain available. The maintainer explicitly approved tested preview `c6e6a65` for release through [milestone #13](https://github.com/mcaydru-alt/eve-skill-plans/milestone/13). Course data, search, paths, queues and saved-plan formats are unchanged. |
| [v1.2.5](https://github.com/mcaydru-alt/eve-skill-plans/releases/tag/v1.2.5) | Added a static Training progress footer in My Training Plans, labelled Awaiting EVE integration. The maintainer explicitly approved tested preview `f29e6e3` for release through [milestone #14](https://github.com/mcaydru-alt/eve-skill-plans/milestone/14). No progress tracking, JavaScript, storage or export changes are included. |

At the v1.2.0 handoff, development commit `4ef15ad` and the v1.2.0 merge had the same files. The catalog still has **292 courses, 854 training options and 10 activity paths** in v1.2.1. The published **7,388 mastery recommendations** count is the sum of rows in `masteryRoutes`. The four focused Mining 302 resource options have another ten rows in `masteryResources`, counted separately. These are regression baselines, not permanent quotas.

## Why the curriculum works this way

- **Organization.** Career filters keep the main page manageable. Courses can appear under multiple relevant filters without becoming duplicates. Ships provides a hull-oriented entry point. Activity paths reuse courses instead of creating parallel copies.
- **Soldier of Fortune ordering.** Since v1.2.4, sort its unsearched course list by the existing `groups` subject sequence, starting with Combat, Tackle, EWAR and Logistics. Keep order within each subject, exact ship search, selected paths and other careers unchanged. All eight SOE courses remain as specialist combat and fleet-support options. SOE 310 includes armor-burst upgrades but follows SOE 301 Exploration; it is an advanced mixed-purpose option, not the continuation of SOE 301 Combat Support. The maintainer approved preview `c6e6a65` for this release. See [career review](docs/soldier-of-fortune-review.md).
- **Progression.** Start new pilots with CORE 101. The original 6, 30, 60 and 90-day plans informed the extended 120, 150 and 180-day progression. Omega and Magic 14 training build on that foundation. Navigation is integrated into CORE, including Fuel Conservation III and IV in CORE 401 and 402.
- **Independent careers.** Mining can include skills also taught in Industry. Hauling has its own curriculum. PI 210 covers PI transport including Deluge and Torrent, while PI 310 covers the Avalanche. Trade includes contracts and jump clones. Deduplicate overlapping training when combining goals.
- **Variants.** Preserve viable alternatives across all four empires where applicable, including Amarr missiles. Never let browsing another faction silently change a saved route. Use ship-specific support skills where they materially improve performance.
- **Sisters of EVE.** SOE 101 Astero and SOE 201 Stratios exploration are independent entry points. Each includes both Amarr and Gallente training regardless of prior selections. Combat follows SOE 101 Combat into 201 Combat, with optional upgrades in 110 and 210. The Nestor does not require the Odysseus. Keep exploration and combat defaults appropriate to their career filters.
- **Mastery.** Three stars indicate a central capability, two a useful improvement, one a fit-dependent choice. Remove weak or unrelated recommendations. Use completion notices and clickable next courses when appropriate. PI 201 reaches maximum planetary management proficiency and points to PI 210. Avoid resurrecting the old “Since the checkpoint” panel.

## Where to look in the code

The app is a self-contained `index.html` with embedded CSS, JavaScript and large data literals. No build or backend is required. Avoid reformatting unrelated data. The prior development workspace included external generation and test scripts that were never committed; current portable browser tests are documented below.

| Area | Entry points |
| --- | --- |
| Course data and navigation | `data`, `choices`, `applyLine`, `setSOE`, `choose`, `courseHash`, `fromHash` |
| Training and activities | `chain`, `skillInfo`, `estimate`, `drawQueue`, `paths`, `activities`, `focusQueues` |
| Optional upgrades | `masteryRoutes`, `masteryResources`, `courseNotices`, `showMastery` |
| Personal planner | Search for `eve.personalPlans.v1`, then inspect `capture`, `resolve`, `validate`, `save` and `draw` |
| Home and view navigation | `homeView`, `doctrineView`, `showView`, `fromHash`, `homePlanSummary`; `catalogActivities` and `activityLinks` provide catalog activity buttons using the existing paths |

The course view offers course-only or full prerequisite queues. The planner always includes prerequisites and checked mastery. It stores the selected route as course ID and variant pairs, a resource focus and mastery levels. Re-adding an identical route can update its mastery choices. Changing priorities changes the order of first occurrence. Removing a goal retains any levels needed by remaining goals.

The browser stores named plans under `eve.personalPlans.v1`. An `eve-plan-1` JSON export contains one plan. Import creates a separate copy. Offline and hosted copies may have separate storage. Avoid destructive migrations. Currently named plans do not represent verified character skill records.

Since v1.2.5, the planner has a static Training progress footer with an unfilled rail and Completed, In training and Remaining legend. The maintainer explicitly chose a placeholder until EVE integration is available, rather than manual percentages or skill tracking, and approved preview `f29e6e3` for release. It shows Awaiting EVE integration, including for empty plans, and makes no JavaScript, storage or export changes. It has no numeric progress or progress controls. Profile ownership and integration timing remain under discussion; this approval does not authorize a manual character tracker or a later release. See [placeholder validation](docs/plan-progress-placeholder-validation.md).

The maintainer subsequently authorized a **read-only EVE integration prototype on development**, explicitly preserving existing plans and prohibiting a merge to main. `eve-prototype.html`, linked from the planner footer, isolates PKCE sign-in, verified identity, skill and queue reads from the existing planner. The prototype never accesses `eve.personalPlans.v1`; `eve-plan-1` backups and all queues are unchanged. Access tokens and snapshots remain in memory; refresh tokens are discarded. Only the public Client ID is remembered separately, with one-time PKCE/state in temporary session storage. See [setup and privacy](docs/eve-integration-prototype.md) and [validation](docs/eve-integration-validation.md). Real sign-in requires a maintainer-owned EVE application and consent; do not request its secret or credentials. No profile migration, manual tracker, calculated plan progress or later release is authorized by this prototype request.

Since v1.2.3, Use Offline sits beside the two feedback links in every view. A native dialog explains downloading the latest stable release's source ZIP, extracting it, opening index.html, manual updates, and moving named plans with JSON export/import. The release link opens in another tab; reading and closing the guide preserves the current URL, queue and saved data, and native Close/Escape restores focus to the opener. The maintainer approved preview `420f980` for this release. See [offline-help validation](docs/offline-help-validation.md).

The planner's How your plans are saved panel keeps local-saving, normal-update and per-plan JSON backup guidance visible beside the plan controls. Expandable notes explain privacy, device/browser/profile limits, private browsing and separate storage for another domain or offline copy. Reading these notes does not change saved data; no storage format or migration is added.

Since v1.2.1, **Add to Training Plan** opens a destination pop-up when multiple plans exist. It defaults to the active plan. Confirming a new goal or mastery update makes the destination active, so **View plan** opens it. Cancel and Escape leave the active plan and goals unchanged. With one plan, adding stays immediate. Stored plan and export formats are unchanged. See [validation notes](docs/plan-chooser-validation.md).

Repeatable browser tests now live in `tests/planner.test.cjs`, with Playwright as a development-only dependency. Use the commands in README. The application itself still needs no build, server or packages. Tests create isolated contexts, use disposable plans and mock clipboard writes.

Since v1.2.2, an empty fragment shows Home instead of automatically selecting CORE 101. Existing course and legacy fragments open the catalog directly; `#catalog` opens the catalog, `#plans` opens the planner, and `#activities` opens and focuses the catalog's activity choices. Home clears the fragment using browser history, and Back, Forward and reload honor it. A catalog view can display a selected course while retaining `#catalog`; choosing a course creates its existing course link.

Doctrine Fits sits between Skill Catalog and My Training Plans in the navigation. Its `#doctrines` view contains only a heading and an explanation of future corporation doctrine fits and training requirements. It works offline and follows Back, Forward and reload without changing saved plans. Fit data, officer controls, publishing and fit-to-queue functionality remain future work requiring their own scope and approval.

Home keeps search and four entry cards. Career controls and ten activity buttons belong in the catalog, with activities in a clearly separated labeled group below careers. Activity paths uses a native disclosure, initially expanded; its title and subtitle remain visible when collapsed. Collapsing leaves the selected path and plans unchanged, and the Home activity link reopens it. No collapse preference is stored. The unofficial pilot notice is inside How to Use This Catalog, after compact optional mastery guidance; the subject and suggested training path dropdowns follow the complete guide in visual and reading order. Home has no lower career list, activity accordion or help section. Its plan selector uses the same `eve.personalPlans.v1` book; choosing a name updates its goal summary, and Open plan makes that plan active. No character profiles, progress tracking, schema migration or account connection is included. The maintainer approved this Home and Doctrine Fits preview for v1.2.2. See [Home and Doctrine Fits validation](docs/home-page-validation.md).

Time estimates assume zero prior training at 1,800 SP/h Omega and 900 SP/h Alpha. Check skill-specific Alpha caps separately from the 5 million SP free training limit. Clipboard queues use one skill and numeric level per line, with optional batches of up to 150 entries.

## Useful regression examples

- CORE 101 plus 102 produced 163 unique levels, 64 repeated levels removed and 973,804 SP in the live v1.2.0 test. Verify batches of 150 and 13 and reload persistence.
- SOE 201 Exploration starts standalone. SOE 201 Combat adds SOE 101 Combat. Both roles must coexist in one plan.
- Searching Ishtar should select Combat 410, Gallente Drones, with relevant mastery. Check all four Mining 302 resource choices independently.
- The release was tested across all 854 options against existing catalog queues. Matching the catalog is a consistency check, not independent validation of current CCP requirements.

## Resume after restarting Codex

1. Read [AGENTS.md](AGENTS.md). Check the branch and working tree. Preserve these two local handoff files if still untracked.
2. Confirm GitHub access from the new session. The maintainer verified ADMIN in Windows PowerShell. The earlier sandbox could read the repo but could not use stored credentials for Git pushes. Check `gh api user --jq .login`, `gh repo view mcaydru-alt/eve-skill-plans --json viewerPermission` and `git push --dry-run origin HEAD:development` from the repository. A dry run makes no remote change. A successful real push remains separate evidence. Prefer direct Git over Chrome uploads.
3. The next planned milestone is [v1.3.0 — Character Profiles and Progress Tracking](https://github.com/mcaydru-alt/eve-skill-plans/milestone/2). Confirm the latest release status on GitHub when resuming. The current request authorizes only the read-only EVE prototype on development; do not merge or release it without explicit review approval.
4. Review the prototype and complete registered-client sign-in checks before settling v1.3.0 profiles and progress. The maintainer questioned duplicating integration with a manual tracker. Manual skill tracking, plan ownership migration and calculated progress remain unapproved. Intended migration direction: old plans remain unassigned until an explicit owner choice; retain the old save for recovery and preserve legacy imports. Integration was originally proposed for v2.0.0, but the maintainer has now authorized this earlier read-only prototype. Later timing remains a decision for the maintainer.

See [ROADMAP.md](ROADMAP.md) for later milestones, [README.md](README.md) for pilot instructions and [CHANGELOG.md](CHANGELOG.md) for release history. Keep this handoff free of credentials, private pilot information and internal corporation material.
