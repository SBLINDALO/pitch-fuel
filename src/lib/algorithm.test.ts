import { describe, expect, it } from "vitest";
import {
  addDaysToKey,
  calculateMovingAverage,
  daysBetweenKeys,
  evaluateAdaptiveProgress,
  formatDecimalIt,
  formatSignedDecimalIt,
  getEffectiveTargets,
  isValidDateKey,
  movingAverageSeries,
  parseDateKey,
  parseDecimalInput,
  sortWeightEntries,
  sumMeals,
  toLocalDateKey,
  todayKey,
} from "@/lib/algorithm";
import type { Settings, WeightEntry } from "@/types";

const settings: Settings = {
  targets: {
    FIELD: { calories: 3000, protein: 140, carbs: 445, fats: 75 },
    WEIGHTS: { calories: 2700, protein: 140, carbs: 370, fats: 75 },
    REST: { calories: 2400, protein: 140, carbs: 295, fats: 75 },
  },
  minWeeklyGainKg: 0.2,
  maxWeeklyGainKg: 0.45,
  mealPresets: [],
};

/** Daily (or every `stepDays`) weigh-ins starting at `start`. */
function entries(
  weights: readonly number[],
  start = "2026-01-01",
  stepDays = 1,
): WeightEntry[] {
  return weights.map((weightKg, index) => ({
    date: addDaysToKey(start, index * stepDays),
    weightKg,
  }));
}

describe("parseDecimalInput", () => {
  it("accepts the Italian decimal comma and the dot", () => {
    expect(parseDecimalInput("78,5")).toBe(78.5);
    expect(parseDecimalInput("78.5")).toBe(78.5);
    expect(parseDecimalInput("78")).toBe(78);
    expect(parseDecimalInput(" 78,55 ")).toBe(78.55);
    expect(parseDecimalInput("-5")).toBe(-5);
  });

  it("rejects anything that is not a plain decimal", () => {
    for (const input of [
      "",
      " ",
      "abc",
      "78,5,2",
      "1.234,5",
      "78.",
      ".5",
      "NaN",
      "Infinity",
      "1e3",
      "78 kg",
    ]) {
      expect(parseDecimalInput(input), input).toBeNull();
    }
  });
});

describe("number formatting", () => {
  it("formats with the decimal comma", () => {
    expect(formatDecimalIt(78.5)).toBe("78,5");
    expect(formatDecimalIt(78.567, 2)).toBe("78,57");
    expect(formatSignedDecimalIt(0.32)).toBe("+0,32");
    expect(formatSignedDecimalIt(-0.1)).toBe("-0,10");
    expect(formatSignedDecimalIt(0)).toBe("0,00");
  });
});

