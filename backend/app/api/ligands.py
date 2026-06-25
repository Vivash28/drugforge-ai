from fastapi import APIRouter, HTTPException
from fastapi.responses import Response

from app.schemas.ligand import SmilesRequest, MoleculeAnalysis
from app.services.rdkit_service import analyze_smiles, smiles_to_svg, InvalidSmilesError

router = APIRouter(prefix="/api/v1/ligands", tags=["ligands"])


@router.post("/analyze", response_model=MoleculeAnalysis)
def analyze(payload: SmilesRequest):
    """
    Compute real molecular descriptors and a drug-likeness score for a
    given SMILES string using RDKit.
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
