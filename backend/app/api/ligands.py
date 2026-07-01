from fastapi import APIRouter, HTTPException, Depends, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import Ligand, Protein
from app.schemas.ligand import SmilesRequest, MoleculeAnalysis, SaveLigandRequest, LigandOut
from app.services.rdkit_service import analyze_smiles, smiles_to_svg, InvalidSmilesError

router = APIRouter(prefix="/api/v1/ligands", tags=["ligands"])


@router.post("/analyze", response_model=MoleculeAnalysis)
def analyze(payload: SmilesRequest):
    """
    Compute real molecular descriptors and a drug-likeness score for a
    given SMILES string using RDKit. Stateless -- nothing is saved.
    """
    try:
        return analyze_smiles(payload.smiles)
    except InvalidSmilesError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/structure-image")
def structure_image(payload: SmilesRequest):
    """
    Render the molecule's 2D structure as an SVG image.
    """
    try:
        svg = smiles_to_svg(payload.smiles)
        return Response(content=svg, media_type="image/svg+xml")
    except InvalidSmilesError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("", response_model=LigandOut)
def save_ligand(payload: SaveLigandRequest, db: Session = Depends(get_db)):
    """
    Analyze a SMILES string and save it to the Molecule Library, optionally
    linked to a target protein.
    """
    try:
        analysis = analyze_smiles(payload.smiles)
    except InvalidSmilesError as e:
        raise HTTPException(status_code=400, detail=str(e))

    if payload.protein_id is not None:
        protein = db.query(Protein).filter(Protein.id == payload.protein_id).first()
        if not protein:
            raise HTTPException(status_code=404, detail="Target protein not found.")

    ligand = Ligand(
        name=payload.name,
        smiles=analysis["smiles"],
        canonical_smiles=analysis["canonical_smiles"],
        molecular_weight=analysis["molecular_weight"],
        logp=analysis["logp"],
        tpsa=analysis["tpsa"],
        h_bond_donors=analysis["h_bond_donors"],
        h_bond_acceptors=analysis["h_bond_acceptors"],
        rotatable_bonds=analysis["rotatable_bonds"],
        aromatic_rings=analysis["aromatic_rings"],
        heavy_atom_count=analysis["heavy_atom_count"],
        lipinski_violations=analysis["lipinski_violations"],
        lipinski_pass=analysis["lipinski_pass"],
        drug_likeness_score=analysis["drug_likeness_score"],
        protein_id=payload.protein_id,
    )
    db.add(ligand)
    db.commit()
    db.refresh(ligand)
    return ligand


@router.get("", response_model=list[LigandOut])
def list_ligands(protein_id: int | None = Query(default=None), db: Session = Depends(get_db)):
    """
    List saved candidates. Pass ?protein_id=<id> to filter to one target,
    or omit it to see the whole library (including unassigned candidates).
    """
    query = db.query(Ligand)
    if protein_id is not None:
        query = query.filter(Ligand.protein_id == protein_id)
    return query.order_by(Ligand.created_at.desc()).all()


@router.get("/{ligand_id}", response_model=LigandOut)
def get_ligand(ligand_id: int, db: Session = Depends(get_db)):
    ligand = db.query(Ligand).filter(Ligand.id == ligand_id).first()
    if not ligand:
        raise HTTPException(status_code=404, detail="Ligand not found.")
    return ligand


@router.delete("/{ligand_id}")
def delete_ligand(ligand_id: int, db: Session = Depends(get_db)):
    ligand = db.query(Ligand).filter(Ligand.id == ligand_id).first()
    if not ligand:
        raise HTTPException(status_code=404, detail="Ligand not found.")
    db.delete(ligand)
    db.commit()
    return {"status": "deleted"}
