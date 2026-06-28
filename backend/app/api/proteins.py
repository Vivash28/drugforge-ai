import os
import shutil
import uuid

from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Depends
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import Protein
from app.schemas.protein import ProteinOut
from app.services.pdb_service import parse_pdb_metadata, InvalidPDBError

router = APIRouter(prefix="/api/v1/proteins", tags=["proteins"])

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
STORAGE_DIR = os.path.join(BACKEND_DIR, "storage", "proteins")
os.makedirs(STORAGE_DIR, exist_ok=True)

ALLOWED_EXTENSIONS = (".pdb", ".ent")


@router.post("/upload", response_model=ProteinOut)
async def upload_protein(
    file: UploadFile = File(...),
    name: str | None = Form(None),
    db: Session = Depends(get_db),
):
    if not file.filename or not file.filename.lower().endswith(ALLOWED_EXTENSIONS):
        raise HTTPException(status_code=400, detail="Only .pdb or .ent files are supported.")

    storage_path = os.path.join(STORAGE_DIR, f"{uuid.uuid4()}.pdb")
    with open(storage_path, "wb") as out_file:
        shutil.copyfileobj(file.file, out_file)

    try:
        metadata = parse_pdb_metadata(storage_path)
    except InvalidPDBError as e:
        os.remove(storage_path)
        raise HTTPException(status_code=400, detail=str(e))

    protein = Protein(
        name=name or file.filename.rsplit(".", 1)[0],
        original_filename=file.filename,
        storage_path=storage_path,
        title=metadata["title"],
        chain_count=metadata["chain_count"],
        total_atom_count=metadata["total_atom_count"],
        total_residue_count=metadata["total_residue_count"],
        hetero_groups=metadata["hetero_groups"],
        chains=metadata["chains"],
    )
    db.add(protein)
    db.commit()
    db.refresh(protein)
    return protein


@router.get("", response_model=list[ProteinOut])
def list_proteins(db: Session = Depends(get_db)):
    return db.query(Protein).order_by(Protein.uploaded_at.desc()).all()


@router.get("/{protein_id}", response_model=ProteinOut)
def get_protein(protein_id: int, db: Session = Depends(get_db)):
    protein = db.query(Protein).filter(Protein.id == protein_id).first()
    if not protein:
        raise HTTPException(status_code=404, detail="Protein not found.")
    return protein


@router.get("/{protein_id}/file", response_class=PlainTextResponse)
def get_protein_file(protein_id: int, db: Session = Depends(get_db)):
    protein = db.query(Protein).filter(Protein.id == protein_id).first()
    if not protein:
        raise HTTPException(status_code=404, detail="Protein not found.")
    if not os.path.exists(protein.storage_path):
        raise HTTPException(status_code=404, detail="Structure file is missing from storage.")
    with open(protein.storage_path, errors="ignore") as f:
        return f.read()


@router.delete("/{protein_id}")
def delete_protein(protein_id: int, db: Session = Depends(get_db)):
    protein = db.query(Protein).filter(Protein.id == protein_id).first()
    if not protein:
        raise HTTPException(status_code=404, detail="Protein not found.")
    if os.path.exists(protein.storage_path):
        os.remove(protein.storage_path)
    db.delete(protein)
    db.commit()
    return {"status": "deleted"}
