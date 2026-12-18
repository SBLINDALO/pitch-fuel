/**
 * Core domain types for pitch-fuel.
 *
 * This module contains only TypeScript types: no runtime logic, no React,
 * no persistence. Everything else (algorithm, storage, UI) depends on these
 * shapes, never the other way around.
 */

/** Kind of training day. Drives which calorie/macro targets apply. */
export type DayType = "FIELD" | "WEIGHTS" | "REST";

/** Daily nutrition targets (or totals) for one day type. */
export interface MacroTargets {
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
}

/** A reusable 1-tap meal template, editable by the user in Settings. */
export interface MealPreset {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
}

/**
 * A meal actually logged on a given day. Values are copied from the preset
 * (or typed in the free form) at log time, so editing a preset later never
 * rewrites history.
 */
export interface MealEntry {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
}

/**
 * Everything recorded for one calendar day.
 * `date` is a local calendar key in `YYYY-MM-DD` format (never a UTC
 * timestamp), so the day never shifts because of timezone conversion.
 */
export interface DailyLog {
  date: string;
  dayType: DayType;
  weightKg: number | null;
  meals: MealEntry[];
}

/** A single weigh-in, derived from the daily logs for the trend algorithm. */
export interface WeightEntry {
  date: string;
  weightKg: number;
}

/** User-editable configuration, persisted locally. */
export interface Settings {
  targets: Record<DayType, MacroTargets>;
  /** Desired weight-gain range, in kg per week. */
  minWeeklyGainKg: number;
  maxWeeklyGainKg: number;
  mealPresets: MealPreset[];
}

/**
 * The whole persisted application state.
 * `schemaVersion` lets future versions migrate old backups instead of
 * silently misreading them.
 */
export interface AppState {
  schemaVersion: 1;
  settings: Settings;
  /**
   * Cumulative calorie adjustment suggested by the adaptive coach and
   * applied by the user (e.g. +150, +300, -150). Added on top of the base
   * target of every day type until reset.
   */
  calorieOffset: number;
  dailyLogs: DailyLog[];
}

/** Outcome of the adaptive-coach evaluation. */
export type CoachStatus =
  | "INSUFFICIENT_DATA"
  | "TOO_SLOW"
  | "ON_TRACK"
  | "TOO_FAST";

/** Result of `evaluateAdaptiveProgress` in `src/lib/algorithm.ts`. */
export interface CoachEvaluation {
  status: CoachStatus;
  /** Total weigh-ins available. */
  weighInCount: number;
  /** Estimated weight change per week, or null without enough data. */
  weeklyDeltaKg: number | null;
  /** Average of the most recent weigh-in window, or null. */
  recentAverageKg: number | null;
  /** Average of the previous weigh-in window, or null. */
  previousAverageKg: number | null;
  /** Suggested change to the cumulative calorie offset: +150, -150 or 0. */
  suggestedOffsetDelta: number;
}

/* ------------------------------------------------------------------ */
/* Quick Add URL actions (Phase 2)                                     */
/* ------------------------------------------------------------------ */

/**
 * One pending action parsed from Quick Add query parameters
 * (`src/lib/quickAdd.ts`). Meal and weight items are only proposals: the
 * UI persists them after explicit user confirmation. Error items carry a
 * user-readable Italian message and can never be saved.
 */
export type QuickAddItem =
  | {
      kind: "meal";
      /** Local date key the meal belongs to. */
      date: string;
      meal: Omit<MealEntry, "id">;
    }
  | {
      kind: "weight";
      /** Local date key the weigh-in belongs to. */
      date: string;
      weightKg: number;
    }
  | {
      kind: "error";
      /** Which action the invalid parameters belonged to. */
      source: "meal" | "weight";
      message: string;
    };
