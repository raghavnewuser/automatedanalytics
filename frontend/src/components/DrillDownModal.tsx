import { useEffect, useState } from "react";
import { X, Loader2, Download } from "lucide-react";
import { getDrilldown } from "../api/client";
import type { DrillDownData } from "../types";

interface Props {
  datasetId: number;
  filterCol: string;
  filterVal: string;
  onClose: () => void;
}

export default function DrillDownModal({ datasetId, filterCol, filterVal, onClose }: Props) {
  const [data, setData] = useState<DrillDownData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getDrilldown(datasetId, filterCol, filterVal)
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, [datasetId, filterCol, filterVal]);

  const handleBackdrop = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={handleBackdrop}
    >
      <div className="bg-white rounded-2xl w-full max-w-5xl max-h-[82vh] flex flex-col shadow-2xl fade-in">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
          <div>
            <h2 className="font-semibold text-slate-900 text-base">Drill Down</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              <span className="text-slate-400">Filtered by </span>
              <span className="font-medium text-indigo-600">{filterCol}</span>
              <span className="text-slate-400"> = </span>
              <span className="font-medium text-slate-700">{filterVal}</span>
              {data && (
                <span className="ml-2 bg-slate-100 text-slate-500 text-xs font-medium px-2 py-0.5 rounded-full">
                  {data.total_rows.toLocaleString()} rows
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
              title="Close"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-auto flex-1 rounded-b-2xl">
          {loading ? (
            <div className="flex items-center justify-center h-48 gap-3 text-slate-400">
              <Loader2 className="animate-spin" size={24} />
              <span className="text-sm">Loading data…</span>
            </div>
          ) : data && data.rows.length > 0 ? (
            <table className="w-full data-table">
              <thead>
                <tr>
                  {data.columns.map((col) => (
                    <th key={col}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row, ri) => (
                  <tr key={ri}>
                    {row.map((cell, ci) => (
                      <td key={ci}>
                        {cell === null || cell === undefined ? (
                          <span className="text-slate-300">—</span>
                        ) : (
                          String(cell)
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="flex items-center justify-center h-48 text-slate-400 text-sm">
              No matching records found.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
