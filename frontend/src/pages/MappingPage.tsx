import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Loader2, CheckCircle2, ChevronDown, ArrowLeft, Info } from "lucide-react";
import { getDataset, confirmMapping, listDatasets } from "../api/client";
import type { Dataset, ColumnMapping, DatasetSummary } from "../types";

const TYPES = ["numeric", "date", "category", "text", "id"] as const;

const TYPE_META: Record<
  string,
  { color: string; bg: string; label: string }
> = {
  numeric: { color: "text-blue-700", bg: "bg-blue-50 border-blue-200", label: "Numeric" },
  date: { color: "text-purple-700", bg: "bg-purple-50 border-purple-200", label: "Date" },
  category: { color: "text-emerald-700", bg: "bg-emerald-50 border-emerald-200", label: "Category" },
  text: { color: "text-slate-600", bg: "bg-slate-50 border-slate-200", label: "Text" },
  id: { color: "text-amber-700", bg: "bg-amber-50 border-amber-200", label: "Identifier" },
};

export default function MappingPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [mappings, setMappings] = useState<ColumnMapping[]>([]);
  const [otherPending, setOtherPending] = useState<DatasetSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmingAll, setConfirmingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    Promise.all([getDataset(Number(id)), listDatasets()])
      .then(([dsRes, listRes]) => {
        setDataset(dsRes.data);
        setMappings(dsRes.data.column_mappings);
        const others = (listRes.data as DatasetSummary[]).filter(
          (d) =>
            d.status === "pending_mapping" &&
            d.id !== Number(id) &&
            d.original_filename === dsRes.data.original_filename
        );
        setOtherPending(others);
      })
      .catch(() => setError("Failed to load dataset"))
      .finally(() => setLoading(false));
  }, [id]);

  const update = (i: number, field: keyof ColumnMapping, val: string) =>
    setMappings((prev) =>
      prev.map((m, idx) => (idx === i ? { ...m, [field]: val } : m))
    );

  const handleConfirm = async () => {
    if (!id) return;
    setSaving(true);
    setError(null);
    try {
      await confirmMapping(
        Number(id),
        mappings.map((m) => m.column_name),
        mappings.map((m) => ({
          inferred_type: m.inferred_type,
          description: m.description ?? undefined,
        }))
      );
      navigate(`/dashboard/${id}`);
    } catch {
      setError("Failed to save mapping. Please try again.");
      setSaving(false);
    }
  };

  // Confirm current sheet + all other pending sheets from the same file using inferred types
  const handleConfirmAll = async () => {
    if (!id || !dataset) return;
    setConfirmingAll(true);
    setError(null);
    try {
      // Confirm current sheet first
      await confirmMapping(
        Number(id),
        mappings.map((m) => m.column_name),
        mappings.map((m) => ({
          inferred_type: m.inferred_type,
          description: m.description ?? undefined,
        }))
      );
      // Confirm all other pending sheets with their inferred types
      await Promise.all(
        otherPending.map(async (ds) => {
          const res = await getDataset(ds.id);
          const cols = res.data.column_mappings;
          return confirmMapping(
            ds.id,
            cols.map((m: ColumnMapping) => m.column_name),
            cols.map((m: ColumnMapping) => ({ inferred_type: m.inferred_type }))
          );
        })
      );
      navigate(`/dashboard/${id}`);
    } catch {
      setError("Failed to confirm all sheets. Please try again.");
      setConfirmingAll(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3 text-slate-400">
          <Loader2 className="animate-spin" size={28} />
          <p className="text-sm">Loading dataset…</p>
        </div>
      </div>
    );
  }

  if (!dataset) {
    return (
      <div className="min-h-screen flex items-center justify-center text-red-500 text-sm">
        {error ?? "Dataset not found."}
      </div>
    );
  }

  const typeCount = TYPES.reduce<Record<string, number>>((acc, t) => {
    acc[t] = mappings.filter((m) => m.inferred_type === t).length;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top bar */}
      <header className="bg-white border-b border-slate-200 px-8 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/")}
            className="text-slate-400 hover:text-slate-600 transition-colors"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="w-px h-5 bg-slate-200" />
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-indigo-500 rounded-md flex items-center justify-center">
              <svg viewBox="0 0 16 16" fill="white" className="w-3.5 h-3.5">
                <path d="M1 2.75A.75.75 0 0 1 1.75 2h12.5a.75.75 0 0 1 0 1.5H1.75A.75.75 0 0 1 1 2.75Zm0 4A.75.75 0 0 1 1.75 6h9.5a.75.75 0 0 1 0 1.5h-9.5A.75.75 0 0 1 1 6.75Zm0 4A.75.75 0 0 1 1.75 10h6.5a.75.75 0 0 1 0 1.5h-6.5A.75.75 0 0 1 1 10.75Z"/>
              </svg>
            </div>
            <span className="font-semibold text-slate-900 text-sm">AutoAnalytics</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-400">Step 2 of 3</span>
          <div className="flex gap-1">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-1.5 w-6 rounded-full ${s <= 2 ? "bg-indigo-500" : "bg-slate-200"}`}
              />
            ))}
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-8 py-8">
        {/* Page title */}
        <div className="mb-6">
          <h1 className="text-xl font-bold text-slate-900 mb-1">
            Review Column Mapping
          </h1>
          <p className="text-sm text-slate-500">
            We've automatically analysed <span className="font-medium text-slate-700">{dataset.original_filename}</span>
            {dataset.sheet_name && dataset.name !== dataset.original_filename.replace(/\.[^.]+$/, "") && (
              <> — sheet <span className="font-medium text-indigo-600">{dataset.sheet_name}</span></>
            )}
            {" "}and inferred the type and meaning of each column. Verify and edit anything that looks off, then confirm to proceed.
          </p>
        </div>

        {/* Stats row */}
        <div className="flex flex-wrap gap-2 mb-6">
          <span className="text-xs bg-white border border-slate-200 text-slate-600 px-3 py-1.5 rounded-full font-medium">
            {dataset.row_count.toLocaleString()} rows
          </span>
          <span className="text-xs bg-white border border-slate-200 text-slate-600 px-3 py-1.5 rounded-full font-medium">
            {dataset.column_count} columns
          </span>
          {Object.entries(typeCount)
            .filter(([, v]) => v > 0)
            .map(([type, count]) => {
              const meta = TYPE_META[type];
              return (
                <span
                  key={type}
                  className={`text-xs px-3 py-1.5 rounded-full font-medium border ${meta.bg} ${meta.color}`}
                >
                  {count} {meta.label}
                </span>
              );
            })}
        </div>

        {/* Info banner */}
        <div className="flex items-start gap-3 bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-3 mb-6">
          <Info size={15} className="text-indigo-400 mt-0.5 shrink-0" />
          <p className="text-xs text-indigo-700 leading-relaxed">
            Column types determine which charts are generated. <strong>Numeric</strong> columns produce KPI cards and bar/line charts.{" "}
            <strong>Category</strong> columns are used to break down metrics. <strong>Date</strong> columns enable time-series trends.
            Correct types = better insights.
          </p>
        </div>

        {/* Mapping table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {/* Header */}
          <div className="grid grid-cols-[2fr_1.5fr_3fr_2fr] gap-4 px-6 py-3 bg-slate-50 border-b border-slate-200">
            {["Column Name", "Inferred Type", "Description", "Sample Values"].map((h) => (
              <span key={h} className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                {h}
              </span>
            ))}
          </div>

          {/* Rows */}
          {mappings.map((m, i) => {
            let samples: string[] = [];
            try { samples = JSON.parse(m.sample_values ?? "[]"); } catch {}
            const meta = TYPE_META[m.inferred_type] ?? TYPE_META.text;

            return (
              <div
                key={m.column_name}
                className="grid grid-cols-[2fr_1.5fr_3fr_2fr] gap-4 px-6 py-4 border-b border-slate-100 last:border-b-0 items-center hover:bg-slate-50/50 transition-colors"
              >
                {/* Column name */}
                <div>
                  <p className="font-medium text-slate-800 text-sm">{m.column_name}</p>
                </div>

                {/* Type selector */}
                <div className="relative inline-flex">
                  <select
                    value={m.inferred_type}
                    onChange={(e) => update(i, "inferred_type", e.target.value)}
                    className={`appearance-none pl-3 pr-7 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-300 ${meta.bg} ${meta.color}`}
                  >
                    {TYPES.map((t) => (
                      <option key={t} value={t}>
                        {TYPE_META[t].label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={11}
                    className={`absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none ${meta.color}`}
                  />
                </div>

                {/* Description */}
                <input
                  type="text"
                  value={m.description ?? ""}
                  onChange={(e) => update(i, "description", e.target.value)}
                  placeholder="Add a description…"
                  className="w-full text-sm text-slate-700 bg-transparent border-0 border-b border-slate-200 focus:border-indigo-400 focus:outline-none pb-1 placeholder:text-slate-300"
                />

                {/* Samples */}
                <div className="flex flex-wrap gap-1">
                  {samples.slice(0, 4).map((s, si) => (
                    <span
                      key={si}
                      className="text-[11px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md max-w-[80px] truncate"
                      title={s}
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {error && (
          <div className="mt-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
            {error}
          </div>
        )}

        {/* Footer */}
        <div className="mt-6 flex items-center justify-between gap-3 flex-wrap">
          <p className="text-xs text-slate-400">
            {mappings.length} columns detected — review types then confirm
            {otherPending.length > 0 && (
              <span className="ml-2 text-amber-600 font-medium">
                · {otherPending.length} more sheet{otherPending.length > 1 ? "s" : ""} pending from this file
              </span>
            )}
          </p>
          <div className="flex items-center gap-2">
            {otherPending.length > 0 && (
              <button
                onClick={handleConfirmAll}
                disabled={confirmingAll || saving}
                className="flex items-center gap-2 bg-slate-700 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white font-medium px-5 py-2.5 rounded-xl transition-colors text-sm"
              >
                {confirmingAll ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    Confirming all…
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={15} />
                    Confirm All {otherPending.length + 1} Sheets
                  </>
                )}
              </button>
            )}
            <button
              onClick={handleConfirm}
              disabled={saving || confirmingAll}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-medium px-7 py-2.5 rounded-xl transition-colors text-sm"
            >
              {saving ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  Saving…
                </>
              ) : (
                <>
                  <CheckCircle2 size={15} />
                  Confirm &amp; Open Dashboard
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
