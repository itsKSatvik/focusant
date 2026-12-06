# AlgoTrail

A personal competitive-programming dashboard for **imKS404** on Codeforces and **dude34ks** on AtCoder. The home screen pairs a topic-by-rating matrix with three unsolved Codeforces problems. The included snapshot comes from the configured public accounts. The browser loads static assets and JSON from your own site.

## Deploy to your GitHub Pages

1. Extract the ZIP. The project root is the **algotrail** folder containing `package.json`, `src/`, and `.github/`. On macOS, **Command + Shift + .** shows hidden files.
2. Create an **empty public repository** in your GitHub account, for example `algotrail`. Leave the README, license, and .gitignore options unchecked when creating it. A public repository supports the free GitHub Pages setup.
3. Open Terminal in the extracted **algotrail** folder. Replace **YOUR-GITHUB-NAME** with your GitHub username. Your Codeforces handle and GitHub username can be different.

   ```bash
   git init -b main
   git add .
   git commit -m "Add AlgoTrail dashboard"
   git remote add origin https://github.com/YOUR-GITHUB-NAME/algotrail.git
   git push -u origin main
   ```

   If you already have a Pages repository, add the extracted project contents to its checkout, including `.github/workflows/pages.yml`. This workflow publishes AlgoTrail as that repository’s Pages site. Use a separate repository to keep an existing website at its current address. The push trigger assumes a branch named `main`. Change that name in the workflow if your default branch differs.
4. In the repository, choose **Settings → Pages → Build and deployment → Source → GitHub Actions**.
5. Open **Actions → AlgoTrail → Run workflow**, select `main`, and run it. This also retries a first push that reached Actions before Pages was enabled. If GitHub asks to enable Actions, enable them for this repository. The green **deploy** job shows the live URL. A project repository normally publishes at `https://YOUR-GITHUB-NAME.github.io/algotrail/`.

GitHub installs dependencies, synchronizes the profiles, builds the app, and publishes it. Your Mac can be switched off. You do not need a local Python run to deploy, a custom domain, API keys, or a ChatGPT subscription. The target is ₹0/month on a public repository using standard hosted runners within GitHub’s limits.

## Updating the data

The workflow runs after a push to main, on manual request, and at 00:17, 06:17, 12:17, and 18:17 UTC. That is **05:47, 11:47, 17:47, and 23:47 IST**. GitHub may delay scheduled runs. In public repositories GitHub can disable schedules after 60 days without repository activity. Re-enable the workflow in Actions if updates stop.

**Refresh** loads the most recent published snapshot. **Preferences → Run sync on GitHub** opens the workflow where a repository owner can trigger a new fetch. Source timestamps and partial failures appear in Preferences. Each run checks for a more recent published snapshot before fetching. A failed feed retains its latest available data. A total outage fails the build so the current deployment stays available. Changing a configured handle discards that handle’s previous data on the next sync.

## Reading the topic analysis

- **Target band.** The default lower bound is 1000 or the median of your last 15 rated Codeforces solves, whichever is higher. The upper bound is 100 points above it. Change the selector to study a different band. Choose **Adaptive** in Preferences to resume automatic selection.
- **Topic × difficulty.** Each cell counts distinct accepted Codeforces problems in an exact rating bucket. Click a cell to see solved and still-open attempts. A multi-tag problem contributes once to each of its tags. AtCoder activity is counted separately from Codeforces topic data.
- **Topic signals.** *Needs practice* requires at least three distinct attempts in the band, with at least two open and at least 40% open. *Consistent* requires at least three solves, first-try acceptance on at least 65% of all attempted problems and fewer than half the solves marked assisted. The evidence panel also shows failures before the first acceptance, official contest misses, last practice and two 30-day periods. These thresholds are transparent practice signals, not calibrated mastery scores.
- **Suggestions.** The engine gives priority to repeated difficulty, assisted practice and gaps in coverage. Within a topic it considers unfinished attempts and then popular problems in the band, excludes previously accepted IDs and deduplicates the three picks. Codeforces official tags determine the topics. A problem involving prefix sums, for example, may appear under the tags its authors supplied.
- **Solve annotations.** In Practice activity, mark a solve Independent, Hint or Editorial. Marks and interface preferences stay in this browser on this device. CSV export includes the marks on the selected solves.

## Other views

**Practice activity** includes daily, weekly and monthly distinct solves, an activity heatmap, rating graphs, verdicts, personal records, rating distribution, and a CSV export. Filters apply to the displayed platform and period. With All time selected, the bar chart shows a recent window printed above it. A distinct solve is the first accepted submission for a platform problem ID. Streaks use India time and count yesterday’s ongoing streak until the current day ends.

**Contest calendar** combines Codeforces, AtCoder and CodeChef. Navigate months, select a date or platform, and download a single event or the displayed selection as an ICS file. Import it into Google Calendar, Apple Calendar or Outlook. An export is a snapshot. Export again if the organizer reschedules. Rating eligibility is shown when the source publishes it. Remaining events link to their rules.

**Contest performance** shows rank, rating delta and distinct contest solves. For Codeforces, solves must come from official contestant submissions. Unrated entries visible only through submissions may lack official ranks. AtCoder uses its published contest history and counts accepted tasks for that contest during the official time window using AtCoder Problems. That community feed may lag or omit submissions. CodeChef supplies calendar entries only.

**Upsolving** is available in Preferences and starts off. It lists still-unsolved public Codeforces tasks from contests you entered. CP31 is omitted.

## Run locally

Use Node.js 22.18+ and npm. The bundled snapshot already works.

```bash
npm ci
npm run dev
```

Open the local address printed by Vite. To refresh manually with Python 3.12+, run `python3 scripts/sync.py` from the project root. The sync uses the Python standard library. It contacts several public services, paginates submissions and pauses between requests.

```bash
npm run build
npm run preview
node --experimental-strip-types --test tests/analytics.mjs
python3 -m unittest discover -s tests
```

## Project map

| Location | Purpose |
| --- | --- |
| config.json | Handles, time zone and adaptive practice floor |
| src/main.tsx | Navigation, profile cards, preferences and data status |
| src/data.ts | Topic signals, recommendations, distinct solves, streaks and exports |
| src/Topics.tsx | Topic matrix, evidence and next problems |
| src/Activity.tsx | Activity, rating distribution, recent solves and CSV |
| src/Contests.tsx | Calendar, ICS controls, performance and optional upsolving |
| scripts/sync.py | Fetch, normalize and merge public feeds |
| public/data/dashboard.json | Ready-to-use account snapshot and per-feed timestamps |
| .github/workflows/pages.yml | Scheduled sync, verification, build and Pages deployment |

React, TypeScript, Vite, Tailwind CSS, and locally bundled Geist and Lucide icons power the frontend. The mountain illustration and mark come from the original AlgoTrail dashboard. The Geist OFL is included in public/assets.

## Sources

- [Codeforces API methods](https://codeforces.com/apiHelp/methods)
- [AtCoder profile history](https://atcoder.jp/users/dude34ks/history/json) and [official contest schedule](https://atcoder.jp/contests/?lang=en)
- [AtCoder Problems public data documentation](https://github.com/kenkoooo/AtCoderProblems/blob/master/doc/api.md)
- [CodeChef contest list](https://www.codechef.com/api/list/contests/all?sort_by=START&sorting_order=asc&offset=0&mode=all)
- [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), [Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages), and [scheduled workflow behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)
