"use client";

import { RotateCcw, Sparkles } from "lucide-react";
import {
  MIN_WEIGH_INS_FOR_COACH,
  formatSignedDecimalIt,
} from "@/lib/algorithm";
import type { CoachEvaluation, Settings } from "@/types";

interface CoachCardProps {
  evaluation: CoachEvaluation;
  settings: Settings;
  calorieOffset: number;
  onApplySuggestion: (deltaKcal: number) => void;
  onResetOffset: () => void;
}

/**
 * Adaptive coach: explains the current trend versus the desired weekly
 * gain range and, when needed, offers a one-tap ±150 kcal adjustment to
 * the cumulative offset. The user always confirms; nothing changes alone.
 */
export default function CoachCard({
  evaluation,
  settings,
  calorieOffset,
  onApplySuggestion,
  onResetOffset,
}: CoachCardProps) {
  const { status, weeklyDeltaKg, suggestedOffsetDelta, weighInCount } =
    evaluation;

  const message =
    status === "INSUFFICIENT_DATA"
      ? `Servono almeno ${MIN_WEIGH_INS_FOR_COACH} pesate per un consiglio affidabile: ne hai ${weighInCount}. Continua a pesarti con regolarità.`
      : status === "TOO_SLOW"
        ? `Stai crescendo troppo piano (${formatSignedDecimalIt(weeklyDeltaKg ?? 0)} kg/settimana, obiettivo +${settings.minWeeklyGainKg.toFixed(2).replace(".", ",")} / +${settings.maxWeeklyGainKg.toFixed(2).replace(".", ",")}). Aggiungi calorie, soprattutto carboidrati.`
        : status === "TOO_FAST"
          ? `Stai crescendo troppo in fretta (${formatSignedDecimalIt(weeklyDeltaKg ?? 0)} kg/settimana, obiettivo +${settings.minWeeklyGainKg.toFixed(2).replace(".", ",")} / +${settings.maxWeeklyGainKg.toFixed(2).replace(".", ",")}). Riduci leggermente le calorie.`
          : `Sei in linea con l'obiettivo (${formatSignedDecimalIt(weeklyDeltaKg ?? 0)} kg/settimana). Nessuna modifica necessaria.`;

  const statusLabel =
    status === "INSUFFICIENT_DATA"
      ? "Dati insufficienti"
      : status === "TOO_SLOW"
        ? "Crescita lenta"
        : status === "TOO_FAST"
          ? "Crescita rapida"
          : "In linea";

  const statusColor =
    status === "ON_TRACK"
      ? "bg-emerald-100 text-emerald-800"
      : status === "INSUFFICIENT_DATA"
        ? "bg-slate-100 text-slate-600"
        : "bg-amber-100 text-amber-800";

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${statusColor}`}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          {statusLabel}
        </span>
        <span className="text-xs tabular-nums text-slate-500">
          Offset attuale:{" "}
          <strong className="text-slate-700">
            {calorieOffset > 0 ? `+${calorieOffset}` : calorieOffset} kcal
          </strong>
        </span>
      </div>

      <p className="text-sm leading-relaxed text-slate-700">{message}</p>

      <div className="flex flex-wrap items-center gap-2">
        {suggestedOffsetDelta !== 0 && (
          <button
            type="button"
            onClick={() => onApplySuggestion(suggestedOffsetDelta)}
            className="min-h-11 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            Applica {suggestedOffsetDelta > 0 ? "+" : ""}
            {suggestedOffsetDelta} kcal
          </button>
        )}
        {calorieOffset !== 0 && (
          <button
            type="button"
            onClick={onResetOffset}
            className="flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" aria-hidden />
            Azzera offset
          </button>
        )}
      </div>
    </div>
  );
}
