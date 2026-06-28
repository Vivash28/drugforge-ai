"""
PDB structure parsing.

Uses Biopython -- the standard library for structural bioinformatics -- to
validate uploaded files and extract real metadata: chains, residue/atom
counts, and any bound ligands/cofactors (hetero groups) present in the file.
"""

import warnings

from Bio import BiopythonWarning
from Bio.PDB import PDBParser


class InvalidPDBError(Exception):
    pass


def parse_pdb_metadata(file_path: str) -> dict:
    """
    Parse a PDB file and return structural metadata.

    Raises InvalidPDBError if the file has no usable atomic data.
    """
    warnings.simplefilter("ignore", BiopythonWarning)
    parser = PDBParser(QUIET=True)

    try:
        structure = parser.get_structure("uploaded_structure", file_path)
    except Exception as e:
        raise InvalidPDBError(f"Could not parse this as a PDB file: {e}")

    models = list(structure)
    if not models:
        raise InvalidPDBError("No structural models found in this file.")

    model = models[0]
    chains_info = []
    total_atoms = 0
    total_residues = 0
    hetero_residues: set[str] = set()

    for chain in model:
        chain_atom_count = 0
        chain_residue_count = 0
        for residue in chain:
            het_flag, _seq_id, _icode = residue.id
            n_atoms = len(residue)
            chain_atom_count += n_atoms
            total_atoms += n_atoms

            if het_flag == " ":
                chain_residue_count += 1
                total_residues += 1
            elif residue.get_resname() != "HOH":
                hetero_residues.add(residue.get_resname())

        chains_info.append(
            {
                "chain_id": chain.id,
                "residue_count": chain_residue_count,
                "atom_count": chain_atom_count,
            }
        )

    if total_atoms == 0:
        raise InvalidPDBError("No atoms found -- this doesn't look like a valid PDB file.")

    title = _extract_title(file_path)

    return {
        "title": title,
        "chain_count": len(chains_info),
        "chains": chains_info,
        "total_atom_count": total_atoms,
        "total_residue_count": total_residues,
        "hetero_groups": sorted(hetero_residues),
    }


def _extract_title(file_path: str) -> str | None:
    """Pull the TITLE header lines out of a PDB file, if present."""
    title_parts = []
    try:
        with open(file_path, errors="ignore") as f:
            for line in f:
                if line.startswith("TITLE"):
                    title_parts.append(line[10:].strip())
                elif line.startswith("ATOM") or line.startswith("HETATM"):
                    break
    except OSError:
        return None

    if not title_parts:
        return None
    return " ".join(title_parts).strip()
