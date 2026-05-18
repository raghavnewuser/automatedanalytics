import { useEffect, useState, useCallback } from "react";
import { X, Loader2, ChevronLeft, ChevronRight, Download } from "lucide-react";
import { getDrilldown } from "../api/client";
import type { DrillDownData } from "../types";

interface Props {
  datasetId: number;
  filterCol: string;
  filterVal: string;
  onClose: () => void;
}

const PAGE_SIZE = 100;

export default function DrillDownModal({ datasetId, filterCol, filterVal, onClose }: Props) {
  const [data, setData] = useState<DrillDownData | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);

  const load = useCallback(
    (p: number) => {
      setLoading(true);
      getDrilldown(datasetId, filterCol, filterVal, p)
        .then((res) => {
          setData(res.data);
          setPage(p);
        })
        .catch(() => setData(null))
        .finally(() => setLoading(false));
    },
    [datasetId, filterCol, filterVal]
  );

  useEffect(() => { load(0); }, [load]);

  const totalPages = data ? Math.ceil(data.total_rows / PAGE_SIZE) : 0;

  const exportCsv = () => {
    if (!data) return;
    const header = data.columns.join(",");
    const rows = data.rows.map((r) =>
      r.map((cell) =>
        cell === null ? "" : typeof cell === "string" && cell.includes(",")
          ? `"${cell}"` : String(cell)
      ).join(",")
    );
    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filterCol}_${filterVal}_p${page + 1}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center z-50 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white rounded-2xl w-full max-w-6xl max-h-[88vh] flex flex-col shadow-2xl animate-slide-up">

        {/* ── Header ───────────────────────────────────────────── */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 bg-indigo-50 rounded-lg flex items-center justify-center shrink-0">
              <svg viewBox="0 0 16 16" fill="#4F46E5" className="w-4 h-4">
                <path d="M2 2.75A.75.75 0 0 1 2.75 2h10.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 2.75Zm0 4A.75.75 0 0 1 2.75 6h6.5a.75.75 0 0 1 0 1.5h-6.5A.75.75 0 0 1 2 6.75Zm0 4A.75.75 0 0 1 2.75 10h4.5a.75.75 0 0 1 0 1.5h-4.5A.75.75 0 0 1 2 10.75Z" />
              </svg>
            </div>
            <div className="min-w-0">
              <h2 className="font-semibold text-slate-900 text-sm leading-tight">Drill-Down View</h2>
              <p className="text-[12px] text-slate-500 mt-0.5 truncate">
                <span className="font-medium text-indigo-600">{filterCol}</span>
                <span className="text-slate-400 mx-1">=</span>
                <span className="font-medium text-slate-700">"{filterVal}"</span>
                {data && (
                  <span className="ml-2 bg-slate-100 text-slate-500 font-medium px-1.5 py-0.5 rounded-full text-[11px]">
                    {data.total_rows.toLocaleString()} rows
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {data && data.rows.length > 0 && (
              <button
                onClick={exportCsv}
                className="flex items-center gap-1.5 text-[12px] text-slate-600 font-medium px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 hover:border-slate-300 transition-colors"
              >
                <Download size={13} />
                Export CSV
              </button>
            )}
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* ── Table ─────────────────────────────────────────────── */}
        <div className="overflow-auto flex-1">
          {loading ? (
            <div className="flex items-center justify-center h-64 gap-3 text-slate-400">
              <Loader2 className="animate-spin" size={22} />
              <span className="text-sm">Loading rows…</span>
            </div>
          ) : !data || data.rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-400">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-10 h-10 mb-3 opacity-40">
                <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375" />
              </svg>
              <p className="text-sm font-medium">No matching records found</p>
            </div>
          ) : (
            <table className="w-full text-[12.5px] border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-slate-50 border-b border-slate-200">
                  {data.columns.map((col) => (
                    <th key={col}
                      className="px-4 py-2.5 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.rows.map((row, ri) => (
                  <tr key={ri} className="hover:bg-slate-50/70 transition-colors">
                    {row.map((cell, ci) => (
                      <td key={ci} className="px-4 py-2 text-slate-700 whitespace-nowrap max-w-[220px] overflow-hidden text-ellipsis">
                        {cell === null || cell === undefined ? (
                          <span className="text-slate-300 text-[11px]">—</span>
                        ) : (
                          String(cell)
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* ── Pagination ────────────────────────────────────────── */}
        {data && totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-3 border-t border-slate-100 shrink-0">
            <p className="text-[12px] text-slate-500">
              Showing rows <span className="font-medium">{(page * PAGE_SIZE + 1).toLocaleString()}</span>
              –<span className="font-medium">{Math.min((page + 1) * PAGE_SIZE, data.total_rows).toLocaleString()}</span>
              {" "}of <span className="font-medium">{data.total_rows.toLocaleString()}</span>
            </p>
            <div className="flex items-center gap-1">
              <button
                onClick={() => load(page - 1)}
                disabled={page === 0 || loading}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[12px] font-medium text-slate-600 border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft size={14} /> Prev
              </button>
              <span className="px-3 py-1.5 text-[12px] text-slate-500 font-medium">
                {page + 1} / {totalPages}
              </span>
              <button
                onClick={() => load(page + 1)}
                disabled={page >= totalPages - 1 || loading}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[12px] font-medium text-slate-600 border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
