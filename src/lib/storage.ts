/**
 * Persistence layer for pitch-fuel.
 *
 * This is the only module allowed to touch `localStorage`. The rest of the
 * app talks to the async `StorageAdapter` interface, so replacing the local
 * implementation with a cloud database later (e.g. Supabase) means writing
 * one new adapter here, without rewriting the UI.
 *
 * Imported JSON is treated as untrusted input: it is validated field by
 * field with type guards over `unknown` (no `any`, no blind casts) and
 * rebuilt into a clean `AppState`. A failed import throws before anything
 * is overwritten, so existing data is never destroyed by a bad file.
 */

import { isValidDateKey } from "@/lib/algorithm";
import type {
  AppState,
  DailyLog,
  DayType,
  MacroTargets,
  MealEntry,
  MealPreset,
  Settings,
} from "@/types";

export const STORAGE_KEY = "pitch-fuel:v1";
const CORRUPT_BACKUP_KEY = "pitch-fuel:corrupt-backup";
export const SCHEMA_VERSION = 1 as const;

const DAY_TYPES: readonly DayType[] = ["FIELD", "WEIGHTS", "REST"];

/**
 * Anonymous example defaults. These are generic starting points shipped in
 * a public repository: the real personal targets live only in the user's
 * browser, edited through the Settings panel.
 */
export const DEFAULT_SETTINGS: Settings = {
  targets: {
    FIELD: { calories: 3000, protein: 140, carbs: 445, fats: 75 },
    WEIGHTS: { calories: 2700, protein: 140, carbs: 370, fats: 75 },
    REST: { calories: 2400, protein: 140, carbs: 295, fats: 75 },
  },
  minWeeklyGainKg: 0.2,
  maxWeeklyGainKg: 0.45,
  mealPresets: [
    {
      id: "preset-colazione",
      name: "Colazione completa",
      calories: 650,
      protein: 35,
      carbs: 80,
      fats: 20,
    },
    {
      id: "preset-pranzo",
      name: "Pranzo bilanciato",
      calories: 900,
      protein: 55,
      carbs: 110,
      fats: 25,
    },
    {
      id: "preset-cena",
      name: "Cena proteica",
      calories: 800,
      protein: 60,
      carbs: 70,
      fats: 28,
    },
    {
      id: "preset-pre-allenamento",
      name: "Spuntino pre-allenamento",
      calories: 350,
      protein: 15,
      carbs: 55,
      fats: 8,
    },
    {
      id: "preset-ipercalorico",
      name: "Spuntino ipercalorico",
      calories: 600,
      protein: 25,
      carbs: 70,
      fats: 25,
    },
    {
      id: "preset-serale",
      name: "Spuntino proteico serale",
      calories: 300,
      protein: 40,
      carbs: 20,
      fats: 7,
    },
  ],
};

/** Fresh state for a first launch (deep-copied defaults). */
export function createDefaultState(): AppState {
  return {
    schemaVersion: SCHEMA_VERSION,
    settings: structuredClone(DEFAULT_SETTINGS),
    calorieOffset: 0,
    dailyLogs: [],
  };
}

/* ------------------------------------------------------------------ */
/* Validation of untrusted data (import files, stored JSON)            */
/* ------------------------------------------------------------------ */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNumberInRange(
  value: unknown,
  min: number,
  max: number,
): value is number {
  return isFiniteNumber(value) && value >= min && value <= max;
}

function isNonEmptyString(value: unknown, maxLength: number): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= maxLength
  );
}

function invalid(reason: string): Error {
  return new Error(`Backup non valido: ${reason}`);
}

function parseMacroTargets(value: unknown, label: string): MacroTargets {
  if (!isRecord(value)) throw invalid(`${label} mancante o non è un oggetto.`);
  const { calories, protein, carbs, fats } = value;
  if (!isNumberInRange(calories, 800, 8000))
    throw invalid(`${label}.calories deve essere tra 800 e 8000.`);
  if (!isNumberInRange(protein, 0, 1000))
    throw invalid(`${label}.protein deve essere tra 0 e 1000.`);
  if (!isNumberInRange(carbs, 0, 1500))
    throw invalid(`${label}.carbs deve essere tra 0 e 1500.`);
  if (!isNumberInRange(fats, 0, 500))
    throw invalid(`${label}.fats deve essere tra 0 e 500.`);
  return { calories, protein, carbs, fats };
}

