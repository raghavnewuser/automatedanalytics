import os
import shutil
from fastapi import APIRouter, UploadFile, File, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from ..database import get_db
from ..models import Dataset, ColumnMapping
from ..schemas import DatasetOut
from ..services.excel_service import get_all_sheets, parse_excel
from ..services.ingest_service import ingest_dataset, drop_dataset_table

router = APIRouter(prefix="/upload", tags=["upload"])

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)


@router.post("/", response_model=List[DatasetOut])
async def upload_files(files: List[UploadFile] = File(...), db: Session = Depends(get_db)):
    results = []

    for file in files:
        if not file.filename.endswith((".xlsx", ".xls")):
            raise HTTPException(status_code=400, detail=f"{file.filename} is not a valid Excel file.")

        # Save file, avoid name collisions
        dest_path = os.path.join(UPLOAD_DIR, file.filename)
        base, ext = os.path.splitext(file.filename)
        counter = 1
        while os.path.exists(dest_path):
            dest_path = os.path.join(UPLOAD_DIR, f"{base}_{counter}{ext}")
            counter += 1

        with open(dest_path, "wb") as f:
            shutil.copyfileobj(file.file, f)

        # Discover all sheets
        try:
            sheet_names = get_all_sheets(dest_path)
        except Exception as e:
            os.remove(dest_path)
            raise HTTPException(status_code=422, detail=f"Cannot read {file.filename}: {str(e)}")

        file_had_any_valid_sheet = False

        for sheet in sheet_names:
            # Parse schema for this sheet
            try:
                df, mappings, _ = parse_excel(dest_path, sheet)
            except Exception:
                continue  # skip unreadable sheets silently

            if df.empty or len(df.columns) == 0:
                continue

            # Use "filename - Sheet" name only when there are multiple sheets
            dataset_name = f"{base} — {sheet}" if len(sheet_names) > 1 else base

            dataset = Dataset(
                name=dataset_name,
                original_filename=file.filename,
                file_path=dest_path,
                sheet_name=sheet,
                row_count=len(df),
                column_count=len(df.columns),
                status="pending_mapping",
            )
            db.add(dataset)
            db.flush()  # get dataset.id

            for m in mappings:
                db.add(ColumnMapping(dataset_id=dataset.id, **m))

            # Ingest into DuckDB while we have the data
            try:
                ingest_dataset(dataset.id, dest_path, sheet)
            except Exception as e:
                # Don't block upload on ingest failure — charts will re-ingest lazily
                print(f"[upload] DuckDB ingest failed for sheet '{sheet}': {e}")

            db.commit()
            db.refresh(dataset)
            results.append(dataset)
            file_had_any_valid_sheet = True

        if not file_had_any_valid_sheet:
            os.remove(dest_path)
            raise HTTPException(
                status_code=422,
                detail=f"No readable sheets found in {file.filename}.",
            )

    return results
