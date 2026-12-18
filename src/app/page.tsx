"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Settings as SettingsIcon } from "lucide-react";
import BackupPanel from "@/components/BackupPanel";
import CoachCard from "@/components/CoachCard";
import DayTypeSelector from "@/components/DayTypeSelector";
import MacroBars from "@/components/MacroBars";
import MealTracker from "@/components/MealTracker";
import QuickAddBanner from "@/components/QuickAddBanner";
import SettingsPanel from "@/components/SettingsPanel";
import StatsGrid from "@/components/StatsGrid";
import TrendChart from "@/components/TrendChart";
import WeightForm from "@/components/WeightForm";
import WeightHistory from "@/components/WeightHistory";
import {
  addDaysToKey,
  calculateMovingAverage,
  evaluateAdaptiveProgress,
  formatDateKeyIt,
  getEffectiveTargets,
  sortWeightEntries,
  sumMeals,
  todayKey,
} from "@/lib/algorithm";
import { parseQuickAddParams, quickAddParamKeys } from "@/lib/quickAdd";
import { storage } from "@/lib/storage";
import type {
  AppState,
  DailyLog,
  DayType,
  MealEntry,
  MealPreset,
  QuickAddItem,
  Settings,
  WeightEntry,
} from "@/types";

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Page orchestration only: loads state on the client (localStorage does not
 * exist during SSR, so rendering waits for mount to avoid hydration
 * mismatches), derives view data through the pure algorithm module, and
 * persists every change through the storage adapter.
 */
