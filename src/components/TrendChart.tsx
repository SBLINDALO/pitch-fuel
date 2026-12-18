"use client";

import { useState } from "react";
import {
  addDaysToKey,
  formatDecimalIt,
  movingAverageSeries,
} from "@/lib/algorithm";
import type { WeightEntry } from "@/types";

interface TrendChartProps {
  entries: readonly WeightEntry[];
}

type ChartRange = 14 | 30 | 90 | "all";

const RANGES: readonly { value: ChartRange; label: string }[] = [
  { value: 14, label: "14 gg" },
  { value: 30, label: "30 gg" },
  { value: 90, label: "90 gg" },
  { value: "all", label: "Tutto" },
];

const WIDTH = 320;
const HEIGHT = 160;
const PADDING_X = 8;
const PADDING_TOP = 14;
const PADDING_BOTTOM = 14;

/**
 * Pure-SVG weight chart: faint dots for daily weigh-ins, emerald line for
 * the 7-weigh-in moving average. No chart library, per project principles.
 *
 * The range selector filters by calendar days ending at the *last
 * weigh-in* (not today), so the chart never goes blank just because the
 * user skipped a few days. The moving average is computed on the full
 * history first and only then filtered, so the line at the left edge of a
 * short range still reflects the weigh-ins before it.
 */
export default function TrendChart({ entries }: TrendChartProps) {
  const [range, setRange] = useState<ChartRange>(30);
  const fullSeries = movingAverageSeries(entries);
  const lastPoint = fullSeries[fullSeries.length - 1];
  const series =
    range === "all" || lastPoint === undefined
      ? fullSeries
      : fullSeries.filter(
          (point) => point.date >= addDaysToKey(lastPoint.date, -(range - 1)),
        );

  const selector = (
    <div
      role="group"
      aria-label="Intervallo del grafico"
      className="mb-2 flex gap-1"
    >
      {RANGES.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          aria-pressed={range === option.value}
          onClick={() => setRange(option.value)}
          className={`min-h-9 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
            range === option.value
              ? "bg-emerald-600 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );

  if (series.length < 2) {
    return (
      <div>
        {selector}
        <p className="rounded-xl bg-slate-50 px-3 py-4 text-center text-sm text-slate-500">
          {fullSeries.length < 2
            ? "Registra almeno 2 pesate per vedere il grafico del trend."
            : "Meno di 2 pesate in questo intervallo: prova un periodo più lungo."}
        </p>
      </div>
    );
  }

  const values = series.flatMap((point) => [point.weightKg, point.averageKg]);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const span = Math.max(rawMax - rawMin, 1);
  const min = rawMin - span * 0.15;
  const max = rawMax + span * 0.15;

  const x = (index: number) =>
    PADDING_X +
    (index / (series.length - 1)) * (WIDTH - PADDING_X * 2);
  const y = (value: number) =>
    PADDING_TOP +
    (1 - (value - min) / (max - min)) * (HEIGHT - PADDING_TOP - PADDING_BOTTOM);

  const averageLine = series
    .map((point, index) => `${x(index).toFixed(1)},${y(point.averageKg).toFixed(1)}`)
    .join(" ");
  const last = series[series.length - 1];

  return (
    <figure>
      {selector}
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Grafico del peso: media mobile attuale ${formatDecimalIt(last.averageKg)} kg`}
      >
        {/* daily weigh-ins */}
        {series.map((point, index) => (
          <circle
            key={point.date}
            cx={x(index)}
            cy={y(point.weightKg)}
            r={2.5}
            className="fill-slate-300"
          />
        ))}
        {/* moving average */}
        <polyline
          points={averageLine}
          fill="none"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-emerald-600"
        />
        <circle
          cx={x(series.length - 1)}
          cy={y(last.averageKg)}
          r={4}
          className="fill-emerald-600 stroke-white"
          strokeWidth={1.5}
        />
        <text x={PADDING_X} y={10} className="fill-slate-400 text-[9px]">
          {formatDecimalIt(rawMax)} kg
        </text>
        <text
          x={PADDING_X}
          y={HEIGHT - 2}
          className="fill-slate-400 text-[9px]"
        >
          {formatDecimalIt(rawMin)} kg
        </text>
      </svg>
      <figcaption className="mt-1 flex items-center justify-between text-xs text-slate-500">
        <span>
          <span className="mr-1 inline-block h-2 w-2 rounded-full bg-slate-300 align-middle" />
          Pesate giornaliere
        </span>
        <span>
          <span className="mr-1 inline-block h-0.5 w-4 rounded bg-emerald-600 align-middle" />
          Media mobile 7 pesate:{" "}
          <strong className="text-slate-700">
            {formatDecimalIt(last.averageKg)} kg
          </strong>
        </span>
      </figcaption>
    </figure>
  );
}
