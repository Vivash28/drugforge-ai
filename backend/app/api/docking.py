"""
Docking API routes.

POST /api/v1/docking           → run docking for one ligand vs one protein
POST /api/v1/docking/batch     → run docking for multiple saved library candidates
GET  /api/v1/docking           → list all experiments (optional ?protein_id=)
GET  /api/v1/docking/{id}      → get one experiment
DELETE /api/v1/docking/{id}    → delete one experiment
"""

from fastapi import APIRouter, HTTPException, Depends, Query
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import DockingExperiment, Protein, Ligand
from app.schemas.docking import DockingRequest, BatchDockingRequest, DockingExperimentOut
from app.services.docking_service import run_docking, DockingError
from app.services.ranking_service import rank_candidate

router = APIRouter(prefix="/api/v1/docking", tags=["docking"])


def _execute_docking(
    protein: Protein,
    smiles: str,
    ligand_name: str,
    ligand_id: int | None,
    db: Session,
) -> DockingExperiment:
    """
    Internal helper: run docking + ranking, persist, return the ORM object.
    Called by both single and batch endpoints to avoid repetition.
    """
    try:
        dock_result = run_docking(smiles, protein.storage_path)
    except DockingError as e:
        raise HTTPException(status_code=422, detail=str(e))

    try:
        rank_result = rank_candidate(smiles, dock_result.dock_score)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))

    experiment = DockingExperiment(
        protein_id=protein.id,
        ligand_id=ligand_id,
        ligand_name=ligand_name,
        smiles=smiles,
        dock_score=dock_result.dock_score,
        mmff_energy=dock_result.mmff_energy,
        buried_sasa_pct=dock_result.estimated_buried_sasa_pct,
        conformer_generated=dock_result.conformer_generated,
        confidence=dock_result.confidence,
        pose_comment=dock_result.pose_comment,
        toxicity_score=rank_result.toxicity_score,
        bioavailability_score=rank_result.bioavailability_score,
        drug_likeness_score=rank_result.drug_likeness_score,
        drug_score=rank_result.drug_score,
        rank_label=rank_result.rank_label,
        toxicity_flags=rank_result.toxicity_flags,
        bioavailability_flags=rank_result.bioavailability_flags,
    )
    db.add(experiment)
    db.commit()
    db.refresh(experiment)
    return experiment


@router.post("", response_model=DockingExperimentOut)
def dock_single(payload: DockingRequest, db: Session = Depends(get_db)):
    """Dock one SMILES string against a target protein."""
    protein = db.query(Protein).filter(Protein.id == payload.protein_id).first()
    if not protein:
        raise HTTPException(status_code=404, detail="Protein not found.")
    return _execute_docking(protein, payload.smiles, payload.ligand_name, payload.ligand_id, db)


@router.post("/batch", response_model=list[DockingExperimentOut])
def dock_batch(payload: BatchDockingRequest, db: Session = Depends(get_db)):
    """
    Dock multiple saved library candidates against one protein in one call.
    Returns results sorted by DrugScore descending (best candidate first).
    """
    protein = db.query(Protein).filter(Protein.id == payload.protein_id).first()
    if not protein:
        raise HTTPException(status_code=404, detail="Protein not found.")

    if not payload.ligand_ids:
        raise HTTPException(status_code=400, detail="Provide at least one ligand_id.")

    results = []
    errors = []
    for lid in payload.ligand_ids:
        ligand = db.query(Ligand).filter(Ligand.id == lid).first()
        if not ligand:
            errors.append(f"Ligand id={lid} not found, skipped.")
            continue
        try:
            exp = _execute_docking(protein, ligand.canonical_smiles, ligand.name, ligand.id, db)
            results.append(exp)
        except HTTPException as e:
            errors.append(f"Ligand '{ligand.name}': {e.detail}")

    if not results and errors:
        raise HTTPException(status_code=422, detail="; ".join(errors))

    results.sort(key=lambda x: x.drug_score, reverse=True)
    return results


@router.get("", response_model=list[DockingExperimentOut])
def list_experiments(
    protein_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
):
    """List all docking experiments, optionally filtered by target protein."""
    q = db.query(DockingExperiment)
    if protein_id is not None:
        q = q.filter(DockingExperiment.protein_id == protein_id)
    return q.order_by(DockingExperiment.drug_score.desc()).all()


@router.get("/{experiment_id}", response_model=DockingExperimentOut)
def get_experiment(experiment_id: int, db: Session = Depends(get_db)):
    exp = db.query(DockingExperiment).filter(DockingExperiment.id == experiment_id).first()
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found.")
    return exp


@router.delete("/{experiment_id}")
def delete_experiment(experiment_id: int, db: Session = Depends(get_db)):
    exp = db.query(DockingExperiment).filter(DockingExperiment.id == experiment_id).first()
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found.")
    db.delete(exp)
    db.commit()
    return {"status": "deleted"}
