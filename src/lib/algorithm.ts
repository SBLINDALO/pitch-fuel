/**
 * Pure domain logic for pitch-fuel.
 *
 * No React, no localStorage, no I/O: every function here takes plain data
 * and returns plain data, so the whole module can be unit-tested in
 * isolation (Phase 2) and reused unchanged if persistence moves to a cloud
 * database (Phase 3).
 */

import type {
  CoachEvaluation,
  DayType,
  MacroTargets,
  MealEntry,
  Settings,
  WeightEntry,
} from "@/types";

/** Safety floor for the effective daily calorie target. */
export const MIN_CALORIES = 1800;
/** Safety ceiling for the effective daily calorie target. */
export const MAX_CALORIES = 5000;
/** Safety floor for effective daily carbohydrates, in grams. */
export const MIN_CARBS_G = 150;
/** Calorie step suggested by the adaptive coach. */
export const COACH_STEP_KCAL = 150;
/** Weigh-ins required before the coach is allowed to give advice. */
export const MIN_WEIGH_INS_FOR_COACH = 8;
/** Size of the moving-average window. */
export const MOVING_AVERAGE_WINDOW = 7;

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DECIMAL_PATTERN = /^-?\d+(\.\d+)?$/;

/* ------------------------------------------------------------------ */
/* Local calendar dates (YYYY-MM-DD keys, never UTC timestamps)        */
/* ------------------------------------------------------------------ */

/**
 * Formats a Date as a local `YYYY-MM-DD` key using the device timezone.
 * Using `toISOString()` here would be a bug: it converts to UTC first and
 * can shift the calendar day around midnight.
 */
export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Today's local date key. */
export function todayKey(now: Date = new Date()): string {
  return toLocalDateKey(now);
}

/** True when the value is a real calendar date in `YYYY-MM-DD` format. */
export function isValidDateKey(value: string): boolean {
  if (!DATE_KEY_PATTERN.test(value)) return false;
  const parsed = parseDateKey(value);
  return parsed !== null && toLocalDateKey(parsed) === value;
}

/**
 * Parses a `YYYY-MM-DD` key into a Date at local noon. Noon (instead of
 * midnight) keeps day arithmetic stable across DST transitions.
 * Returns null for malformed or impossible dates (e.g. 2026-02-30).
 */
