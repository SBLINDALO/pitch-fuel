/**
 * Quick Add URL parsing (Phase 2).
 *
 * Pure validation of the query parameters that an iOS Shortcut, a home-screen
 * bookmark or any external link can use to propose a meal or a weigh-in:
 *
 *   /?addMeal=1&name=Pranzo&kcal=900&p=55&c=110&f=25&date=2026-12-18
 *   /?quickWeight=78,5&date=2026-12-18
 *
 * This module never saves anything: it only turns untrusted parameters into
 * a queue of `QuickAddItem`s. The UI shows a confirmation banner for the
 * first item and persists only when the user taps "Conferma", so opening a
 * link (or refreshing the page) can never log data blindly or twice.
 *
 * Ranges intentionally mirror the storage validation in `storage.ts`
 * (meal kcal 0-5000, macros 0-1000 g, name max 80 chars, weight 30-300 kg),
 * so a confirmed Quick Add can never produce a state that the next load
 * would reject.
 */

import { isValidDateKey, parseDecimalInput } from "@/lib/algorithm";
import type { QuickAddItem } from "@/types";

/** Query keys that belong to the meal action (`date` is shared, see below). */
export const QUICK_ADD_MEAL_KEYS: readonly string[] = [
  "addMeal",
  "name",
  "kcal",
  "p",
  "c",
  "f",
];

/** Query keys that belong to the weight action (`date` is shared). */
export const QUICK_ADD_WEIGHT_KEYS: readonly string[] = ["quickWeight"];

/** Shared date key: removed only once every queued item is resolved. */
export const QUICK_ADD_DATE_KEY = "date";

const MAX_MEAL_NAME_LENGTH = 80;
const MAX_NUMERIC_LENGTH = 20;

function parseBoundedNumber(
  raw: string | null,
  label: string,
  min: number,
  max: number,
  errors: string[],
): number | null {
  if (raw === null || raw.trim() === "") {
    errors.push(`${label} mancante`);
    return null;
  }
  if (raw.length > MAX_NUMERIC_LENGTH) {
    errors.push(`${label} non valido`);
    return null;
  }
  const value = parseDecimalInput(raw);
  if (value === null || value < min || value > max) {
    errors.push(`${label} deve essere tra ${min} e ${max}`);
    return null;
  }
  return value;
}

function parseMealItem(
  params: URLSearchParams,
  date: string,
  dateError: string | null,
): QuickAddItem {
  const errors: string[] = [];
  if (dateError !== null) errors.push(dateError);
  if (params.get("addMeal") !== "1") {
    errors.push("parametro addMeal deve essere 1");
  }

  const rawName = params.get("name");
  const name = rawName === null ? "" : rawName.trim();
  if (name.length === 0) {
    errors.push("nome del pasto mancante");
  } else if (name.length > MAX_MEAL_NAME_LENGTH) {
    errors.push(`nome del pasto troppo lungo (max ${MAX_MEAL_NAME_LENGTH})`);
  }

  const calories = parseBoundedNumber(
    params.get("kcal"),
    "kcal",
    0,
    5000,
    errors,
  );
  const protein = parseBoundedNumber(params.get("p"), "proteine (p)", 0, 1000, errors);
  const carbs = parseBoundedNumber(params.get("c"), "carboidrati (c)", 0, 1000, errors);
  const fats = parseBoundedNumber(params.get("f"), "grassi (f)", 0, 1000, errors);

  if (
    errors.length > 0 ||
    calories === null ||
    protein === null ||
    carbs === null ||
    fats === null
  ) {
    return {
      kind: "error",
      source: "meal",
      message: `Link Quick Add (pasto) non valido: ${errors.join("; ")}.`,
    };
  }

  return {
    kind: "meal",
    date,
    meal: {
      name,
      calories: Math.round(calories),
      protein: Math.round(protein),
      carbs: Math.round(carbs),
      fats: Math.round(fats),
    },
  };
}

function parseWeightItem(
  params: URLSearchParams,
  date: string,
  dateError: string | null,
): QuickAddItem {
  const errors: string[] = [];
  if (dateError !== null) errors.push(dateError);
  const weightKg = parseBoundedNumber(
    params.get("quickWeight"),
    "peso (quickWeight)",
    30,
    300,
    errors,
  );

  if (errors.length > 0 || weightKg === null) {
    return {
      kind: "error",
      source: "weight",
      message: `Link Quick Add (peso) non valido: ${errors.join("; ")}.`,
    };
  }

  return {
    kind: "weight",
    date,
    weightKg: Math.round(weightKg * 10) / 10,
  };
}

/**
 * Parses Quick Add parameters into a confirmation queue.
 *
 * When both a meal and a weight are present they are queued sequentially,
 * meal first, and the UI resolves them one banner at a time. `today` is the
 * local date key used as default and as the upper bound (future dates are
 * rejected). Returns an empty array when no Quick Add parameter is present.
 */
export function parseQuickAddParams(
  params: URLSearchParams,
  today: string,
): QuickAddItem[] {
  const hasMeal = params.has("addMeal");
  const hasWeight = params.has("quickWeight");
  if (!hasMeal && !hasWeight) return [];

  const rawDate = params.get(QUICK_ADD_DATE_KEY);
  let date = today;
  let dateError: string | null = null;
  if (rawDate !== null && rawDate.trim() !== "") {
    if (!isValidDateKey(rawDate)) {
      dateError = "data non valida (formato YYYY-MM-DD)";
    } else if (rawDate > today) {
      dateError = "data nel futuro non consentita";
    } else {
      date = rawDate;
    }
  }

  const items: QuickAddItem[] = [];
  if (hasMeal) items.push(parseMealItem(params, date, dateError));
  if (hasWeight) items.push(parseWeightItem(params, date, dateError));
  return items;
}

/**
 * Query keys to strip from the URL once `item` is confirmed or dismissed.
 *
 * Removing the resolved action's keys immediately (via `replaceState`) is
 * what prevents duplicates: if the user confirms the meal and then refreshes
 * before resolving the weight, the meal parameters are already gone and only
 * the weight banner reappears. The shared `date` key is kept while another
 * item is still queued (`keepDate`), otherwise the remaining item would
 * silently fall back to today after a refresh.
 */
export function quickAddParamKeys(
  item: QuickAddItem,
  keepDate: boolean,
): string[] {
  const source = item.kind === "error" ? item.source : item.kind;
  const keys = [
    ...(source === "meal" ? QUICK_ADD_MEAL_KEYS : QUICK_ADD_WEIGHT_KEYS),
  ];
  if (!keepDate) keys.push(QUICK_ADD_DATE_KEY);
  return keys;
}
