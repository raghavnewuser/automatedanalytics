import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Loader2, Send, RotateCw, Sparkles, TrendingUp, BarChart2, PieChart, Hash,
} from "lucide-react";
import { getCharts, nlQuery, listDatasets, getDataset } from "../api/client";
import type { ChartData, DatasetSummary, Dataset } from "../types";
import ChartCard from "../components/ChartCard";
import StatCard from "../components/StatCard";
import DrillDownModal from "../components/DrillDownModal";
import Sidebar from "../components/Sidebar";

interface Drill { col: string; val: string }

interface Section {
  id: string;
  label: string;
  icon: React.ReactNode;
  filter: (c: ChartData) => boolean;
}

const SECTIONS: Section[] = [
  {
    id: "trends",
    label: "Trends",
    icon: <TrendingUp size={13} />,
    filter: (c) => c.chart_type === "area" || c.chart_type === "line",
  },
  {
    id: "breakdown",
    label: "Breakdown",
    icon: <BarChart2 size={13} />,
    filter: (c) => c.chart_type === "bar" || c.chart_type === "bar_h",
  },
  {
    id: "distribution",
    label: "Distribution",
    icon: <PieChart size={13} />,
    filter: (c) => c.chart_type === "donut" || c.chart_type === "pie" || c.chart_type === "histogram",
  },
  {
    id: "correlation",
    label: "Correlation",
    icon: <Hash size={13} />,
    filter: (c) => c.chart_type === "scatter",
  },
];

/* ── Skeleton ────────────────────────────────────────────────────────────── */
const CardSkeleton = () => (
  <div className="bg-white rounded-xl border border-slate-200 p-5">
    <div className="skeleton h-4 w-2/5 mb-3 rounded" />
    <div className="skeleton h-32 w-full rounded" />
  </div>
);

