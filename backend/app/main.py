from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database import engine, Base
from .routers import upload, datasets, charts, query

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Automated Analytics API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(upload.router)
app.include_router(datasets.router)
app.include_router(charts.router)
app.include_router(query.router)


@app.get("/health")
def health():
    return {"status": "ok"}
