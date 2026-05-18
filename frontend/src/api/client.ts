import axios from "axios";

const api = axios.create({ baseURL: "/api" });

export const uploadFiles = (files: File[]) => {
  const form = new FormData();
  files.forEach((f) => form.append("files", f));
  return api.post("/upload/", form);
};

export const listDatasets = () => api.get("/datasets/");

export const getDataset = (id: number) => api.get(`/datasets/${id}`);

export const deleteDataset = (id: number) => api.delete(`/datasets/${id}`);

export const confirmMapping = (
  id: number,
  columnNames: string[],
  mappings: { inferred_type?: string; description?: string }[]
) =>
  api.post(`/datasets/${id}/confirm-mapping`, {
    column_names: columnNames,
    mappings,
  });

export const getCharts = (id: number) => api.get(`/datasets/${id}/charts`);

export const getDrilldown = (
  id: number,
  filterCol?: string,
  filterVal?: string,
  page = 0,
) =>
  api.get(`/datasets/${id}/drilldown`, {
    params: { filter_col: filterCol, filter_val: filterVal, page },
  });

export const nlQuery = (id: number, query: string) =>
  api.post(`/datasets/${id}/query`, { query });
