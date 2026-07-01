# DrugForge AI — Phase 1 Setup Guide

This is Phase 1 of the build: a working full-stack app with one real, complete
feature end-to-end (SMILES → RDKit descriptors → drug-likeness score, shown in
a live frontend). Everything below has already been tested and confirmed to
run. Follow these steps in order in VS Code.

---

## 0. Prerequisites (install these once, before opening VS Code)

Check what you already have by running these in any terminal:

```bash
python3 --version    # need 3.10+
node --version        # need 18+
npm --version
git --version
```

If anything is missing:

- **Python 3.10+** → https://www.python.org/downloads/ (on Windows, check "Add
  Python to PATH" during install)
- **Node.js 18+** → https://nodejs.org (install the LTS version — this gives
  you `npm` too)
- **VS Code** → https://code.visualstudio.com
- **Git** (optional but recommended) → https://git-scm.com

---

## 1. Open the project in VS Code

1. Unzip the `drugforge-ai` folder you downloaded somewhere sensible, e.g.
   `~/projects/drugforge-ai`.
2. Open VS Code → `File` → `Open Folder...` → select `drugforge-ai`.
3. VS Code will likely prompt **"This workspace has extension
   recommendations"** — click **Install All**. (If it doesn't prompt, open
   the Extensions panel — `Ctrl+Shift+X` / `Cmd+Shift+X` — and search for:
   Python, Pylance, Tailwind CSS IntelliSense, ESLint, Prettier.)

You should see this structure in the Explorer sidebar:

```
drugforge-ai/
├── backend/
│   └── app/
│       ├── main.py
│       ├── api/
│       │   ├── ligands.py
│       │   └── proteins.py
│       ├── services/
│       │   ├── rdkit_service.py
│       │   └── pdb_service.py
│       ├── schemas/
│       │   ├── ligand.py
│       │   └── protein.py
│       └── db/
│           ├── database.py
│           └── models.py   (Protein + Ligand tables)
├── frontend/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── molecule-analyzer/page.tsx
│   │   ├── protein-explorer/page.tsx
│   │   └── molecule-library/page.tsx
│   └── components/
│       ├── Sidebar.tsx
│       └── ProteinViewer.tsx
└── README.md   (this file)
```

---

## 2. Set up and run the backend

Open a terminal in VS Code: `` Ctrl+` `` (backtick) or `Terminal` → `New
Terminal`.

```bash
cd backend

# Create an isolated Python environment (keeps this project's packages
# separate from everything else on your machine)
python3 -m venv venv

# Activate it — you'll need to do this every time you open a new terminal
source venv/bin/activate          # macOS/Linux
venv\Scripts\activate             # Windows (cmd or PowerShell)

# Install dependencies (this includes RDKit, which can take a minute)
pip install -r requirements.txt

# Run the server
uvicorn app.main:app --reload --port 8000
```

You should see something like:

```
INFO:     Uvicorn running on http://127.0.0.1:8000
INFO:     Application startup complete.
```

**Verify it works:** open http://localhost:8000/docs in your browser. You'll
see the auto-generated interactive API explorer (Swagger UI). Try the
`/api/v1/ligands/analyze` endpoint there directly with
`{"smiles": "CC(=O)OC1=CC=CC=C1C(=O)O"}` (that's aspirin) — you should get
back real molecular weight, LogP, TPSA, etc.

**Tip:** instead of typing the uvicorn command every time, press `F5` in
VS Code (uses the `.vscode/launch.json` already set up for you) to run the
backend with the debugger attached — you can then set breakpoints in your
Python code.

Leave this terminal running. Open a **second** terminal for the frontend
(`Terminal` → `New Terminal`, or the `+` icon in the terminal panel).

---

## 3. Set up and run the frontend

In the new terminal:

```bash
cd frontend

# Tell the frontend where the backend lives
cp .env.local.example .env.local

# Install dependencies
npm install