export function parseDateKey(key: string): Date | null {
  if (!DATE_KEY_PATTERN.test(key)) return null;
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

/** Adds (or subtracts) whole days to a date key. */
export function addDaysToKey(key: string, deltaDays: number): string {
  const date = parseDateKey(key);
  if (date === null) return key;
  date.setDate(date.getDate() + deltaDays);
  return toLocalDateKey(date);
}

/** Whole days from `fromKey` to `toKey` (negative if `toKey` is earlier). */
export function daysBetweenKeys(fromKey: string, toKey: string): number {
  const from = parseDateKey(fromKey);
  const to = parseDateKey(toKey);
  if (from === null || to === null) return 0;
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
}

/** Human-friendly Italian label for a date key, e.g. "ven 18 dic 2026". */
export function formatDateKeyIt(key: string): string {
  const date = parseDateKey(key);
  if (date === null) return key;
  return new Intl.DateTimeFormat("it-IT", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

/* ------------------------------------------------------------------ */
/* Number parsing / formatting (Italian decimal comma friendly)        */
/* ------------------------------------------------------------------ */

/**
 * Parses user input accepting both the Italian decimal comma and the dot:
 * "78,5" and "78.5" both become 78.5. Returns null for anything that is
 * not a plain decimal number, so forms can show a clear error instead of
 * persisting NaN.
 */
export function parseDecimalInput(input: string): number | null {
  const normalized = input.trim().replace(/\s+/g, "").replace(",", ".");
  if (!DECIMAL_PATTERN.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/** Formats a number with the Italian decimal comma, e.g. 78.5 -> "78,5". */
export function formatDecimalIt(value: number, fractionDigits = 1): string {
  return value.toFixed(fractionDigits).replace(".", ",");
}

/** Formats a signed delta, e.g. 0.32 -> "+0,32", -0.1 -> "-0,10". */
export function formatSignedDecimalIt(
  value: number,
  fractionDigits = 2,
): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${formatDecimalIt(value, fractionDigits)}`;
}

/* ------------------------------------------------------------------ */
/* Effective targets                                                   */
/* ------------------------------------------------------------------ */

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Applies the cumulative adaptive offset to the base targets of a day type.
 *
 * The offset is converted into carbohydrates (4 kcal per gram), because
 * protein and fats are kept stable for recovery and hormones while carbs
 * are the flexible energy lever for training. Two safety rails apply:
 * total calories are clamped to [MIN_CALORIES, MAX_CALORIES] and carbs
 * never drop below MIN_CARBS_G. Carbs are derived from the *effective*
 * (post-clamp) offset, so calories and macros never disagree.
 */
export function getEffectiveTargets(
  dayType: DayType,
  calorieOffset: number,
  settings: Settings,
): MacroTargets {
  const base = settings.targets[dayType];
  const calories = clamp(
    base.calories + calorieOffset,
    MIN_CALORIES,
    MAX_CALORIES,
  );
  const effectiveOffset = calories - base.calories;
  const carbs = Math.max(
    MIN_CARBS_G,
    base.carbs + Math.round(effectiveOffset / 4),
  );
  return {
    calories,
    protein: base.protein,
    carbs,
    fats: base.fats,
  };
}

/* ------------------------------------------------------------------ */
/* Weight trend                                                        */
/* ------------------------------------------------------------------ */

/** Returns weigh-ins sorted by date ascending, without mutating the input. */
export function sortWeightEntries(
  logs: readonly WeightEntry[],
): WeightEntry[] {
  return [...logs].sort((a, b) => a.date.localeCompare(b.date));
}

function average(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/**
 * Moving average over the most recent `window` weigh-ins (default 7).
 * With fewer weigh-ins than the window it averages what is available;
 * returns null when there is no data at all. Daily weight is noisy
 * (water, glycogen, meals), so decisions are made on this average,
 * never on a single reading.
 */
export function calculateMovingAverage(
  logs: readonly WeightEntry[],
  window: number = MOVING_AVERAGE_WINDOW,
): number | null {
  const sorted = sortWeightEntries(logs);
  if (sorted.length === 0) return null;
  const recent = sorted.slice(-window);
  return average(recent.map((entry) => entry.weightKg));
}

/** One point of the moving-average series used by the SVG chart. */
export interface MovingAveragePoint {
  date: string;
  weightKg: number;
  averageKg: number;
}

/** Moving average ending at each weigh-in, for chart rendering. */
export function movingAverageSeries(
  logs: readonly WeightEntry[],
  window: number = MOVING_AVERAGE_WINDOW,
): MovingAveragePoint[] {
  const sorted = sortWeightEntries(logs);
  return sorted.map((entry, index) => {
    const start = Math.max(0, index - window + 1);
    const slice = sorted.slice(start, index + 1);
    return {
      date: entry.date,
      weightKg: entry.weightKg,
      averageKg: average(slice.map((item) => item.weightKg)),
    };
  });
}

/**
 * Mean calendar position of a window of weigh-ins, expressed in days since
 * the first weigh-in. Used to turn "average A vs average B" into a weekly
 * rate even when weigh-ins are not exactly one per day.
 */
function windowCenterInDays(
  windowEntries: readonly WeightEntry[],
  originKey: string,
): number {
  return average(
    windowEntries.map((entry) => daysBetweenKeys(originKey, entry.date)),
  );
}

/**
 * Evaluates whether weight is moving at the desired weekly rate.
 *
 * Requires at least 8 weigh-ins. It compares the average of the last 7
 * weigh-ins (`slice(-7)`) with the average of the previous window
 * (`slice(-14, -7)`). With 8-13 weigh-ins that previous window holds only
 * 1-6 entries, so instead of pretending both windows span exactly one
 * week, the difference between the averages is scaled by the actual
 * distance between the two windows' temporal centers:
 *
 *   weeklyDeltaKg = (recentAvg - previousAvg) / centerDistanceDays * 7
 *
 * With daily weigh-ins and full windows the centers are exactly 7 days
 * apart and this reduces to the plain difference of the averages. With
 * partial or irregular data it stays a defensible estimate, at the cost
 * of being noisier early on — which is why the coach only *suggests* a
 * ±150 kcal step and the user confirms it.
 */
export function evaluateAdaptiveProgress(
  logs: readonly WeightEntry[],
  settings: Settings,
): CoachEvaluation {
  const sorted = sortWeightEntries(logs);
  const weighInCount = sorted.length;

  if (weighInCount < MIN_WEIGH_INS_FOR_COACH) {
    return {
      status: "INSUFFICIENT_DATA",
      weighInCount,
      weeklyDeltaKg: null,
      recentAverageKg: calculateMovingAverage(sorted),
      previousAverageKg: null,
      suggestedOffsetDelta: 0,
    };
  }

  const recent = sorted.slice(-MOVING_AVERAGE_WINDOW);
  const previous = sorted.slice(
    -2 * MOVING_AVERAGE_WINDOW,
    -MOVING_AVERAGE_WINDOW,
  );
  const recentAverageKg = average(recent.map((entry) => entry.weightKg));
  const previousAverageKg = average(previous.map((entry) => entry.weightKg));

  const originKey = sorted[0].date;
  const centerDistanceDays =
    windowCenterInDays(recent, originKey) -
    windowCenterInDays(previous, originKey);
  const weeklyDeltaKg =
    centerDistanceDays > 0
      ? ((recentAverageKg - previousAverageKg) / centerDistanceDays) * 7
      : 0;

  if (weeklyDeltaKg < settings.minWeeklyGainKg) {
    return {
      status: "TOO_SLOW",
      weighInCount,
      weeklyDeltaKg,
      recentAverageKg,
      previousAverageKg,
      suggestedOffsetDelta: COACH_STEP_KCAL,
    };
  }
  if (weeklyDeltaKg > settings.maxWeeklyGainKg) {
    return {
      status: "TOO_FAST",
      weighInCount,
      weeklyDeltaKg,
      recentAverageKg,
      previousAverageKg,
      suggestedOffsetDelta: -COACH_STEP_KCAL,
    };
  }
  return {
    status: "ON_TRACK",
    weighInCount,
    weeklyDeltaKg,
    recentAverageKg,
    previousAverageKg,
    suggestedOffsetDelta: 0,
  };
}

/* ------------------------------------------------------------------ */
/* Meals                                                               */
/* ------------------------------------------------------------------ */

/** Sums calories and macros of the meals logged in a day. */
export function sumMeals(meals: readonly MealEntry[]): MacroTargets {
  return meals.reduce<MacroTargets>(
    (totals, meal) => ({
      calories: totals.calories + meal.calories,
      protein: totals.protein + meal.protein,
      carbs: totals.carbs + meal.carbs,
      fats: totals.fats + meal.fats,
    }),
    { calories: 0, protein: 0, carbs: 0, fats: 0 },
  );
}
