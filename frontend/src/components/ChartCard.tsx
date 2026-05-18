import {
  BarChart, Bar, AreaChart, Area, LineChart, Line, PieChart, Pie,
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, Legend,
} from "recharts";
import type { ChartData } from "../types";

const COLORS = [
  "#6366F1", "#0EA5E9", "#10B981", "#F59E0B", "#EF4444",
  "#8B5CF6", "#EC4899", "#14B8A6", "#F97316", "#84CC16",
  "#06B6D4", "#A855F7", "#F43F5E", "#22C55E", "#3B82F6",
];

const fmt = (v: unknown): string => {
  if (v === null || v === undefined) return "—";
  const n = Number(v);
  if (isNaN(n)) return String(v);
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
};

const truncate = (s: string, max = 14) =>
  s.length > max ? s.slice(0, max) + "…" : s;

/* ── Custom Tooltip ─────────────────────────────────────────────────────── */
const CustomTooltip = ({
  active, payload, label,
}: {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: string;
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xl px-3 py-2.5 text-sm min-w-[120px]">
      {label && (
        <p className="text-[11px] text-slate-500 font-medium mb-1.5 border-b border-slate-100 pb-1.5">
          {label}
        </p>
      )}
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span
              className="inline-block w-2 h-2 rounded-full"
              style={{ background: entry.color }}
            />
            {entry.name}
          </span>
          <span className="font-semibold text-slate-900">{fmt(entry.value)}</span>
        </div>
      ))}
    </div>
  );
};

