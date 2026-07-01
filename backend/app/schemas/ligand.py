from datetime import datetime

from pydantic import BaseModel, Field


class SmilesRequest(BaseModel):
    smiles: str = Field(..., examples=["CC(=O)OC1=CC=CC=C1C(=O)O"], description="A SMILES string")


class MoleculeAnalysis(BaseModel):
    smiles: str
    canonical_smiles: str
    molecular_weight: float
    logp: float
    tpsa: float
    h_bond_donors: int
    h_bond_acceptors: int
    rotatable_bonds: int
    aromatic_rings: int
    heavy_atom_count: int
    lipinski_violations: int
    lipinski_pass: bool
    drug_likeness_score: int


class SaveLigandRequest(BaseModel):
    smiles: str = Field(..., examples=["CC(=O)OC1=CC=CC=C1C(=O)O"])
    name: str = Field(..., examples=["Aspirin"])
    protein_id: int | None = Field(
        default=None, description="Optional target protein to link this candidate to."
    )


class LigandOut(MoleculeAnalysis):
    id: int
    name: str
    protein_id: int | None
    created_at: datetime

    class Config:
        from_attributes = True
