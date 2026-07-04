"use client";

import { useCallback, useEffect, useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type Protein = { id: number; name: string; title: string | null; chain_count: number; total_residue_count: number };
type LibraryLigand = { id: number; name: string; smiles: string; canonical_smiles: string; drug_likeness_score: number };

type Experiment = {
  id: number;
  protein_id: number;
  ligand_id: number | null;
  ligand_name: string;
  smiles: string;
  dock_score: number;
  mmff_energy: number | null;
  buried_sasa_pct: number;
  conformer_generated: boolean;
  confidence: string;
  pose_comment: string;
  toxicity_score: number;
  bioavailability_score: number;
  drug_likeness_score: number;
  drug_score: number;
  rank_label: string;
  toxicity_flags: string[];
  bioavailability_flags: string[];
  created_at: string;
};

const CONFIDENCE_COLOR: Record<string, string> = {
  high: "text-signal border-signal/40 bg-signal/10",
  medium: "text-warn border-warn/40 bg-warn/10",
  low: "text-danger border-danger/40 bg-danger/10",
};

const RANK_COLOR: Record<string, string> = {
  Excellent: "text-signal",
  Good: "text-blue-400",
  Marginal: "text-warn",
  Poor: "text-danger",
};

function ScoreBar({ label, value, color = "bg-signal" }: { label: string; value: number; color?: string }) {
  return (
    <div>
      <div className="mb-1 flex justify-between font-mono text-[11px]">
        <span className="text-muted">{label}</span>
        <span className="text-text">{value}</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-surface2">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function ExperimentCard({ exp, onDelete }: { exp: Experiment; onDelete: (id: number) => void }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="rounded-lg border border-line bg-surface">
      <div
        className="flex cursor-pointer items-center gap-4 px-5 py-4"
        onClick={() => setExpanded((v) => !v)}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-text truncate">{exp.ligand_name}</span>
            <span
              className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] ${CONFIDENCE_COLOR[exp.confidence] ?? ""}`}
            >
              {exp.confidence}
            </span>
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-muted truncate">{exp.smiles}</div>
        </div>

        <div className="hidden sm:flex gap-6 text-right shrink-0">
          <div>
            <div className="font-mono text-xs text-muted">Dock</div>
            <div className="font-mono text-sm font-semibold text-text">{exp.dock_score}</div>
          </div>
          <div>
            <div className="font-mono text-xs text-muted">DrugScore</div>
            <div className={`font-mono text-lg font-bold ${RANK_COLOR[exp.rank_label]}`}>{exp.drug_score}</div>
          </div>
          <div>
            <div className="font-mono text-xs text-muted">Rank</div>
            <div className={`font-mono text-sm font-semibold ${RANK_COLOR[exp.rank_label]}`}>{exp.rank_label}</div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-muted text-sm">{expanded ? "▲" : "▼"}</span>
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(exp.id); }}
            className="text-muted hover:text-danger text-sm"
            aria-label="Delete"
          >✕</button>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-line px-5 pb-5 pt-4">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className="space-y-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted">Score Breakdown</p>
              <ScoreBar label="Dock score" value={exp.dock_score} color="bg-blue-500" />
              <ScoreBar label="Toxicity safety" value={exp.toxicity_score} color={exp.toxicity_score >= 80 ? "bg-signal" : exp.toxicity_score >= 60 ? "bg-warn" : "bg-danger"} />
              <ScoreBar label="Bioavailability" value={exp.bioavailability_score} color="bg-signal" />
              <ScoreBar label="Drug-likeness" value={exp.drug_likeness_score} color="bg-signal" />
              <div className="pt-1 border-t border-line">
                <ScoreBar label="DrugScore (composite)" value={exp.drug_score} color={RANK_COLOR[exp.rank_label]?.replace("text-", "bg-")} />
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-muted mb-2">Pose Analysis</p>
                <p className="text-sm text-text">{exp.pose_comment}</p>
                <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-xs">
                  <div className="rounded bg-surface2 p-2">
                    <div className="text-muted">MMFF energy</div>
                    <div className="text-text">{exp.mmff_energy != null ? `${exp.mmff_energy} kcal/mol` : "N/A"}</div>
                  </div>
                  <div className="rounded bg-surface2 p-2">
                    <div className="text-muted">Buried SASA</div>
                    <div className="text-text">{exp.buried_sasa_pct}%</div>
                  </div>
                </div>
              </div>

              {exp.toxicity_flags.length > 0 && (
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-danger mb-1">Toxicity alerts</p>
                  <ul className="space-y-1">
                    {exp.toxicity_flags.map((f) => (
                      <li key={f} className="flex items-start gap-1.5 text-xs text-danger">
                        <span className="mt-0.5 shrink-0">⚠</span>{f}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {exp.bioavailability_flags.length > 0 && (
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-warn mb-1">Bioavailability concerns</p>
                  <ul className="space-y-1">
                    {exp.bioavailability_flags.map((f) => (
                      <li key={f} className="flex items-start gap-1.5 text-xs text-warn">
                        <span className="mt-0.5 shrink-0">▲</span>{f}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {exp.toxicity_flags.length === 0 && exp.bioavailability_flags.length === 0 && (
                <p className="text-xs text-signal">✓ No toxicity or bioavailability flags raised.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DockingWorkspacePage() {
  const [proteins, setProteins] = useState<Protein[]>([]);
  const [libraryLigands, setLibraryLigands] = useState<LibraryLigand[]>([]);
  const [experiments, setExperiments] = useState<Experiment[]>([]);

  const [selectedProteinId, setSelectedProteinId] = useState<string>("");
  const [mode, setMode] = useState<"single" | "batch">("single");

  // Single mode
  const [singleSmiles, setSingleSmiles] = useState("");
  const [singleName, setSingleName] = useState("");
  const [singleLigandId, setSingleLigandId] = useState<string>("");

  // Batch mode
  const [batchSelected, setBatchSelected] = useState<Set<number>>(new Set());

  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadExperiments = useCallback(async (proteinId: string) => {
    if (!proteinId) return;
    const res = await fetch(`${API_URL}/api/v1/docking?protein_id=${proteinId}`);
    if (res.ok) setExperiments(await res.json());
  }, []);

  useEffect(() => {
    fetch(`${API_URL}/api/v1/proteins`).then(r => r.json()).then(setProteins).catch(() => {});
    fetch(`${API_URL}/api/v1/ligands`).then(r => r.json()).then(setLibraryLigands).catch(() => {});
  }, []);

  useEffect(() => {
    setExperiments([]);
    setBatchSelected(new Set());
    loadExperiments(selectedProteinId);
  }, [selectedProteinId, loadExperiments]);

  // When picking a library ligand in single mode, auto-fill SMILES + name
  useEffect(() => {
    if (!singleLigandId) return;
    const lig = libraryLigands.find(l => l.id === Number(singleLigandId));
    if (lig) { setSingleSmiles(lig.canonical_smiles); setSingleName(lig.name); }
  }, [singleLigandId, libraryLigands]);

  async function runSingle() {
    if (!selectedProteinId || !singleSmiles.trim() || !singleName.trim()) return;
    setRunning(true); setError(null);
    try {
      const res = await fetch(`${API_URL}/api/v1/docking`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          protein_id: Number(selectedProteinId),
          smiles: singleSmiles.trim(),
          ligand_name: singleName.trim(),
          ligand_id: singleLigandId ? Number(singleLigandId) : null,
        }),
      });
      if (!res.ok) { const b = await res.json(); throw new Error(b.detail); }
      setSingleSmiles(""); setSingleName(""); setSingleLigandId("");
      await loadExperiments(selectedProteinId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Docking failed.");
    } finally { setRunning(false); }
  }

  async function runBatch() {
    if (!selectedProteinId || batchSelected.size === 0) return;
    setRunning(true); setError(null);
    try {
      const res = await fetch(`${API_URL}/api/v1/docking/batch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          protein_id: Number(selectedProteinId),
          ligand_ids: Array.from(batchSelected),
        }),
      });
      if (!res.ok) { const b = await res.json(); throw new Error(b.detail); }
      setBatchSelected(new Set());
      await loadExperiments(selectedProteinId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Batch docking failed.");
    } finally { setRunning(false); }
  }

  async function deleteExperiment(id: number) {
    setExperiments(prev => prev.filter(e => e.id !== id));
    await fetch(`${API_URL}/api/v1/docking/${id}`, { method: "DELETE" });
  }

  const toggleBatch = (id: number) => {
    setBatchSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  return (
    <div className="p-10">
      <div className="mb-1 font-mono text-xs uppercase tracking-wider text-signal">Module 05</div>
      <h1 className="font-display text-3xl font-semibold text-text">Docking Workspace</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Dock candidates against a target protein. Results are ranked by the composite
        DrugScore = 0.4 × Dock + 0.2 × Toxicity + 0.2 × Bioavailability + 0.2 × Drug-likeness.
      </p>

      {error && (
        <div className="mt-4 rounded-md border border-danger/40 bg-danger/10 p-3 text-sm text-danger">{error}</div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[380px_1fr]">
        {/* Control panel */}
        <div className="space-y-4">
          {/* Target protein selector */}
          <div className="rounded-lg border border-line bg-surface p-5">
            <label className="mb-2 block font-mono text-[10px] uppercase tracking-wider text-muted">
              Target protein
            </label>
            <select
              value={selectedProteinId}
              onChange={e => setSelectedProteinId(e.target.value)}
              className="w-full rounded-md border border-line bg-surface2 px-3 py-2 text-sm text-text focus:border-signal focus:outline-none"
            >
              <option value="">— Select a protein —</option>
              {proteins.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.chain_count} chains, {p.total_residue_count} res)
                </option>
              ))}
            </select>
            {proteins.length === 0 && (
              <p className="mt-2 text-[11px] text-muted">
                No proteins uploaded yet — go to Protein Explorer first.
              </p>
            )}
          </div>

          {/* Mode switcher */}
          <div className="flex gap-2">
            {(["single", "batch"] as const).map(m => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`flex-1 rounded-md border py-2 text-sm capitalize transition-colors ${
                  mode === m ? "border-signal text-signal" : "border-line text-muted hover:text-text"
                }`}
              >
                {m === "single" ? "Single candidate" : "Batch screen"}
              </button>
            ))}
          </div>

          {/* Single mode panel */}
          {mode === "single" && (
            <div className="rounded-lg border border-line bg-surface p-5 space-y-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted">Candidate</p>

              <div>
                <label className="mb-1 block text-xs text-muted">Pick from library (optional)</label>
                <select
                  value={singleLigandId}
                  onChange={e => setSingleLigandId(e.target.value)}
                  className="w-full rounded-md border border-line bg-surface2 px-3 py-2 text-sm text-text focus:border-signal focus:outline-none"
                >
                  <option value="">— or enter SMILES below —</option>
                  {libraryLigands.map(l => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs text-muted">SMILES</label>
                <input
                  value={singleSmiles}
                  onChange={e => { setSingleSmiles(e.target.value); setSingleLigandId(""); }}
                  placeholder="CC(=O)OC1=CC=CC=C1C(=O)O"
                  className="w-full rounded-md border border-line bg-surface2 px-3 py-2 font-mono text-xs text-text placeholder:text-muted/50 focus:border-signal focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-muted">Name</label>
                <input
                  value={singleName}
                  onChange={e => setSingleName(e.target.value)}
                  placeholder="Candidate name"
                  className="w-full rounded-md border border-line bg-surface2 px-3 py-2 text-sm text-text placeholder:text-muted/50 focus:border-signal focus:outline-none"
                />
              </div>

              <button
                onClick={runSingle}
                disabled={running || !selectedProteinId || !singleSmiles.trim() || !singleName.trim()}
                className="w-full rounded-md bg-signal py-2.5 text-sm font-medium text-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
              >
                {running ? "Running docking…" : "Run docking"}
              </button>
            </div>
          )}

          {/* Batch mode panel */}
          {mode === "batch" && (
            <div className="rounded-lg border border-line bg-surface p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[10px] uppercase tracking-wider text-muted">Library candidates</p>
                <span className="font-mono text-xs text-signal">{batchSelected.size} selected</span>
              </div>

              {libraryLigands.length === 0 ? (
                <p className="text-xs text-muted">Save candidates in Molecule Analyzer first.</p>
              ) : (
                <div className="max-h-64 overflow-y-auto space-y-1">
                  {libraryLigands.map(l => (
                    <label
                      key={l.id}
                      className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 hover:bg-surface2"
                    >
                      <input
                        type="checkbox"
                        checked={batchSelected.has(l.id)}
                        onChange={() => toggleBatch(l.id)}
                        className="accent-signal"
                      />
                      <span className="flex-1 text-sm text-text">{l.name}</span>
                      <span className="font-mono text-xs text-muted">{l.drug_likeness_score}</span>
                    </label>
                  ))}
                </div>
              )}

              <button
                onClick={runBatch}
                disabled={running || !selectedProteinId || batchSelected.size === 0}
                className="w-full rounded-md bg-signal py-2.5 text-sm font-medium text-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
              >
                {running ? `Screening ${batchSelected.size} candidates…` : `Screen ${batchSelected.size} candidate${batchSelected.size === 1 ? "" : "s"}`}
              </button>
            </div>
          )}
        </div>

        {/* Results panel */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
              Results — ranked by DrugScore
            </span>
            <span className="font-mono text-xs text-muted">{experiments.length} experiment{experiments.length === 1 ? "" : "s"}</span>
          </div>

          {!selectedProteinId && (
            <div className="flex h-40 items-center justify-center rounded-lg border border-line bg-surface text-sm text-muted">
              Select a target protein to see docking results.
            </div>
          )}

          {selectedProteinId && experiments.length === 0 && !running && (
            <div className="flex h-40 items-center justify-center rounded-lg border border-line bg-surface text-sm text-muted">
              No experiments yet for this target. Run a docking job above.
            </div>
          )}

          {running && (
            <div className="flex h-40 items-center justify-center rounded-lg border border-line bg-surface">
              <div className="text-center">
                <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-line border-t-signal" />
                <p className="text-sm text-muted">Computing 3D conformer + scoring…</p>
              </div>
            </div>
          )}

          <div className="space-y-3">
            {experiments.map((exp, idx) => (
              <div key={exp.id} className="flex gap-3">
                <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold mt-4 ${
                  idx === 0 ? "bg-signal text-ink" : idx === 1 ? "bg-surface2 text-text" : "bg-surface2 text-muted"
                }`}>
                  {idx + 1}
                </div>
                <div className="flex-1">
                  <ExperimentCard exp={exp} onDelete={deleteExperiment} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
