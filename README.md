# EVE Online Skill Plan Catalog

**[Open the catalog](https://mcaydru-alt.github.io/eve-skill-plans/)** · [Report a bug or suggest a change](https://github.com/mcaydru-alt/eve-skill-plans/issues/new/choose) · [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md)

Pick a ship or activity and build a training queue you can copy into EVE Online. The catalog includes **292 courses and 10 activity paths** in v1.3.0, from your first fleet to capital ships and corporation leadership. You can use it without signing in, or optionally connect an EVE character to track progress against saved plans.

## Start from Home

The site opens a Home page at the base URL. Search for a ship, skill or course; start with CORE 101; browse the catalog; explore activity paths; or open a saved training plan. The main navigation offers **Home**, **Skill Catalog**, **Doctrine Fits** and **My Training Plans**. The catalog contains the career controls, activity choices and usage instructions.

**Doctrine Fits** is a placeholder beside Skill Catalog, with a heading and explanation of the planned corporation doctrine fits and training requirements. Fit management and training queues for fits are future work.

**Explore activity paths** opens the Skill Catalog at its **Activity paths** section. All ten activities have individual buttons in a bordered group below the career buttons. Click the Activity paths heading, or focus it and press Enter or Space, to collapse or expand the buttons. The title and subtitle stay visible in both states. It starts expanded, and the Home activity link opens it automatically. Collapsing leaves the selected path unchanged; choosing a career clears that selection. Home keeps its search and four entry cards, with no duplicate career list, activity submenu or help section below them.

The catalog's **All subjects** and **Suggested training paths** dropdowns sit below **How to Use This Catalog**, before the course content. The **Unofficial pilot guide** notice is inside that guide, after the optional mastery explanation.

Soldier of Fortune's unsearched course list follows its subject order: Combat first, then Tackle, EWAR, Logistics and the remaining advanced and faction groups. SOE courses remain available as specialist combat and fleet-support options later in the list. Ship search and selected training paths keep their existing behavior. This ordering is included in [v1.2.4](https://github.com/mcaydru-alt/eve-skill-plans/releases/tag/v1.2.4). See the [career review and validation checklist](docs/soldier-of-fortune-review.md).

If you have saved plans, select one on Home and choose **Open plan**. Selecting a name alone leaves the active plan unchanged. A first-time pilot can choose **Create your first plan** and then browse courses. Existing saves and JSON backups keep their current formats.

Course links such as `#CORE-101` and `#SOE-201-Combat` still open directly. The original legacy links are also preserved. `#catalog`, `#doctrines`, `#plans` and `#activities` open the catalog, Doctrine Fits placeholder, planner and catalog activity choices respectively. Back, Forward and reload follow the URL; selecting Home returns to the base URL. The same navigation works from an offline `index.html`.

Home and the Doctrine Fits placeholder are included in [v1.2.2](https://github.com/mcaydru-alt/eve-skill-plans/releases/tag/v1.2.2). See the [validation and review checklist](docs/home-page-validation.md).

## Copy a single course

1. **Pick a goal.** New pilots can start with [CORE 101](https://mcaydru-alt.github.io/eve-skill-plans/#CORE-101). For a specific ship, search by name. For a broader goal, choose a suggested training path.
2. **Choose your route.** Check the faction, weapon system or role. For example, search for **Ishtar** and select **Gallente Drones** in Combat 410.
3. **Check the queue.** Choose **Include prerequisite courses** for the full route. Choose **This course only** if you already have the prerequisites.
4. **Import into EVE.** Use **Copy title** and **Copy description** to name and describe a personal skill plan in EVE. Select **Copy queue**, then use **Import from Clipboard** to add the skills. Review the skills and training time before starting.

Optional mastery skills have a separate queue. Three stars mark a core capability, two stars a useful improvement and one star a choice for a particular fit or playstyle.

Training times are estimates. Your existing skills, clone state, attributes and implants affect the time you see in game. Check your fit and current fleet doctrine before committing skill points.

## Combine courses in My Training Plan

1. Open a course, select your ship or role and check any optional mastery skills you want. Select **Add to Training Plan**. If you have multiple plans, choose the destination in the pop-up and select **Add to plan**. The planner always includes prerequisites, even when the course view shows **This course only**.
2. Add another goal. Each goal keeps its own specialization. Adding the same route again lets you update its mastery choices.
3. Open **My Training Plan**. Drag goals or use the arrows to change priorities. Expand **Training order** to see the required courses. Shared levels count once and stay in the queue while another goal needs them.
4. Check the combined SP, time and clone requirements. Full-plan estimates start from zero at 1,800 SP per hour for Omega and 900 for Alpha. Optional character progress compares the plan with a read-only EVE snapshot.
5. Select **Copy queue** or copy numbered batches of up to 150 levels in order. In EVE, use **Import from Clipboard** and check the result before training.

### Connect a character and track progress

1. In **My Training Plans**, expand **Connect or refresh an EVE character** and choose **Log in with EVE Online**. Select a character and approve the two read permissions for skills and skill queue. Pilots do not need their own developer application.
2. Choose that character under **Track progress for**. Assignment is explicit for each plan; signing in does not assign other plans. Existing, new and imported plans start **Unassigned**.
3. Check **Training progress**: white is trained SP including partial levels, blue is required SP already in the EVE queue, and grey is required SP not queued. Shared prerequisite and selected mastery levels count once. The percentage is weighted by SP, and a separate line identifies training at snapshot time.
4. Use **Refresh snapshot** for a new read. EVE may return cached data; the bar does not advance from the local clock. Only one character is connected at a time, and a plan assigned to another character asks you to connect its owner.
5. Use **Copy remaining queue** to omit completed levels while retaining partial and queued levels. Long remaining queues have ordered batches of at most 150 levels. The full **Copy queue** and original plan goals stay available.

Character names and assignments save in this browser. Skills, EVE queues and access tokens stay in memory and clear on disconnect, reload, leaving or expiry; reconnect to restore progress. EVE sign-in does not sync or back up website plans. The catalog remains usable offline without an account. See [character progress, privacy and recovery](docs/character-progress.md).

### Save or move a plan

Use **New plan** to keep separate goals for different characters or roles. The active plan saves automatically in this browser when local storage is available. **Export plan** saves a JSON backup. **Import plan** opens a separate copy. Export each plan before clearing browser data, switching devices or moving an offline copy.

Existing saves upgrade into a separate versioned book, retaining the original save for recovery. Names, goal order, routes, variants, resource choices, mastery and active selection are preserved. JSON backups keep the `eve-plan-1` format with name and goals only; character assignments and snapshots are not included. Imported plans therefore start unassigned.

The **How your plans are saved** panel in My Training Plans explains that normal website updates keep saved plans. Plan contents are not uploaded or shared by the catalog, and plans do not sync between devices, browsers or browser profiles. Clearing site data or closing a private/incognito session can remove plans. A different domain uses separate storage; offline files and previews may do so too. Keep a JSON export of each named plan as a backup.

The plan chooser defaults to your active plan. Adding a goal makes the destination plan active, so **View plan** opens it. **Cancel** or **Escape** closes the chooser without changing your plans. With one plan, goals are added directly.

## Sisters of EVE

Eight courses cover 13 training options for the Astero, Stratios, Odysseus and Nestor. Find them under **Ships → Sisters of EVE**. Use **Training specialization** to switch roles where available. The prerequisites, queue, training time and optional mastery follow your selection.

- **Exploration** — [Astero](https://mcaydru-alt.github.io/eve-skill-plans/#SOE-101) and [Stratios](https://mcaydru-alt.github.io/eve-skill-plans/#SOE-201) can each be your first course. Both include advanced scanning and Tech II analyzers.
- **Combat** — Start with SOE 101 Combat before [SOE 201 Combat](https://mcaydru-alt.github.io/eve-skill-plans/#SOE-201-Combat). SOE 110 and 210 are optional weapon and drone upgrades.
- **Fleet support** — Choose the Odysseus for command bursts or the Nestor for armor logistics. You can train the Nestor without training the Odysseus.

## Use it offline

Download the source ZIP from the [latest release](https://github.com/mcaydru-alt/eve-skill-plans/releases/latest), extract it and open `index.html` in a browser. Only external links require an internet connection.

Select **Use Offline** beside Report a Bug and Suggest a Skill Plan for the release download link, ZIP extraction and startup steps, manual update guidance, and instructions for moving each named plan with JSON export and import. Close the window with **Close** or Escape. The guide also works in an offline copy; downloading releases and following external links still need an internet connection. This guide is included in [v1.2.3](https://github.com/mcaydru-alt/eve-skill-plans/releases/tag/v1.2.3). See the [offline-help validation and review checklist](docs/offline-help-validation.md).

## Pilot feedback and bug reports

[Search existing issues](https://github.com/mcaydru-alt/eve-skill-plans/issues) before you [report a bug](https://github.com/mcaydru-alt/eve-skill-plans/issues/new?template=bug_report.yml) or [suggest a skill plan](https://github.com/mcaydru-alt/eve-skill-plans/issues/new?template=skill_plan_suggestion.yml). For a course correction, include the course number, ship and selected path. For a bug, tell us what you did, what you expected, what happened and which browser you used. For a suggestion, describe what you want to train and where the current options fall short.

Issues are public. Crop out character details, private fleet information and chat before posting screenshots.

This is an unofficial community project, independent of CCP Games and EVE University.

## Development checks

The maintainer approved tested build `d6aded7` for the v1.3.0 release after passing the integrated real-character assignment and progress checks. See [usage and recovery](docs/character-progress.md) and [validation](docs/character-progress-validation.md). Development uses the permanent `development` branch; `main` remains the GitHub Pages production branch.

The earlier **read-only EVE connection prototype** remains available at `http://localhost:8765/eve-prototype.html`, with its original callback and setup. It reads one character's skills and queue on a separate page and does not access saved plans. For assigned-plan progress, use `http://localhost:8765/index.html#plans` and register the `index.html` callback instead. Both reuse the same public Client ID and need no client secret. See [earlier prototype setup](docs/eve-integration-prototype.md).

The catalog still runs directly from `index.html`. Browser tests use Node.js 20 or newer and Playwright:

```sh
npm ci
npx playwright install chromium
npm test
```

To use an installed Edge or Chrome instead, set `CATALOG_BROWSER` to `msedge` or `chrome` before running `npm test`; no Playwright browser download is needed. For example, in PowerShell:

```powershell
$env:CATALOG_BROWSER = 'msedge'
npm test
```

Tests use isolated browser contexts and disposable plans. They mock clipboard writes and save desktop, tablet and narrow-width screenshots under `test-results/`. To check a matching deployment, set `CATALOG_URL` to its catalog URL before running the tests. The current suite covers v1.3.0 character assignment/progress and the existing planner, Soldier of Fortune ordering, Home, Doctrine Fits and Use Offline. See [character progress validation](docs/character-progress-validation.md) for the release checks.

The EVE prototype tests always use the local development files and mocked EVE responses; `CATALOG_URL` applies only to the planner suite. After changing prototype source, run `npm run build:prototype` before testing. Both suites run with `npm test`. See [EVE prototype validation](docs/eve-integration-validation.md).