describe("local date keys", () => {
  it("formats a Date from local components, never UTC", () => {
    expect(toLocalDateKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(toLocalDateKey(new Date(2026, 11, 31, 0, 1))).toBe("2026-12-31");
    expect(todayKey(new Date(2026, 5, 15, 12, 0))).toBe("2026-06-15");
  });

  it("validates real calendar dates only", () => {
    expect(isValidDateKey("2026-02-28")).toBe(true);
    expect(isValidDateKey("2024-02-29")).toBe(true);
    expect(isValidDateKey("2026-02-29")).toBe(false);
    expect(isValidDateKey("2026-02-30")).toBe(false);
    expect(isValidDateKey("2026-13-01")).toBe(false);
    expect(isValidDateKey("2026-00-10")).toBe(false);
    expect(isValidDateKey("18/12/2026")).toBe(false);
    expect(isValidDateKey("2026-1-5")).toBe(false);
    expect(isValidDateKey("")).toBe(false);
    expect(parseDateKey("2026-02-30")).toBeNull();
  });

  it("adds days across month and year boundaries", () => {
    expect(addDaysToKey("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDaysToKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysToKey("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDaysToKey("not-a-date", 1)).toBe("not-a-date");
  });

  it("keeps day arithmetic stable across DST transitions", () => {
    // Europe/Rome: clocks spring forward 2026-03-29, fall back 2026-10-25.
    // Date keys are parsed at local noon, so whole-day steps stay exact in
    // any timezone.
    expect(addDaysToKey("2026-03-28", 1)).toBe("2026-03-29");
    expect(addDaysToKey("2026-03-28", 2)).toBe("2026-03-30");
    expect(daysBetweenKeys("2026-03-28", "2026-03-30")).toBe(2);
    expect(addDaysToKey("2026-10-24", 2)).toBe("2026-10-26");
    expect(daysBetweenKeys("2026-10-24", "2026-10-26")).toBe(2);
    expect(daysBetweenKeys("2026-01-10", "2026-01-01")).toBe(-9);
  });
});

describe("getEffectiveTargets", () => {
  it("returns the base targets with a zero offset", () => {
    expect(getEffectiveTargets("FIELD", 0, settings)).toEqual({
      calories: 3000,
      protein: 140,
      carbs: 445,
      fats: 75,
    });
  });

  it("converts a positive offset into carbs at 4 kcal/g", () => {
    // +150 kcal -> round(150 / 4) = +38 g carbs; protein/fats untouched.
    expect(getEffectiveTargets("FIELD", 150, settings)).toEqual({
      calories: 3150,
      protein: 140,
      carbs: 483,
      fats: 75,
    });
  });

  it("converts a negative offset into fewer carbs", () => {
    // round(-150 / 4) = -37 g (Math.round ties toward +Infinity).
    expect(getEffectiveTargets("FIELD", -150, settings)).toEqual({
      calories: 2850,
      protein: 140,
      carbs: 408,
      fats: 75,
    });
  });

  it("clamps calories at the 5000 kcal ceiling and derives carbs from the clamped offset", () => {
    const targets = getEffectiveTargets("FIELD", 5000, settings);
    expect(targets.calories).toBe(5000);
    // Effective offset is 5000 - 3000 = 2000 kcal -> +500 g carbs.
    expect(targets.carbs).toBe(945);
  });

  it("clamps calories at the 1800 kcal floor", () => {
    const targets = getEffectiveTargets("REST", -2000, settings);
    expect(targets.calories).toBe(1800);
    // Effective offset -600 kcal -> 295 - 150 = 145 g, raised to the floor.
    expect(targets.carbs).toBe(150);
  });

  it("never drops carbs below the 150 g floor, even without calorie clamping", () => {
    const lowCarb: Settings = {
      ...settings,
      targets: {
        ...settings.targets,
        REST: { calories: 2400, protein: 140, carbs: 160, fats: 75 },
      },
    };
    const targets = getEffectiveTargets("REST", -200, lowCarb);
    expect(targets.calories).toBe(2200);
    expect(targets.carbs).toBe(150);
  });
});

describe("moving average", () => {
  it("returns null without weigh-ins", () => {
    expect(calculateMovingAverage([])).toBeNull();
  });

  it("averages what is available below the window size", () => {
    expect(calculateMovingAverage(entries([70, 71, 72]))).toBe(71);
  });

  it("averages only the most recent 7 weigh-ins", () => {
    const logs = entries([60, 61, 62, 70, 70, 70, 70, 70, 70, 77]);
    // Last 7: six 70s and a 77 -> 497 / 7 = 71.
    expect(calculateMovingAverage(logs)).toBe(71);
  });

  it("sorts by date without mutating the input", () => {
    const logs = entries([70, 71, 72]).reverse();
    const snapshot = [...logs];
    expect(sortWeightEntries(logs).map((entry) => entry.weightKg)).toEqual([
      70, 71, 72,
    ]);
    expect(logs).toEqual(snapshot);
    expect(calculateMovingAverage(logs)).toBe(71);
  });

  it("builds a per-weigh-in average series for the chart", () => {
    const series = movingAverageSeries(entries([70, 72, 71]));
    expect(series.map((point) => point.averageKg)).toEqual([70, 71, 71]);
    expect(series[2].weightKg).toBe(71);
  });
});

describe("evaluateAdaptiveProgress", () => {
  it("asks for more data below 8 weigh-ins", () => {
    const evaluation = evaluateAdaptiveProgress(
      entries([70, 70.1, 70.2, 70.3, 70.4, 70.5, 70.6]),
      settings,
    );
    expect(evaluation.status).toBe("INSUFFICIENT_DATA");
    expect(evaluation.weighInCount).toBe(7);
    expect(evaluation.weeklyDeltaKg).toBeNull();
    expect(evaluation.previousAverageKg).toBeNull();
    expect(evaluation.suggestedOffsetDelta).toBe(0);
    expect(evaluation.recentAverageKg).toBeCloseTo(70.3);
  });

  it("handles zero weigh-ins", () => {
    const evaluation = evaluateAdaptiveProgress([], settings);
    expect(evaluation.status).toBe("INSUFFICIENT_DATA");
    expect(evaluation.recentAverageKg).toBeNull();
  });

  it("scales by the real center distance with a partial previous window (8 weigh-ins)", () => {
    // Previous window = [70] on day 0; recent = seven 70.7 on days 1-7
    // (center day 4). Delta = 0.7 / 4 * 7 = 1.225 kg/week -> too fast.
    const evaluation = evaluateAdaptiveProgress(
      entries([70, 70.7, 70.7, 70.7, 70.7, 70.7, 70.7, 70.7]),
      settings,
    );
    expect(evaluation.status).toBe("TOO_FAST");
    expect(evaluation.weeklyDeltaKg).toBeCloseTo(1.225);
    expect(evaluation.suggestedOffsetDelta).toBe(-150);
  });

  it("detects a flat trend as too slow with 8 weigh-ins", () => {
    const evaluation = evaluateAdaptiveProgress(
      entries([70, 70, 70, 70, 70, 70, 70, 70]),
      settings,
    );
    expect(evaluation.status).toBe("TOO_SLOW");
    expect(evaluation.weeklyDeltaKg).toBe(0);
    expect(evaluation.suggestedOffsetDelta).toBe(150);
  });

  it("normalizes a partial window to a weekly rate (10 weigh-ins)", () => {
    // Previous = three 70 on days 0-2 (center 1); recent = seven 70.3 on
    // days 3-9 (center 6). Delta = 0.3 / 5 * 7 = 0.42 kg/week -> on track.
    const evaluation = evaluateAdaptiveProgress(
      entries([70, 70, 70, 70.3, 70.3, 70.3, 70.3, 70.3, 70.3, 70.3]),
      settings,
    );
    expect(evaluation.status).toBe("ON_TRACK");
    expect(evaluation.weeklyDeltaKg).toBeCloseTo(0.42);
    expect(evaluation.suggestedOffsetDelta).toBe(0);
  });

  it("normalizes a 13-weigh-in history (6-entry previous window)", () => {
    // Previous center day 2.5, recent center day 9 -> distance 6.5 days.
    // Delta = 0.35 / 6.5 * 7 ≈ 0.377 kg/week -> on track.
    const evaluation = evaluateAdaptiveProgress(
      entries([
        70, 70, 70, 70, 70, 70, 70.35, 70.35, 70.35, 70.35, 70.35, 70.35,
        70.35,
      ]),
      settings,
    );
    expect(evaluation.status).toBe("ON_TRACK");
    expect(evaluation.weeklyDeltaKg).toBeCloseTo((0.35 / 6.5) * 7);
  });

  it("compares full 7-vs-7 windows with daily weigh-ins (14 weigh-ins)", () => {
    const week = (weight: number) => Array.from({ length: 7 }, () => weight);

    const onTrack = evaluateAdaptiveProgress(
      entries([...week(70), ...week(70.3)]),
      settings,
    );
    expect(onTrack.status).toBe("ON_TRACK");
    expect(onTrack.weeklyDeltaKg).toBeCloseTo(0.3);
    expect(onTrack.recentAverageKg).toBeCloseTo(70.3);
    expect(onTrack.previousAverageKg).toBeCloseTo(70);

    const tooSlow = evaluateAdaptiveProgress(
      entries([...week(70), ...week(70.1)]),
      settings,
    );
    expect(tooSlow.status).toBe("TOO_SLOW");
    expect(tooSlow.suggestedOffsetDelta).toBe(150);

    const tooFast = evaluateAdaptiveProgress(
      entries([...week(70), ...week(70.6)]),
      settings,
    );
    expect(tooFast.status).toBe("TOO_FAST");
    expect(tooFast.suggestedOffsetDelta).toBe(-150);
  });

  it("stays a weekly rate when weigh-ins are irregular (every 2 days)", () => {
    // 14 weigh-ins two days apart: window centers are 14 days apart, so a
    // 0.6 kg jump between averages is 0.3 kg/week, not 0.6.
    const week = (weight: number) => Array.from({ length: 7 }, () => weight);
    const evaluation = evaluateAdaptiveProgress(
      entries([...week(70), ...week(70.6)], "2026-01-01", 2),
      settings,
    );
    expect(evaluation.status).toBe("ON_TRACK");
    expect(evaluation.weeklyDeltaKg).toBeCloseTo(0.3);
  });

  it("ignores weigh-ins older than the two windows", () => {
    const week = (weight: number) => Array.from({ length: 7 }, () => weight);
    const evaluation = evaluateAdaptiveProgress(
      entries([60, 60, 60, ...week(70), ...week(70.3)]),
      settings,
    );
    expect(evaluation.weighInCount).toBe(17);
    expect(evaluation.weeklyDeltaKg).toBeCloseTo(0.3);
  });
});

describe("sumMeals", () => {
  it("sums calories and macros", () => {
    expect(
      sumMeals([
        { id: "a", name: "A", calories: 650, protein: 35, carbs: 80, fats: 20 },
        { id: "b", name: "B", calories: 350, protein: 15, carbs: 55, fats: 8 },
      ]),
    ).toEqual({ calories: 1000, protein: 50, carbs: 135, fats: 28 });
    expect(sumMeals([])).toEqual({
      calories: 0,
      protein: 0,
      carbs: 0,
      fats: 0,
    });
  });
});
