"""
Candidate Ranking Engine.

Implements the composite DrugScore formula from the original spec:

    DrugScore = 0.4 × DockingScore
              + 0.2 × ToxicityScore
              + 0.2 × BioavailabilityScore
              + 0.2 × DrugLikenessScore

All component scores are normalised 0-100 before combining.

ToxicityScore:
    Rule-based ADMET toxicity estimate from the literature:
    - Ames mutagenicity: presence of structural alerts (nitro groups, halogens)
    - hERG liability: basic nitrogen + logP + MW (the "cardiotox triangle")
    - Hepatotoxicity: reactive metabolite alerts
    Score = 100 - sum of weighted penalties. Higher = safer.

BioavailabilityScore:
    Adapts the Egan and Veber rules plus oral bioavailability predictors:
    - Lipinski Rule of Five compliance
    - TPSA ≤ 140 Å² (Veber rule)
    - Rotatable bonds ≤ 10 (Veber rule)
    - LogP in the optimal window (-1 to 4.5 for oral absorption)
    Score = 100 - weighted penalty sum. Higher = more bioavailable.

This is intentionally transparent so researchers can audit and override the
weights -- a common requirement in medicinal chemistry review.
"""

from dataclasses import dataclass
from rdkit import Chem
from rdkit.Chem import Crippen, Descriptors, rdMolDescriptors


@dataclass
class RankingResult:
    dock_score: float
    toxicity_score: float
    bioavailability_score: float
    drug_likeness_score: float
    drug_score: float              # composite 0-100
    rank_label: str                # "Excellent" | "Good" | "Marginal" | "Poor"
    toxicity_flags: list[str]
    bioavailability_flags: list[str]


def _toxicity_score(mol) -> tuple[float, list[str]]:
    """
    Compute a simple, auditable toxicity score (100 = safest).
    Returns (score, list_of_flags).
    """
    flags = []
    penalty = 0

    smiles = Chem.MolToSmiles(mol)
    logp = Crippen.MolLogP(mol)
    mw = Descriptors.MolWt(mol)
    hba = rdMolDescriptors.CalcNumHBA(mol)
    n_arom = rdMolDescriptors.CalcNumAromaticRings(mol)
    n_rot = rdMolDescriptors.CalcNumRotatableBonds(mol)

    # Nitro groups → potential mutagenicity
    nitro = mol.HasSubstructMatch(Chem.MolFromSmarts("[N+](=O)[O-]"))
    if nitro:
        flags.append("Nitro group (Ames mutagenicity alert)")
        penalty += 25

    # Aromatic amines → mutagenicity/carcinogenicity
    ar_amine = mol.HasSubstructMatch(Chem.MolFromSmarts("c-[NH2]"))
    if ar_amine:
        flags.append("Aromatic amine (mutagenicity alert)")
        penalty += 20

    # hERG liability: high logP + basic N + MW in range
    has_basic_n = mol.HasSubstructMatch(
        Chem.MolFromSmarts("[N;!$(N-C=O);!$(N-S=O);!$(N-P);H1,H2,H3]")
    )
    if logp > 3.5 and has_basic_n and 300 < mw < 700:
        flags.append("Possible hERG liability (basic N + logP + MW)")
        penalty += 15

    # Michael acceptors → reactive metabolite risk
    michael = mol.HasSubstructMatch(Chem.MolFromSmarts("C=C-C=O"))
    if michael:
        flags.append("Michael acceptor (reactive metabolite risk)")
        penalty += 15

    # Very high LogP → accumulation / toxicity
    if logp > 5.5:
        flags.append(f"High logP ({logp:.1f}) — accumulation risk")
        penalty += 10

    # PAINS-style alerts: highly fluorinated molecules
    n_fluorine = len(mol.GetSubstructMatches(Chem.MolFromSmarts("[F]")))
    if n_fluorine >= 3:
        flags.append(f"Polyfluorinated ({n_fluorine} F atoms)")
        penalty += 8

    score = max(0.0, min(100.0, 100.0 - penalty))
    return round(score, 1), flags


