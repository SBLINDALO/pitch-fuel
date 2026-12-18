# Pitch Fuel

Adaptive calorie, macro, meal and weight tracker built for hybrid football + strength training.

Pitch Fuel replaces the paid "24h personal trainer" / calorie-counter apps with a focused, offline-first web app: log meals in one tap, weigh in, and let an adaptive coach adjust your calorie target based on your actual weight trend instead of a static formula.

The UI is in Italian; the codebase and this README are in English.

## Features (Phase 1 MVP + Phase 2)

- **Day types** — `FIELD` (football/match), `WEIGHTS` (home strength training) and `REST`, each with its own calorie/protein/carbs/fats targets, selected per calendar day.
- **Fast meal diary** — 1-tap meal presets (fully editable: add, edit, delete), a compact free-form meal entry (name + kcal + protein/carbs/fats), per-day meal list with deletion, and progress bars for calories and macros against the *effective* daily target (including the adaptive offset, with >100% states shown explicitly).
- **Weight tracking** — weigh-in per day with Italian decimal-comma parsing (`78,5` → `78.5`), recent history, 7-weigh-in moving average and a pure-SVG trend chart (no chart library).
- **Adaptive coach** — compares the recent weight trend with a configurable desired weekly gain range (default +0.20/+0.45 kg/week) and suggests ±150 kcal adjustments. Suggestions are never applied automatically: the user confirms with one tap, and the cumulative offset can be reset at any time.
- **Settings drawer** — per-day-type targets, weekly gain range, meal preset CRUD and offset reset, all editable in-app and persisted locally.
- **JSON backup** — export/import of the full state with `schemaVersion` and strict runtime validation. A malformed import is rejected with a clear error and never overwrites existing data.
- **Offline-first & private** — no account, no backend, no analytics. All data lives in the browser's `localStorage`.
- **Installable PWA (Phase 2)** — web app manifest + standalone display on Android/Chrome and iOS home screen, with SVG icons and a build-time-generated 180×180 PNG `apple-touch-icon`. Deliberately **no service worker**: a single-page app with localStorage data gains nothing from aggressive caching and avoids stale-shell bugs after deploys.
- **Quick Add links (Phase 2)** — URL parameters propose a meal and/or a weigh-in (ideal for iOS Shortcuts / home-screen bookmarks). A confirmation banner is always shown first: nothing is saved until you tap **Conferma**, and resolved parameters are stripped from the URL so a refresh can never duplicate an entry.
- **Editable weigh-in history (Phase 2)** — fix or delete past weigh-ins (weight and date, with duplicate/future-date validation) and switch the trend chart between 14 / 30 / 90 days and full history. Averages and the coach recompute immediately.

## Architecture

Strict separation of concerns, minimal dependencies (Next.js App Router, TypeScript, Tailwind CSS, `lucide-react`):

```text
src/
├── types/        # Domain types only (DayType, DailyLog, Settings, AppState, ...)
├── lib/
│   ├── algorithm.ts   # Pure domain logic: targets, moving average, coach, dates, parsing
│   ├── algorithm.test.ts # Vitest unit tests for the algorithm module
│   ├── quickAdd.ts    # Pure Quick Add URL parsing/validation (no saving)
│   └── storage.ts     # The only module that touches localStorage; validation + defaults
├── components/   # Declarative mobile-first UI (max-w-xl), Italian labels
└── app/          # Page orchestration and global state wiring
```

Key decisions:

- **Domain logic is pure and UI-free.** `algorithm.ts` takes plain data and returns plain data, so it is unit-tested in isolation with Vitest (`npm test`) and can be reused unchanged with a future cloud backend.
- **Async storage adapter.** Persistence sits behind an async `StorageAdapter` interface even though `localStorage` is synchronous. Swapping in a cloud database (e.g. Supabase, Phase 3) means writing one new adapter in `storage.ts` — no UI rewrite.
- **Local calendar dates.** Days are stored as local `YYYY-MM-DD` keys, never UTC timestamps, so a log entry can never shift to the wrong day around midnight or across DST changes.
- **Decimal-comma parsing.** All numeric inputs accept both `78,5` and `78.5` and request the decimal keyboard on mobile.
- **No hydration mismatches.** State is loaded client-side after mount (localStorage does not exist during SSR) behind a clean loading state.
- **Anonymous defaults.** The targets and meal presets shipped in this public repository are generic examples. Personal targets are edited in-app and exist only in the user's browser.

## Data model & privacy

The persisted state (`AppState`, `schemaVersion: 1`) contains:

- `settings` — targets per day type, desired weekly gain range, meal presets;
- `calorieOffset` — cumulative adaptive adjustment applied on top of base targets;
- `dailyLogs` — one entry per date: day type, optional weigh-in, logged meals (values are snapshotted at log time, so editing a preset never rewrites history).

Imported backups are treated as untrusted input: every field is validated with type guards over `unknown` (types, ranges, real calendar dates, valid day types, duplicate detection) and rebuilt into a clean state. Unknown extra fields are dropped. If stored data is ever unreadable, the raw payload is preserved under a side key for manual recovery instead of being silently destroyed.

