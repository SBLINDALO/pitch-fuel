"use client";

import { formatDecimalIt, formatSignedDecimalIt } from "@/lib/algorithm";

interface StatsGridProps {
  /** Most recent weigh-in, if any. */
  lastWeightKg: number | null;
  /** 7-weigh-in moving average, if any. */
  movingAverageKg: number | null;
  /** Estimated weekly change from the coach evaluation, if available. */
  weeklyDeltaKg: number | null;
  /** Total weigh-ins recorded. */
  weighInCount: number;
}

/** Four compact headline numbers for the weight trend. */
export default function StatsGrid({
  lastWeightKg,
  movingAverageKg,
  weeklyDeltaKg,
  weighInCount,
}: StatsGridProps) {
  const stats = [
    {
      label: "Ultimo peso",
      value:
        lastWeightKg === null ? "—" : `${formatDecimalIt(lastWeightKg)} kg`,
    },
    {
      label: "Media 7 pesate",
      value:
        movingAverageKg === null
          ? "—"
          : `${formatDecimalIt(movingAverageKg)} kg`,
    },
    {
      label: "Variazione / sett.",
      value:
        weeklyDeltaKg === null
          ? "—"
          : `${formatSignedDecimalIt(weeklyDeltaKg)} kg`,
    },
    { label: "Pesate totali", value: String(weighInCount) },
  ];

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="rounded-2xl border border-slate-200 bg-white px-3 py-3 text-center"
        >
          <p className="text-base font-bold tabular-nums text-slate-900">
            {stat.value}
          </p>
          <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-slate-500">
            {stat.label}
          </p>
        </div>
      ))}
    </div>
  );
}
