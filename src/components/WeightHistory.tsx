"use client";

import { formatDateKeyIt, formatDecimalIt } from "@/lib/algorithm";
import type { WeightEntry } from "@/types";

interface WeightHistoryProps {
  entries: readonly WeightEntry[];
  /** How many recent weigh-ins to show. */
  limit?: number;
}

/** Most recent weigh-ins, newest first. */
export default function WeightHistory({
  entries,
  limit = 7,
}: WeightHistoryProps) {
  const recent = [...entries]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit);

  if (recent.length === 0) {
    return (
      <p className="rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-500">
        Nessuna pesata registrata finora.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-slate-100">
      {recent.map((entry) => (
        <li
          key={entry.date}
          className="flex items-center justify-between py-2 text-sm"
        >
          <span className="capitalize text-slate-600">
            {formatDateKeyIt(entry.date)}
          </span>
          <span className="font-semibold tabular-nums text-slate-800">
            {formatDecimalIt(entry.weightKg)} kg
          </span>
        </li>
      ))}
    </ul>
  );
}
