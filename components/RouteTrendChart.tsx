"use client";

import type { MigrationFlow } from "@/lib/types";
import { formatNumber } from "@/lib/migrationData";

type RouteTrendChartProps = {
  trend: MigrationFlow[];
};

export default function RouteTrendChart({ trend }: RouteTrendChartProps) {
  if (trend.length < 2) {
    return (
      <div className="rounded-2xl bg-white/[0.055] p-4 text-sm leading-6 text-slate-400">
        Not enough timeline data for this route yet.
      </div>
    );
  }

  const width = 320;
  const height = 120;
  const paddingX = 12;
  const paddingY = 14;

  const values = trend.map((item) => item.value);
  const years = trend.map((item) => item.year);

  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const valueRange = Math.max(maxValue - minValue, 1);

  const minYear = Math.min(...years);
  const maxYear = Math.max(...years);
  const yearRange = Math.max(maxYear - minYear, 1);

  const points = trend.map((item) => {
    const x =
      paddingX + ((item.year - minYear) / yearRange) * (width - paddingX * 2);
    const y =
      height -
      paddingY -
      ((item.value - minValue) / valueRange) * (height - paddingY * 2);

    return { ...item, x, y };
  });

  const polylinePoints = points.map((point) => `${point.x},${point.y}`).join(" ");

  const first = trend[0];
  const latest = trend[trend.length - 1];
  const absoluteChange = latest.value - first.value;
  const percentChange = first.value === 0 ? null : (absoluteChange / first.value) * 100;

  return (
    <div className="rounded-2xl bg-white/[0.055] p-4">
      <div className="mb-3 flex items-start justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">Route trend</div>
          <div className="mt-1 text-sm text-slate-300">
            {first.year} → {latest.year}
          </div>
        </div>

        <div className="text-right">
          <div className="text-sm font-semibold">
            {absoluteChange >= 0 ? "+" : ""}
            {formatNumber(absoluteChange)}
          </div>
          {percentChange !== null && (
            <div className="text-xs text-slate-500">
              {percentChange >= 0 ? "+" : ""}
              {percentChange.toFixed(1)}%
            </div>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[120px] w-full overflow-visible"
        role="img"
        aria-label="Route trend over time"
      >
        <line
          x1={paddingX}
          x2={width - paddingX}
          y1={height - paddingY}
          y2={height - paddingY}
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="1"
        />

        <polyline
          points={polylinePoints}
          fill="none"
          stroke="rgba(255,255,255,0.88)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((point) => (
          <circle
            key={`${point.year}-${point.value}`}
            cx={point.x}
            cy={point.y}
            r="3.5"
            fill="white"
          />
        ))}
      </svg>

      <div className="mt-2 flex justify-between text-[10px] text-slate-500">
        {trend.map((item) => (
          <span key={item.year}>{item.year}</span>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-black/20 p-3">
          <div className="text-xs text-slate-500">First</div>
          <div className="mt-1 font-medium">{formatNumber(first.value)}</div>
        </div>
        <div className="rounded-xl bg-black/20 p-3">
          <div className="text-xs text-slate-500">Latest</div>
          <div className="mt-1 font-medium">{formatNumber(latest.value)}</div>
        </div>
      </div>
    </div>
  );
}
