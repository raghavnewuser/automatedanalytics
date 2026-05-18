"""
chart_service.py — DuckDB-powered chart generation.

All aggregations run as SQL against a pre-ingested DuckDB table (ds_{id}).
This scales to millions of rows without loading data into memory.
"""
import math
import uuid
from itertools import combinations
from typing import Any, Dict, List, Optional

from ..models import ColumnMapping
from .ingest_service import _get_conn, _qcol, table_name, table_exists, ingest_dataset

_MAX_BAR_CHARTS = 40
_MAX_LINE_CHARTS = 10
_MAX_SCATTER = 8
_MAX_CATEGORIES = 25   # max slices / bars per chart
MAX_CATEGORIES = _MAX_CATEGORIES   # public alias used by nlq_service


def _id() -> str:
    return str(uuid.uuid4())


def _safe(v) -> Any:
    if v is None:
        return None
    if isinstance(v, float):
        if math.isnan(v) or math.isinf(v):
            return None
        return round(v, 4)
    if isinstance(v, int):
        return v
    return v


def _fmt_num(v) -> str:
    if v is None:
        return "—"
    n = float(v)
    if abs(n) >= 1e9:
        return f"{n/1e9:.1f}B"
    if abs(n) >= 1e6:
        return f"{n/1e6:.1f}M"
    if abs(n) >= 1e3:
        return f"{n/1e3:.1f}K"
    return str(int(n)) if n == int(n) else f"{n:.2f}"


# ── Public API ────────────────────────────────────────────────────────────────

