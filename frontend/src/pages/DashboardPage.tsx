import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Loader2, Send, RotateCw, Sparkles, TrendingUp,
  BarChart2, PieChart, GitBranch, Hash, Search,
} from "lucide-react";
import { getCharts, nlQuery, listDatasets, getDataset } from "../api/client";
import type { ChartData, DatasetSummary, Dataset } from "../types";
import ChartCard from "../components/ChartCard";
import StatCard from "../components/StatCard";
import DrillDownModal from "../components/DrillDownModal";
import Sidebar from "../components/Sidebar";

interface Drill { col: string; val: string }

const TABS = [
  { id: "all",          label: "All",          icon: <BarChart2 size={12} />,  filter: () => true },
  { id: "trends",       label: "Trends",       icon: <TrendingUp size={12} />, filter: (c: ChartData) => c.chart_type === "area" || c.chart_type === "line" },
  { id: "breakdown",    label: "Breakdown",    icon: <BarChart2 size={12} />,  filter: (c: ChartData) => c.chart_type === "bar" || c.chart_type === "bar_h" },
  { id: "distribution", label: "Distribution", icon: <PieChart size={12} />,   filter: (c: ChartData) => c.chart_type === "donut" || c.chart_type === "pie" || c.chart_type === "histogram" },
  { id: "correlation",  label: "Correlation",  icon: <GitBranch size={12} />,  filter: (c: ChartData) => c.chart_type === "scatter" },
];

/* ── Skeletons ────────────────────────────────────────────────────────── */
const StatSkel = () => (
  <div className="stat-card">
    <div className="skeleton h-3 w-1/2 mb-3 rounded" />
    <div className="skeleton h-7 w-3/5 mb-2 rounded" />
    <div className="skeleton h-3 w-1/3 mb-4 rounded" />
    <div className="grid grid-cols-3 gap-1.5">
      {[0, 1, 2].map((i) => <div key={i} className="skeleton h-10 rounded-lg" />)}
    </div>
  </div>
);
const ChartSkel = () => (
  <div className="chart-card">
    <div className="skeleton h-4 w-2/5 mb-2 rounded" />
    <div className="skeleton h-3 w-1/3 mb-4 rounded" />
    <div className="skeleton h-[290px] w-full rounded-lg" />
  </div>
);

