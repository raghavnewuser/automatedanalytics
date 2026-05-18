import { useNavigate } from "react-router-dom";
import { Plus, LayoutDashboard, FileSpreadsheet } from "lucide-react";
import type { DatasetSummary } from "../types";

interface Props {
  datasets: DatasetSummary[];
  activeId: number;
}

export default function Sidebar({ datasets, activeId }: Props) {
  const navigate = useNavigate();

  // Group datasets by original_filename
  const groups = datasets.reduce<Record<string, DatasetSummary[]>>((acc, ds) => {
    const key = ds.original_filename;
    if (!acc[key]) acc[key] = [];
    acc[key].push(ds);
    return acc;
  }, {});

  const baseName = (filename: string) =>
    filename.replace(/\.[^.]+$/, "");

  const sheetLabel = (ds: DatasetSummary, siblings: DatasetSummary[]) => {
    if (siblings.length === 1) return ds.name;
    return ds.name.includes("—") ? ds.name.split("—").slice(1).join("—").trim() : ds.name;
  };

  return (
    <aside className="sidebar">
      {/* Brand */}
      <div className="sidebar-brand">
        <div className="brand-icon">
          <svg viewBox="0 0 20 20" fill="white" className="w-4 h-4">
            <path d="M2 11a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-5ZM8 7a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V7ZM14 4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1V4Z" />
          </svg>
        </div>
        <div>
          <p className="text-white font-bold text-[13px] tracking-tight">AutoAnalytics</p>
          <p className="text-slate-500 text-[10px] tracking-wide">Data Intelligence</p>
        </div>
      </div>

      {/* Nav */}
      <div className="sidebar-nav">
        <p className="sidebar-section-label">Datasets</p>

        <nav className="space-y-3">
          {Object.entries(groups).map(([filename, dsList]) => (
            <div key={filename}>
              {/* File header */}
              <div className="flex items-center gap-2 px-2 mb-1">
                <FileSpreadsheet size={11} className="text-slate-600 shrink-0" />
                <p className="text-[10px] font-medium text-slate-600 truncate" title={filename}>
                  {baseName(filename)}
                </p>
              </div>

              {/* Sheets */}
              <div className="space-y-0.5 ml-1">
                {dsList.map((ds) => {
                  const isActive = ds.id === activeId;
                  const isPending = ds.status === "pending_mapping";
                  return (
                    <button
                      key={ds.id}
                      onClick={() =>
                        isPending ? navigate(`/mapping/${ds.id}`) : navigate(`/dashboard/${ds.id}`)
                      }
                      className={`sidebar-item ${isActive ? "sidebar-item-active" : "sidebar-item-inactive"}`}
                    >
                      <LayoutDashboard size={12} className="shrink-0" />
                      <span className="flex-1 truncate text-left">{sheetLabel(ds, dsList)}</span>
                      {isPending && (
                        <span className="text-[9px] font-semibold bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded-full shrink-0">
                          Setup
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {datasets.length === 0 && (
            <p className="text-[11px] text-slate-600 px-3 py-2 italic">No datasets yet</p>
          )}
        </nav>
      </div>

      {/* Footer */}
      <div className="sidebar-footer">
        <button onClick={() => navigate("/")} className="sidebar-add-btn">
          <Plus size={13} />
          Upload New Dataset
        </button>
      </div>
    </aside>
  );
}
