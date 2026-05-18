from pydantic import BaseModel
from typing import Optional, List, Any
from datetime import datetime


class ColumnMappingBase(BaseModel):
    column_name: str
    inferred_type: str
    description: Optional[str] = None
    sample_values: Optional[str] = None
    is_confirmed: bool = False


class ColumnMappingUpdate(BaseModel):
    inferred_type: Optional[str] = None
    description: Optional[str] = None


class ColumnMappingOut(ColumnMappingBase):
    id: int
    dataset_id: int

    class Config:
        from_attributes = True


class DatasetBase(BaseModel):
    name: str
    original_filename: str
    sheet_name: Optional[str] = None


class DatasetOut(DatasetBase):
    id: int
    status: str
    row_count: int
    column_count: int
    created_at: datetime
    column_mappings: List[ColumnMappingOut] = []

    class Config:
        from_attributes = True


class DatasetSummary(BaseModel):
    id: int
    name: str
    original_filename: str
    status: str
    row_count: int
    column_count: int
    created_at: datetime

    class Config:
        from_attributes = True


class ConfirmMappingRequest(BaseModel):
    mappings: List[ColumnMappingUpdate]
    column_names: List[str]


class NLQRequest(BaseModel):
    query: str


class ChartData(BaseModel):
    chart_id: str
    chart_type: str  # bar | line | pie | scatter | stat
    title: str
    description: Optional[str] = None
    data: List[Any]
    config: dict


class DrillDownData(BaseModel):
    columns: List[str]
    rows: List[List[Any]]
    total_rows: int
