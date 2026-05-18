import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, ArrowRight, FileSpreadsheet, X, CloudUpload } from "lucide-react";
import { uploadFiles } from "../api/client";
import type { Dataset } from "../types";

export default function UploadPage() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const valid = Array.from(list).filter(
      (f) => f.name.endsWith(".xlsx") || f.name.endsWith(".xls")
    );
    setFiles((prev) => {
      const names = new Set(prev.map((f) => f.name));
      return [...prev, ...valid.filter((f) => !names.has(f.name))];
    });
    setError(null);
  };

  const removeFile = (name: string) =>
    setFiles((prev) => prev.filter((f) => f.name !== name));

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    addFiles(e.dataTransfer.files);
  };

  const handleSubmit = async () => {
    if (!files.length) return;
    setLoading(true);
    setError(null);
    try {
      const res = await uploadFiles(files);
      const datasets: Dataset[] = res.data;
      const pending = datasets.find((d) => d.status === "pending_mapping");
      if (pending) navigate(`/mapping/${pending.id}`);
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail;
      setError(detail ?? "Upload failed. Check that your files are valid Excel documents.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Left branding panel */}
      <div className="hidden lg:flex w-80 shrink-0 bg-slate-900 flex-col justify-between p-10">
        <div>
          <div className="flex items-center gap-2.5 mb-12">
            <div className="w-7 h-7 bg-indigo-500 rounded-lg flex items-center justify-center">
              <svg viewBox="0 0 16 16" fill="white" className="w-4 h-4">
                <path d="M1 2.75A.75.75 0 0 1 1.75 2h12.5a.75.75 0 0 1 0 1.5H1.75A.75.75 0 0 1 1 2.75Zm0 4A.75.75 0 0 1 1.75 6h9.5a.75.75 0 0 1 0 1.5h-9.5A.75.75 0 0 1 1 6.75Zm0 4A.75.75 0 0 1 1.75 10h6.5a.75.75 0 0 1 0 1.5h-6.5A.75.75 0 0 1 1 10.75Z"/>
              </svg>
            </div>
            <span className="text-white font-semibold text-sm tracking-tight">AutoAnalytics</span>
          </div>

          <h1 className="text-white font-bold text-2xl leading-snug mb-3">
            Turn spreadsheets into insights
          </h1>
          <p className="text-slate-400 text-sm leading-relaxed">
            Upload your Excel reports and get an interactive dashboard with auto-generated charts, drill-down views, and natural language queries — instantly.
          </p>
        </div>

        <div className="space-y-4">
          {[
            { icon: "📤", label: "Upload any Excel file" },
            { icon: "🔍", label: "Intelligent column mapping" },
            { icon: "📊", label: "Auto-generated charts" },
            { icon: "💬", label: "Ask questions in plain English" },
          ].map(({ icon, label }) => (
            <div key={label} className="flex items-center gap-3 text-sm text-slate-400">
              <span className="text-base">{icon}</span>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Right upload panel */}
      <div className="flex-1 flex flex-col items-center justify-center p-8">
        <div className="w-full max-w-lg">
          {/* Mobile logo */}
          <div className="flex items-center gap-2 mb-8 lg:hidden">
            <div className="w-7 h-7 bg-indigo-500 rounded-lg flex items-center justify-center">
              <svg viewBox="0 0 16 16" fill="white" className="w-4 h-4">
                <path d="M1 2.75A.75.75 0 0 1 1.75 2h12.5a.75.75 0 0 1 0 1.5H1.75A.75.75 0 0 1 1 2.75Zm0 4A.75.75 0 0 1 1.75 6h9.5a.75.75 0 0 1 0 1.5h-9.5A.75.75 0 0 1 1 6.75Zm0 4A.75.75 0 0 1 1.75 10h6.5a.75.75 0 0 1 0 1.5h-6.5A.75.75 0 0 1 1 10.75Z"/>
              </svg>
            </div>
            <span className="font-semibold text-slate-900 text-sm">AutoAnalytics</span>
          </div>

          <div className="mb-6">
            <h2 className="text-2xl font-bold text-slate-900 mb-1">Import your data</h2>
            <p className="text-slate-500 text-sm">
              Upload one or more Excel files (.xlsx, .xls) to get started.
            </p>
          </div>

          {/* Drop zone */}
          <div
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`relative border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all select-none ${
              dragging
                ? "border-indigo-400 bg-indigo-50 scale-[1.01]"
                : "border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50"
            }`}
          >
            <div className="flex flex-col items-center gap-3">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${
                dragging ? "bg-indigo-100" : "bg-slate-100"
              }`}>
                <CloudUpload size={22} className={dragging ? "text-indigo-500" : "text-slate-400"} />
              </div>
              <div>
                <p className="font-medium text-slate-700 text-sm">
                  {dragging ? "Drop files here" : "Drag & drop files, or click to browse"}
                </p>
                <p className="text-slate-400 text-xs mt-1">Supports .xlsx and .xls formats</p>
              </div>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls"
              multiple
              className="hidden"
              onChange={(e) => addFiles(e.target.files)}
            />
          </div>

          {/* File list */}
          {files.length > 0 && (
            <div className="mt-3 space-y-2">
              {files.map((f) => (
                <div
                  key={f.name}
                  className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3"
                >
                  <div className="w-8 h-8 bg-emerald-50 rounded-lg flex items-center justify-center shrink-0">
                    <FileSpreadsheet size={15} className="text-emerald-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-700 truncate">{f.name}</p>
                    <p className="text-xs text-slate-400">{(f.size / 1024).toFixed(0)} KB</p>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); removeFile(f.name); }}
                    className="text-slate-300 hover:text-red-400 transition-colors"
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {error && (
            <div className="mt-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
              {error}
            </div>
          )}

          <button
            onClick={handleSubmit}
            disabled={!files.length || loading}
            className="mt-5 w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:bg-slate-200 disabled:text-slate-400 text-white font-medium py-3 rounded-xl transition-colors text-sm"
          >
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Analysing data…
              </>
            ) : (
              <>
                Analyse {files.length > 0 ? `${files.length} file${files.length > 1 ? "s" : ""}` : "files"}
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