function parseMealValues(
  value: Record<string, unknown>,
  label: string,
): MacroTargets {
  const { calories, protein, carbs, fats } = value;
  if (!isNumberInRange(calories, 0, 5000))
    throw invalid(`${label}.calories deve essere tra 0 e 5000.`);
  if (!isNumberInRange(protein, 0, 1000))
    throw invalid(`${label}.protein deve essere tra 0 e 1000.`);
  if (!isNumberInRange(carbs, 0, 1000))
    throw invalid(`${label}.carbs deve essere tra 0 e 1000.`);
  if (!isNumberInRange(fats, 0, 1000))
    throw invalid(`${label}.fats deve essere tra 0 e 1000.`);
  return { calories, protein, carbs, fats };
}

function parseMealPreset(value: unknown, index: number): MealPreset {
  const label = `settings.mealPresets[${index}]`;
  if (!isRecord(value)) throw invalid(`${label} non è un oggetto.`);
  if (!isNonEmptyString(value.id, 100))
    throw invalid(`${label}.id mancante o troppo lungo.`);
  if (!isNonEmptyString(value.name, 80))
    throw invalid(`${label}.name mancante o troppo lungo.`);
  return {
    id: value.id,
    name: value.name,
    ...parseMealValues(value, label),
  };
}

function parseMealEntry(value: unknown, label: string): MealEntry {
  if (!isRecord(value)) throw invalid(`${label} non è un oggetto.`);
  if (!isNonEmptyString(value.id, 100))
    throw invalid(`${label}.id mancante o troppo lungo.`);
  if (!isNonEmptyString(value.name, 80))
    throw invalid(`${label}.name mancante o troppo lungo.`);
  return {
    id: value.id,
    name: value.name,
    ...parseMealValues(value, label),
  };
}

function parseSettings(value: unknown): Settings {
  if (!isRecord(value)) throw invalid("settings mancante o non è un oggetto.");
  if (!isRecord(value.targets))
    throw invalid("settings.targets mancante o non è un oggetto.");

  const targets = {} as Record<DayType, MacroTargets>;
  for (const dayType of DAY_TYPES) {
    targets[dayType] = parseMacroTargets(
      value.targets[dayType],
      `settings.targets.${dayType}`,
    );
  }

  const { minWeeklyGainKg, maxWeeklyGainKg, mealPresets } = value;
  if (!isNumberInRange(minWeeklyGainKg, -2, 2))
    throw invalid("settings.minWeeklyGainKg deve essere tra -2 e 2.");
  if (!isNumberInRange(maxWeeklyGainKg, -2, 2))
    throw invalid("settings.maxWeeklyGainKg deve essere tra -2 e 2.");
  if (minWeeklyGainKg >= maxWeeklyGainKg)
    throw invalid(
      "settings.minWeeklyGainKg deve essere minore di maxWeeklyGainKg.",
    );
  if (!Array.isArray(mealPresets) || mealPresets.length > 100)
    throw invalid("settings.mealPresets deve essere una lista (max 100).");

  const presets = mealPresets.map(parseMealPreset);
  const presetIds = new Set(presets.map((preset) => preset.id));
  if (presetIds.size !== presets.length)
    throw invalid("settings.mealPresets contiene id duplicati.");

  return { targets, minWeeklyGainKg, maxWeeklyGainKg, mealPresets: presets };
}

