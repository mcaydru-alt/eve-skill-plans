# Working on the EVE Online Skill Plan Catalog

## Start here

1. Read [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) for decisions, examples and the handoff. Check [README.md](README.md), [CHANGELOG.md](CHANGELOG.md) and [ROADMAP.md](ROADMAP.md) for the relevant feature.
2. Run `git status -sb`, `git remote get-url origin` and `git log -1 --oneline`. Confirm the repository is `mcaydru-alt/eve-skill-plans`. Preserve existing edits, including untracked files. Use the repository copy of `index.html`, never an old preview from a parent directory.
3. Check the current release and open milestone before planning work. Treat the roadmap as proposals. The maintainer decides scope and release timing.

## Development and approval

- Use the permanent `development` branch for changes. Keep `main` as the GitHub Pages production branch. Milestones group work by release. They do not require new branches.
- Prefer Git and GitHub CLI. Avoid taking control of Chrome for routine uploads. Confirm access from the current session before claiming a push succeeded. Keep tokens, personal data and private doctrine fits out of files, logs and chat.
- Test the development build and give the maintainer a preview or a downloadable archive of the tested commit. Include a short checklist and identify any untested behavior.
- **Wait for explicit maintainer approval of the tested version before merging into main.** Never infer release authorization from a roadmap, milestone, prior release or passing tests. Preserve both branches and existing release tags.
- When authorized to release, finalize the version and date, update README and CHANGELOG, and reconcile ROADMAP with completed work. Merge via a pull request linked to the appropriate milestone. Publish the requested tag from the merged main commit. Verify Pages deployment and test the public URL. Close the completed milestone and report links and any limitations.
- Keep this guide concise. Update PROJECT_CONTEXT when durable decisions change. Do not treat historical handoff notes as current permissions.

## Product and content

- Keep the catalog free, unofficial, faction neutral and approachable for a first-time pilot. Preserve offline use and the ability to plan without an account. Make new features easy to find without crowding the catalog.
- Use subject, course number and a descriptive title. Prefer variants for alternate factions, hulls and roles that share a learning objective. Preserve prerequisite progression and documented standalone routes.
- Write natural EVE terminology in plain language. Explain who benefits, why they would train and which capabilities improve. Avoid practical scenario sections, padding and generic recommendations.
- Keep each complete **copied** description under 1,000 characters, counting line breaks as CRLF. Include applicable prerequisites, clone eligibility, SP, time, target pilot, description and key capabilities. Keep supplemental UI guidance outside the copied text.
- Check current mechanical requirements against reliable game data when changing plans. Distinguish mandatory prerequisites, recommended proficiency and optional mastery. A hull unlock alone does not guarantee a pilot can use the intended fit. Never claim an audit or source version that was not verified.
- Respect each selected faction, specialization and resource through the full chain. Count each skill level once, in valid order. Keep mastery opt-in. Preserve existing deep links, clipboard formats, saved plans and JSON backups.

## Verification

Use the checks relevant to the change. Record the exact tests run. The shipped v1.2.0 repository has no bundled test runner. Do not assume scripts outside the checkout are available.

- Inspect the diff and run `git diff --check`. For data changes, compare course and route counts, validate prerequisite references and cycles, level order, duplicate levels, SP, Alpha eligibility, descriptions, mastery and next-course links.
- Exercise search, filters, specialization switching, activity paths, legacy links and both queue scopes. Compare full and batched clipboard output. Check desktop and narrow mobile widths and offline loading.
- For planner changes, test overlapping routes, reordering, removal, optional mastery, reload, independent named plans, JSON round trips and invalid imports. Use disposable test data. Never clear a pilot's existing plans.
- Verify saved-data migrations against existing exports before changing storage formats. Handle unavailable browser storage with a visible warning and retain an export option.
