import { useNavigate } from "react-router-dom";
import { Plus, BarChart2 } from "lucide-react";
import type { DatasetSummary } from "../types";

interface Props {
  datasets: DatasetSummary[];
  activeId: number;
}

export default function Sidebar({ datasets, activeId }: Props) {
  const navigate = useNavigate();

  return (
    <aside className="w-[220px] shrink-0 bg-slate-900 flex flex-col h-screen sticky top-0">
      {/* Brand */}
      <div className="px-5 py-5 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 bg-indigo-500 rounded-lg flex items-center justify-center shrink-0">
            <svg viewBox="0 0 16 16" fill="white" className="w-4 h-4">
              <path d="M1 2.75A.75.75 0 0 1 1.75 2h12.5a.75.75 0 0 1 0 1.5H1.75A.75.75 0 0 1 1 2.75Zm0 4A.75.75 0 0 1 1.75 6h9.5a.75.75 0 0 1 0 1.5h-9.5A.75.75 0 0 1 1 6.75Zm0 4A.75.75 0 0 1 1.75 10h6.5a.75.75 0 0 1 0 1.5h-6.5A.75.75 0 0 1 1 10.75Z"/>
            </svg>
          </div>
          <span className="text-white font-semibold text-sm tracking-tight">AutoAnalytics</span>
        </div>
      </div>

      {/* Datasets */}
      <div className="px-3 pt-4 pb-2">
        <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest px-2 mb-2">
          Datasets
        </p>
      </div>

      <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto">
        {datasets.map((ds) => {
          const isActive = ds.id === activeId;
          return (
            <button
              key={ds.id}
              onClick={() =>
                ds.status === "ready"
                  ? navigate(`/dashboard/${ds.id}`)
                  : navigate(`/mapping/${ds.id}`)
              }
              className={`w-full text-left px-3 py-2.5 rounded-lg text-xs transition-colors flex items-center gap-2.5 group ${
                isActive
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              }`}
            >
              <BarChart2 size={13} className="shrink-0" />
              <span className="truncate flex-1 font-medium">{ds.name}</span>
              {ds.status === "pending_mapping" && (
                <span className="text-[10px] bg-amber-500/20 text-amber-400 rounded px-1.5 py-0.5 font-medium shrink-0">
                  Setup
                </span>
              )}
            </button>
          );
        })}

        {datasets.length === 0 && (
          <p className="text-xs text-slate-600 px-3 py-2">No datasets yet</p>
        )}
      </nav>

      {/* Bottom action */}
      <div className="px-3 pb-4 border-t border-slate-800 pt-3">
        <button
          onClick={() => navigate("/")}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors font-medium"
        >
          <Plus size={13} />
          Add Dataset
        </button>
      </div>
    </aside>
  );
}
