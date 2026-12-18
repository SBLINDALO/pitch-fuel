"use client";

import type { MacroTargets } from "@/types";

interface MacroRow {
  key: keyof MacroTargets;
  label: string;
  unit: string;
}

const ROWS: readonly MacroRow[] = [
  { key: "calories", label: "Calorie", unit: "kcal" },
  { key: "protein", label: "Proteine", unit: "g" },
  { key: "carbs", label: "Carboidrati", unit: "g" },
  { key: "fats", label: "Grassi", unit: "g" },
];

interface MacroBarsProps {
  totals: MacroTargets;
  targets: MacroTargets;
}

/**
 * Progress bars against the effective daily target. Values above 100%
 * keep the bar full but switch to amber/red and show the excess, instead
 * of silently overflowing the track.
 */
export default function MacroBars({ totals, targets }: MacroBarsProps) {
  return (
    <div className="space-y-3">
      {ROWS.map(({ key, label, unit }) => {
        const total = Math.round(totals[key]);
        const target = Math.round(targets[key]);
        const percent = target > 0 ? (total / target) * 100 : 0;
        const barWidth = Math.min(100, Math.max(0, percent));
        const remaining = target - total;
        const barColor =
          percent > 110
            ? "bg-red-500"
            : percent > 100
              ? "bg-amber-500"
              : "bg-emerald-500";
        return (
          <div key={key}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="font-medium text-slate-700">{label}</span>
              <span className="tabular-nums text-slate-600">
                <span className="font-semibold text-slate-900">{total}</span>
                {" / "}
                {target} {unit}
                <span
                  className={`ml-2 text-xs ${
                    remaining < 0 ? "font-semibold text-red-600" : "text-slate-500"
                  }`}
                >
                  {remaining >= 0
                    ? `restano ${remaining}`
                    : `+${Math.abs(remaining)} oltre`}
                </span>
              </span>
            </div>
            <div
              className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-label={label}
              aria-valuenow={Math.round(percent)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={`h-full rounded-full transition-all ${barColor}`}
                style={{ width: `${barWidth}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
