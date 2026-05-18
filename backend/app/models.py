from sqlalchemy import Column, Integer, String, DateTime, Boolean, ForeignKey, Text
from sqlalchemy.orm import relationship
from datetime import datetime
from .database import Base


class Dataset(Base):
    __tablename__ = "datasets"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    original_filename = Column(String, nullable=False)
    file_path = Column(String, nullable=False)
    sheet_name = Column(String, nullable=True)
    status = Column(String, default="pending_mapping")  # pending_mapping | ready
    row_count = Column(Integer, default=0)
    column_count = Column(Integer, default=0)
    join_strategy = Column(String, nullable=True)  # separate | join
    created_at = Column(DateTime, default=datetime.utcnow)

    column_mappings = relationship(
        "ColumnMapping", back_populates="dataset", cascade="all, delete-orphan"
    )


class ColumnMapping(Base):
    __tablename__ = "column_mappings"

    id = Column(Integer, primary_key=True, index=True)
    dataset_id = Column(Integer, ForeignKey("datasets.id"), nullable=False)
    column_name = Column(String, nullable=False)
    inferred_type = Column(String, nullable=False)  # numeric | date | category | text | id
    description = Column(String, nullable=True)
    sample_values = Column(Text, nullable=True)  # JSON array string
    is_confirmed = Column(Boolean, default=False)

    dataset = relationship("Dataset", back_populates="column_mappings")
