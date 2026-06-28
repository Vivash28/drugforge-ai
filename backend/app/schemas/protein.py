from datetime import datetime

from pydantic import BaseModel


class ChainInfo(BaseModel):
    chain_id: str
    residue_count: int
    atom_count: int


class ProteinOut(BaseModel):
    id: int
    name: str
    original_filename: str
    title: str | None = None
    chain_count: int
    total_atom_count: int
    total_residue_count: int
    hetero_groups: list[str]
    chains: list[ChainInfo]
    uploaded_at: datetime

    class Config:
        from_attributes = True
