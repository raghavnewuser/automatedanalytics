from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional

from ..database import get_db
from ..models import Dataset
from ..schemas import ChartData, DrillDownData
from ..services.chart_service import generate_charts
from ..services.ingest_service import get_drilldown

router = APIRouter(prefix="/datasets", tags=["charts"])


@router.get("/{dataset_id}/charts", response_model=List[ChartData])
def get_charts(dataset_id: int, db: Session = Depends(get_db)):
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    if dataset.status != "ready":
        raise HTTPException(status_code=400, detail="Dataset mapping not yet confirmed")

    charts = generate_charts(
        dataset_id,
        dataset.column_mappings,
        file_path=dataset.file_path,
        sheet_name=dataset.sheet_name,
    )
    return charts


@router.get("/{dataset_id}/drilldown", response_model=DrillDownData)
def drilldown(
    dataset_id: int,
    filter_col: Optional[str] = Query(None),
    filter_val: Optional[str] = Query(None),
    page: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")

    columns, rows, total = get_drilldown(dataset_id, filter_col, filter_val, page)
    return DrillDownData(columns=columns, rows=rows, total_rows=total)
