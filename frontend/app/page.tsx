export default function DashboardPage() {
  return (
    <div className="p-10">
      <div className="mb-1 font-mono text-xs uppercase tracking-wider text-signal">
        Phase 1 — Online
      </div>
      <h1 className="font-display text-3xl font-semibold text-text">Dashboard</h1>
      <p className="mt-2 max-w-xl text-sm text-muted">
        This is the shell of the DrugForge AI console. The Molecule Analyzer in the sidebar
        is fully wired to the live backend. Protein Explorer, Docking Workspace, and Reports
        will light up in the next build phases.
      </p>

      <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { label: "Live modules", value: "1 / 5" },
          { label: "Backend", value: "FastAPI" },
          { label: "Engine", value: "RDKit" },
        ].map((stat) => (
          <div key={stat.label} className="rounded-lg border border-line bg-surface p-5">
            <div className="font-mono text-2xl font-semibold text-text">{stat.value}</div>
            <div className="mt-1 font-mono text-xs uppercase tracking-wider text-muted">
              {stat.label}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
