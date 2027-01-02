# Changelog

[Open the catalog](https://mcaydru-alt.github.io/eve-skill-plans/) · [GitHub releases](https://github.com/mcaydru-alt/eve-skill-plans/releases)

## Unreleased — development prototype

- Connected saved plans to optional EVE character assignments and SP-weighted training progress. Added explicit per-plan ownership, remaining-queue copy/batches, snapshot refresh and safe character forgetting. Existing plans migrate into a separate versioned book and start unassigned; the original save remains untouched for recovery. Plan backups retain `eve-plan-1` and imports remain unassigned copies. Skill snapshots and tokens remain in memory. The integrated callback is now `index.html`; see [setup and recovery](docs/character-progress.md). Development only; no main merge or release authorized.

- Added an optional read-only EVE SSO/ESI prototype, linked from My Training Plans. A separate page verifies one character, reads skills and queue, and displays snapshot timing and trained versus active levels. Includes public Client ID setup, PKCE sign-in, session expiry, refresh and disconnect. Tokens and character snapshots stay in memory; existing plan storage, JSON backups, copied queues and the progress placeholder are unchanged. No merge to main or release is authorized. See [setup and limits](docs/eve-integration-prototype.md).

## [v1.2.5](https://github.com/mcaydru-alt/eve-skill-plans/releases/tag/v1.2.5) — 31 December 2026

- Added a Training progress placeholder at the bottom of My Training Plans, including empty plans. An unfilled bar and Completed, In training and Remaining legend reserve space for future EVE character integration. The placeholder shows no percentage, training status or progress controls; saved plans, queues and JSON backups are unchanged.

## [v1.2.4](https://github.com/mcaydru-alt/eve-skill-plans/releases/tag/v1.2.4) — 31 December 2026

- Ordered Soldier of Fortune's unsearched course list by its existing subject sequence, starting with Combat, Tackle, EWAR and Logistics. Retained all eight SOE courses as specialist combat and fleet-support choices later in the list. Search results, training-path order, course content and saved plans are unchanged.

## [v1.2.3](https://github.com/mcaydru-alt/eve-skill-plans/releases/tag/v1.2.3) — 31 December 2026

- Added a Use Offline button beside the feedback controls. Its window explains how to download the latest release ZIP, extract it, open index.html, update an offline copy, and transfer named plans with JSON backups. The guide supports keyboard navigation, Close and Escape, and leaves the current view and saved plans unchanged.

## [v1.2.2](https://github.com/mcaydru-alt/eve-skill-plans/releases/tag/v1.2.2) — 31 December 2026

- Added a Home page at the base URL with search, CORE 101 guidance, catalog browsing, an activity-path entry and a saved-plan selector. Kept existing course and legacy links working directly.
- Put all ten activity buttons in a clearly separated, collapsible Activity paths group below the catalog's career buttons. Its title and subtitle stay visible when collapsed. It starts expanded; collapsing preserves the selected path, and Home's activity entry opens it automatically. Duplicate career, activity and help sections are removed from Home.
- Moved the subject and suggested training path dropdowns below How to Use This Catalog, placed the Unofficial pilot guide notice inside the guide, and tightened the spacing around optional mastery guidance.
- Added Home, Skill Catalog and My Training Plans navigation with URL-aware Back, Forward and reload behavior. The Home page and existing planner continue working offline with the same storage and backup formats.
- Added a Doctrine Fits tab beside Skill Catalog. Its heading and explanation reserve space for future corporation doctrine fits and training requirements, with direct `#doctrines` navigation and offline support.
- Added local-saving and JSON backup guidance beside the plan controls. Expandable notes explain privacy, normal website updates, device/browser limits, private browsing and separate storage for other copies of the site.
- Expanded the browser regression suite to cover Home, saved-plan selection, 297 current course/role links, seven legacy links and desktop, tablet and narrow layouts.

## [v1.2.1](https://github.com/mcaydru-alt/eve-skill-plans/releases/tag/v1.2.1) — 31 December 2026

- When multiple training plans exist, **Add to Training Plan** opens a pop-up with a destination dropdown. The current plan is selected initially. A successful add makes the destination active; Cancel and Escape leave plans unchanged. With one plan, adding stays immediate.
- Added repeatable browser regression tests for the planner and destination chooser. The catalog remains a standalone offline HTML file, and saved plans and JSON backups keep their existing formats.

## [v1.2.0](https://github.com/mcaydru-alt/eve-skill-plans/releases/tag/v1.2.0) — 31 December 2026

- Added **My Training Plan**. Combine courses across subjects while keeping each goal's ship, specialization and selected mastery skills.
- Include prerequisites automatically, count shared levels once and show combined SP, training time and clone requirements from zero.
- Reorder goals by dragging or using the arrows. Remove a goal while retaining skills needed elsewhere.
- Copy the full queue or numbered batches of up to 150 levels for EVE.
- Save named plans in the browser and transfer individual plans using JSON export and import.
- Added the [roadmap](ROADMAP.md) and [release milestones](https://github.com/mcaydru-alt/eve-skill-plans/milestones).

## [v1.1.0](https://github.com/mcaydru-alt/eve-skill-plans/releases/tag/v1.1.0) — 31 December 2026

- Reorganized Sisters of EVE into eight courses with 13 training options. The seven combat options moved from Pirate Ships to Sisters of EVE.
- Added specialization-specific prerequisites, queue selection, training estimates and mastery links. Astero and Stratios exploration plans remain standalone.
- Updated career filters for Sisters of EVE, SoCT, CONCORD and Tech III. Astero and Stratios now default to Exploration under Explorer and Combat under Enforcer and Soldier of Fortune.
- The catalog now lists 292 courses, 854 training options and 10 activity paths. All 7,388 optional mastery recommendations are retained.
- Clarified how to copy a personal skill plan into EVE. Added bug report and skill plan suggestion forms and linked them beside the catalog title.

- Expanded the [README](README.md) with a quick start, offline instructions and guidance for reporting issues.
- Added this changelog and a Discord announcement in the docs folder.

## [v1.0.0](https://github.com/mcaydru-alt/eve-skill-plans/releases/tag/v1.0.0) — 31 December 2026

First public release of the EVE Online Skill Plan Catalog.

- Browse 290 courses and 10 activity paths, or search by ship, skill or course number.
- Choose from 854 course variants covering faction, weapon and role choices.
- Copy a single course or include prerequisites. Combined queues remove repeated skill levels.
- Compare training estimates for Alpha and Omega clones and check the free Alpha training limit.
- Choose from 7,388 optional mastery recommendations across 270 courses. The other 20 courses offer completion or next-step guidance.
- Open the catalog online or use the standalone `index.html` offline.
