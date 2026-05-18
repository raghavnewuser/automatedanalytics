import type { ChartData } from "../types";
import { fmt } from "./ChartCard";

const ACCENT_COLORS = [
  "#4F46E5", "#0EA5E9", "#10B981", "#F59E0B",
  "#EF4444", "#8B5CF6", "#F97316", "#06B6D4",
];

const ICONS: Record<string, string> = {
  revenue: "💰", sales: "💰", income: "💰", amount: "💰",
  profit: "📈", loss: "📉", cost: "🏷️", price: "🏷️",
  qty: "📦", quantity: "📦", units: "📦", orders: "📦",
  count: "🔢", total: "🔢", volume: "🔢",
  score: "⭐", rate: "📊", ratio: "📊", percent: "📊",
};

function getIcon(title: string): string {
  const lower = title.toLowerCase();
  for (const [kw, icon] of Object.entries(ICONS)) {
    if (lower.includes(kw)) return icon;
  }
  return "📊";
}

interface Props {
  chart: ChartData;
  index: number;
}

export default function StatCard({ chart, index }: Props) {
  const {
    total, average, min, max, count, trend_pct, median,
  } = chart.config as {
    total: number; average: number; min: number; max: number;
    count: number; trend_pct?: number; median?: number; std?: number;
  };

  const accent = ACCENT_COLORS[index % ACCENT_COLORS.length];
  const trendUp = trend_pct !== undefined && trend_pct >= 0;
  const trendDown = trend_pct !== undefined && trend_pct < 0;

  return (
    <div className="stat-card" style={{ "--accent": accent } as React.CSSProperties}>
      <div className="stat-card-accent" />

      <div className="flex items-start justify-between mb-2">
        <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest leading-none pt-0.5 truncate pr-2">
          {chart.title}
        </p>
        <span className="text-lg leading-none shrink-0">{getIcon(chart.title)}</span>
      </div>

      <p className="text-[28px] font-bold text-slate-900 tracking-tight leading-none mb-1 tabular-nums">
        {fmt(total)}
      </p>

      <div className="flex items-center gap-2 mb-4">
        <span className="text-[11px] text-slate-400">
          {count?.toLocaleString()} records
        </span>
        {trend_pct !== undefined && (
          <span className={`inline-flex items-center gap-0.5 text-[11px] font-semibold px-1.5 py-0.5 rounded-md ${
            trendUp ? "bg-emerald-50 text-emerald-600" :
            trendDown ? "bg-red-50 text-red-500" : "bg-slate-100 text-slate-500"
          }`}>
            {trendUp ? "▲" : trendDown ? "▼" : "—"}
            {" "}{Math.abs(trend_pct).toFixed(1)}%
          </span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {[
          { label: "Avg", value: average },
          { label: "Min", value: min },
          { label: "Max", value: max },
        ].map(({ label, value }) => (
          <div key={label} className="bg-slate-50 rounded-lg px-2 py-2 text-center">
            <p className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">{label}</p>
            <p className="text-[12px] font-semibold text-slate-700 tabular-nums leading-none">{fmt(value)}</p>
          </div>
        ))}
      </div>

      {median !== undefined && (
        <p className="text-[11px] text-slate-400 mt-2 text-right">
          Median: <span className="font-medium text-slate-600 tabular-nums">{fmt(median)}</span>
        </p>
      )}
    </div>
  );
}
