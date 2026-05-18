import duckdb
import pandas as pd
from pathlib import Path
from typing import Optional

DUCKDB_PATH = str(Path(__file__).parent.parent.parent / "analytics_data.duckdb")


def _tbl(dataset_id: int) -> str:
    return f"ds_{dataset_id}"


def _get_conn():
    return duckdb.connect(DUCKDB_PATH)


def table_name(dataset_id: int) -> str:
    return _tbl(dataset_id)


def table_exists(dataset_id: int) -> bool:
    conn = _get_conn()
    try:
        result = conn.execute(
            "SELECT table_name FROM information_schema.tables WHERE table_name = ?",
            [_tbl(dataset_id)],
        ).fetchone()
        return result is not None
    finally:
        conn.close()


def ingest_dataset(dataset_id: int, file_path: str, sheet_name: Optional[str]) -> int:
    """Read one Excel sheet and store it in DuckDB. Returns row count."""
    df = pd.read_excel(
        file_path,
        sheet_name=sheet_name or 0,
        engine="openpyxl",
    )
    df.columns = [str(c).strip() for c in df.columns]
    df = df.dropna(how="all")

    # Deduplicate column names
    seen: dict = {}
    new_cols = []
    for col in df.columns:
        if col in seen:
            seen[col] += 1
            new_cols.append(f"{col}_{seen[col]}")
        else:
            seen[col] = 0
            new_cols.append(col)
    df.columns = new_cols

    tbl = _tbl(dataset_id)
    conn = _get_conn()
    try:
        conn.execute(f'DROP TABLE IF EXISTS "{tbl}"')
        conn.register("_tmp_df", df)
        conn.execute(f'CREATE TABLE "{tbl}" AS SELECT * FROM _tmp_df')
        count = conn.execute(f'SELECT COUNT(*) FROM "{tbl}"').fetchone()[0]
    finally:
        conn.close()
    return count


def drop_dataset_table(dataset_id: int) -> None:
    conn = _get_conn()
    try:
        conn.execute(f'DROP TABLE IF EXISTS "{_tbl(dataset_id)}"')
    finally:
        conn.close()


def get_drilldown(
    dataset_id: int,
    filter_col: Optional[str],
    filter_val: Optional[str],
    page: int = 0,
    page_size: int = 100,
):
    """Returns (columns, rows, total) from DuckDB with SQL-level pagination."""
    conn = _get_conn()
    tbl = _tbl(dataset_id)
    offset = page * page_size
    try:
        if filter_col and filter_val is not None:
            qc = _qcol(filter_col)
            rows = conn.execute(
                f'SELECT * FROM "{tbl}" WHERE CAST({qc} AS VARCHAR) = ? LIMIT {page_size} OFFSET {offset}',
                [filter_val],
            ).fetchall()
            total = conn.execute(
                f'SELECT COUNT(*) FROM "{tbl}" WHERE CAST({qc} AS VARCHAR) = ?',
                [filter_val],
            ).fetchone()[0]
        else:
            rows = conn.execute(
                f'SELECT * FROM "{tbl}" LIMIT {page_size} OFFSET {offset}'
            ).fetchall()
            total = conn.execute(f'SELECT COUNT(*) FROM "{tbl}"').fetchone()[0]

        cols_result = conn.execute(f'SELECT * FROM "{tbl}" LIMIT 0')
        cols = [d[0] for d in cols_result.description]

        safe_rows = [[_safe_scalar(v) for v in row] for row in rows]
        return cols, safe_rows, total
    finally:
        conn.close()


def _qcol(name: str) -> str:
    return '"' + name.replace('"', '""') + '"'


def _safe_scalar(v):
    if v is None:
        return None
    if isinstance(v, float):
        import math
        if math.isnan(v) or math.isinf(v):
            return None
        return round(v, 6)
    if isinstance(v, int):
        return v
    return str(v)
