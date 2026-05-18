import re
import uuid
import pandas as pd
from typing import List, Dict, Any, Optional
from ..models import ColumnMapping
from .chart_service import _safe, MAX_CATEGORIES

# Chart type keyword patterns
CHART_PATTERNS = {
    "pie": [r"\bpie\b", r"\bdistribution\b", r"\bshare\b", r"\bproportion\b", r"\bbreakdown\b"],
    "line": [r"\bline\b", r"\btrend\b", r"\bover time\b", r"\bmonthly\b", r"\bweekly\b", r"\bdaily\b", r"\bhistory\b"],
    "bar": [r"\bbar\b", r"\bcompare\b", r"\bcomparison\b", r"\bby\b", r"\bper\b", r"\beach\b", r"\btop\b"],
    "scatter": [r"\bscatter\b", r"\bcorrelation\b", r"\bvs\b", r"\bversus\b", r"\brelationship\b"],
}

AGG_PATTERNS = {
    "sum": [r"\btotal\b", r"\bsum\b", r"\boverall\b"],
    "mean": [r"\baverage\b", r"\bavg\b", r"\bmean\b"],
    "count": [r"\bcount\b", r"\bnumber of\b", r"\bhow many\b"],
    "max": [r"\bmax\b", r"\bmaximum\b", r"\bhighest\b", r"\bbiggest\b", r"\btop\b"],
    "min": [r"\bmin\b", r"\bminimum\b", r"\blowest\b", r"\bsmallest\b"],
}


def _detect_chart_type(query: str) -> str:
    q = query.lower()
    for chart_type, patterns in CHART_PATTERNS.items():
        if any(re.search(p, q) for p in patterns):
            return chart_type
    return "bar"  # default


def _detect_agg(query: str) -> str:
    q = query.lower()
    for agg, patterns in AGG_PATTERNS.items():
        if any(re.search(p, q) for p in patterns):
            return agg
    return "sum"


def _find_columns(query: str, mappings: List[ColumnMapping]) -> List[str]:
    """Find column names mentioned in the query (fuzzy match)."""
    q = query.lower()
    found = []
    for m in mappings:
        col_lower = m.column_name.lower()
        # Direct match or word-boundary match
        if col_lower in q or any(word in q for word in col_lower.split("_")):
            found.append(m.column_name)
    return found


def process_nlq(query: str, df: pd.DataFrame, mappings: List[ColumnMapping]) -> Optional[Dict[str, Any]]:
    chart_type = _detect_chart_type(query)
    agg = _detect_agg(query)
    mentioned_cols = _find_columns(query, mappings)

    numeric_cols = [m.column_name for m in mappings if m.inferred_type == "numeric" and m.column_name in df.columns]
    category_cols = [m.column_name for m in mappings if m.inferred_type == "category" and m.column_name in df.columns]
    date_cols = [m.column_name for m in mappings if m.inferred_type == "date" and m.column_name in df.columns]

    # Determine x and y from mentioned columns or defaults
    mentioned_numeric = [c for c in mentioned_cols if c in numeric_cols]
    mentioned_category = [c for c in mentioned_cols if c in category_cols]
    mentioned_date = [c for c in mentioned_cols if c in date_cols]

    y_col = mentioned_numeric[0] if mentioned_numeric else (numeric_cols[0] if numeric_cols else None)

    if chart_type == "line":
        x_col = mentioned_date[0] if mentioned_date else (date_cols[0] if date_cols else None)
    elif chart_type == "scatter":
        x_col = mentioned_numeric[1] if len(mentioned_numeric) > 1 else (numeric_cols[1] if len(numeric_cols) > 1 else None)
    else:
        x_col = mentioned_category[0] if mentioned_category else (category_cols[0] if category_cols else None)

    if not y_col or not x_col:
        return None

    # Build chart data
    if chart_type in ("bar", "pie"):
        temp = df.copy()
        temp[y_col] = pd.to_numeric(temp[y_col], errors="coerce")
        grouped = getattr(temp.groupby(x_col)[y_col], agg)().reset_index()
        grouped = grouped.sort_values(y_col, ascending=False).head(MAX_CATEGORIES)
        if chart_type == "pie":
            data = [{"name": str(row[x_col]), "value": _safe(row[y_col])} for _, row in grouped.iterrows()]
            config = {"nameKey": "name", "valueKey": "value"}
        else:
            data = [{x_col: str(row[x_col]), y_col: _safe(row[y_col])} for _, row in grouped.iterrows()]
            config = {"x": x_col, "y": y_col}

    elif chart_type == "line":
        date_series = pd.to_datetime(df[x_col], errors="coerce")
        temp = df.copy()
        temp["__date__"] = date_series
        temp[y_col] = pd.to_numeric(temp[y_col], errors="coerce")
        temp = temp.dropna(subset=["__date__"]).sort_values("__date__")
        monthly = getattr(temp.set_index("__date__")[y_col].resample("ME"), agg)().reset_index()
        data = [{"date": str(row["__date__"].date()), y_col: _safe(row[y_col])} for _, row in monthly.iterrows()]
        config = {"x": "date", "y": y_col}

    elif chart_type == "scatter":
        temp = df[[x_col, y_col]].copy()
        temp[x_col] = pd.to_numeric(temp[x_col], errors="coerce")
        temp[y_col] = pd.to_numeric(temp[y_col], errors="coerce")
        temp = temp.dropna().head(500)
        data = [{x_col: _safe(row[x_col]), y_col: _safe(row[y_col])} for _, row in temp.iterrows()]
        config = {"x": x_col, "y": y_col}

    else:
        return None

    return {
        "chart_id": str(uuid.uuid4()),
        "chart_type": chart_type,
        "title": f"{agg.title()} of {y_col} by {x_col}",
        "description": f'Result of query: "{query}"',
        "data": data,
        "config": config,
    }