def _bioavailability_score(mol) -> tuple[float, list[str]]:
    """
    Oral bioavailability estimate (100 = most bioavailable).
    """
    flags = []
    penalty = 0

    logp = Crippen.MolLogP(mol)
    mw = Descriptors.MolWt(mol)
    hbd = rdMolDescriptors.CalcNumHBD(mol)
    hba = rdMolDescriptors.CalcNumHBA(mol)
    tpsa = rdMolDescriptors.CalcTPSA(mol)
    n_rot = rdMolDescriptors.CalcNumRotatableBonds(mol)

    # Lipinski Rule of Five
    if mw > 500:
        flags.append(f"MW {mw:.0f} > 500 (Lipinski)")
        penalty += 20
    if logp > 5:
        flags.append(f"logP {logp:.1f} > 5 (Lipinski)")
        penalty += 15
    if hbd > 5:
        flags.append(f"HBD {hbd} > 5 (Lipinski)")
        penalty += 15
    if hba > 10:
        flags.append(f"HBA {hba} > 10 (Lipinski)")
        penalty += 15

    # Veber rules for oral bioavailability
    if tpsa > 140:
        flags.append(f"TPSA {tpsa:.0f} > 140 Å² (Veber)")
        penalty += 20
    elif tpsa > 90:
        penalty += 5  # mild concern, not flagged

    if n_rot > 10:
        flags.append(f"Rotatable bonds {n_rot} > 10 (Veber)")
        penalty += 10

    # LogP window for optimal passive membrane permeability
    if logp < -1:
        flags.append(f"logP {logp:.1f} < -1 (poor membrane permeability)")
        penalty += 10
    elif logp > 4.5:
        penalty += 5  # sub-optimal but not a hard flag

    score = max(0.0, min(100.0, 100.0 - penalty))
    return round(score, 1), flags


def _rank_label(drug_score: float) -> str:
    if drug_score >= 70:
        return "Excellent"
    if drug_score >= 55:
        return "Good"
    if drug_score >= 40:
        return "Marginal"
    return "Poor"


def rank_candidate(smiles: str, dock_score: float) -> RankingResult:
    """
    Given a SMILES string and a docking score (0-100), compute all
    component scores and the composite DrugScore.
    """
    mol = Chem.MolFromSmiles(smiles)
    if mol is None:
        raise ValueError(f"Invalid SMILES: {smiles!r}")

    logp = Crippen.MolLogP(mol)
    mw = Descriptors.MolWt(mol)
    hbd = rdMolDescriptors.CalcNumHBD(mol)
    hba = rdMolDescriptors.CalcNumHBA(mol)
    tpsa = rdMolDescriptors.CalcTPSA(mol)
    n_rot = rdMolDescriptors.CalcNumRotatableBonds(mol)

    violations = sum([mw > 500, logp > 5, hbd > 5, hba > 10])
    dl_score = max(0.0, min(100.0, 100.0 - violations * 15))
    if tpsa > 140:
        dl_score = max(0.0, dl_score - 10)
    if n_rot > 10:
        dl_score = max(0.0, dl_score - 10)

    tox_score, tox_flags = _toxicity_score(mol)
    bio_score, bio_flags = _bioavailability_score(mol)

    drug_score = round(
        0.40 * dock_score
        + 0.20 * tox_score
        + 0.20 * bio_score
        + 0.20 * dl_score,
        1,
    )
    drug_score = max(0.0, min(100.0, drug_score))

    return RankingResult(
        dock_score=round(dock_score, 1),
        toxicity_score=tox_score,
        bioavailability_score=bio_score,
        drug_likeness_score=round(dl_score, 1),
        drug_score=drug_score,
        rank_label=_rank_label(drug_score),
        toxicity_flags=tox_flags,
        bioavailability_flags=bio_flags,
    )
