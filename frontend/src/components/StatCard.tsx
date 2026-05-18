import type { ReactElement } from "react";
import type { ChartData } from "../types";

const fmt = (v: number | null | undefined): string => {
  if (v === null || v === undefined) return "—";
  const abs = Math.abs(v);
  if (abs >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${(v / 1_000).toFixed(1)}K`;
  return Number.isInteger(v) ? String(v) : v.toFixed(2);
};

const ICONS: [string[], ReactElement][] = [
  [
    ["revenue", "sales", "income", "amount", "price", "value", "cost"],
    <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4"><path d="M10.75 10.818v2.614A3.13 3.13 0 0 0 11.888 13c.482-.315.612-.648.612-.875 0-.227-.13-.560-.612-.875a3.13 3.13 0 0 0-1.138-.432ZM8.33 8.62c.053.055.115.11.184.164.208.16.46.284.736.363V6.603a2.45 2.45 0 0 0-.35.13c-.14.065-.27.143-.386.233-.377.292-.514.627-.514.909 0 .28.137.617.33.785Z"/><path fillRule="evenodd" d="M9.99 2C5.58 2 2 5.58 2 9.99c0 4.41 3.58 7.99 7.99 7.99 4.41 0 7.99-3.58 7.99-7.99C17.98 5.58 14.4 2 9.99 2Zm.24 3.25v1.068a3.53 3.53 0 0 1 1.592.71c.484.39.868.958.868 1.722 0 .764-.384 1.332-.868 1.722a3.53 3.53 0 0 1-1.592.71v2.076a3.94 3.94 0 0 0 1.593-.613c.643-.43 1.157-1.11 1.157-2.045 0-.936-.514-1.615-1.157-2.045A3.94 3.94 0 0 0 10.23 8.3V6.25h-.24ZM8.5 8.3v-2.05a3.94 3.94 0 0 0-1.593.613C6.264 7.293 5.75 7.972 5.75 8.908c0 .935.514 1.614 1.157 2.044a3.94 3.94 0 0 0 1.593.613v-2.075c-.376-.09-.7-.24-.937-.432-.377-.292-.536-.65-.536-.978 0-.328.159-.686.536-.978.237-.192.56-.342.937-.432V8.3Z" clipRule="evenodd"/></svg>,
  ],
  [
    ["qty", "quantity", "count", "units", "orders", "volume"],
    <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4"><path d="M2 3a1 1 0 0 0-1 1v1a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1H2Z"/><path fillRule="evenodd" d="M2 7.5h16l-.811 7.71a2 2 0 0 1-1.99 1.79H4.802a2 2 0 0 1-1.99-1.79L2 7.5Zm5 3a.75.75 0 0 0 0 1.5h6a.75.75 0 0 0 0-1.5H7Z" clipRule="evenodd"/></svg>,
  ],
  [
    ["score", "rate", "ratio", "pct", "percent", "%"],
    <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4"><path fillRule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" clipRule="evenodd"/></svg>,
  ],
];

function getIcon(col: string): ReactElement {
  const lower = col.toLowerCase();
  for (const [keywords, icon] of ICONS) {
    if (keywords.some((k) => lower.includes(k))) return icon;
  }
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
      <path fillRule="evenodd" d="M3 3a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1H3Zm1 2h12v10H4V5Zm2 2a1 1 0 0 1 1-1h6a1 1 0 1 1 0 2H7a1 1 0 0 1-1-1Zm0 3a1 1 0 0 1 1-1h4a1 1 0 1 1 0 2H7a1 1 0 0 1-1-1Z" clipRule="evenodd"/>
    </svg>
  );
}

interface Props {
  chart: ChartData;
}

export default function StatCard({ chart }: Props) {
  const { total, average, min, max, count, trend_pct } = chart.config as {
    total: number;
    average: number;
    min: number;
    max: number;
    count: number;
    trend_pct?: number;
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 fade-in hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider leading-tight">
          {chart.title}
        </p>
        <span className="text-slate-400 shrink-0 mt-0.5">
          {getIcon(chart.title)}
        </span>
      </div>

      <p className="text-3xl font-bold text-slate-900 tracking-tight mb-1">
        {fmt(total)}
      </p>
      <div className="flex items-center gap-2 mb-4">
        <p className="text-xs text-slate-400">{count.toLocaleString()} records</p>
        {trend_pct !== undefined && (
          <span
            className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-md ${
              trend_pct >= 0
                ? "bg-emerald-50 text-emerald-600"
                : "bg-red-50 text-red-500"
            }`}
          >
            {trend_pct >= 0 ? "▲" : "▼"} {Math.abs(trend_pct).toFixed(1)}% vs prior period
          </span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        {(
          [
            { label: "Avg", value: fmt(average) },
            { label: "Min", value: fmt(min) },
            { label: "Max", value: fmt(max) },
          ] as const
        ).map(({ label, value }) => (
          <div key={label} className="bg-slate-50 rounded-lg p-2 text-center">
            <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wide">
              {label}
            </p>
            <p className="text-sm font-semibold text-slate-700 mt-0.5">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