# Run the dev server
npm run dev
```

You should see:

```
▲ Next.js 14.2.13
- Local:        http://localhost:3000
✓ Ready
```

Open **http://localhost:3000** in your browser.

---

## 4. What you should see

- **Dashboard** (`/`) — the app shell, sidebar nav, status cards.
- **Molecule Analyzer** (`/molecule-analyzer`) — click a preset (Aspirin,
  Caffeine, Ibuprofen) or paste your own SMILES string, hit **Run analysis**.
  You'll get:
  - A 2D structure rendering (real RDKit drawing)
  - Molecular weight, LogP, TPSA, H-bond donors/acceptors, rotatable bonds —
    all computed live, not hardcoded
  - Lipinski's Rule of Five violation count
  - A drug-likeness score out of 100

Try breaking it on purpose — type `not a real molecule` into the SMILES box
and hit Run. You should get a clean error message, not a crash. That error
handling is real too (try it against the `/docs` page directly to see the
raw API response).

---

## 5. Project structure explained

**Backend** (`backend/app/`)
- `main.py` — the FastAPI app, CORS setup, route registration. This is the
  entrypoint `uvicorn` runs.
- `api/ligands.py` — HTTP routes. Thin layer: validates input, calls a
  service, returns a response. Add new route files here as we add features
  (e.g. `api/proteins.py` in Phase 2).
- `services/rdkit_service.py` — the actual science. All RDKit logic lives
  here, separate from the HTTP layer, so it's testable on its own and so we
  can swap in a trained ML model later without touching the API routes.
- `schemas/ligand.py` — Pydantic models. These define exactly what shape of
  JSON the API accepts and returns, and FastAPI uses them to auto-generate
  the `/docs` page and validate every request.

**Frontend** (`frontend/`)
- `app/layout.tsx` — the root shell every page sits inside: fonts, the
  sidebar, global page structure.
- `app/page.tsx` — the Dashboard (`/` route).
- `app/molecule-analyzer/page.tsx` — the Molecule Analyzer (`/molecule-
  analyzer` route). This is a Next.js "App Router" convention: a folder name
  becomes a URL path, and `page.tsx` inside it is what renders there. To add
  a new page later (e.g. Protein Explorer), you'd create
  `app/protein-explorer/page.tsx`.
- `components/Sidebar.tsx` — shared UI used across pages.

---

## 6. Common issues

| Problem | Fix |
|---|---|
| `uvicorn: command not found` | Your venv isn't activated — re-run the `source venv/bin/activate` line |
| RDKit fails to install | Make sure you're on Python 3.10–3.12 (RDKit's prebuilt wheels don't always cover the very latest Python version yet) |
| Frontend shows "Could not reach the backend" | Make sure the backend terminal is still running and shows no errors; confirm `.env.local` has the right port |
| Port 8000 or 3000 already in use | Something else is using it — stop that process, or run uvicorn with `--port 8001` and update `.env.local` to match |
| Google Fonts don't load / build hangs | You need an active internet connection the first time you build (fonts are fetched once, then cached) |

---

## 7. Phase 2: Protein Explorer

Phase 2 adds:
- **PDB upload + persistence** — a SQLite database (`backend/drugforge.db`,
  created automatically on first run) stores structure metadata; the raw
  `.pdb` files live in `backend/storage/proteins/`.
- **Real structural parsing** via Biopython — chain count, residue count,
  atom count, and any bound ligands/cofactors are extracted from the actual
  file, not guessed.
- **3D visualization** via 3Dmol.js — cartoon / stick / sphere / surface
  rendering, ligand highlighting, spin, and reset-view controls.

### Pick up new dependencies

In your **backend** terminal (venv still activated):

```bash
pip install -r requirements.txt
```

This installs `sqlalchemy` and `biopython` on top of what you already had.
Restart `uvicorn` (Ctrl+C, then re-run the same command from Step 2) — the
`drugforge.db` SQLite file will be created automatically on first request.

The frontend needs no new packages — 3Dmol.js loads from a CDN script tag at
runtime, so just refresh the browser.

### Try it

1. Go to **Protein Explorer** in the sidebar.
2. You need a real `.pdb` file. If you don't have one, grab a small,
   well-known structure from the RCSB Protein Data Bank, e.g.:
   - https://files.rcsb.org/download/1AKE.pdb (adenylate kinase, two
     chains, bound ligands)
   - https://files.rcsb.org/download/4HHB.pdb (hemoglobin, four chains)
3. Drag the file onto the upload zone, or click **Browse files**.
4. You should see: chain/residue/atom counts, any ligand codes (e.g. `AP5`
   for 1AKE), and an interactive 3D structure on the right. Try switching
   between cartoon/stick/sphere/surface, toggling ligand visibility, and
   spinning the structure.
5. Refresh the page — your uploaded structures should still be listed (this
   is the persistence layer working: they're in the database, not just
   browser memory).
6. Try uploading a non-PDB file (e.g. a `.txt` renamed to `.pdb`) — you
   should get a clean validation error, not a crash.

### New API endpoints

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/v1/proteins/upload` | Upload a `.pdb`/`.ent` file (multipart form: `file`, optional `name`) |
| `GET` | `/api/v1/proteins` | List all uploaded structures with metadata |
| `GET` | `/api/v1/proteins/{id}` | Get one structure's metadata |
| `GET` | `/api/v1/proteins/{id}/file` | Get the raw PDB file content (used by the 3D viewer) |
| `DELETE` | `/api/v1/proteins/{id}` | Delete a structure and its file |

