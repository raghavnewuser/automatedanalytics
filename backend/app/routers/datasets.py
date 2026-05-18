import os
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from ..database import get_db
from ..models import Dataset, ColumnMapping
from ..schemas import DatasetSummary, DatasetOut, ConfirmMappingRequest

router = APIRouter(prefix="/datasets", tags=["datasets"])


@router.get("/", response_model=List[DatasetSummary])
def list_datasets(db: Session = Depends(get_db)):
    return db.query(Dataset).order_by(Dataset.created_at.desc()).all()


@router.get("/{dataset_id}", response_model=DatasetOut)
def get_dataset(dataset_id: int, db: Session = Depends(get_db)):
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    return dataset


@router.delete("/{dataset_id}")
def delete_dataset(dataset_id: int, db: Session = Depends(get_db)):
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")

    # Clean up Excel file — only if no other dataset shares the same file
    other_users = (
        db.query(Dataset)
        .filter(Dataset.file_path == dataset.file_path, Dataset.id != dataset_id)
        .count()
    )
    if other_users == 0 and os.path.exists(dataset.file_path):
        os.remove(dataset.file_path)

    # Drop DuckDB table
    try:
        from ..services.ingest_service import drop_dataset_table
        drop_dataset_table(dataset_id)
    except Exception as e:
        print(f"[delete] DuckDB cleanup failed for dataset {dataset_id}: {e}")

    db.delete(dataset)
    db.commit()
    return {"message": "Deleted"}


@router.post("/{dataset_id}/confirm-mapping")
def confirm_mapping(dataset_id: int, body: ConfirmMappingRequest, db: Session = Depends(get_db)):
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")

    for col_name, update in zip(body.column_names, body.mappings):
        mapping = (
            db.query(ColumnMapping)
            .filter(ColumnMapping.dataset_id == dataset_id, ColumnMapping.column_name == col_name)
            .first()
        )
        if mapping:
            if update.inferred_type is not None:
                mapping.inferred_type = update.inferred_type
            if update.description is not None:
                mapping.description = update.description
            mapping.is_confirmed = True

    dataset.status = "ready"
    db.commit()
    return {"message": "Mapping confirmed", "dataset_id": dataset_id}
