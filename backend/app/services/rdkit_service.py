"""
Molecular analysis service.

Uses RDKit to compute real physicochemical descriptors from a SMILES string.
No mocked numbers here -- these are the same descriptor functions used in
real cheminformatics pipelines (Lipinski's Rule of Five, TPSA, crippen LogP).
"""

from rdkit import Chem
from rdkit.Chem import Descriptors, Lipinski, Crippen, rdMolDescriptors
from rdkit.Chem.Draw import rdMolDraw2D


class InvalidSmilesError(Exception):
    pass


def analyze_smiles(smiles: str) -> dict:
    """
    Parse a SMILES string and compute drug-likeness descriptors.

    Raises InvalidSmilesError if RDKit cannot parse the input.
    """
    mol = Chem.MolFromSmiles(smiles)
    if mol is None:
        raise InvalidSmilesError(f"Could not parse SMILES: '{smiles}'")

    mw = Descriptors.MolWt(mol)
    logp = Crippen.MolLogP(mol)
    tpsa = rdMolDescriptors.CalcTPSA(mol)
    hbd = Lipinski.NumHDonors(mol)
    hba = Lipinski.NumHAcceptors(mol)
    rotatable_bonds = Lipinski.NumRotatableBonds(mol)
    aromatic_rings = rdMolDescriptors.CalcNumAromaticRings(mol)
    heavy_atoms = mol.GetNumHeavyAtoms()

    # Lipinski's Rule of Five
    violations = 0
    if mw > 500:
        violations += 1
    if logp > 5:
        violations += 1
    if hbd > 5:
        violations += 1
    if hba > 10:
        violations += 1

    # A simple, transparent drug-likeness heuristic (0-100).
    # This is NOT a trained ML model -- it's a rule-based score so you can see
    # exactly why a molecule scores the way it does. We can swap in a trained
    # QSAR/ADMET model in a later phase.
    score = 100
    score -= violations * 15
    if tpsa > 140:
        score -= 10
    if rotatable_bonds > 10:
        score -= 10
    score = max(0, min(100, score))

    return {
        "smiles": smiles,
        "canonical_smiles": Chem.MolToSmiles(mol),
        "molecular_weight": round(mw, 2),
        "logp": round(logp, 2),
        "tpsa": round(tpsa, 2),
        "h_bond_donors": hbd,
        "h_bond_acceptors": hba,
        "rotatable_bonds": rotatable_bonds,
        "aromatic_rings": aromatic_rings,
        "heavy_atom_count": heavy_atoms,
        "lipinski_violations": violations,
        "lipinski_pass": violations <= 1,
        "drug_likeness_score": score,
    }


def smiles_to_svg(smiles: str, width: int = 300, height: int = 250) -> str:
    """Render a 2D structure of the molecule as an SVG string."""
    mol = Chem.MolFromSmiles(smiles)
    if mol is None:
        raise InvalidSmilesError(f"Could not parse SMILES: '{smiles}'")

    drawer = rdMolDraw2D.MolDraw2DSVG(width, height)
    drawer.DrawMolecule(mol)
    drawer.FinishDrawing()
    return drawer.GetDrawingText()