All of these are also browsable and testable at http://localhost:8000/docs.

### New troubleshooting

| Problem | Fix |
|---|---|
| 3D viewer shows nothing | Open the browser console (F12) — 3Dmol.js loads from `3Dmol.org` over the network on first page load; if your network blocks it, the script tag will fail silently. Check the Network tab for a failed request to `3Dmol-min.js`. |
| "No atoms found" error on a file you're sure is valid | Some PDB variants (mmCIF `.cif` files) aren't supported — this app expects legacy `.pdb` format specifically. |
| Uploaded structures disappear after restarting the backend | Check that `backend/drugforge.db` exists and that you're running `uvicorn` from inside the `backend/` folder each time — the SQLite path is relative to where you launch it. |

---

## 8. Phase 3: Molecule Library

Phase 3 turns the Molecule Analyzer from a one-off calculator into a real
candidate-tracking tool:

- **Saved candidates** — a new `ligands` table in the same SQLite database.
  Descriptors are computed once (via the same RDKit logic from Phase 1) and
  stored, so the library stays fast and a saved result stays fixed even if
  the scoring heuristic changes later.
- **Target linking** — a saved ligand can optionally be linked to a protein
  (`protein_id`), or left unassigned. This is the data model the Phase 4
  docking/ranking engine will group candidates by.
- **Molecule Library page** — a filterable table of everything you've
  saved, grouped by target.

### No new dependencies

Phase 3 reuses everything installed in Phase 2 (`sqlalchemy`, `biopython`
already cover it). Just restart `uvicorn` if it's running, and refresh the
frontend.

### Try it

1. Go to **Molecule Analyzer**, run an analysis on something (e.g. Aspirin).
2. Scroll to the new **Save to library** section under the results: give it
   a name, optionally pick a target protein from the dropdown (populated
   from whatever you've uploaded in Protein Explorer), and click **Save**.
3. Go to **Molecule Library** in the sidebar — your saved candidate should
   appear in the table, with its target shown if you linked one.
4. Use the **Filter by target** dropdown to narrow the table to one
   protein, "Unassigned", or "All".
5. Save a couple more candidates (try the presets — Caffeine, Ibuprofen),
   some linked to a target and some not, and confirm the filter counts
   update correctly.
6. Delete a row from the table (hover to reveal the ✕) and confirm it
   disappears — and stays gone after a page refresh.

### New API endpoints

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/v1/ligands` | Analyze + save a candidate (body: `smiles`, `name`, optional `protein_id`) |
| `GET` | `/api/v1/ligands` | List saved candidates; optional `?protein_id=<id>` filter |
| `GET` | `/api/v1/ligands/{id}` | Get one saved candidate |
| `DELETE` | `/api/v1/ligands/{id}` | Delete a saved candidate |

Note `/api/v1/ligands/analyze` (Phase 1) is unchanged and still stateless —
it's what powers the live preview in the Analyzer before you decide to save.

### New troubleshooting

| Problem | Fix |
|---|---|
| Target dropdown in Molecule Analyzer is empty | You haven't uploaded any proteins yet — go to Protein Explorer first, or just save without a target |
| Saved candidate doesn't show up under the target you picked | Make sure the backend didn't restart with a fresh `drugforge.db` in between — SQLite data lives in that one file |
| "Target protein not found" error on save | The protein was deleted after you opened the Analyzer page — refresh to get an up-to-date target list |

---

## 9. What's next (Phase 4 preview)

Phase 4 is the **Docking Workspace** and **Candidate Ranking Engine** —
the heart of the original vision. This is also where the DiffDock decision
from the very start of this build comes back into play. Before we get
there, I'll need to know:

- Do you have access to a GPU (local or cloud) to run real DiffDock
  inference, or should Phase 4 use a CPU-friendly simplified docking score
  to start (with DiffDock as a drop-in upgrade later)?

Let me know once Phase 3 is running and we'll lock that in before building
Phase 4.
