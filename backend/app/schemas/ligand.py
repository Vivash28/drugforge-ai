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
