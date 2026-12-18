"use client";

import { useState } from "react";
import { Scale, Trash2 } from "lucide-react";
import { formatDecimalIt, parseDecimalInput } from "@/lib/algorithm";

interface WeightFormProps {
  /** Weight already recorded for the selected date, if any. */
  weightKg: number | null;
  onSave: (weightKg: number) => void;
  onDelete: () => void;
}

/**
 * Weigh-in entry for the selected date. Accepts the Italian decimal comma
 * ("78,5") and requests the decimal keyboard on mobile.
 */
export default function WeightForm({
  weightKg,
  onSave,
  onDelete,
}: WeightFormProps) {
  // The parent remounts this form per date (via `key`), so the field can
  // simply initialize from the recorded weight — no sync effect needed.
  const [input, setInput] = useState(
    weightKg === null ? "" : formatDecimalIt(weightKg, 1),
  );
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseDecimalInput(input);
    if (parsed === null || parsed < 30 || parsed > 300) {
      setError("Peso non valido: inserisci un valore tra 30 e 300 kg (es. 78,5).");
      return;
    }
    setError(null);
    onSave(Math.round(parsed * 10) / 10);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <div className="flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">Peso in chilogrammi</span>
          <Scale
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden
          />
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            inputMode="decimal"
            placeholder="Peso (kg), es. 78,5"
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-base text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
          />
        </label>
        <button
          type="submit"
          className="min-h-11 shrink-0 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
        >
          {weightKg === null ? "Salva" : "Aggiorna"}
        </button>
        {weightKg !== null && (
          <button
            type="button"
            onClick={onDelete}
            aria-label="Elimina pesata di questa data"
            className="flex min-h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      {error !== null && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {error}
        </p>
      )}
    </form>
  );
}
