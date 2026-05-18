from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Dataset
from ..schemas import NLQRequest, ChartData
from ..services.nlq_service import process_nlq
from ..services.ingest_service import _get_conn, table_name, table_exists, ingest_dataset

router = APIRouter(prefix="/datasets", tags=["query"])


@router.post("/{dataset_id}/query", response_model=ChartData)
def natural_language_query(dataset_id: int, body: NLQRequest, db: Session = Depends(get_db)):
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    if dataset.status != "ready":
        raise HTTPException(status_code=400, detail="Dataset mapping not yet confirmed")

    # Load DataFrame from DuckDB (much faster than re-reading Excel)
    if not table_exists(dataset_id):
        ingest_dataset(dataset_id, dataset.file_path, dataset.sheet_name)

    conn = _get_conn()
    try:
        tbl = table_name(dataset_id)
        df = conn.execute(f'SELECT * FROM "{tbl}"').df()
    finally:
        conn.close()

    result = process_nlq(body.query, df, dataset.column_mappings)

    if not result:
        raise HTTPException(
            status_code=422,
            detail="Could not generate a chart from your query. Try mentioning column names or chart types like 'bar chart of sales by region'.",
        )

    return result
