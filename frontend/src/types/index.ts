export interface ColumnMapping {
  id: number;
  dataset_id: number;
  column_name: string;
  inferred_type: "numeric" | "date" | "category" | "text" | "id";
  description: string | null;
  sample_values: string | null; // JSON string
  is_confirmed: boolean;
}

export interface Dataset {
  id: number;
  name: string;
  original_filename: string;
  sheet_name: string | null;
  status: "pending_mapping" | "ready";
  row_count: number;
  column_count: number;
  created_at: string;
  column_mappings: ColumnMapping[];
}

export interface DatasetSummary {
  id: number;
  name: string;
  original_filename: string;
  status: "pending_mapping" | "ready";
  row_count: number;
  column_count: number;
  created_at: string;
}

export interface ChartData {
  chart_id: string;
  chart_type: "bar" | "bar_h" | "area" | "line" | "pie" | "donut" | "scatter" | "stat" | "histogram";
  title: string;
  description: string | null;
  data: Record<string, unknown>[];
  config: Record<string, unknown>;
}

export interface DrillDownData {
  columns: string[];
  rows: (string | number | null)[][];
  total_rows: number;
}