function parseDailyLog(value: unknown, index: number): DailyLog {
  const label = `dailyLogs[${index}]`;
  if (!isRecord(value)) throw invalid(`${label} non è un oggetto.`);
  if (typeof value.date !== "string" || !isValidDateKey(value.date))
    throw invalid(`${label}.date deve essere una data valida YYYY-MM-DD.`);
  if (
    typeof value.dayType !== "string" ||
    !DAY_TYPES.includes(value.dayType as DayType)
  )
    throw invalid(`${label}.dayType deve essere FIELD, WEIGHTS o REST.`);
  if (
    value.weightKg !== null &&
    !isNumberInRange(value.weightKg, 30, 300)
  )
    throw invalid(`${label}.weightKg deve essere null o tra 30 e 300.`);
  if (!Array.isArray(value.meals) || value.meals.length > 100)
    throw invalid(`${label}.meals deve essere una lista (max 100).`);

  const meals = value.meals.map((meal, mealIndex) =>
    parseMealEntry(meal, `${label}.meals[${mealIndex}]`),
  );
  const mealIds = new Set(meals.map((meal) => meal.id));
  if (mealIds.size !== meals.length)
    throw invalid(`${label}.meals contiene id duplicati.`);

  return {
    date: value.date,
    dayType: value.dayType as DayType,
    weightKg: value.weightKg,
    meals,
  };
}

/**
 * Validates unknown data into a clean AppState, or throws an Error with an
 * Italian, user-readable reason. Unknown extra fields are dropped.
 */
export function validateAppState(value: unknown): AppState {
  if (!isRecord(value)) throw invalid("il contenuto non è un oggetto JSON.");
  if (value.schemaVersion !== SCHEMA_VERSION)
    throw invalid(
      `schemaVersion non supportata (attesa ${SCHEMA_VERSION}, trovata ${String(value.schemaVersion)}).`,
    );
  if (!isNumberInRange(value.calorieOffset, -2000, 2000))
    throw invalid("calorieOffset deve essere tra -2000 e 2000.");
  if (!Array.isArray(value.dailyLogs) || value.dailyLogs.length > 10000)
    throw invalid("dailyLogs deve essere una lista (max 10000).");

  const dailyLogs = value.dailyLogs.map(parseDailyLog);
  const dates = new Set(dailyLogs.map((log) => log.date));
  if (dates.size !== dailyLogs.length)
    throw invalid("dailyLogs contiene date duplicate.");

  return {
    schemaVersion: SCHEMA_VERSION,
    settings: parseSettings(value.settings),
    calorieOffset: value.calorieOffset,
    dailyLogs: dailyLogs.sort((a, b) => a.date.localeCompare(b.date)),
  };
}

/** Serializes the state for the JSON backup download. */
export function serializeState(state: AppState): string {
  return JSON.stringify(validateAppState(state), null, 2);
}

/**
 * Parses and validates an imported backup file. Throws with a clear
 * Italian message on any problem; the caller keeps the current state
 * untouched in that case.
 */
export function parseImportedState(json: string): AppState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error("Backup non valido: il file non contiene JSON leggibile.");
  }
  return validateAppState(parsed);
}

/* ------------------------------------------------------------------ */
/* Storage adapter                                                     */
/* ------------------------------------------------------------------ */

/**
 * Async persistence contract. It is async even though localStorage is
 * synchronous, so a future cloud adapter can implement the same interface
 * without changing any caller.
 */
export interface StorageAdapter {
  load(): Promise<AppState>;
  save(state: AppState): Promise<void>;
  clear(): Promise<void>;
}

class LocalStorageAdapter implements StorageAdapter {
  async load(): Promise<AppState> {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return createDefaultState();
    try {
      return parseImportedState(raw);
    } catch {
      // Never silently destroy unreadable data: keep the raw payload under
      // a side key for manual recovery, then start from clean defaults.
      window.localStorage.setItem(CORRUPT_BACKUP_KEY, raw);
      return createDefaultState();
    }
  }

  async save(state: AppState): Promise<void> {
    // Validate before writing so a bug upstream can never persist a state
    // that the next load would reject.
    window.localStorage.setItem(STORAGE_KEY, serializeState(state));
  }

  async clear(): Promise<void> {
    window.localStorage.removeItem(STORAGE_KEY);
  }
}

/** The adapter used by the app today. Swap this line for cloud sync. */
export const storage: StorageAdapter = new LocalStorageAdapter();
