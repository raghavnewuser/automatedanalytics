import {
  BarChart, Bar, AreaChart, Area, ScatterChart, Scatter,
  PieChart, Pie, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, Legend,
} from "recharts";
import type { ChartData } from "../types";

export const PALETTE = [
  "#4F46E5", "#0EA5E9", "#10B981", "#F59E0B", "#EF4444",
  "#8B5CF6", "#F97316", "#06B6D4", "#84CC16", "#EC4899",
  "#14B8A6", "#A855F7", "#FB923C", "#22D3EE", "#A3E635",
];

const TYPE_LABEL: Record<string, string> = {
  bar: "Bar", bar_h: "Bar", area: "Trend", line: "Line",
  donut: "Donut", pie: "Pie", scatter: "Scatter", histogram: "Distribution", stat: "KPI",
};

/* ── Number formatter ──────────────────────────────────────────────────── */
export const fmt = (v: unknown): string => {
  if (v === null || v === undefined) return "—";
  const n = Number(v);
  if (isNaN(n)) return String(v);
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return Number.isInteger(n) ? n.toLocaleString() : n.toFixed(2);
};

const truncate = (s: string, max = 16) =>
  s?.length > max ? s.slice(0, max) + "…" : s;

/* ── Tooltip ────────────────────────────────────────────────────────────── */
const Tip = ({
  active, payload, label,
}: {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: string;
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-3.5 py-2.5 text-[13px] min-w-[130px]">
      {label && (
        <p className="text-[11px] text-slate-500 font-medium mb-1.5 pb-1.5 border-b border-slate-100 truncate max-w-[200px]">
          {label}
        </p>
      )}
      {payload.map((e, i) => (
        <div key={i} className="flex items-center justify-between gap-5">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: e.color }} />
            {e.name}
          </span>
          <span className="font-semibold text-slate-900 tabular-nums">{fmt(e.value)}</span>
        </div>
      ))}
    </div>
  );
};

/* ── Pie percent label ──────────────────────────────────────────────────── */
const PieLabel = ({
  cx, cy, midAngle, innerRadius, outerRadius, percent,
}: {
  cx: number; cy: number; midAngle: number;
  innerRadius: number; outerRadius: number; percent: number;
}) => {
  if (percent < 0.05) return null;
  const RAD = Math.PI / 180;
  const r = innerRadius + (outerRadius - innerRadius) * 0.58;
  const x = cx + r * Math.cos(-midAngle * RAD);
  const y = cy + r * Math.sin(-midAngle * RAD);
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central"
      fontSize={11} fontWeight={700}>
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
};

/* ── ChartCard ──────────────────────────────────────────────────────────── */
interface Props {
  chart: ChartData;
  datasetId: number;
  onDrillDown?: (col: string, val: string) => void;
}