/* ── Pie custom label ───────────────────────────────────────────────────── */
const PieLabel = ({
  cx, cy, midAngle, innerRadius, outerRadius, percent,
}: {
  cx: number; cy: number; midAngle: number;
  innerRadius: number; outerRadius: number; percent: number;
}) => {
  if (percent < 0.04) return null;
  const RADIAN = Math.PI / 180;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.6;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={600}>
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
  const { x, y, nameKey, valueKey } = chart.config as {
    x?: string; y?: string; nameKey?: string; valueKey?: string;
  };

  const canDrillDown = !!onDrillDown && !!x;

  const handleBarClick = (data: Record<string, unknown>) => {
    if (canDrillDown && x) onDrillDown!(x, String(data[x]));
  };

  const renderChart = () => {
    const data = chart.data as Record<string, unknown>[];

    switch (chart.chart_type) {

      case "bar":
        return (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data} margin={{ top: 4, right: 4, bottom: 48, left: 0 }} barCategoryGap="30%">
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
              <XAxis
                dataKey={x}
                tick={{ fontSize: 11, fill: "#94A3B8" }}
                angle={-35}
                textAnchor="end"
                tickFormatter={(v) => truncate(String(v), 12)}
                interval={0}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#94A3B8" }}
                tickFormatter={fmt}
                width={52}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: "#F8FAFC" }} />
              <Bar dataKey={y!} radius={[4, 4, 0, 0]} cursor={canDrillDown ? "pointer" : "default"} onClick={handleBarClick}>
                {data.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        );

      case "bar_h":
        return (
          <ResponsiveContainer width="100%" height={Math.max(240, data.length * 28 + 16)}>
            <BarChart data={data} layout="vertical" margin={{ top: 4, right: 40, bottom: 4, left: 8 }} barCategoryGap="25%">
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
              <XAxis
                type="number"
                tick={{ fontSize: 11, fill: "#94A3B8" }}
                tickFormatter={fmt}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey={x}
                tick={{ fontSize: 11, fill: "#64748B" }}
                tickFormatter={(v) => truncate(String(v), 18)}
                width={110}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: "#F8FAFC" }} />
              <Bar dataKey={y!} radius={[0, 4, 4, 0]} cursor={canDrillDown ? "pointer" : "default"} onClick={handleBarClick}>
                {data.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        );

      case "area":
      case "line": {
        const gradId = `grad-${chart.chart_id}`;
        return (
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={data} margin={{ top: 4, right: 4, bottom: 36, left: 0 }}>
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366F1" stopOpacity={0.12} />
                  <stop offset="95%" stopColor="#6366F1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
              <XAxis
                dataKey={x}
                tick={{ fontSize: 11, fill: "#94A3B8" }}
                angle={-30}
                textAnchor="end"
                interval="preserveStartEnd"
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => truncate(String(v), 10)}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#94A3B8" }}
                tickFormatter={fmt}
                width={52}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey={y!}
                stroke="#6366F1"
                strokeWidth={2}
                fill={`url(#${gradId})`}
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff", fill: "#6366F1" }}
              />
            </AreaChart>
          </ResponsiveContainer>
        );
      }

      case "donut":
      case "pie": {
        const inner = chart.chart_type === "donut" ? 55 : 0;
        return (
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={data}
                dataKey={valueKey!}
                nameKey={nameKey!}
                cx="50%"
                cy="45%"
                outerRadius={95}
                innerRadius={inner}
                labelLine={false}
                label={PieLabel}
                cursor={canDrillDown ? "pointer" : "default"}
                onClick={(d) =>
                  canDrillDown &&
                  onDrillDown!(nameKey!, String((d as Record<string, unknown>)[nameKey!]))
                }
              >
                {data.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="none" />
                ))}
              </Pie>
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const d = payload[0];
                  return (
                    <div className="bg-white border border-slate-200 rounded-xl shadow-xl px-3 py-2.5 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ background: d.payload.fill }} />
                        <span className="text-slate-700 font-medium">{d.name}</span>
                        <span className="font-bold text-slate-900 ml-2">{fmt(d.value as number)}</span>
                      </div>
                    </div>
                  );
                }}
              />
              <Legend
                iconType="circle"
                iconSize={8}
                formatter={(v) => (
                  <span className="text-[11px] text-slate-500">{truncate(String(v), 16)}</span>
                )}
              />
            </PieChart>
          </ResponsiveContainer>
        );
      }

      case "scatter":
        return (
          <ResponsiveContainer width="100%" height={240}>
            <ScatterChart margin={{ top: 4, right: 4, bottom: 20, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
              <XAxis
                dataKey={x} name={x}
                tick={{ fontSize: 11, fill: "#94A3B8" }}
                tickFormatter={fmt}
                axisLine={false} tickLine={false}
              />
              <YAxis
                dataKey={y} name={y}
                tick={{ fontSize: 11, fill: "#94A3B8" }}
                tickFormatter={fmt}
                width={52}
                axisLine={false} tickLine={false}
              />
              <Tooltip
                cursor={{ strokeDasharray: "3 3" }}
                content={<CustomTooltip />}
              />
              <Scatter data={data} fill="#6366F1" fillOpacity={0.65} />
            </ScatterChart>
          </ResponsiveContainer>
        );

      case "histogram":
        return (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data} margin={{ top: 4, right: 4, bottom: 56, left: 0 }} barCategoryGap="2%">
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
              <XAxis
                dataKey="range"
                tick={{ fontSize: 10, fill: "#94A3B8" }}
                angle={-40}
                textAnchor="end"
                interval={Math.ceil(data.length / 10)}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#94A3B8" }}
                tickFormatter={fmt}
                width={52}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: "#F8FAFC" }} />
              <Bar dataKey="count" radius={[3, 3, 0, 0]} fill="#6366F1" fillOpacity={0.8} />
            </BarChart>
          </ResponsiveContainer>
        );

      default:
        return null;
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 fade-in hover:shadow-md transition-shadow">
      <div className="mb-4">
        <p className="font-semibold text-slate-800 text-sm leading-tight">{chart.title}</p>
        {chart.description && (
          <p className="text-xs text-slate-400 mt-0.5">{chart.description}</p>
        )}
      </div>
      {renderChart()}
      {canDrillDown && (
        <p className="text-[11px] text-slate-400 mt-2.5 text-right flex items-center justify-end gap-1">
          <svg viewBox="0 0 16 16" fill="currentColor" className="w-3 h-3">
            <path d="M2 2.75A.75.75 0 0 1 2.75 2h10.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 2.75Zm0 4A.75.75 0 0 1 2.75 6h6.5a.75.75 0 0 1 0 1.5h-6.5A.75.75 0 0 1 2 6.75Zm0 4A.75.75 0 0 1 2.75 10h4.5a.75.75 0 0 1 0 1.5h-4.5A.75.75 0 0 1 2 10.75Z"/>
          </svg>
          Click to drill down
        </p>
      )}
    </div>
  );
}