def generate_charts(
    dataset_id: int,
    mappings: List[ColumnMapping],
    file_path: Optional[str] = None,
    sheet_name: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Generate all charts for a dataset. Auto-ingests if table is missing."""
    if not table_exists(dataset_id):
        if file_path:
            ingest_dataset(dataset_id, file_path, sheet_name)
        else:
            return []

    tbl = table_name(dataset_id)
    conn = _get_conn()
    charts: List[Dict[str, Any]] = []

    numeric = [m.column_name for m in mappings if m.inferred_type == "numeric"]
    category = [m.column_name for m in mappings if m.inferred_type == "category"]
    date_cols = [m.column_name for m in mappings if m.inferred_type == "date"]

    try:
        _gen_stats(conn, tbl, numeric, date_cols, charts)
        _gen_histograms(conn, tbl, numeric, charts)
        _gen_timeseries(conn, tbl, date_cols, numeric, charts)
        _gen_bars(conn, tbl, category, numeric, charts)
        _gen_donuts(conn, tbl, category, charts)
        _gen_scatter(conn, tbl, numeric, charts)
    except Exception as e:
        print(f"[chart_service] Unexpected error for dataset {dataset_id}: {e}")
    finally:
        conn.close()

    return charts


# ── Stat cards ────────────────────────────────────────────────────────────────

def _gen_stats(conn, tbl: str, numeric: List[str], date_cols: List[str], charts: list):
    for col in numeric:
        qc = _qcol(col)
        try:
            row = conn.execute(f"""
                SELECT
                    SUM(TRY_CAST({qc} AS DOUBLE))    AS total,
                    AVG(TRY_CAST({qc} AS DOUBLE))    AS average,
                    MIN(TRY_CAST({qc} AS DOUBLE))    AS minimum,
                    MAX(TRY_CAST({qc} AS DOUBLE))    AS maximum,
                    COUNT(TRY_CAST({qc} AS DOUBLE))  AS cnt,
                    STDDEV(TRY_CAST({qc} AS DOUBLE)) AS std,
                    MEDIAN(TRY_CAST({qc} AS DOUBLE)) AS median
                FROM "{tbl}"
                WHERE TRY_CAST({qc} AS DOUBLE) IS NOT NULL
            """).fetchone()
        except Exception as e:
            print(f"[stat] {col}: {e}")
            continue

        if not row or not row[4]:
            continue

        config: Dict[str, Any] = {
            "total":   _safe(row[0]),
            "average": _safe(row[1]),
            "min":     _safe(row[2]),
            "max":     _safe(row[3]),
            "count":   int(row[4]),
            "std":     _safe(row[5]),
            "median":  _safe(row[6]),
        }

        # Trend vs previous 30-day window (requires a date column)
        if date_cols:
            qd = _qcol(date_cols[0])
            try:
                t = conn.execute(f"""
                    WITH latest AS (
                        SELECT MAX(TRY_CAST({qd} AS DATE)) AS max_d FROM "{tbl}"
                    ),
                    recent AS (
                        SELECT SUM(TRY_CAST({qc} AS DOUBLE)) AS s
                        FROM "{tbl}", latest
                        WHERE TRY_CAST({qd} AS DATE) > (max_d - INTERVAL 30 DAY)
                    ),
                    prev AS (
                        SELECT SUM(TRY_CAST({qc} AS DOUBLE)) AS s
                        FROM "{tbl}", latest
                        WHERE TRY_CAST({qd} AS DATE) BETWEEN
                              (max_d - INTERVAL 60 DAY) AND (max_d - INTERVAL 30 DAY)
                    )
                    SELECT recent.s, prev.s FROM recent, prev
                """).fetchone()
                if t and t[0] is not None and t[1] and t[1] != 0:
                    config["trend_pct"] = round((t[0] - t[1]) / abs(t[1]) * 100, 1)
            except Exception:
                pass

        charts.append({
            "chart_id":    _id(),
            "chart_type":  "stat",
            "title":       col,
            "description": None,
            "data":        [],
            "config":      config,
        })


# ── Histograms ────────────────────────────────────────────────────────────────

def _gen_histograms(conn, tbl: str, numeric: List[str], charts: list):
    for col in numeric:
        qc = _qcol(col)
        try:
            rows = conn.execute(f"""
                WITH bounds AS (
                    SELECT
                        MIN(TRY_CAST({qc} AS DOUBLE)) AS mn,
                        MAX(TRY_CAST({qc} AS DOUBLE)) AS mx
                    FROM "{tbl}"
                    WHERE TRY_CAST({qc} AS DOUBLE) IS NOT NULL
                ),
                bucketed AS (
                    SELECT
                        LEAST(FLOOR(
                            (TRY_CAST({qc} AS DOUBLE) - mn) / NULLIF(mx - mn, 0) * 20
                        ), 19) AS bucket,
                        COUNT(*) AS cnt
                    FROM "{tbl}", bounds
                    WHERE TRY_CAST({qc} AS DOUBLE) IS NOT NULL AND mx > mn
                    GROUP BY bucket
                    ORDER BY bucket
                )
                SELECT
                    bucket,
                    cnt,
                    mn + CAST(bucket      AS DOUBLE) / 20.0 * (mx - mn) AS range_start,
                    mn + (CAST(bucket AS DOUBLE) + 1.0) / 20.0 * (mx - mn) AS range_end
                FROM bucketed, bounds
            """).fetchall()
        except Exception as e:
            print(f"[histogram] {col}: {e}")
            continue

        if not rows:
            continue

        data = [
            {"range": f"{_fmt_num(r[2])} – {_fmt_num(r[3])}", "count": int(r[1])}
            for r in rows
        ]
        charts.append({
            "chart_id":    _id(),
            "chart_type":  "histogram",
            "title":       f"{col} Distribution",
            "description": f"Value distribution across {sum(r[1] for r in rows):,} records",
            "data":        data,
            "config":      {"x": "range", "y": "count"},
        })


# ── Time-series (area) ────────────────────────────────────────────────────────

def _gen_timeseries(conn, tbl: str, date_cols: List[str], numeric: List[str], charts: list):
    count = 0
    for date_col in date_cols:
        qd = _qcol(date_col)
        for num_col in numeric:
            if count >= _MAX_LINE_CHARTS:
                return
            qn = _qcol(num_col)
            try:
                rows = conn.execute(f"""
                    SELECT
                        DATE_TRUNC('month', TRY_CAST({qd} AS TIMESTAMP)) AS period,
                        SUM(TRY_CAST({qn} AS DOUBLE)) AS value
                    FROM "{tbl}"
                    WHERE TRY_CAST({qd} AS TIMESTAMP) IS NOT NULL
                      AND TRY_CAST({qn} AS DOUBLE)    IS NOT NULL
                    GROUP BY DATE_TRUNC('month', TRY_CAST({qd} AS TIMESTAMP))
                    ORDER BY period
                """).fetchall()

                if len(rows) < 2:
                    # Fall back to weekly
                    rows = conn.execute(f"""
                        SELECT
                            DATE_TRUNC('week', TRY_CAST({qd} AS TIMESTAMP)) AS period,
                            SUM(TRY_CAST({qn} AS DOUBLE)) AS value
                        FROM "{tbl}"
                        WHERE TRY_CAST({qd} AS TIMESTAMP) IS NOT NULL
                          AND TRY_CAST({qn} AS DOUBLE)    IS NOT NULL
                        GROUP BY DATE_TRUNC('week', TRY_CAST({qd} AS TIMESTAMP))
                        ORDER BY period
                    """).fetchall()

                if len(rows) < 2:
                    continue

                data = [
                    {"date": str(r[0])[:10] if r[0] else None, num_col: _safe(r[1])}
                    for r in rows if r[0]
                ]
                charts.append({
                    "chart_id":    _id(),
                    "chart_type":  "area",
                    "title":       f"{num_col} over Time",
                    "description": f"Monthly trend of {num_col} by {date_col}",
                    "data":        data,
                    "config":      {"x": "date", "y": num_col},
                })
                count += 1
            except Exception as e:
                print(f"[timeseries] {date_col}×{num_col}: {e}")
                continue


# ── Bar charts ────────────────────────────────────────────────────────────────

def _gen_bars(conn, tbl: str, category: List[str], numeric: List[str], charts: list):
    count = 0

    # Sort by cardinality ascending so low-cardinality (more readable) come first
    cat_card = []
    for cat in category:
        try:
            n = conn.execute(
                f'SELECT COUNT(DISTINCT CAST({_qcol(cat)} AS VARCHAR)) FROM "{tbl}"'
            ).fetchone()[0]
            cat_card.append((cat, n))
        except Exception:
            cat_card.append((cat, 999))
    cat_card.sort(key=lambda x: x[1])

    for cat_col, cardinality in cat_card:
        if cardinality < 2 or cardinality > 50:
            continue
        qc = _qcol(cat_col)
        for num_col in numeric:
            if count >= _MAX_BAR_CHARTS:
                return
            qn = _qcol(num_col)
            try:
                rows = conn.execute(f"""
                    SELECT
                        CAST({qc} AS VARCHAR)         AS cat_val,
                        SUM(TRY_CAST({qn} AS DOUBLE)) AS total
                    FROM "{tbl}"
                    WHERE {qc} IS NOT NULL
                      AND TRY_CAST({qn} AS DOUBLE) IS NOT NULL
                    GROUP BY {qc}
                    ORDER BY total DESC
                    LIMIT {_MAX_CATEGORIES}
                """).fetchall()
            except Exception as e:
                print(f"[bar] {cat_col}×{num_col}: {e}")
                continue

            if not rows or all(r[1] is None or r[1] == 0 for r in rows):
                continue

            data = [{cat_col: r[0], num_col: _safe(r[1])} for r in rows]
            chart_type = "bar_h" if cardinality > 8 else "bar"
            charts.append({
                "chart_id":    _id(),
                "chart_type":  chart_type,
                "title":       f"{num_col} by {cat_col}",
                "description": f"Total {num_col} grouped by {cat_col}",
                "data":        data,
                "config":      {"x": cat_col, "y": num_col},
            })
            count += 1


# ── Donut charts ──────────────────────────────────────────────────────────────

def _gen_donuts(conn, tbl: str, category: List[str], charts: list):
    for cat_col in category:
        qc = _qcol(cat_col)
        try:
            n_unique = conn.execute(
                f'SELECT COUNT(DISTINCT CAST({qc} AS VARCHAR)) FROM "{tbl}"'
            ).fetchone()[0]
            if n_unique < 2 or n_unique > _MAX_CATEGORIES:
                continue

            rows = conn.execute(f"""
                SELECT CAST({qc} AS VARCHAR) AS name, COUNT(*) AS value
                FROM "{tbl}"
                WHERE {qc} IS NOT NULL
                GROUP BY {qc}
                ORDER BY value DESC
                LIMIT {_MAX_CATEGORIES}
            """).fetchall()
        except Exception as e:
            print(f"[donut] {cat_col}: {e}")
            continue

        if not rows:
            continue

        data = [{"name": r[0], "value": int(r[1])} for r in rows]
        charts.append({
            "chart_id":    _id(),
            "chart_type":  "donut",
            "title":       f"{cat_col} Distribution",
            "description": f"Record breakdown by {cat_col}",
            "data":        data,
            "config":      {"nameKey": "name", "valueKey": "value", "filterCol": cat_col},
        })


# ── Scatter charts ────────────────────────────────────────────────────────────

def _gen_scatter(conn, tbl: str, numeric: List[str], charts: list):
    count = 0
    for x_col, y_col in combinations(numeric, 2):
        if count >= _MAX_SCATTER:
            return
        qx, qy = _qcol(x_col), _qcol(y_col)
        try:
            rows = conn.execute(f"""
                SELECT
                    TRY_CAST({qx} AS DOUBLE) AS x_val,
                    TRY_CAST({qy} AS DOUBLE) AS y_val
                FROM "{tbl}"
                WHERE TRY_CAST({qx} AS DOUBLE) IS NOT NULL
                  AND TRY_CAST({qy} AS DOUBLE) IS NOT NULL
                LIMIT 1000
            """).fetchall()
        except Exception as e:
            print(f"[scatter] {x_col}×{y_col}: {e}")
            continue

        if len(rows) < 5:
            continue

        data = [{x_col: _safe(r[0]), y_col: _safe(r[1])} for r in rows]
        charts.append({
            "chart_id":    _id(),
            "chart_type":  "scatter",
            "title":       f"{x_col} vs {y_col}",
            "description": f"Correlation between {x_col} and {y_col}",
            "data":        data,
            "config":      {"x": x_col, "y": y_col},
        })
        count += 1
