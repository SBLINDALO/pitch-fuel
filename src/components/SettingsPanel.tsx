"use client";

import { useState } from "react";
import { Plus, RotateCcw, Trash2, X } from "lucide-react";
import { formatDecimalIt, parseDecimalInput } from "@/lib/algorithm";
import type { DayType, MealPreset, Settings } from "@/types";

interface SettingsPanelProps {
  settings: Settings;
  calorieOffset: number;
  onSave: (settings: Settings) => void;
  onResetOffset: () => void;
  onClose: () => void;
}

const DAY_TYPE_LABELS: Record<DayType, string> = {
  FIELD: "Campo — calcio / partita",
  WEIGHTS: "Pesi — allenamento a casa",
  REST: "Riposo",
};

const DAY_TYPES: readonly DayType[] = ["FIELD", "WEIGHTS", "REST"];

type MacroField = "calories" | "protein" | "carbs" | "fats";
const MACRO_FIELDS: readonly { key: MacroField; label: string }[] = [
  { key: "calories", label: "kcal" },
  { key: "protein", label: "Proteine g" },
  { key: "carbs", label: "Carbo g" },
  { key: "fats", label: "Grassi g" },
];

interface PresetDraft {
  id: string;
  name: string;
  calories: string;
  protein: string;
  carbs: string;
  fats: string;
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-center text-base text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

function toPresetDraft(preset: MealPreset): PresetDraft {
  return {
    id: preset.id,
    name: preset.name,
    calories: String(preset.calories),
    protein: String(preset.protein),
    carbs: String(preset.carbs),
    fats: String(preset.fats),
  };
}

/**
 * Settings drawer: per-day-type targets, desired weekly gain range, meal
 * preset CRUD and offset reset. Edits live in a local draft and are only
 * persisted on "Salva impostazioni", after validation.
 */
export default function SettingsPanel({
  settings,
  calorieOffset,
  onSave,
  onResetOffset,
  onClose,
}: SettingsPanelProps) {
  const [targets, setTargets] = useState<Record<DayType, Record<MacroField, string>>>(
    () => ({
      FIELD: {
        calories: String(settings.targets.FIELD.calories),
        protein: String(settings.targets.FIELD.protein),
        carbs: String(settings.targets.FIELD.carbs),
        fats: String(settings.targets.FIELD.fats),
      },
      WEIGHTS: {
        calories: String(settings.targets.WEIGHTS.calories),
        protein: String(settings.targets.WEIGHTS.protein),
        carbs: String(settings.targets.WEIGHTS.carbs),
        fats: String(settings.targets.WEIGHTS.fats),
      },
      REST: {
        calories: String(settings.targets.REST.calories),
        protein: String(settings.targets.REST.protein),
        carbs: String(settings.targets.REST.carbs),
        fats: String(settings.targets.REST.fats),
      },
    }),
  );
  const [minGain, setMinGain] = useState(
    formatDecimalIt(settings.minWeeklyGainKg, 2),
  );
  const [maxGain, setMaxGain] = useState(
    formatDecimalIt(settings.maxWeeklyGainKg, 2),
  );
  const [presets, setPresets] = useState<PresetDraft[]>(() =>
    settings.mealPresets.map(toPresetDraft),
  );
  const [error, setError] = useState<string | null>(null);

  function updateTarget(dayType: DayType, field: MacroField, value: string) {
    setTargets((current) => ({
      ...current,
      [dayType]: { ...current[dayType], [field]: value },
    }));
  }

  function updatePreset(id: string, field: keyof PresetDraft, value: string) {
    setPresets((current) =>
      current.map((preset) =>
        preset.id === id ? { ...preset, [field]: value } : preset,
      ),
    );
  }

  function addPreset() {
    setPresets((current) => [
      ...current,
      {
        id: `preset-${Date.now()}-${current.length}`,
        name: "Nuovo pasto",
        calories: "500",
        protein: "30",
        carbs: "50",
        fats: "15",
      },
    ]);
  }

  function handleSave() {
    const parsedTargets = {} as Settings["targets"];
    for (const dayType of DAY_TYPES) {
      const draft = targets[dayType];
      const calories = parseDecimalInput(draft.calories);
      const protein = parseDecimalInput(draft.protein);
      const carbs = parseDecimalInput(draft.carbs);
      const fats = parseDecimalInput(draft.fats);
      if (
        calories === null || calories < 800 || calories > 8000 ||
        protein === null || protein < 0 || protein > 1000 ||
        carbs === null || carbs < 0 || carbs > 1500 ||
        fats === null || fats < 0 || fats > 500
      ) {
        setError(
          `Target "${DAY_TYPE_LABELS[dayType]}" non validi: kcal 800-8000, proteine 0-1000, carbo 0-1500, grassi 0-500.`,
        );
        return;
      }
      parsedTargets[dayType] = {
        calories: Math.round(calories),
        protein: Math.round(protein),
        carbs: Math.round(carbs),
        fats: Math.round(fats),
      };
    }

    const parsedMinGain = parseDecimalInput(minGain);
    const parsedMaxGain = parseDecimalInput(maxGain);
    if (
      parsedMinGain === null ||
      parsedMaxGain === null ||
      parsedMinGain < -2 ||
      parsedMaxGain > 2 ||
      parsedMinGain >= parsedMaxGain
    ) {
      setError(
        "Range di crescita non valido: usa valori tra -2 e 2 kg/settimana, con minimo minore del massimo (es. 0,20 e 0,45).",
      );
      return;
    }

    const parsedPresets: MealPreset[] = [];
    for (const draft of presets) {
      const calories = parseDecimalInput(draft.calories);
      const protein = parseDecimalInput(draft.protein);
      const carbs = parseDecimalInput(draft.carbs);
      const fats = parseDecimalInput(draft.fats);
      if (draft.name.trim().length === 0) {
        setError("Ogni preset deve avere un nome.");
        return;
      }
      if (
        calories === null || calories < 0 || calories > 5000 ||
        protein === null || protein < 0 || protein > 1000 ||
        carbs === null || carbs < 0 || carbs > 1000 ||
        fats === null || fats < 0 || fats > 1000
      ) {
        setError(
          `Preset "${draft.name}" non valido: kcal 0-5000, macro 0-1000.`,
        );
        return;
      }
      parsedPresets.push({
        id: draft.id,
        name: draft.name.trim(),
        calories: Math.round(calories),
        protein: Math.round(protein),
        carbs: Math.round(carbs),
        fats: Math.round(fats),
      });
    }

    setError(null);
    onSave({
      targets: parsedTargets,
      minWeeklyGainKg: parsedMinGain,
      maxWeeklyGainKg: parsedMaxGain,
      mealPresets: parsedPresets,
    });
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Impostazioni"
    >
      <div className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-4 shadow-xl sm:rounded-3xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Impostazioni</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi impostazioni"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <div className="space-y-6">
          <section aria-label="Target per tipo di giornata">
            <h3 className="mb-2 text-sm font-semibold text-slate-800">
              Target giornalieri
            </h3>
            <div className="space-y-4">
              {DAY_TYPES.map((dayType) => (
                <fieldset
                  key={dayType}
                  className="rounded-2xl border border-slate-200 p-3"
                >
                  <legend className="px-1 text-sm font-semibold text-slate-700">
                    {DAY_TYPE_LABELS[dayType]}
                  </legend>
                  <div className="grid grid-cols-4 gap-2">
                    {MACRO_FIELDS.map(({ key, label }) => (
                      <label
                        key={key}
                        className="text-xs font-medium text-slate-500"
                      >
                        {label}
                        <input
                          value={targets[dayType][key]}
                          onChange={(event) =>
                            updateTarget(dayType, key, event.target.value)
                          }
                          inputMode="decimal"
                          className={`${inputClass} mt-1`}
                        />
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          </section>

          <section aria-label="Crescita settimanale desiderata">
            <h3 className="mb-2 text-sm font-semibold text-slate-800">
              Crescita desiderata (kg / settimana)
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs font-medium text-slate-500">
                Minimo
                <input
                  value={minGain}
                  onChange={(event) => setMinGain(event.target.value)}
                  inputMode="decimal"
                  className={`${inputClass} mt-1`}
                />
              </label>
              <label className="text-xs font-medium text-slate-500">
                Massimo
                <input
                  value={maxGain}
                  onChange={(event) => setMaxGain(event.target.value)}
                  inputMode="decimal"
                  className={`${inputClass} mt-1`}
                />
              </label>
            </div>
          </section>

          <section aria-label="Preset pasti rapidi">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-800">
                Preset pasti rapidi
              </h3>
              <button
                type="button"
                onClick={addPreset}
                className="flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-emerald-700 transition-colors hover:bg-emerald-50"
              >
                <Plus className="h-4 w-4" aria-hidden />
                Aggiungi
              </button>
            </div>
            <div className="space-y-3">
              {presets.map((preset) => (
                <div
                  key={preset.id}
                  className="rounded-2xl border border-slate-200 p-3"
                >
                  <div className="mb-2 flex gap-2">
                    <input
                      value={preset.name}
                      onChange={(event) =>
                        updatePreset(preset.id, "name", event.target.value)
                      }
                      maxLength={80}
                      aria-label="Nome preset"
                      className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPresets((current) =>
                          current.filter((item) => item.id !== preset.id),
                        )
                      }
                      aria-label={`Elimina preset ${preset.name}`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {MACRO_FIELDS.map(({ key, label }) => (
                      <label
                        key={key}
                        className="text-xs font-medium text-slate-500"
                      >
                        {label}
                        <input
                          value={preset[key]}
                          onChange={(event) =>
                            updatePreset(preset.id, key, event.target.value)
                          }
                          inputMode="decimal"
                          className={`${inputClass} mt-1`}
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ))}
              {presets.length === 0 && (
                <p className="rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-500">
                  Nessun preset. Tocca &quot;Aggiungi&quot; per crearne uno.
                </p>
              )}
            </div>
          </section>

          <section
            aria-label="Offset adattivo"
            className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3 py-3"
          >
            <p className="text-sm text-slate-600">
              Offset adattivo attuale:{" "}
              <strong className="tabular-nums text-slate-800">
                {calorieOffset > 0 ? `+${calorieOffset}` : calorieOffset} kcal
              </strong>
            </p>
            <button
              type="button"
              onClick={onResetOffset}
              disabled={calorieOffset === 0}
              className="flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40"
            >
              <RotateCcw className="h-4 w-4" aria-hidden />
              Azzera
            </button>
          </section>

          {error !== null && (
            <p role="alert" className="text-sm font-medium text-red-600">
              {error}
            </p>
          )}

          <div className="flex gap-2 pb-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="min-h-11 flex-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              Salva impostazioni
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
