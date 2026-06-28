from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import ligands, proteins
from app.db.database import Base, engine

# Create database tables on startup if they don't exist yet.
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="DrugForge AI",
    description="AI-powered drug discovery and candidate evaluation platform",
    version="0.2.0",
)

# Allow the Next.js dev server to call this API.
# In production, lock this down to your real frontend domain.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ligands.router)
app.include_router(proteins.router)


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "drugforge-backend"}


@app.get("/")
def root():
    return {"message": "DrugForge AI API. Visit /docs for the interactive API explorer."}