export default function Home() {
  const [state, setState] = useState<AppState | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Pending Quick Add actions parsed from the URL after mount (client-only,
  // so no hydration mismatch). Nothing is saved until the user confirms.
  const [quickAddQueue, setQuickAddQueue] = useState<QuickAddItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    void storage.load().then((loaded) => {
      if (cancelled) return;
      setState(loaded);
      setSelectedDate(todayKey());
      setQuickAddQueue(
        parseQuickAddParams(
          new URLSearchParams(window.location.search),
          todayKey(),
        ),
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const updateState = useCallback(
    (updater: (current: AppState) => AppState) => {
      setState((current) => {
        if (current === null) return current;
        const next = updater(current);
        void storage
          .save(next)
          .then(() => setSaveError(null))
          .catch(() =>
            setSaveError(
              "Salvataggio non riuscito: spazio del browser esaurito o dati non validi.",
            ),
          );
        return next;
      });
    },
    [],
  );

  const upsertDailyLog = useCallback(
    (date: string, patch: Partial<Omit<DailyLog, "date">>) => {
      updateState((current) => {
        const existing = current.dailyLogs.find((log) => log.date === date);
        const merged: DailyLog = {
          date,
          dayType: patch.dayType ?? existing?.dayType ?? "REST",
          weightKg:
            patch.weightKg !== undefined
              ? patch.weightKg
              : (existing?.weightKg ?? null),
          meals: patch.meals ?? existing?.meals ?? [],
        };
        const others = current.dailyLogs.filter((log) => log.date !== date);
        return {
          ...current,
          dailyLogs: [...others, merged].sort((a, b) =>
            a.date.localeCompare(b.date),
          ),
        };
      });
    },
    [updateState],
  );

  const derived = useMemo(() => {
    if (state === null || selectedDate === null) return null;
    const log: DailyLog = state.dailyLogs.find(
      (item) => item.date === selectedDate,
    ) ?? {
      date: selectedDate,
      dayType: "REST",
      weightKg: null,
      meals: [],
    };
    const weightEntries: WeightEntry[] = sortWeightEntries(
      state.dailyLogs
        .filter(
          (item): item is DailyLog & { weightKg: number } =>
            item.weightKg !== null,
        )
        .map((item) => ({ date: item.date, weightKg: item.weightKg })),
    );
    return {
      log,
      weightEntries,
      totals: sumMeals(log.meals),
      targets: getEffectiveTargets(
        log.dayType,
        state.calorieOffset,
        state.settings,
      ),
      evaluation: evaluateAdaptiveProgress(weightEntries, state.settings),
      movingAverageKg: calculateMovingAverage(weightEntries),
      lastWeightKg:
        weightEntries.length > 0
          ? weightEntries[weightEntries.length - 1].weightKg
          : null,
    };
  }, [state, selectedDate]);

  if (state === null || selectedDate === null || derived === null) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-xl items-center justify-center px-4">
        <p className="animate-pulse text-sm font-medium text-slate-500">
          Caricamento di Pitch Fuel…
        </p>
      </main>
    );
  }

  const { log, weightEntries, totals, targets, evaluation } = derived;
  const isToday = selectedDate === todayKey();

  function handleDayTypeChange(dayType: DayType) {
    upsertDailyLog(selectedDate as string, { dayType });
  }

  function handleAddPreset(preset: MealPreset) {
    const meal: MealEntry = {
      id: createId("meal"),
      name: preset.name,
      calories: preset.calories,
      protein: preset.protein,
      carbs: preset.carbs,
      fats: preset.fats,
    };
    upsertDailyLog(selectedDate as string, { meals: [...log.meals, meal] });
  }

  function handleAddFreeMeal(meal: Omit<MealEntry, "id">) {
    upsertDailyLog(selectedDate as string, {
      meals: [...log.meals, { ...meal, id: createId("meal") }],
    });
  }

  function handleDeleteMeal(mealId: string) {
    upsertDailyLog(selectedDate as string, {
      meals: log.meals.filter((meal) => meal.id !== mealId),
    });
  }

  function handleSaveSettings(settings: Settings) {
    updateState((current) => ({ ...current, settings }));
  }

  function handleApplySuggestion(deltaKcal: number) {
    updateState((current) => ({
      ...current,
      calorieOffset: Math.min(
        2000,
        Math.max(-2000, current.calorieOffset + deltaKcal),
      ),
    }));
  }

  function handleResetOffset() {
    updateState((current) => ({ ...current, calorieOffset: 0 }));
  }

  function handleImport(imported: AppState) {
    updateState(() => imported);
    setSelectedDate(todayKey());
  }

  /**
   * Resolves the first queued Quick Add item (confirm or dismiss) and
   * strips its parameters from the URL immediately, so a refresh can never
   * re-propose an already resolved action. When another item is still
   * queued the shared `date` parameter is kept for it.
   */
  function resolveQuickAddItem(confirmed: boolean) {
    const [item, ...rest] = quickAddQueue;
    if (item === undefined) return;

    if (confirmed && item.kind === "meal") {
      const meal: MealEntry = { ...item.meal, id: createId("meal") };
      updateState((current) => {
        const existing = current.dailyLogs.find(
          (entry) => entry.date === item.date,
        );
        const merged: DailyLog = {
          date: item.date,
          dayType: existing?.dayType ?? "REST",
          weightKg: existing?.weightKg ?? null,
          meals: [...(existing?.meals ?? []), meal],
        };
        return {
          ...current,
          dailyLogs: [
            ...current.dailyLogs.filter((entry) => entry.date !== item.date),
            merged,
          ].sort((a, b) => a.date.localeCompare(b.date)),
        };
      });
      setSelectedDate(item.date);
    } else if (confirmed && item.kind === "weight") {
      // Upsert per date, same semantics as the manual weigh-in form.
      upsertDailyLog(item.date, { weightKg: item.weightKg });
      setSelectedDate(item.date);
    }

    const params = new URLSearchParams(window.location.search);
    for (const key of quickAddParamKeys(item, rest.length > 0)) {
      params.delete(key);
    }
    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${query === "" ? "" : `?${query}`}${window.location.hash}`,
    );
    setQuickAddQueue(rest);
  }

  /**
   * Applies an edited weigh-in atomically: when the date changes, the
   * weight moves to the new day while meals and day type of both days are
   * preserved. Duplicate/future dates are rejected by WeightHistory.
   */
  function handleEditWeight(
    originalDate: string,
    date: string,
    weightKg: number,
  ) {
    updateState((current) => {
      const byDate = new Map(current.dailyLogs.map((entry) => [entry.date, entry]));
      if (date !== originalDate) {
        const original = byDate.get(originalDate);
        if (original !== undefined) {
          byDate.set(originalDate, { ...original, weightKg: null });
        }
      }
      const target = byDate.get(date);
      byDate.set(date, {
        date,
        dayType: target?.dayType ?? "REST",
        weightKg,
        meals: target?.meals ?? [],
      });
      return {
        ...current,
        dailyLogs: [...byDate.values()].sort((a, b) =>
          a.date.localeCompare(b.date),
        ),
      };
    });
  }

  function handleDeleteWeight(date: string) {
    upsertDailyLog(date, { weightKg: null });
  }

  return (
    <main className="mx-auto w-full max-w-xl px-4 pb-10 pt-5">
      <header className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Pitch <span className="text-emerald-600">Fuel</span>
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Calorie, macro e peso per calcio + pesi.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label="Apri impostazioni"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-600 shadow-sm transition-colors hover:bg-slate-50"
        >
          <SettingsIcon className="h-5 w-5" aria-hidden />
        </button>
      </header>

      {saveError !== null && (
        <p
          role="alert"
          className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {saveError}
        </p>
      )}

      {quickAddQueue.length > 0 && (
        <QuickAddBanner
          item={quickAddQueue[0]}
          remaining={quickAddQueue.length}
          onConfirm={() => resolveQuickAddItem(true)}
          onDismiss={() => resolveQuickAddItem(false)}
        />
      )}

      <section
        aria-label="Selezione data"
        className="mb-4 flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-2 py-2 shadow-sm"
      >
        <button
          type="button"
          onClick={() => setSelectedDate(addDaysToKey(selectedDate, -1))}
          aria-label="Giorno precedente"
          className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </button>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold capitalize text-slate-800">
            {isToday ? "Oggi · " : ""}
            {formatDateKeyIt(selectedDate)}
          </span>
          <input
            type="date"
            value={selectedDate}
            max={todayKey()}
            onChange={(event) => {
              if (event.target.value) setSelectedDate(event.target.value);
            }}
            aria-label="Scegli una data"
            className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm text-slate-600 outline-none focus:border-emerald-500"
          />
        </div>
        <button
          type="button"
          onClick={() => setSelectedDate(addDaysToKey(selectedDate, 1))}
          disabled={isToday}
          aria-label="Giorno successivo"
          className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-30"
        >
          <ChevronRight className="h-5 w-5" aria-hidden />
        </button>
      </section>

      <div className="space-y-4">
        <DayTypeSelector value={log.dayType} onChange={handleDayTypeChange} />

        <section
          aria-label="Target e totali del giorno"
          className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Target del giorno
            </h2>
            {state.calorieOffset !== 0 && (
              <span className="text-xs tabular-nums text-slate-500">
                include offset{" "}
                {state.calorieOffset > 0
                  ? `+${state.calorieOffset}`
                  : state.calorieOffset}{" "}
                kcal
              </span>
            )}
          </div>
          <MacroBars totals={totals} targets={targets} />
        </section>

        <section
          aria-label="Diario pasti"
          className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <h2 className="mb-3 text-base font-bold text-slate-900">
            Diario pasti
          </h2>
          <MealTracker
            presets={state.settings.mealPresets}
            meals={log.meals}
            onAddPreset={handleAddPreset}
            onAddFreeMeal={handleAddFreeMeal}
            onDeleteMeal={handleDeleteMeal}
          />
        </section>

        <section
          aria-label="Coach adattivo"
          className="rounded-3xl border border-emerald-100 bg-emerald-50/60 p-4 shadow-sm"
        >
          <h2 className="mb-3 text-base font-bold text-slate-900">
            Coach adattivo
          </h2>
          <CoachCard
            evaluation={evaluation}
            settings={state.settings}
            calorieOffset={state.calorieOffset}
            onApplySuggestion={handleApplySuggestion}
            onResetOffset={handleResetOffset}
          />
        </section>

        <StatsGrid
          lastWeightKg={derived.lastWeightKg}
          movingAverageKg={derived.movingAverageKg}
          weeklyDeltaKg={evaluation.weeklyDeltaKg}
          weighInCount={weightEntries.length}
        />

        <section
          aria-label="Peso e trend"
          className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <h2 className="mb-3 text-base font-bold text-slate-900">
            Peso e trend
          </h2>
          <WeightForm
            key={`${selectedDate}-${log.weightKg ?? "none"}`}
            weightKg={log.weightKg}
            onSave={(weightKg) => upsertDailyLog(selectedDate, { weightKg })}
            onDelete={() => upsertDailyLog(selectedDate, { weightKg: null })}
          />
          <div className="mt-4">
            <TrendChart entries={weightEntries} />
          </div>
          <h3 className="mb-1 mt-4 text-sm font-semibold text-slate-800">
            Pesate recenti
          </h3>
          <WeightHistory
            entries={weightEntries}
            onEditWeight={handleEditWeight}
            onDeleteWeight={handleDeleteWeight}
          />
        </section>

        <section
          aria-label="Backup dati"
          className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <h2 className="mb-3 text-base font-bold text-slate-900">Backup</h2>
          <BackupPanel state={state} onImport={handleImport} />
        </section>

        <footer className="px-2 pt-2 text-center text-xs leading-relaxed text-slate-400">
          I tuoi dati restano su questo dispositivo (localStorage), senza
          account né server. Pitch Fuel è uno strumento di tracciamento, non
          un parere medico.
        </footer>
      </div>

      {settingsOpen && (
        <SettingsPanel
          settings={state.settings}
          calorieOffset={state.calorieOffset}
          onSave={handleSaveSettings}
          onResetOffset={handleResetOffset}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </main>
  );
}
