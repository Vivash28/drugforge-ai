"""
ORM models.

Protein         – uploaded PDB structure.
Ligand          – saved candidate molecule with RDKit descriptors.
DockingExperiment – one docking run: a ligand docked against a protein,
                    storing the full scoring breakdown and composite DrugScore.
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
    experiments = relationship("DockingExperiment", back_populates="protein", cascade="all, delete-orphan")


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

    experiments = relationship("DockingExperiment", back_populates="ligand", cascade="all, delete-orphan")


class DockingExperiment(Base):
    """
    Stores the full result of one docking + ranking run.
    A protein can have many experiments (batch docking multiple ligands).
    """
    __tablename__ = "docking_experiments"

    id = Column(Integer, primary_key=True, index=True)

    protein_id = Column(Integer, ForeignKey("proteins.id"), nullable=False)
    ligand_id = Column(Integer, ForeignKey("ligands.id"), nullable=True)  # null = ad-hoc SMILES

    ligand_name = Column(String, nullable=False)
    smiles = Column(String, nullable=False)

    # Docking component
    dock_score = Column(Float, nullable=False)
    mmff_energy = Column(Float, nullable=True)
    buried_sasa_pct = Column(Float, nullable=False)
    conformer_generated = Column(Boolean, nullable=False)
    confidence = Column(String, nullable=False)
    pose_comment = Column(String, nullable=False)

    # Ranking components
    toxicity_score = Column(Float, nullable=False)
    bioavailability_score = Column(Float, nullable=False)
    drug_likeness_score = Column(Float, nullable=False)
    drug_score = Column(Float, nullable=False)      # composite 0-100
    rank_label = Column(String, nullable=False)
    toxicity_flags = Column(JSON, default=list)
    bioavailability_flags = Column(JSON, default=list)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    protein = relationship("Protein", back_populates="experiments")
    ligand = relationship("Ligand", back_populates="experiments")

