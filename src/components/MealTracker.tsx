"use client";

import { useState } from "react";
import { Plus, Trash2, UtensilsCrossed } from "lucide-react";
import { parseDecimalInput } from "@/lib/algorithm";
import type { MealEntry, MealPreset } from "@/types";

interface MealTrackerProps {
  presets: readonly MealPreset[];
  meals: readonly MealEntry[];
  onAddPreset: (preset: MealPreset) => void;
  onAddFreeMeal: (meal: Omit<MealEntry, "id">) => void;
  onDeleteMeal: (mealId: string) => void;
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

/**
 * Fast meal logging: 1-tap presets, a compact free-form meal, and the list
 * of meals recorded for the selected day with delete actions.
 */
export default function MealTracker({
  presets,
  meals,
  onAddPreset,
  onAddFreeMeal,
  onDeleteMeal,
}: MealTrackerProps) {
  const [name, setName] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fats, setFats] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleFreeMealSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedCalories = parseDecimalInput(calories);
    const parsedProtein = protein.trim() === "" ? 0 : parseDecimalInput(protein);
    const parsedCarbs = carbs.trim() === "" ? 0 : parseDecimalInput(carbs);
    const parsedFats = fats.trim() === "" ? 0 : parseDecimalInput(fats);

    if (name.trim().length === 0) {
      setError("Inserisci un nome per il pasto.");
      return;
    }
    if (parsedCalories === null || parsedCalories <= 0 || parsedCalories > 5000) {
      setError("Calorie non valide: inserisci un valore tra 1 e 5000.");
      return;
    }
    if (
      parsedProtein === null ||
      parsedCarbs === null ||
      parsedFats === null ||
      parsedProtein < 0 ||
      parsedCarbs < 0 ||
      parsedFats < 0 ||
      parsedProtein > 1000 ||
      parsedCarbs > 1000 ||
      parsedFats > 1000
    ) {
      setError("Macro non validi: usa valori tra 0 e 1000 (virgola o punto).");
      return;
    }

    onAddFreeMeal({
      name: name.trim(),
      calories: Math.round(parsedCalories),
      protein: Math.round(parsedProtein),
      carbs: Math.round(parsedCarbs),
      fats: Math.round(parsedFats),
    });
    setName("");
    setCalories("");
    setProtein("");
    setCarbs("");
    setFats("");
    setError(null);
  }

  return (
    <div className="space-y-5">
      <section aria-label="Pasti rapidi">
        <h3 className="mb-2 text-sm font-semibold text-slate-800">
          Pasti rapidi
        </h3>
        {presets.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-500">
            Nessun preset: aggiungine uno dalle Impostazioni.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onAddPreset(preset)}
                className="rounded-2xl border border-slate-200 bg-white px-3 py-3 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50 active:bg-emerald-100"
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold leading-tight text-slate-800">
                    {preset.name}
                  </span>
                  <Plus
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                    aria-hidden
                  />
                </span>
                <span className="mt-1 block text-xs tabular-nums text-slate-500">
                  {preset.calories} kcal · P {preset.protein} · C {preset.carbs}{" "}
                  · G {preset.fats}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section aria-label="Pasto libero">
        <h3 className="mb-2 text-sm font-semibold text-slate-800">
          Pasto libero
        </h3>
        <form onSubmit={handleFreeMealSubmit} className="space-y-2">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nome del pasto"
            maxLength={80}
            className={inputClass}
            aria-label="Nome del pasto"
          />
          <div className="grid grid-cols-4 gap-2">
            <label className="text-xs font-medium text-slate-500">
              kcal
              <input
                value={calories}
                onChange={(event) => setCalories(event.target.value)}
                inputMode="decimal"
                placeholder="0"
                className={`${inputClass} mt-1 px-2 text-center`}
              />
            </label>
            <label className="text-xs font-medium text-slate-500">
              Proteine g
              <input
                value={protein}
                onChange={(event) => setProtein(event.target.value)}
                inputMode="decimal"
                placeholder="0"
                className={`${inputClass} mt-1 px-2 text-center`}
              />
            </label>
            <label className="text-xs font-medium text-slate-500">
              Carbo g
              <input
                value={carbs}
                onChange={(event) => setCarbs(event.target.value)}
                inputMode="decimal"
                placeholder="0"
                className={`${inputClass} mt-1 px-2 text-center`}
              />
            </label>
            <label className="text-xs font-medium text-slate-500">
              Grassi g
              <input
                value={fats}
                onChange={(event) => setFats(event.target.value)}
                inputMode="decimal"
                placeholder="0"
                className={`${inputClass} mt-1 px-2 text-center`}
              />
            </label>
          </div>
          {error !== null && (
            <p role="alert" className="text-sm font-medium text-red-600">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Aggiungi pasto
          </button>
        </form>
      </section>

      <section aria-label="Pasti registrati">
        <h3 className="mb-2 text-sm font-semibold text-slate-800">
          Pasti del giorno
        </h3>
        {meals.length === 0 ? (
          <p className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-500">
            <UtensilsCrossed className="h-4 w-4 shrink-0" aria-hidden />
            Ancora nessun pasto registrato per questa data.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {meals.map((meal) => (
              <li key={meal.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800">
                    {meal.name}
                  </p>
                  <p className="text-xs tabular-nums text-slate-500">
                    P {meal.protein} · C {meal.carbs} · G {meal.fats}
                  </p>
                </div>
                <span className="text-sm font-semibold tabular-nums text-slate-800">
                  {meal.calories} kcal
                </span>
                <button
                  type="button"
                  onClick={() => onDeleteMeal(meal.id)}
                  aria-label={`Elimina ${meal.name}`}
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
