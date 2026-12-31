# EVE Online Skill Plan Catalog roadmap

[Live catalog](https://mcaydru-alt.github.io/eve-skill-plans/) · [Milestones](https://github.com/mcaydru-alt/eve-skill-plans/milestones) · [Feedback](https://github.com/mcaydru-alt/eve-skill-plans/issues/new/choose)

We want pilots to find a goal, build a queue, and see what they can fly along the way. This is an independent community project for EVE University members and other pilots. The milestones describe planned work. Release dates depend on testing and feedback.

## Completed

### [v1.2.0](https://github.com/mcaydru-alt/eve-skill-plans/milestone/1) — Personal Training Planner

Released with named plans that combine courses while keeping each selected ship, specialization and optional mastery choice. The planner includes prerequisites, removes repeated levels and calculates combined SP, training time and clone requirements. Pilots can reorder or remove goals, save plans locally, transfer them as files and copy queues in batches.

### [v1.2.1](https://github.com/mcaydru-alt/eve-skill-plans/milestone/10) — Plan Destination Chooser

Added a destination dropdown pop-up when a pilot has multiple training plans, so courses can be added to another plan from the catalog. Single-plan adding, offline use, saved plans and JSON backups retain their existing behavior. The maintainer approved the tested preview for this patch release.

## Current development

Build and review a compact Home page before moving into character profiles. The base URL opens Home with search and four entry cards. Career controls and the existing activity paths live in the Skill Catalog; the ten activity buttons form a separate labeled, collapsible group below the career buttons. Home's activity entry opens that group. Course and legacy links must continue opening directly, and offline use must remain available. This preview is on development and requires explicit maintainer approval before merging into main. Its release version and timing are not yet assigned.

The development navigation also includes a Doctrine Fits placeholder beside Skill Catalog, containing only a heading and explanation. Implementing doctrine fits and their training requirements remains future work.

## Next up

[v1.3.0 — Character Profiles and Progress Tracking](https://github.com/mcaydru-alt/eve-skill-plans/milestone/2) is next for planning. Settle profile ownership of existing plans and backward-compatible import before implementation. Its scope and release timing remain subject to maintainer decisions.

## Planned releases

| Version | Focus | What pilots will be able to do |
| --- | --- | --- |
| [v1.3.0](https://github.com/mcaydru-alt/eve-skill-plans/milestone/2) | Character Profiles and Progress Tracking | Keep separate local profiles, record completed levels and see remaining SP and time. |
| [v1.4.0](https://github.com/mcaydru-alt/eve-skill-plans/milestone/3) | Career Paths and Recommendations | Choose goals, clone state and preferences, then follow suggested milestones with explanations. |
| [v1.5.0](https://github.com/mcaydru-alt/eve-skill-plans/milestone/4) | Ship and Doctrine Readiness | Compare skills against hulls and imported fits. Distinguish module skills from supporting skills and fitting simulation. Include only approved public doctrines with sources and review dates. |
| [v1.6.0](https://github.com/mcaydru-alt/eve-skill-plans/milestone/5) | Training Optimization | Compare attributes, implants and remaps, estimate completion dates and identify required skillbooks. |
| [v1.7.0](https://github.com/mcaydru-alt/eve-skill-plans/milestone/6) | E-UNI Learning Resources | Find relevant UniWiki guides, classes and official training resources alongside courses. |
| [v2.0.0](https://github.com/mcaydru-alt/eve-skill-plans/milestone/7) | EVE Online Character Integration | Opt in to read-only EVE SSO and ESI skill and queue updates after a privacy and hosting review. |
| [v2.1.0](https://github.com/mcaydru-alt/eve-skill-plans/milestone/8) | Personalized Pilot Dashboard | See active goals, progress, accessible ships and suggested next steps. |
| [v2.2.0](https://github.com/mcaydru-alt/eve-skill-plans/milestone/9) | Instructor and Mentor Tools | Share custom training paths, class preparation lists and voluntary progress summaries. |

## Release principles

- Keep the catalog free, faction neutral and usable offline without signing in. Keep mastery optional.
- Keep character data private by default. Never publish restricted doctrine fits.
- Validate prerequisites, training totals, route choices, clipboard exports and the 1,000-character description limit as the catalog changes.
- Stage work on development. Test and obtain maintainer approval before merging to main and publishing a release.
