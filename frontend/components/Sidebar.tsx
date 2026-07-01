"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", code: "01" },
  { href: "/molecule-analyzer", label: "Molecule Analyzer", code: "02" },
  { href: "/protein-explorer", label: "Protein Explorer", code: "03" },
  { href: "/molecule-library", label: "Molecule Library", code: "04" },
  { href: "/docking-workspace", label: "Docking Workspace", code: "05", disabled: true },
  { href: "/reports", label: "Reports", code: "06", disabled: true },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex h-screen w-64 flex-col border-r border-line bg-surface">
      <div className="border-b border-line px-6 py-6">
        <div className="font-display text-lg font-semibold tracking-tight text-text">
          DrugForge<span className="text-signal">.</span>AI
        </div>
        <div className="mt-1 font-mono text-[11px] uppercase tracking-wider text-muted">
          Candidate Evaluation Console
        </div>
      </div>

      <nav className="flex-1 px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.disabled ? "#" : item.href}
              aria-disabled={item.disabled}
              className={`group mb-1 flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors ${
                isActive
                  ? "bg-surface2 text-text"
                  : item.disabled
                  ? "cursor-not-allowed text-muted/50"
                  : "text-muted hover:bg-surface2 hover:text-text"
              }`}
            >
              <span
                className={`font-mono text-[11px] ${isActive ? "text-signal" : "text-muted/60"}`}
              >
                {item.code}
              </span>
              <span>{item.label}</span>
              {item.disabled && (
                <span className="ml-auto rounded border border-line px-1.5 py-0.5 font-mono text-[9px] uppercase text-muted/60">
                  soon
                </span>
              )}
              {isActive && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-signal" />}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-line px-6 py-4">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-signal/60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-signal" />
          </span>
          <span className="font-mono text-[11px] text-muted">API connected</span>
        </div>
      </div>
    </aside>
  );
}