const StatSkeleton = () => (
  <div className="bg-white rounded-xl border border-slate-200 p-5">
    <div className="skeleton h-3 w-1/2 mb-4 rounded" />
    <div className="skeleton h-8 w-3/4 mb-3 rounded" />
    <div className="grid grid-cols-3 gap-2">
      {[0, 1, 2].map((i) => (
        <div key={i} className="skeleton h-10 rounded-lg" />
      ))}
    </div>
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
  const [activeSection, setActiveSection] = useState<string>("all");

  const loadData = useCallback(
    async (showRefresh = false) => {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);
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
        setError("Failed to load dashboard. The dataset may still be processing.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [datasetId]
  );

  useEffect(() => {
    loadData();
    setQueryResults([]);
  }, [loadData]);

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
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail;
      setQueryError(detail ?? "Couldn't generate a chart. Try mentioning a column name, e.g. \"bar chart of sales by region\".");
    } finally {
      setQuerying(false);
    }
  };

  /* derived */
  const statCharts = charts.filter((c) => c.chart_type === "stat");
  const vizCharts = charts.filter((c) => c.chart_type !== "stat");

  const visibleViz =
    activeSection === "all"
      ? vizCharts
      : vizCharts.filter(
          SECTIONS.find((s) => s.id === activeSection)?.filter ?? (() => true)
        );

  const sectionCounts = SECTIONS.reduce<Record<string, number>>((acc, s) => {
    acc[s.id] = vizCharts.filter(s.filter).length;
    return acc;
  }, {});

  if (loading) {
    return (
      <div className="flex h-screen bg-slate-50">
        <div className="w-[220px] bg-slate-900 shrink-0" />
        <div className="flex-1 p-8 space-y-6">
          <div className="skeleton h-6 w-48 rounded" />
          <div className="grid grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => <StatSkeleton key={i} />)}
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[0, 1, 2, 3].map((i) => <CardSkeleton key={i} />)}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-screen bg-slate-50">
        <Sidebar datasets={datasets} activeId={datasetId} />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center max-w-sm">
            <p className="text-slate-700 font-medium mb-2">Something went wrong</p>
            <p className="text-slate-400 text-sm mb-4">{error}</p>
            <button
              onClick={() => navigate("/")}
              className="text-indigo-600 text-sm font-medium hover:underline"
            >
              ← Back to Upload
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      <Sidebar datasets={datasets} activeId={datasetId} />

      <main className="flex-1 overflow-y-auto">
        {/* Top header */}
        <header className="bg-white border-b border-slate-200 px-8 py-4 flex items-center justify-between sticky top-0 z-10">
          <div>
            <h1 className="font-bold text-slate-900 text-base leading-tight">
              {dataset?.name ?? "Dashboard"}
            </h1>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs text-slate-400">
                {dataset?.original_filename}
              </span>
              {dataset && (
                <>
                  <span className="text-slate-300">·</span>
                  <span className="text-xs text-slate-400">
                    {dataset.row_count.toLocaleString()} rows
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="text-xs text-slate-400">
                    {dataset.column_count} columns
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            onClick={() => loadData(true)}
            disabled={refreshing}
            className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-700 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white transition-colors"
          >
            <RotateCw size={12} className={refreshing ? "animate-spin" : ""} />
            Refresh
          </button>
        </header>

        <div className="px-8 py-6 max-w-[1400px] mx-auto space-y-8">

          {/* NLQ bar */}
          <div>
            <form onSubmit={handleQuery} className="flex gap-2">
              <div className="flex-1 relative">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                  <Sparkles size={15} />
                </div>
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder='Ask a question — e.g. "show total revenue by region as a bar chart"'
                  className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-3 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-300 shadow-sm"
                />
              </div>
              <button
                type="submit"
                disabled={!query.trim() || querying}
                className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white px-5 py-3 rounded-xl transition-colors text-sm font-medium shadow-sm"
              >
                {querying ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Send size={15} />
                )}
                Ask
              </button>
            </form>
            {queryError && (
              <p className="mt-2 text-xs text-red-500 pl-1">{queryError}</p>
            )}
          </div>

          {/* Query results */}
          {queryResults.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-4">
                <Sparkles size={14} className="text-indigo-500" />
                <h2 className="text-sm font-semibold text-slate-700">Query Results</h2>
                <span className="text-xs bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full font-medium">
                  {queryResults.length}
                </span>
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {queryResults.map((c) => (
                  <ChartCard
                    key={c.chart_id}
                    chart={c}
                    datasetId={datasetId}
                    onDrillDown={(col, val) => setDrill({ col, val })}
                  />
                ))}
              </div>
            </section>
          )}

          {/* KPI cards */}
          {statCharts.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-4">
                <Hash size={14} className="text-slate-400" />
                <h2 className="text-sm font-semibold text-slate-700">Key Metrics</h2>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                {statCharts.map((c) => (
                  <StatCard key={c.chart_id} chart={c} />
                ))}
              </div>
            </section>
          )}

          {/* Chart sections */}
          {vizCharts.length > 0 && (
            <section>
              {/* Filter tabs */}
              <div className="flex items-center gap-1 mb-4 flex-wrap">
                <button
                  onClick={() => setActiveSection("all")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    activeSection === "all"
                      ? "bg-indigo-600 text-white"
                      : "bg-white border border-slate-200 text-slate-600 hover:border-slate-300"
                  }`}
                >
                  All charts
                  <span className="ml-1.5 opacity-70">{vizCharts.length}</span>
                </button>
                {SECTIONS.filter((s) => sectionCounts[s.id] > 0).map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setActiveSection(s.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      activeSection === s.id
                        ? "bg-indigo-600 text-white"
                        : "bg-white border border-slate-200 text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {s.icon}
                    {s.label}
                    <span className="opacity-70">{sectionCounts[s.id]}</span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {visibleViz.map((c) => (
                  <ChartCard
                    key={c.chart_id}
                    chart={c}
                    datasetId={datasetId}
                    onDrillDown={(col, val) => setDrill({ col, val })}
                  />
                ))}
              </div>

              {visibleViz.length === 0 && (
                <div className="text-center py-10 text-slate-400 text-sm bg-white rounded-xl border border-slate-200">
                  No {activeSection} charts for this dataset.
                </div>
              )}
            </section>
          )}

          {charts.length === 0 && (
            <div className="text-center py-20 text-slate-400">
              <BarChart2 size={40} className="mx-auto mb-3 opacity-30" />
              <p className="font-medium text-slate-500">No charts could be generated</p>
              <p className="text-sm mt-1">
                Your dataset may not have numeric or category columns. Check the column mapping.
              </p>
              <button
                onClick={() => navigate(`/mapping/${datasetId}`)}
                className="mt-4 text-sm text-indigo-600 font-medium hover:underline"
              >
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