This is a public repository: no `.env` files, API keys, medical documents or personal data are ever committed (see `.gitignore`).

## Adaptive algorithm

Implemented in `src/lib/algorithm.ts`:

- `getEffectiveTargets(dayType, calorieOffset, settings)` — applies the cumulative offset to the base target and converts it into carbohydrates (`Math.round(offset / 4)` g, at 4 kcal/g), keeping protein and fats stable. Safety rails: total calories are clamped to **1800–5000 kcal** and carbs never drop below **150 g**. Carbs are derived from the post-clamp offset so calories and macros never disagree.
- `calculateMovingAverage(logs, 7)` — average of the most recent 7 weigh-ins (or fewer, early on). Daily weight is noisy; decisions are made on the average, never on a single reading.
- `evaluateAdaptiveProgress(logs, settings)` — requires at least **8 weigh-ins**. It compares the average of the last 7 weigh-ins (`slice(-7)`) with the previous window (`slice(-14, -7)`):
  - weekly delta below the minimum rate → `TOO_SLOW`, suggests **+150 kcal**;
  - weekly delta above the maximum rate → `TOO_FAST`, suggests **−150 kcal**;
  - otherwise → `ON_TRACK`, no change.

  With 8–13 weigh-ins the previous window holds only 1–6 entries, so the difference between the two averages is scaled by the actual distance between the windows' temporal centers (`weeklyDelta = Δavg / centerDistanceDays × 7`) instead of pretending both windows span exactly one week. With daily weigh-ins and full windows this reduces to the plain difference of the averages. Early estimates are naturally noisier, which is why the coach only *suggests* a step and the user confirms it.

## Install as an app (PWA)

- **iPhone / iPad (Safari):** open the site, tap **Share → Add to Home Screen**. The app launches standalone with its own icon and name. iOS ignores SVG/manifest icons for the home screen, so the `apple-touch-icon` is a real 180×180 PNG generated at build time by `src/app/apple-icon.tsx` (`next/og`) — no binary assets in the repository.
- **Android (Chrome):** open the site and use **Install app / Add to Home screen**; the manifest (`src/app/manifest.ts`) provides the name, theme colors and SVG icons (including a full-bleed maskable variant).
- No service worker is registered, so the installed app always loads the latest deployed version; your data is unaffected because it lives in `localStorage`, not in a cache.

## Quick Add links

Open the home page with query parameters to propose an entry — for example from an iOS Shortcut that asks for your weight, or a bookmark for a recurring meal. A banner summarizes the entry and **nothing is saved until you confirm**. Invalid values (out of range, future date, missing fields) show an error banner and save nothing.

Log a meal (`date` is optional and defaults to today, local time):

```text
/?addMeal=1&name=Pranzo%20bilanciato&kcal=900&p=55&c=110&f=25&date=2026-12-18
```

Log a weigh-in (decimal comma or dot both work; it replaces any weigh-in already recorded for that date):

```text
/?quickWeight=78,5
/?quickWeight=78.5&date=2026-12-18
```

Both can be combined in one link: they are confirmed one at a time, meal first, and each action's parameters are removed from the URL as soon as it is resolved — refreshing mid-flow never re-proposes (or duplicates) an already-confirmed entry. Validation ranges match the storage layer: meal 0–5000 kcal, macros 0–1000 g each, name up to 80 characters, weight 30–300 kg, dates never in the future.

## Getting started

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Script          | Description                              |
| --------------- | ---------------------------------------- |
| `npm run dev`   | Start the development server             |
| `npm run build` | Production build (TypeScript + ESLint)   |
| `npm run start` | Serve the production build               |
| `npm run lint`  | Run ESLint                               |
| `npm test`      | Run Vitest unit tests (`algorithm.ts`)   |

## Continuous integration

GitHub Actions (`.github/workflows/ci.yml`) runs on every pull request and on pushes to `main`: `npm ci`, ESLint, the Vitest suite and the production build on Node.js 22.

## Deployment

The app is a standard Next.js project and deploys on Vercel with zero configuration: import the repository, keep the default framework preset, and every merge to `main` produces a production deployment. No environment variables are required in Phase 1.

## Roadmap

- **Phase 1** — offline-first MVP: day-type selector, meal diary with presets, macro bars, weight trend with 7-weigh-in moving average, adaptive coach, settings, JSON backup.
- **Phase 2 (this release)** — installable PWA (manifest, iOS/Android home-screen icons, no service worker), Quick Add URL links with confirmation, editable weigh-in history + chart ranges, Vitest unit tests for `src/lib/algorithm.ts`, GitHub Actions CI.
- **Phase 3 (only if needed)** — optional cloud sync (Supabase) behind the existing storage adapter, optional AI parsing of off-plan meals.

## Disclaimer

Pitch Fuel is a personal tracking tool, not medical or nutritional advice.
