"""
ORM models.

Protein: an uploaded structure. Metadata lives in the DB; the raw PDB file
on disk under backend/storage/proteins/ (swap to S3 later without touching
this model).

Ligand: a saved candidate molecule. Descriptors are computed once at save
time (via the RDKit service) and stored, rather than recomputed on every
read -- so the library stays fast as it grows, and a saved analysis stays
fixed even if the scoring heuristic changes later. A ligand can optionally
be linked to a target protein (protein_id), which is what lets the
Docking/Ranking modules in Phase 4 group "candidates for this target".
"""

from datetime import datetime, timezone

from sqlalchemy import Column, Integer, String, DateTime, JSON, Float, Boolean, ForeignKey
from sqlalchemy.orm import relationship

from app.db.database import Base


class Protein(Base):
    __tablename__ = "proteins"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    original_filename = Column(String, nullable=False)
    storage_path = Column(String, nullable=False)

    title = Column(String, nullable=True)
    chain_count = Column(Integer, default=0)
    total_atom_count = Column(Integer, default=0)
    total_residue_count = Column(Integer, default=0)
    hetero_groups = Column(JSON, default=list)
    chains = Column(JSON, default=list)

    uploaded_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    ligands = relationship("Ligand", back_populates="protein", cascade="all, delete-orphan")


class Ligand(Base):
    __tablename__ = "ligands"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    smiles = Column(String, nullable=False)
    canonical_smiles = Column(String, nullable=False)

    molecular_weight = Column(Float, nullable=False)
    logp = Column(Float, nullable=False)
    tpsa = Column(Float, nullable=False)
    h_bond_donors = Column(Integer, nullable=False)
    h_bond_acceptors = Column(Integer, nullable=False)
    rotatable_bonds = Column(Integer, nullable=False)
    aromatic_rings = Column(Integer, nullable=False)
    heavy_atom_count = Column(Integer, nullable=False)
    lipinski_violations = Column(Integer, nullable=False)
    lipinski_pass = Column(Boolean, nullable=False)
    drug_likeness_score = Column(Integer, nullable=False)

    protein_id = Column(Integer, ForeignKey("proteins.id"), nullable=True)
    protein = relationship("Protein", back_populates="ligands")

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