export default function ChartCard({ chart, onDrillDown }: Props) {
  const cfg = chart.config as {
    x?: string; y?: string;
    nameKey?: string; valueKey?: string;
    filterCol?: string;
  };
  const { x, y, nameKey, valueKey, filterCol } = cfg;
  const canDrill = !!onDrillDown && (!!x || !!filterCol);

  const handleBarClick = (d: unknown) => {
    if (canDrill && x) onDrillDown!(x, String((d as Record<string, unknown>)[x]));
  };

  const handlePieClick = (d: unknown) => {
    if (!canDrill) return;
    const col = filterCol || nameKey!;
    const val = String((d as Record<string, unknown>)[nameKey!]);
    onDrillDown!(col, val);
  };

  const H = 290;
  const data = chart.data as Record<string, unknown>[];

  const renderChart = () => {
    switch (chart.chart_type) {

      /* ── Vertical Bar ─────────────────────────────────────────── */
      case "bar":
        return (
          <ResponsiveContainer width="100%" height={H}>
            <BarChart data={data} margin={{ top: 8, right: 8, bottom: 52, left: 4 }} barCategoryGap="32%">
              <CartesianGrid strokeDasharray="2 4" stroke="#F1F5F9" vertical={false} />
              <XAxis dataKey={x} tick={{ fontSize: 11, fill: "#94A3B8" }}
                angle={-38} textAnchor="end" tickFormatter={(v) => truncate(String(v), 14)}
                interval={0} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} tickFormatter={fmt}
                width={52} axisLine={false} tickLine={false} />
              <Tooltip content={<Tip />} cursor={{ fill: "#F8FAFC" }} />
              <Bar dataKey={y!} radius={[4, 4, 0, 0]}
                cursor={canDrill ? "pointer" : "default"}
                onClick={handleBarClick}>
                {data.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        );

      /* ── Horizontal Bar ───────────────────────────────────────── */
      case "bar_h":
        return (
          <ResponsiveContainer width="100%" height={Math.max(H, data.length * 30 + 20)}>
            <BarChart data={data} layout="vertical"
              margin={{ top: 4, right: 48, bottom: 4, left: 4 }} barCategoryGap="28%">
              <CartesianGrid strokeDasharray="2 4" stroke="#F1F5F9" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11, fill: "#94A3B8" }}
                tickFormatter={fmt} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey={x}
                tick={{ fontSize: 11, fill: "#64748B" }}
                tickFormatter={(v) => truncate(String(v), 22)}
                width={120} axisLine={false} tickLine={false} />
              <Tooltip content={<Tip />} cursor={{ fill: "#F8FAFC" }} />
              <Bar dataKey={y!} radius={[0, 4, 4, 0]}
                cursor={canDrill ? "pointer" : "default"}
                onClick={handleBarClick}>
                {data.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        );

      /* ── Area / Line ──────────────────────────────────────────── */
      case "area":
      case "line": {
        const gid = `g-${chart.chart_id}`;
        return (
          <ResponsiveContainer width="100%" height={H}>
            <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 40, left: 4 }}>
              <defs>
                <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4F46E5" stopOpacity={0.15} />
                  <stop offset="100%" stopColor="#4F46E5" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="2 4" stroke="#F1F5F9" vertical={false} />
              <XAxis dataKey={x} tick={{ fontSize: 11, fill: "#94A3B8" }}
                angle={-30} textAnchor="end"
                interval="preserveStartEnd" axisLine={false} tickLine={false}
                tickFormatter={(v) => truncate(String(v), 10)} />
              <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} tickFormatter={fmt}
                width={52} axisLine={false} tickLine={false} />
              <Tooltip content={<Tip />} />
              <Area type="monotone" dataKey={y!} stroke="#4F46E5" strokeWidth={2.5}
                fill={`url(#${gid})`} dot={false}
                activeDot={{ r: 5, strokeWidth: 2, stroke: "#fff", fill: "#4F46E5" }} />
            </AreaChart>
          </ResponsiveContainer>
        );
      }

      /* ── Donut / Pie ──────────────────────────────────────────── */
      case "donut":
      case "pie": {
        const inner = chart.chart_type === "donut" ? 60 : 0;
        return (
          <ResponsiveContainer width="100%" height={H + 20}>
            <PieChart>
              <Pie data={data} dataKey={valueKey!} nameKey={nameKey!}
                cx="50%" cy="44%" outerRadius={100} innerRadius={inner}
                labelLine={false} label={PieLabel as () => null}
                cursor={canDrill ? "pointer" : "default"}
                onClick={(d) => handlePieClick(d as unknown)}>
                {data.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} stroke="none" />)}
              </Pie>
              <Tooltip content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0];
                return (
                  <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-3.5 py-2.5 text-[13px]">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ background: (d.payload as Record<string, string>).fill }} />
                      <span className="text-slate-700 font-medium">{d.name}</span>
                      <span className="font-bold text-slate-900 ml-1 tabular-nums">{fmt(d.value as number)}</span>
                    </div>
                  </div>
                );
              }} />
              <Legend iconType="circle" iconSize={8}
                wrapperStyle={{ paddingTop: 8, fontSize: 11 }}
                formatter={(v) => (
                  <span className="text-slate-500">{truncate(String(v), 18)}</span>
                )} />
            </PieChart>
          </ResponsiveContainer>
        );
      }

      /* ── Scatter ──────────────────────────────────────────────── */
      case "scatter":
        return (
          <ResponsiveContainer width="100%" height={H}>
            <ScatterChart margin={{ top: 8, right: 8, bottom: 24, left: 4 }}>
              <CartesianGrid strokeDasharray="2 4" stroke="#F1F5F9" />
              <XAxis dataKey={x} name={x} tick={{ fontSize: 11, fill: "#94A3B8" }}
                tickFormatter={fmt} axisLine={false} tickLine={false}
                label={{ value: x, position: "insideBottom", offset: -12, fontSize: 11, fill: "#94A3B8" }} />
              <YAxis dataKey={y} name={y} tick={{ fontSize: 11, fill: "#94A3B8" }}
                tickFormatter={fmt} width={52} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ strokeDasharray: "3 3" }} content={<Tip />} />
              <Scatter data={data} fill="#4F46E5" fillOpacity={0.55} />
            </ScatterChart>
          </ResponsiveContainer>
        );

      /* ── Histogram ────────────────────────────────────────────── */
      case "histogram":
        return (
          <ResponsiveContainer width="100%" height={H}>
            <BarChart data={data} margin={{ top: 8, right: 8, bottom: 56, left: 4 }} barCategoryGap="3%">
              <CartesianGrid strokeDasharray="2 4" stroke="#F1F5F9" vertical={false} />
              <XAxis dataKey="range" tick={{ fontSize: 10, fill: "#94A3B8" }}
                angle={-40} textAnchor="end"
                interval={Math.ceil(data.length / 8) - 1}
                axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} tickFormatter={fmt}
                width={52} axisLine={false} tickLine={false}
                label={{ value: "Count", angle: -90, position: "insideLeft", offset: 12, fontSize: 11, fill: "#94A3B8" }} />
              <Tooltip content={<Tip />} cursor={{ fill: "#EEF2FF" }} />
              <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                {data.map((_, i) => (
                  <Cell key={i}
                    fill={`hsl(${239 + (i / data.length) * 40}, 75%, ${60 - (i / data.length) * 15}%)`} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        );

      default:
        return null;
    }
  };

  return (
    <div className="chart-card group">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <p className="font-semibold text-slate-800 text-[13px] leading-snug truncate">{chart.title}</p>
          {chart.description && (
            <p className="text-[11px] text-slate-400 mt-0.5 truncate">{chart.description}</p>
          )}
        </div>
        <span className="chart-type-badge shrink-0">{TYPE_LABEL[chart.chart_type] ?? chart.chart_type}</span>
      </div>

      {/* Chart */}
      {renderChart()}

      {/* Drill hint */}
      {canDrill && (
        <p className="text-[11px] text-slate-300 mt-3 text-right flex items-center justify-end gap-1 group-hover:text-indigo-400 transition-colors">
          <svg viewBox="0 0 16 16" fill="currentColor" className="w-3 h-3">
            <path d="M8 1a7 7 0 1 1 0 14A7 7 0 0 1 8 1Zm0 1.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM8 5a.75.75 0 0 1 .75.75v2.5h2.5a.75.75 0 0 1 0 1.5H8.75v2.5a.75.75 0 0 1-1.5 0v-2.5h-2.5a.75.75 0 0 1 0-1.5h2.5v-2.5A.75.75 0 0 1 8 5Z" />
          </svg>
          Click to drill down
        </p>
      )}
    </div>
  );
}
