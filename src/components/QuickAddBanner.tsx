"use client";

import { AlertTriangle, Scale, UtensilsCrossed } from "lucide-react";
import { formatDateKeyIt, formatDecimalIt } from "@/lib/algorithm";
import type { QuickAddItem } from "@/types";

interface QuickAddBannerProps {
  /** First unresolved item of the Quick Add queue. */
  item: QuickAddItem;
  /** How many items are still queued, including this one. */
  remaining: number;
  onConfirm: () => void;
  onDismiss: () => void;
}

/**
 * Confirmation banner for Quick Add links. Nothing is saved until the user
 * taps "Conferma"; "Annulla" (or "Pulisci link" for invalid parameters)
 * just strips the parameters from the URL.
 */
export default function QuickAddBanner({
  item,
  remaining,
  onConfirm,
  onDismiss,
}: QuickAddBannerProps) {
  const queueLabel =
    remaining > 1 ? ` (${remaining} azioni dal link, una alla volta)` : "";

  if (item.kind === "error") {
    return (
      <section
        role="alert"
        aria-label="Link Quick Add non valido"
        className="mb-4 rounded-3xl border border-red-200 bg-red-50 p-4 shadow-sm"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle
            className="mt-0.5 h-5 w-5 shrink-0 text-red-600"
            aria-hidden
          />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-red-800">
              Link non valido{queueLabel}
            </h2>
            <p className="mt-1 text-sm text-red-700">{item.message}</p>
            <p className="mt-1 text-sm text-red-700">
              Nessun dato è stato salvato.
            </p>
            <button
              type="button"
              onClick={onDismiss}
              className="mt-3 min-h-11 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-700"
            >
              Pulisci link
            </button>
          </div>
        </div>
      </section>
    );
  }

  const isMeal = item.kind === "meal";
  return (
    <section
      aria-label="Conferma Quick Add"
      className="mb-4 rounded-3xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm"
    >
      <div className="flex items-start gap-3">
        {isMeal ? (
          <UtensilsCrossed
            className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
            aria-hidden
          />
        ) : (
          <Scale
            className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
            aria-hidden
          />
        )}
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-bold text-slate-900">
            {isMeal ? "Aggiungere questo pasto?" : "Registrare questa pesata?"}
            {queueLabel}
          </h2>
          {item.kind === "meal" ? (
            <p className="mt-1 text-sm text-slate-700">
              <strong className="font-semibold">{item.meal.name}</strong>
              {" · "}
              {item.meal.calories} kcal · P {item.meal.protein} · C{" "}
              {item.meal.carbs} · G {item.meal.fats}
              <br />
              <span className="capitalize">{formatDateKeyIt(item.date)}</span>
            </p>
          ) : (
            <p className="mt-1 text-sm text-slate-700">
              <strong className="font-semibold tabular-nums">
                {formatDecimalIt(item.weightKg)} kg
              </strong>
              <br />
              <span className="capitalize">{formatDateKeyIt(item.date)}</span>
              {" — sostituisce un'eventuale pesata già registrata per quel giorno."}
            </p>
          )}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={onConfirm}
              className="min-h-11 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              Conferma
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Annulla
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
