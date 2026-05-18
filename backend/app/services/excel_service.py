import pandas as pd
import json
import re
from typing import List, Dict, Any, Tuple


COLUMN_KEYWORDS = {
    "id": ["id", "code", "key", "ref", "serial", "number"],
    "date": ["date", "time", "day", "month", "year", "period", "week", "created", "updated", "at"],
    "numeric": [
        "amount", "revenue", "sales", "profit", "loss", "cost", "price", "qty", "quantity",
        "count", "total", "sum", "avg", "average", "rate", "score", "value", "income",
        "expense", "budget", "target", "actual", "forecast",
    ],
    "category": ["type", "category", "status", "region", "country", "city", "department",
                 "segment", "group", "tier", "level", "brand", "product", "name", "label"],
}


def get_all_sheets(file_path: str) -> List[str]:
    """Return all sheet names in a workbook."""
    xl = pd.ExcelFile(file_path, engine="openpyxl")
    return xl.sheet_names


def infer_column_type(series: pd.Series, col_name: str) -> str:
    col_lower = col_name.lower()

    for col_type, keywords in COLUMN_KEYWORDS.items():
        if any(kw in col_lower for kw in keywords):
            if col_type == "numeric" and pd.api.types.is_numeric_dtype(series):
                return "numeric"
            if col_type == "date":
                return _try_date(series)
            if col_type == "id":
                return "id"
            if col_type == "category":
                return "category"

    # Fallback: inspect values
    if pd.api.types.is_numeric_dtype(series):
        return "numeric"

    if pd.api.types.is_datetime64_any_dtype(series):
        return "date"

    date_type = _try_date(series)
    if date_type == "date":
        return "date"

    if series.dtype == object:
        unique_ratio = series.nunique() / max(len(series), 1)
        if unique_ratio < 0.5 and series.nunique() <= 50:
            return "category"
        return "text"

    return "text"


def _try_date(series: pd.Series) -> str:
    try:
        sample = series.dropna().head(20).astype(str)
        pd.to_datetime(sample)  # pandas 2.x compatible (no infer_datetime_format)
        return "date"
    except Exception:
        return "text"


def generate_description(col_name: str, col_type: str, series: pd.Series) -> str:
    name_readable = re.sub(r"[_\-]", " ", col_name).title()

    if col_type == "numeric":
        try:
            mn, mx, mean = series.min(), series.max(), series.mean()
            return f"{name_readable} — numeric values ranging from {mn:.2f} to {mx:.2f} (avg {mean:.2f})"
        except Exception:
            return f"{name_readable} — numeric column"
    elif col_type == "date":
        return f"{name_readable} — date/time column"
    elif col_type == "category":
        uniques = series.dropna().unique()[:5].tolist()
        return f"{name_readable} — categorical column with values like: {', '.join(str(v) for v in uniques)}"
    elif col_type == "id":
        return f"{name_readable} — identifier column"
    else:
        return f"{name_readable} — text column"


def parse_excel(file_path: str, sheet_name: str = None) -> Tuple[pd.DataFrame, List[Dict[str, Any]], str]:
    """
    Parse one sheet. Returns (dataframe, column_mapping_list, sheet_name).
    If sheet_name is None, uses the first sheet.
    """
    xl = pd.ExcelFile(file_path, engine="openpyxl")
    if sheet_name is None:
        sheet_name = xl.sheet_names[0]
    df = xl.parse(sheet_name)

    df.columns = [str(c).strip() for c in df.columns]
    df = df.dropna(how="all")

    mappings = []
    for col in df.columns:
        col_type = infer_column_type(df[col], col)
        description = generate_description(col, col_type, df[col])
        sample = df[col].dropna().head(5).tolist()
        mappings.append({
            "column_name":   col,
            "inferred_type": col_type,
            "description":   description,
            "sample_values": json.dumps([str(v) for v in sample]),
        })

    return df, mappings, sheet_name


def load_dataframe(file_path: str, sheet_name: str = None) -> pd.DataFrame:
    df = pd.read_excel(file_path, sheet_name=sheet_name or 0, engine="openpyxl")
    df.columns = [str(c).strip() for c in df.columns]
    df = df.dropna(how="all")
    return df
