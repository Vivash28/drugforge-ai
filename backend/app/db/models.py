"""
ORM model for an uploaded protein structure.

We store the metadata (chains, residue/atom counts, ligands present) in the
database, and the raw PDB file itself on disk under backend/storage/proteins/.
Keeping large structure files out of the database is the standard pattern --
it keeps the DB fast and makes it trivial to later point `storage_path` at
S3 instead of local disk without changing this model.
"""

from datetime import datetime, timezone

from sqlalchemy import Column, Integer, String, DateTime, JSON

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
