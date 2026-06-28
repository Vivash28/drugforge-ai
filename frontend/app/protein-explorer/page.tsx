"use client";

import { useCallback, useEffect, useState } from "react";
import ProteinViewer from "@/components/ProteinViewer";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type ChainInfo = { chain_id: string; residue_count: number; atom_count: number };

type ProteinRecord = {
  id: number;
  name: string;
  original_filename: string;
  title: string | null;
  chain_count: number;
  total_atom_count: number;
  total_residue_count: number;
  hetero_groups: string[];
  chains: ChainInfo[];
  uploaded_at: string;
};

export default function ProteinExplorerPage() {
  const [proteins, setProteins] = useState<ProteinRecord[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [pdbText, setPdbText] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const loadProteins = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/v1/proteins`);
      if (!res.ok) throw new Error("Could not load structures.");
      const data: ProteinRecord[] = await res.json();
      setProteins(data);
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reach backend.");
      return [];
    }
  }, []);

  useEffect(() => {
    loadProteins();
  }, [loadProteins]);

  async function selectProtein(id: number) {
    setSelectedId(id);
    setPdbText(null);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/api/v1/proteins/${id}/file`);
      if (!res.ok) throw new Error("Could not load structure file.");
      setPdbText(await res.text());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load structure.");
    }
  }

  async function uploadFile(file: File) {
    if (!/\.(pdb|ent)$/i.test(file.name)) {
      setError("Only .pdb or .ent files are supported.");
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("name", file.name.replace(/\.(pdb|ent)$/i, ""));

      const res = await fetch(`${API_URL}/api/v1/proteins/upload`, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.detail || "Upload failed.");
      }

      const created: ProteinRecord = await res.json();
      await loadProteins();
      selectProtein(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function deleteProtein(id: number, e: React.MouseEvent) {
    e.stopPropagation();
    await fetch(`${API_URL}/api/v1/proteins/${id}`, { method: "DELETE" });
    if (selectedId === id) {
      setSelectedId(null);
      setPdbText(null);
    }
    loadProteins();
  }

  const selected = proteins.find((p) => p.id === selectedId) ?? null;

  return (
    <div className="flex h-screen flex-col overflow-hidden p-10">
      <div className="mb-1 font-mono text-xs uppercase tracking-wider text-signal">Module 03</div>
      <h1 className="font-display text-3xl font-semibold text-text">Protein Explorer</h1>
      <p className="mt-2 max-w-xl text-sm text-muted">
        Upload a PDB structure to inspect its chains, bound ligands, and 3D fold.
      </p>

      {error && (
        <div className="mt-4 rounded-md border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
          {error}
        </div>
      )}

      <div className="mt-6 grid flex-1 grid-cols-1 gap-6 overflow-hidden lg:grid-cols-[320px_1fr]">
        {/* Left: upload + list */}
        <div className="flex flex-col gap-4 overflow-y-auto pr-1">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const file = e.dataTransfer.files?.[0];
              if (file) uploadFile(file);
            }}
            className={`rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
              dragOver ? "border-signal bg-surface2" : "border-line bg-surface"
            }`}
          >
            <p className="text-sm text-muted">
              Drag a <span className="font-mono text-text">.pdb</span> file here, or
            </p>
            <label className="mt-2 inline-block cursor-pointer rounded-md bg-signal px-3 py-1.5 text-xs font-medium text-ink hover:opacity-90">
              {uploading ? "Uploading…" : "Browse files"}
              <input
                type="file"
                accept=".pdb,.ent"
                className="hidden"
                disabled={uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) uploadFile(file);
                  e.target.value = "";
                }}
              />
            </label>
            <p className="mt-2 font-mono text-[10px] text-muted/60">
              No file handy? Download one from rcsb.org — try 1AKE or 4HHB.
            </p>
          </div>

          <div className="space-y-2">
            {proteins.length === 0 && (
              <div className="rounded-lg border border-line bg-surface p-4 text-center text-xs text-muted">
                No structures uploaded yet.
              </div>
            )}
            {proteins.map((p) => (
              <button
                key={p.id}
                onClick={() => selectProtein(p.id)}
                className={`group w-full rounded-lg border p-4 text-left transition-colors ${
                  selectedId === p.id
                    ? "border-signal bg-surface2"
                    : "border-line bg-surface hover:bg-surface2"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-medium text-text">{p.name}</div>
                  <span
                    role="button"
                    onClick={(e) => deleteProtein(p.id, e)}
                    className="text-muted opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
                    aria-label="Delete structure"
                  >
                    ✕
                  </span>
                </div>
                {p.title && <div className="mt-1 line-clamp-2 text-xs text-muted">{p.title}</div>}
                <div className="mt-2 flex gap-3 font-mono text-[11px] text-muted">
                  <span>
                    {p.chain_count} chain{p.chain_count === 1 ? "" : "s"}
                  </span>
                  <span>{p.total_residue_count} res</span>
                  {p.hetero_groups.length > 0 && (
                    <span className="text-warn">
                      {p.hetero_groups.length} ligand{p.hetero_groups.length === 1 ? "" : "s"}
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right: 3D viewer + metadata */}
        <div className="flex flex-col gap-4 overflow-hidden">
          <ProteinViewer pdbText={pdbText} />
          {selected && (
            <div className="rounded-lg border border-line bg-surface p-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat label="Chains" value={selected.chain_count} />
                <Stat label="Residues" value={selected.total_residue_count} />
                <Stat label="Atoms" value={selected.total_atom_count} />
                <Stat label="Ligands" value={selected.hetero_groups.length} />
              </div>
              {selected.hetero_groups.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line pt-3">
                  {selected.hetero_groups.map((g) => (
                    <span
                      key={g}
                      className="rounded border border-warn/40 bg-warn/10 px-2 py-0.5 font-mono text-[11px] text-warn"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="font-mono text-xl font-semibold text-text">{value}</div>
      <div className="font-mono text-[10px] uppercase tracking-wider text-muted">{label}</div>
    </div>
  );
}
