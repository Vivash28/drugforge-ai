"use client";

import { useEffect, useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const PRESETS = [
  { label: "Aspirin", smiles: "CC(=O)OC1=CC=CC=C1C(=O)O" },
  { label: "Caffeine", smiles: "CN1C=NC2=C1C(=O)N(C)C(=O)N2C" },
  { label: "Ibuprofen", smiles: "CC(C)CC1=CC=C(C=C1)C(C)C(=O)O" },
];

type Analysis = {
  smiles: string;
  canonical_smiles: string;
  molecular_weight: number;
  logp: number;
  tpsa: number;
  h_bond_donors: number;
  h_bond_acceptors: number;
  rotatable_bonds: number;
  aromatic_rings: number;
  heavy_atom_count: number;
  lipinski_violations: number;
  lipinski_pass: boolean;
  drug_likeness_score: number;
};

type ProteinOption = { id: number; name: string };

// [label, value, ideal max, display max, unit]
function buildTraces(a: Analysis): [string, number, number, number, string][] {
  return [
    ["Molecular weight", a.molecular_weight, 500, 700, "g/mol"],
    ["LogP", a.logp, 5, 7, ""],
    ["TPSA", a.tpsa, 140, 200, "Å²"],
    ["H-bond donors", a.h_bond_donors, 5, 10, ""],
    ["H-bond acceptors", a.h_bond_acceptors, 10, 15, ""],
    ["Rotatable bonds", a.rotatable_bonds, 10, 20, ""],
  ];
}

function TraceBar({
  label,
  value,
  idealMax,
  displayMax,
  unit,
}: {
  label: string;
  value: number;
  idealMax: number;
  displayMax: number;
  unit: string;
}) {
  const pct = Math.min(100, Math.max(0, (value / displayMax) * 100));
  const idealPct = Math.min(100, (idealMax / displayMax) * 100);
  const overLimit = value > idealMax;

  return (
    <div className="py-2.5">
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-xs text-muted">{label}</span>
        <span className={`font-mono text-sm ${overLimit ? "text-warn" : "text-text"}`}>
          {value}
          <span className="ml-1 text-[10px] text-muted">{unit}</span>
        </span>
      </div>
      <div className="relative h-1.5 w-full rounded-full bg-surface2">
        {/* ideal-range ceiling marker */}
        <div
          className="absolute top-0 h-full w-px bg-line"
          style={{ left: `${idealPct}%` }}
        />
        <div
          className={`h-full rounded-full ${overLimit ? "bg-warn" : "bg-signal"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function MoleculeAnalyzerPage() {
  const [smiles, setSmiles] = useState("");
  const [result, setResult] = useState<Analysis | null>(null);
  const [svg, setSvg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [proteins, setProteins] = useState<ProteinOption[]>([]);
  const [ligandName, setLigandName] = useState("");
  const [targetProteinId, setTargetProteinId] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${API_URL}/api/v1/proteins`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data: ProteinOption[]) => setProteins(data))
      .catch(() => setProteins([]));
  }, []);

  async function saveToLibrary() {
    if (!result) return;
    setSaving(true);
    setSaveMessage(null);
    try {
      const res = await fetch(`${API_URL}/api/v1/ligands`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          smiles: result.smiles,
          name: ligandName.trim() || "Untitled candidate",
          protein_id: targetProteinId ? Number(targetProteinId) : null,
        }),
      });
      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.detail || "Save failed.");
      }
      setSaveMessage("Saved to Molecule Library.");
      setLigandName("");
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function runAnalysis(targetSmiles: string) {
    setLoading(true);
    setError(null);
    setResult(null);
    setSvg(null);
    setSaveMessage(null);
    setLigandName("");
    try {
      const [analysisRes, imageRes] = await Promise.all([
        fetch(`${API_URL}/api/v1/ligands/analyze`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ smiles: targetSmiles }),
        }),
        fetch(`${API_URL}/api/v1/ligands/structure-image`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ smiles: targetSmiles }),
        }),
      ]);

      if (!analysisRes.ok) {
        const body = await analysisRes.json();
        throw new Error(body.detail || "Analysis failed.");
      }

      setResult(await analysisRes.json());
      setSvg(await imageRes.text());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not reach the backend. Is it running on " + API_URL + "?"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="p-10">
      <div className="mb-1 font-mono text-xs uppercase tracking-wider text-signal">
        Module 02
      </div>
      <h1 className="font-display text-3xl font-semibold text-text">Molecule Analyzer</h1>
      <p className="mt-2 max-w-xl text-sm text-muted">
        Enter a SMILES string to compute real physicochemical descriptors and a
        rule-based drug-likeness score, live, via RDKit.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Input panel */}
        <div className="rounded-lg border border-line bg-surface p-6">
          <label className="mb-2 block font-mono text-xs uppercase tracking-wider text-muted">
            SMILES input
          </label>
          <textarea
            value={smiles}
            onChange={(e) => setSmiles(e.target.value)}
            placeholder="CC(=O)OC1=CC=CC=C1C(=O)O"
            rows={3}
            className="w-full resize-none rounded-md border border-line bg-surface2 p-3 font-mono text-sm text-text placeholder:text-muted/50 focus:border-signal focus:outline-none"
          />

          <div className="mt-3 flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                onClick={() => {
                  setSmiles(p.smiles);
                  runAnalysis(p.smiles);
                }}
                className="rounded-md border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-signal hover:text-text"
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => smiles.trim() && runAnalysis(smiles.trim())}
            disabled={loading || !smiles.trim()}
            className="mt-5 w-full rounded-md bg-signal py-2.5 text-sm font-medium text-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
          >
            {loading ? "Analyzing…" : "Run analysis"}
          </button>

          {error && (
            <div className="mt-4 rounded-md border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
              {error}
            </div>
          )}

          {svg && (
            <div className="mt-5 rounded-md border border-line bg-white p-2">
              {/* eslint-disable-next-line react/no-danger */}
              <div dangerouslySetInnerHTML={{ __html: svg }} />
            </div>
          )}
        </div>

        {/* Results panel */}
        <div className="rounded-lg border border-line bg-surface p-6">
          <div className="mb-4 flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-wider text-muted">
              Descriptor readout
            </span>
            {result && (
              <span
                className={`font-mono text-xs ${
                  result.lipinski_pass ? "text-signal" : "text-warn"
                }`}
              >
                {result.lipinski_violations} Lipinski violation
                {result.lipinski_violations === 1 ? "" : "s"}
              </span>
            )}
          </div>

          {!result && !loading && (
            <div className="flex h-48 items-center justify-center text-center text-sm text-muted">
              Run an analysis to see descriptors here.
            </div>
          )}

          {loading && (
            <div className="flex h-48 items-center justify-center text-sm text-muted">
              Computing descriptors…
            </div>
          )}

          {result && (
            <>
              <div className="mb-5 flex items-end gap-3 border-b border-line pb-5">
                <span className="font-mono text-4xl font-semibold text-text">
                  {result.drug_likeness_score}
                </span>
                <span className="pb-1 text-xs text-muted">/ 100 drug-likeness score</span>
              </div>

              <div className="divide-y divide-line">
                {buildTraces(result).map(([label, value, idealMax, displayMax, unit]) => (
                  <TraceBar
                    key={label}
                    label={label}
                    value={value}
                    idealMax={idealMax}
                    displayMax={displayMax}
                    unit={unit}
                  />
                ))}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-5 font-mono text-xs text-muted">
                <div>
                  Aromatic rings: <span className="text-text">{result.aromatic_rings}</span>
                </div>
                <div>
                  Heavy atoms: <span className="text-text">{result.heavy_atom_count}</span>
                </div>
              </div>

              <div className="mt-5 border-t border-line pt-5">
                <span className="mb-2 block font-mono text-xs uppercase tracking-wider text-muted">
                  Save to library
                </span>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    value={ligandName}
                    onChange={(e) => setLigandName(e.target.value)}
                    placeholder="Candidate name"
                    className="flex-1 rounded-md border border-line bg-surface2 px-3 py-2 text-sm text-text placeholder:text-muted/50 focus:border-signal focus:outline-none"
                  />
                  <select
                    value={targetProteinId}
                    onChange={(e) => setTargetProteinId(e.target.value)}
                    className="rounded-md border border-line bg-surface2 px-3 py-2 text-sm text-text focus:border-signal focus:outline-none"
                  >
                    <option value="">No target (unassigned)</option>
                    {proteins.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={saveToLibrary}
                    disabled={saving}
                    className="rounded-md border border-signal px-4 py-2 text-sm font-medium text-signal transition-colors hover:bg-signal hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {saving ? "Saving…" : "Save"}
                  </button>
                </div>
                {saveMessage && (
                  <p
                    className={`mt-2 text-xs ${
                      saveMessage.startsWith("Saved") ? "text-signal" : "text-danger"
                    }`}
                  >
                    {saveMessage}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
