from datetime import datetime
from pydantic import BaseModel, Field


class DockingRequest(BaseModel):
    protein_id: int = Field(..., description="ID of the target protein (must already be uploaded)")
    smiles: str = Field(..., examples=["CC(=O)OC1=CC=CC=C1C(=O)O"])
    ligand_name: str = Field(..., examples=["Aspirin"])
    ligand_id: int | None = Field(
        default=None,
        description="If this is a saved library candidate, pass its id so the experiment links back to it."
    )


class BatchDockingRequest(BaseModel):
    protein_id: int
    ligand_ids: list[int] = Field(..., description="List of saved Ligand ids to dock against this protein")


class DockingExperimentOut(BaseModel):
    id: int
    protein_id: int
    ligand_id: int | None
    ligand_name: str
    smiles: str

    dock_score: float
    mmff_energy: float | None
    buried_sasa_pct: float
    conformer_generated: bool
    confidence: str
    pose_comment: str

    toxicity_score: float
    bioavailability_score: float
    drug_likeness_score: float
    drug_score: float
    rank_label: str
    toxicity_flags: list[str]
    bioavailability_flags: list[str]

    created_at: datetime

    class Config:
        from_attributes = True
