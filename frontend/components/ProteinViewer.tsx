"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";

declare global {
  interface Window {
    $3Dmol: any;
  }
}

type Style = "cartoon" | "stick" | "sphere" | "surface";

const STYLES: Style[] = ["cartoon", "stick", "sphere", "surface"];

export default function ProteinViewer({ pdbText }: { pdbText: string | null }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<any>(null);
  const [scriptReady, setScriptReady] = useState(false);
  const [style, setStyle] = useState<Style>("cartoon");
  const [showHetero, setShowHetero] = useState(true);
  const [spinning, setSpinning] = useState(false);

  // (Re)build the viewer whenever the structure, style, or ligand toggle changes.
  useEffect(() => {
    if (!scriptReady || !pdbText || !containerRef.current || !window.$3Dmol) return;

    const viewer = window.$3Dmol.createViewer(containerRef.current, {
      backgroundColor: "0x0b1220",
    });
    viewerRef.current = viewer;
    viewer.addModel(pdbText, "pdb");

    if (style === "cartoon" || style === "surface") {
      viewer.setStyle({ hetflag: false }, { cartoon: { color: "spectrum" } });
    } else if (style === "stick") {
      viewer.setStyle({ hetflag: false }, { stick: {} });
    } else if (style === "sphere") {
      viewer.setStyle({ hetflag: false }, { sphere: { scale: 0.3 } });
    }

    if (showHetero) {
      viewer.setStyle({ hetflag: true }, { stick: { colorscheme: "yellowCarbon", radius: 0.18 } });
      viewer.setStyle({ resn: "HOH" }, {}); // hide water specifically
    } else {
      viewer.setStyle({ hetflag: true }, {});
    }

    if (style === "surface") {
      viewer.addSurface(window.$3Dmol.SurfaceType.VDW, { opacity: 0.85, color: "white" }, {
        hetflag: false,
      });
    }

    viewer.zoomTo();
    viewer.render();
    if (spinning) viewer.spin(true);

    return () => {
      viewer.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scriptReady, pdbText, style, showHetero]);

  useEffect(() => {
    viewerRef.current?.spin(spinning);
  }, [spinning]);

  return (
    <div className="flex h-full flex-col">
      <Script
        src="https://3Dmol.org/build/3Dmol-min.js"
        strategy="afterInteractive"
        onLoad={() => setScriptReady(true)}
      />

      <div className="mb-3 flex flex-wrap gap-2">
        {STYLES.map((s) => (
          <button
            key={s}
            onClick={() => setStyle(s)}
            className={`rounded-md border px-3 py-1.5 text-xs capitalize transition-colors ${
              style === s ? "border-signal text-signal" : "border-line text-muted hover:text-text"
            }`}
          >
            {s}
          </button>
        ))}
        <button
          onClick={() => setShowHetero((v) => !v)}
          className={`rounded-md border px-3 py-1.5 text-xs transition-colors ${
            showHetero ? "border-warn text-warn" : "border-line text-muted hover:text-text"
          }`}
        >
          Ligands / cofactors
        </button>
        <button
          onClick={() => setSpinning((v) => !v)}
          className={`rounded-md border px-3 py-1.5 text-xs transition-colors ${
            spinning ? "border-signal text-signal" : "border-line text-muted hover:text-text"
          }`}
        >
          {spinning ? "Stop spin" : "Spin"}
        </button>
        <button
          onClick={() => viewerRef.current?.zoomTo()}
          className="rounded-md border border-line px-3 py-1.5 text-xs text-muted hover:text-text"
        >
          Reset view
        </button>
      </div>

      <div className="relative flex-1 overflow-hidden rounded-lg border border-line bg-[#0b1220]" style={{ minHeight: 420 }}>
        <div ref={containerRef} className="absolute inset-0" />
        {!pdbText && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-muted">
            Upload or select a structure to visualize
          </div>
        )}
        {pdbText && !scriptReady && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-muted">
            Loading viewer engine…
          </div>
        )}
      </div>
    </div>
  );
}
