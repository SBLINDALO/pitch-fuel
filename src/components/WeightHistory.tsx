"use client";

import { useState } from "react";
import { Check, Pencil, Trash2, X } from "lucide-react";
import {
  formatDateKeyIt,
  formatDecimalIt,
  isValidDateKey,
  parseDecimalInput,
  todayKey,
} from "@/lib/algorithm";
import type { WeightEntry } from "@/types";

interface WeightHistoryProps {
  entries: readonly WeightEntry[];
  /**
   * Saves an edited weigh-in. `originalDate` identifies the entry being
   * edited; `date` may differ when the user also moves it to another day.
   * The parent applies the change atomically (meals/day type of both days
   * are preserved) and derived stats recompute immediately.
   */
  onEditWeight: (originalDate: string, date: string, weightKg: number) => void;
  onDeleteWeight: (date: string) => void;
}

const COLLAPSED_LIMIT = 7;

const inputClass =
  "rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

/**
 * Editable weigh-in history, newest first. Compact by default (last 7,
 * expandable to all); each row can be edited in place — weight and date —
 * or deleted. Duplicate and future dates are rejected here before the
 * parent ever sees the change.
 */
export default function WeightHistory({
  entries,
  onEditWeight,
  onDeleteWeight,
}: WeightHistoryProps) {
  const [expanded, setExpanded] = useState(false);
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [draftDate, setDraftDate] = useState("");
  const [draftWeight, setDraftWeight] = useState("");
  const [error, setError] = useState<string | null>(null);

  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date));
  const visible = expanded ? sorted : sorted.slice(0, COLLAPSED_LIMIT);

  if (sorted.length === 0) {
    return (
      <p className="rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-500">
        Nessuna pesata registrata finora.
      </p>
    );
  }

  function startEditing(entry: WeightEntry) {
    setEditingDate(entry.date);
    setDraftDate(entry.date);
    setDraftWeight(formatDecimalIt(entry.weightKg, 1));
    setError(null);
  }

  function cancelEditing() {
    setEditingDate(null);
    setError(null);
  }

  function saveEditing(originalDate: string) {
    if (!isValidDateKey(draftDate)) {
      setError("Data non valida.");
      return;
    }
    if (draftDate > todayKey()) {
      setError("La data non può essere nel futuro.");
      return;
    }
    if (
      draftDate !== originalDate &&
      entries.some((entry) => entry.date === draftDate)
    ) {
      setError("Esiste già una pesata per quella data: modificala o eliminala prima.");
      return;
    }
    const parsed = parseDecimalInput(draftWeight);
    if (parsed === null || parsed < 30 || parsed > 300) {
      setError("Peso non valido: inserisci un valore tra 30 e 300 kg (es. 78,5).");
      return;
    }
    onEditWeight(originalDate, draftDate, Math.round(parsed * 10) / 10);
    setEditingDate(null);
    setError(null);
  }

  return (
    <div>
      <ul className="divide-y divide-slate-100">
        {visible.map((entry) =>
          editingDate === entry.date ? (
            <li key={entry.date} className="py-2">
              <div className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor={`weight-date-${entry.date}`}>
                  Data della pesata
                </label>
                <input
                  id={`weight-date-${entry.date}`}
                  type="date"
                  value={draftDate}
                  max={todayKey()}
                  onChange={(event) => setDraftDate(event.target.value)}
                  className={inputClass}
                />
                <label
                  className="sr-only"
                  htmlFor={`weight-value-${entry.date}`}
                >
                  Peso in chilogrammi
                </label>
                <input
                  id={`weight-value-${entry.date}`}
                  value={draftWeight}
                  onChange={(event) => setDraftWeight(event.target.value)}
                  inputMode="decimal"
                  placeholder="78,5"
                  className={`${inputClass} w-24`}
                />
                <span className="text-sm text-slate-500">kg</span>
                <button
                  type="button"
                  onClick={() => saveEditing(entry.date)}
                  aria-label="Salva pesata modificata"
                  className="flex min-h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white transition-colors hover:bg-emerald-700"
                >
                  <Check className="h-5 w-5" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={cancelEditing}
                  aria-label="Annulla modifica"
                  className="flex min-h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50"
                >
                  <X className="h-5 w-5" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteWeight(entry.date);
                    setEditingDate(null);
                    setError(null);
                  }}
                  aria-label="Elimina questa pesata"
                  className="flex min-h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-5 w-5" aria-hidden />
                </button>
              </div>
              {error !== null && (
                <p role="alert" className="mt-2 text-sm font-medium text-red-600">
                  {error}
                </p>
              )}
            </li>
          ) : (
            <li
              key={entry.date}
              className="flex items-center justify-between gap-2 py-1 text-sm"
            >
              <span className="capitalize text-slate-600">
                {formatDateKeyIt(entry.date)}
              </span>
              <span className="flex items-center gap-1">
                <span className="font-semibold tabular-nums text-slate-800">
                  {formatDecimalIt(entry.weightKg)} kg
                </span>
                <button
                  type="button"
                  onClick={() => startEditing(entry)}
                  aria-label={`Modifica pesata del ${formatDateKeyIt(entry.date)}`}
                  className="flex min-h-11 w-11 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                >
                  <Pencil className="h-4 w-4" aria-hidden />
                </button>
              </span>
            </li>
          ),
        )}
      </ul>
      {sorted.length > COLLAPSED_LIMIT && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="mt-1 min-h-11 rounded-xl px-2 py-2 text-sm font-semibold text-emerald-700 transition-colors hover:bg-emerald-50"
        >
          {expanded
            ? "Mostra meno"
            : `Mostra tutte le pesate (${sorted.length})`}
        </button>
      )}
    </div>
  );
}