export default function DashboardPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const datasetId = Number(id);

  const [charts, setCharts] = useState<ChartData[]>([]);
  const [queryResults, setQueryResults] = useState<ChartData[]>([]);
  const [datasets, setDatasets] = useState<DatasetSummary[]>([]);
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [querying, setQuerying] = useState(false);
  const [queryError, setQueryError] = useState<string | null>(null);

  const [drill, setDrill] = useState<Drill | null>(null);
  const [activeTab, setActiveTab] = useState("all");

  const loadData = useCallback(async (refresh = false) => {
    refresh ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      const [chartsRes, dsListRes, dsRes] = await Promise.all([
        getCharts(datasetId),
        listDatasets(),
        getDataset(datasetId),
      ]);
      setCharts(chartsRes.data);
      setDatasets(dsListRes.data);
      setDataset(dsRes.data);
    } catch {
      setError("Failed to load dashboard.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [datasetId]);

  useEffect(() => { loadData(); setQueryResults([]); }, [loadData]);

  const handleQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setQuerying(true);
    setQueryError(null);
    try {
      const res = await nlQuery(datasetId, query.trim());
      setQueryResults((prev) => [res.data, ...prev]);
      setQuery("");
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setQueryError(detail ?? "Couldn't generate a chart. Try e.g. \"bar chart of revenue by region\".");
    } finally {
      setQuerying(false);
    }
  };

  const statCharts = charts.filter((c) => c.chart_type === "stat");
  const vizCharts = charts.filter((c) => c.chart_type !== "stat");
  const activeFilter = TABS.find((t) => t.id === activeTab)?.filter ?? (() => true);
  const visibleViz = activeTab === "all" ? vizCharts : vizCharts.filter(activeFilter);

  const tabCounts = TABS.slice(1).reduce<Record<string, number>>((acc, t) => {
    acc[t.id] = vizCharts.filter(t.filter).length;
    return acc;
  }, {});

  /* ── Loading ──────────────────────────────────────────────── */
  if (loading) {
    return (
      <div className="flex h-screen bg-[#F8FAFC]">
        <div className="sidebar" />
        <div className="flex-1 p-8 space-y-6 overflow-auto">
          <div className="skeleton h-5 w-56 rounded mb-6" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => <StatSkel key={i} />)}
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {[0, 1, 2, 3].map((i) => <ChartSkel key={i} />)}
          </div>
        </div>
      </div>
    );
  }

  /* ── Error ──────────────────────────────────────────────────── */
  if (error) {
    return (
      <div className="flex h-screen bg-[#F8FAFC]">
        <Sidebar datasets={datasets} activeId={datasetId} />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center max-w-sm">
            <div className="w-12 h-12 bg-red-50 rounded-xl flex items-center justify-center mx-auto mb-4">
              <BarChart2 size={22} className="text-red-400" />
            </div>
            <p className="text-slate-800 font-semibold mb-1">Something went wrong</p>
            <p className="text-slate-500 text-sm mb-5">{error}</p>
            <button onClick={() => navigate("/")}
              className="text-indigo-600 text-sm font-semibold hover:underline">
              ← Back to Upload
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ── Main ───────────────────────────────────────────────────── */
  return (
    <div className="flex h-screen bg-[#F8FAFC] overflow-hidden">
      <Sidebar datasets={datasets} activeId={datasetId} />

      <main className="flex-1 overflow-y-auto">

        {/* ── Top Header ─────────────────────────────────────── */}
        <header className="dashboard-header">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 bg-indigo-50 rounded-lg flex items-center justify-center shrink-0">
              <BarChart2 size={16} className="text-indigo-600" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-slate-900 text-[15px] leading-tight truncate">
                {dataset?.name ?? "Dashboard"}
              </h1>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[11px] text-slate-400 truncate">{dataset?.original_filename}</span>
                {dataset && (
                  <>
                    <span className="text-slate-300 text-[11px]">·</span>
                    <span className="text-[11px] text-slate-400 tabular-nums">{dataset.row_count.toLocaleString()} rows</span>
                    <span className="text-slate-300 text-[11px]">·</span>
                    <span className="text-[11px] text-slate-400">{dataset.column_count} columns</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button onClick={() => loadData(true)} disabled={refreshing}
            className="flex items-center gap-1.5 text-[12px] text-slate-500 font-medium px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 hover:border-slate-300 bg-white transition-colors shrink-0">
            <RotateCw size={12} className={refreshing ? "animate-spin" : ""} />
            Refresh
          </button>
        </header>

        <div className="px-6 py-6 max-w-[1500px] mx-auto space-y-8">

          {/* ── NLQ Bar ───────────────────────────────────────── */}
          <div className="nlq-bar">
            <div className="flex items-center gap-2 mb-1">
              <Sparkles size={13} className="text-indigo-500" />
              <span className="text-[12px] font-semibold text-slate-700">Ask a question</span>
            </div>
            <form onSubmit={handleQuery} className="flex gap-2">
              <div className="flex-1 relative">
                <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder='e.g. "total revenue by region as a bar chart" or "trend of units over time"'
                  className="nlq-input"
                />
              </div>
              <button type="submit" disabled={!query.trim() || querying}
                className="nlq-submit">
                {querying ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                Ask
              </button>
            </form>
            {queryError && (
              <p className="mt-1.5 text-[11px] text-red-500">{queryError}</p>
            )}
          </div>

          {/* ── Query Results ─────────────────────────────────── */}
          {queryResults.length > 0 && (
            <section>
              <div className="section-header">
                <Sparkles size={14} className="text-indigo-500" />
                <h2 className="section-title">Query Results</h2>
                <span className="count-badge">{queryResults.length}</span>
              </div>
              <div className="chart-grid">
                {queryResults.map((c) => (
                  <ChartCard key={c.chart_id} chart={c} datasetId={datasetId}
                    onDrillDown={(col, val) => setDrill({ col, val })} />
                ))}
              </div>
            </section>
          )}

          {/* ── KPI Cards ─────────────────────────────────────── */}
          {statCharts.length > 0 && (
            <section>
              <div className="section-header">
                <Hash size={14} className="text-slate-400" />
                <h2 className="section-title">Key Metrics</h2>
                <span className="count-badge">{statCharts.length}</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                {statCharts.map((c, i) => <StatCard key={c.chart_id} chart={c} index={i} />)}
              </div>
            </section>
          )}

          {/* ── Charts ────────────────────────────────────────── */}
          {vizCharts.length > 0 && (
            <section>
              <div className="section-header mb-3">
                <BarChart2 size={14} className="text-slate-400" />
                <h2 className="section-title">Charts & Visualisations</h2>
                <span className="count-badge">{vizCharts.length}</span>
              </div>

              {/* Tab bar */}
              <div className="tab-bar mb-5">
                {TABS.map((t) => {
                  const count = t.id === "all" ? vizCharts.length : tabCounts[t.id] ?? 0;
                  if (t.id !== "all" && count === 0) return null;
                  return (
                    <button key={t.id} onClick={() => setActiveTab(t.id)}
                      className={`tab-btn ${activeTab === t.id ? "tab-active" : "tab-inactive"}`}>
                      {t.icon}
                      {t.label}
                      <span className={`tab-count ${activeTab === t.id ? "tab-count-active" : ""}`}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="chart-grid">
                {visibleViz.map((c) => (
                  <ChartCard key={c.chart_id} chart={c} datasetId={datasetId}
                    onDrillDown={(col, val) => setDrill({ col, val })} />
                ))}
              </div>

              {visibleViz.length === 0 && (
                <div className="flex items-center justify-center h-32 text-slate-400 text-[13px] bg-white rounded-xl border border-slate-200">
                  No {activeTab} charts for this dataset.
                </div>
              )}
            </section>
          )}

          {/* ── Empty state ───────────────────────────────────── */}
          {charts.length === 0 && !loading && (
            <div className="flex flex-col items-center justify-center py-24 text-slate-400">
              <BarChart2 size={40} className="mb-3 opacity-25" />
              <p className="font-semibold text-slate-500 text-[15px]">No charts generated</p>
              <p className="text-sm mt-1 text-center max-w-xs">
                Your dataset may need numeric or category columns. Check the column mapping.
              </p>
              <button onClick={() => navigate(`/mapping/${datasetId}`)}
                className="mt-5 text-sm text-indigo-600 font-semibold hover:underline">
                Review column mapping →
              </button>
            </div>
          )}

        </div>
      </main>

      {drill && (
        <DrillDownModal
          datasetId={datasetId}
          filterCol={drill.col}
          filterVal={drill.val}
          onClose={() => setDrill(null)}
        />
      )}
    </div>
  );
}
