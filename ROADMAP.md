# EVE Online Skill Plan Catalog roadmap

[Live catalog](https://mcaydru-alt.github.io/eve-skill-plans/) · [Milestones](https://github.com/mcaydru-alt/eve-skill-plans/milestones) · [Feedback](https://github.com/mcaydru-alt/eve-skill-plans/issues/new/choose)

We want pilots to find a goal, build a queue, and see what they can fly along the way. This is an independent community project for EVE University members and other pilots. The milestones describe planned work. Release dates depend on testing and feedback.

## Completed

### [v1.2.0](https://github.com/mcaydru-alt/eve-skill-plans/milestone/1) — Personal Training Planner

Released with named plans that combine courses while keeping each selected ship, specialization and optional mastery choice. The planner includes prerequisites, removes repeated levels and calculates combined SP, training time and clone requirements. Pilots can reorder or remove goals, save plans locally, transfer them as files and copy queues in batches.

### [v1.2.1](https://github.com/mcaydru-alt/eve-skill-plans/milestone/10) — Plan Destination Chooser

Added a destination dropdown pop-up when a pilot has multiple training plans, so courses can be added to another plan from the catalog. Single-plan adding, offline use, saved plans and JSON backups retain their existing behavior. The maintainer approved the tested preview for this patch release.

### [v1.2.2](https://github.com/mcaydru-alt/eve-skill-plans/milestone/11) — Home and Doctrine Fits Placeholder

The base URL opens Home with search, CORE 101 guidance, catalog and activity entries, and saved plans. Career controls and ten collapsible activity buttons live in Skill Catalog, with filters below the usage guide. The planner explains local saving and JSON backups. Existing course and legacy links, offline use and saved-plan formats are preserved. The maintainer approved preview `a96e046` for this release.

Doctrine Fits sits beside Skill Catalog and contains only a heading and explanation. Implementing doctrine fits and their training requirements remains future work.

### [v1.2.3](https://github.com/mcaydru-alt/eve-skill-plans/milestone/12) — Use Offline Guide

Use Offline provides download, extraction, startup, update and JSON plan-transfer instructions from a button beside the feedback controls in all four views. The window supports keyboard navigation, Close and Escape without changing the current URL, queue or saved plans. The maintainer approved tested preview `420f980` for this release.

### [v1.2.4](https://github.com/mcaydru-alt/eve-skill-plans/milestone/13) — Soldier of Fortune Ordering

Soldier of Fortune starts with Combat 101 and the Combat courses, followed by Tackle, EWAR, Logistics and the remaining advanced and faction groups. All eight SOE courses remain available later as specialist combat and support choices. Search, training paths, other careers, course content and saved plans retain their existing behavior. The maintainer approved tested preview `c6e6a65` for this release.

### [v1.2.5](https://github.com/mcaydru-alt/eve-skill-plans/milestone/14) — Training Progress Placeholder

My Training Plans ends with an unfilled Training progress bar and a Completed, In training and Remaining legend, including for empty plans. It is labelled Awaiting EVE integration. The maintainer approved tested preview `f29e6e3` for this release. Manual tracking, profile implementation and integration timing remain separate scope decisions; saved plans, queues and JSON formats are unchanged.

## Next up

[v1.3.0 — Character Profiles and Progress Tracking](https://github.com/mcaydru-alt/eve-skill-plans/milestone/2) is in development. After reporting that the read-only sign-in checks passed with a real character, the maintainer authorized **character assignment and calculated plan progress on development**, preserving existing plans and explicitly prohibiting a main merge. The planner now assigns verified characters explicitly, compares its goals against one shared in-memory skill/queue snapshot and offers a separate remaining queue. See [usage, saving and recovery](docs/character-progress.md).

Existing plans are copied into a new versioned save and remain unassigned; the original save stays intact for recovery. Legacy exports remain compatible. Character names and assignments save locally, while skills and tokens clear on disconnect/reload. Final v1.3.0 scope, production hosting and release timing remain maintainer decisions. No manual tracker, merge or release is authorized.

## Planned releases

| Version | Focus | What pilots will be able to do |
| --- | --- | --- |
| [v1.3.0](https://github.com/mcaydru-alt/eve-skill-plans/milestone/2) | Character Profiles and Progress Tracking | In development: explicit character assignments, SP-weighted snapshot progress, remaining queues and protected migration of existing plans. Awaiting review; no main merge or release approved. |
| [v1.4.0](https://github.com/mcaydru-alt/eve-skill-plans/milestone/3) | Career Paths and Recommendations | Choose goals, clone state and preferences, then follow suggested milestones with explanations. |
| [v1.5.0](https://github.com/mcaydru-alt/eve-skill-plans/milestone/4) | Ship and Doctrine Readiness | Compare skills against hulls and imported fits. Distinguish module skills from supporting skills and fitting simulation. Include only approved public doctrines with sources and review dates. |
| [v1.6.0](https://github.com/mcaydru-alt/eve-skill-plans/milestone/5) | Training Optimization | Compare attributes, implants and remaps, estimate completion dates and identify required skillbooks. |
| [v1.7.0](https://github.com/mcaydru-alt/eve-skill-plans/milestone/6) | E-UNI Learning Resources | Find relevant UniWiki guides, classes and official training resources alongside courses. |
| [v2.0.0](https://github.com/mcaydru-alt/eve-skill-plans/milestone/7) | EVE Online Character Integration | Original integration proposal. A read-only prototype is now authorized earlier on development; reconcile this milestone after the prototype review and production hosting decision. |
| [v2.1.0](https://github.com/mcaydru-alt/eve-skill-plans/milestone/8) | Personalized Pilot Dashboard | See active goals, progress, accessible ships and suggested next steps. |
| [v2.2.0](https://github.com/mcaydru-alt/eve-skill-plans/milestone/9) | Instructor and Mentor Tools | Share custom training paths, class preparation lists and voluntary progress summaries. |

## Release principles

- Keep the catalog free, faction neutral and usable offline without signing in. Keep mastery optional.
- Keep character data private by default. Never publish restricted doctrine fits.
- Validate prerequisites, training totals, route choices, clipboard exports and the 1,000-character description limit as the catalog changes.
- Stage work on development. Test and obtain maintainer approval before merging to main and publishing a release.
