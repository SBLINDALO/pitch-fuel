"use client";

import { BedDouble, Dumbbell, Trophy } from "lucide-react";
import type { DayType } from "@/types";

interface DayTypeOption {
  value: DayType;
  label: string;
  description: string;
  Icon: typeof Trophy;
}

const OPTIONS: readonly DayTypeOption[] = [
  { value: "FIELD", label: "Campo", description: "calcio / partita", Icon: Trophy },
  { value: "WEIGHTS", label: "Pesi", description: "allenamento a casa", Icon: Dumbbell },
  { value: "REST", label: "Riposo", description: "recupero", Icon: BedDouble },
];

interface DayTypeSelectorProps {
  value: DayType;
  onChange: (dayType: DayType) => void;
}

/** Three large touch-friendly buttons for the kind of day. */
export default function DayTypeSelector({
  value,
  onChange,
}: DayTypeSelectorProps) {
  return (
    <div
      className="grid grid-cols-3 gap-2"
      role="group"
      aria-label="Tipo di giornata"
    >
      {OPTIONS.map(({ value: optionValue, label, description, Icon }) => {
        const selected = optionValue === value;
        return (
          <button
            key={optionValue}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(optionValue)}
            className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-3 text-center transition-colors ${
              selected
                ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50"
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden />
            <span className="text-sm font-semibold leading-tight">{label}</span>
            <span
              className={`text-[11px] leading-tight ${
                selected ? "text-emerald-100" : "text-slate-500"
              }`}
            >
              {description}
            </span>
          </button>
        );
      })}
    </div>
  );
}
