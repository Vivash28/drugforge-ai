"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type ProteinOption = { id: number; name: string };

type LigandRecord = {
  id: number;
  name: string;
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
  protein_id: number | null;
  created_at: string;
};

export default function MoleculeLibraryPage() {
  const [ligands, setLigands] = useState<LigandRecord[]>([]);
  const [proteins, setProteins] = useState<ProteinOption[]>([]);
  const [filterProteinId, setFilterProteinId] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ligandsRes, proteinsRes] = await Promise.all([
        fetch(`${API_URL}/api/v1/ligands`),
        fetch(`${API_URL}/api/v1/proteins`),
      ]);
      if (!ligandsRes.ok) throw new Error("Could not load the molecule library.");
      setLigands(await ligandsRes.json());
      setProteins(proteinsRes.ok ? await proteinsRes.json() : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reach backend.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const proteinNameById = useMemo(() => {
    const map = new Map<number, string>();
    proteins.forEach((p) => map.set(p.id, p.name));
    return map;
  }, [proteins]);

  const filtered = useMemo(() => {
    if (filterProteinId === "all") return ligands;
    if (filterProteinId === "unassigned") return ligands.filter((l) => l.protein_id === null);
    return ligands.filter((l) => l.protein_id === Number(filterProteinId));
  }, [ligands, filterProteinId]);

  async function deleteLigand(id: number) {
    setLigands((prev) => prev.filter((l) => l.id !== id)); // optimistic
    try {
      await fetch(`${API_URL}/api/v1/ligands/${id}`, { method: "DELETE" });
    } catch {
      load(); // re-sync on failure
    }
  }

  return (
    <div className="p-10">
      <div className="mb-1 font-mono text-xs uppercase tracking-wider text-signal">Module 04</div>
      <h1 className="font-display text-3xl font-semibold text-text">Molecule Library</h1>
      <p className="mt-2 max-w-xl text-sm text-muted">
        Every candidate you've saved from the Molecule Analyzer, optionally grouped by target
        protein.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <span className="font-mono text-xs uppercase tracking-wider text-muted">
          Filter by target
        </span>
        <select
          value={filterProteinId}
          onChange={(e) => setFilterProteinId(e.target.value)}
          className="rounded-md border border-line bg-surface2 px-3 py-1.5 text-sm text-text focus:border-signal focus:outline-none"
        >
          <option value="all">All ({ligands.length})</option>
          <option value="unassigned">
            Unassigned ({ligands.filter((l) => l.protein_id === null).length})
          </option>
          {proteins.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({ligands.filter((l) => l.protein_id === p.id).length})
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="mt-4 rounded-md border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
          {error}
        </div>
      )}

      <div className="mt-6 overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line text-[11px] uppercase tracking-wider text-muted">
              <th className="px-4 py-3 font-mono">Name</th>
              <th className="px-4 py-3 font-mono">Target</th>
              <th className="px-4 py-3 font-mono">MW</th>
              <th className="px-4 py-3 font-mono">LogP</th>
              <th className="px-4 py-3 font-mono">TPSA</th>
              <th className="px-4 py-3 font-mono">HBD/HBA</th>
              <th className="px-4 py-3 font-mono">Lipinski</th>
              <th className="px-4 py-3 font-mono">Score</th>
              <th className="px-4 py-3 font-mono"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loading && (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-sm text-muted">
                  Loading library…
                </td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-sm text-muted">
                  No candidates here yet. Save one from the Molecule Analyzer.
                </td>
              </tr>
            )}
            {!loading &&
              filtered.map((l) => (
                <tr key={l.id} className="group hover:bg-surface2">
                  <td className="px-4 py-3 font-medium text-text">{l.name}</td>
                  <td className="px-4 py-3 text-muted">
                    {l.protein_id !== null ? (
                      proteinNameById.get(l.protein_id) ?? `#${l.protein_id}`
                    ) : (
                      <span className="text-muted/50">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-text">{l.molecular_weight}</td>
                  <td className="px-4 py-3 font-mono text-text">{l.logp}</td>
                  <td className="px-4 py-3 font-mono text-text">{l.tpsa}</td>
                  <td className="px-4 py-3 font-mono text-text">
                    {l.h_bond_donors}/{l.h_bond_acceptors}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`font-mono text-xs ${
                        l.lipinski_pass ? "text-signal" : "text-warn"
                      }`}
                    >
                      {l.lipinski_violations === 0 ? "Pass" : `${l.lipinski_violations} violation${l.lipinski_violations === 1 ? "" : "s"}`}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-text">
                    {l.drug_likeness_score}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => deleteLigand(l.id)}
                      className="text-muted opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
                      aria-label="Delete candidate"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
