# Metallurgy Atlas — public demo (`public_demo/`)

*A living atlas of metallurgy* (slug: `metallurgy-atlas`). Self-contained static, offline-capable public demonstration built by `scripts/build_public_demo.py`, using the **Solvus design language** (monochrome paper/greys, Avenir-family fallback, red accent `#c0262d` from the owner's thesis progress report) and a **3-tab lean UI**:

1. **Search** — unified synthetic claim search (with optional P9 catch-all deduped by `covered_by`), figure search, default-safe typed relation view (synthetic demo rows with review/judge toggles and collapsed provenance), and grounded Ask/Q&A in one place. Claim–claim is **aggregate-only** in the public demo (real counts appear in Library overview and on the method page; there is no interactive claim–claim browser or local evidence-chain drawer here).
2. **Library / Map** — interactive monochrome paper/knowledge map, concise aggregate overview strip with real quote-free relation/claim-claim counts by kind/scope and cross-wave summary, catalogue category/PT provenance chips and catalogue PT scope filter, and filterable real paper metadata with on-demand drill-in drawers.
3. **How it works** — plain-language open-method page: data-driven counts for the catalogue-synced PT scope (785 active H2 papers in 14 active releases — cleaned core waves 1h/w2h/w3h/w4ah plus completed waves 4h–13h; w4bh withdrawn, 49 off-category strays removed), the PDF → text/figures → evidence/cases/measurements → structured claims → anchoring/schema checks → frozen releases → Atlas index flow, deterministic vs LLM-extracted vs LLM-judged lanes, checks/gates (anchoring tiers, catalogue crosswalk, covered_by, pins, smoke gate 15/15, P1c/P1d), graph layers (grounding vs typed rules vs judge overlay + claim-claim candidates; retrieval similarity is not knowledge), public/local boundary, honest limits, release/export v4 pins (124/124 active store pins verified, 218/218 pin checks passed, 0 stale; raw export 128,845 relations / 2,823 methods filtered to 126,949 relations / 2,667 methods for active Atlas endpoints; export pin verified for version, manifest, database and schema SHA-256; 6,300 claim–claim candidates / 202 judgements; judge coverage is carried pilot coverage only, no full judge pass) and openness. An optional collapsed quick guided example ("following bainite through the public demo") opens with "What you can do here", then a compact pane guide and a 5-step Try-it walkthrough (with optional per-step "Means / does NOT mean" notes: What you should see / What it means / What it does NOT mean) using only controls and metadata previewable in the public demo. Content is shared with the local app from `metallurgy_atlas/method.py`, with separate local/public title, intro, UI guide, pane list and tutorial steps.

## Single source of truth for assets
- `style.css` is **not duplicated here**: the build copies `metallurgy_atlas/static/style.css` into `public_demo/style.css` so local and public tactile/Solvus styling never drift. Do not add a separate public stylesheet.
- Method/openness prose and keys live in `metallurgy_atlas/method.py`; this demo's `data.js` carries the public-safe `method` block (real aggregates, release labels + manifest pins, export versions/hashes, verification aggregates; no release names, run ids or paths).
- `index.html`, `app.js` and `favicon.svg` remain static/offline-specific (relative URLs, `data.js`, zero `fetch()` calls, no external fonts).

## Public-safe data contract
- **Real (public-safe) data:** aggregate counts (papers, claims, catch-all, cases, measurements, figures, relations total/default-visible/gated by kind and scope, claim-claim candidates/judgements/default-visible aggregates, relation methods, judge-pilot breakdown, concepts, releases), catalogue sync summary (mapped/unmatched/non-PT, match methods, category counts, snapshot/source pins; no local file paths or row keys), aggregate facet distributions, cross-wave relation counts, release manifest pins, relation export v4 versions/hashes and pin status, and public bibliographic metadata (title, first author, year, venue, DOI, catalogue category/status/PT scope, non-reversible public ID).
- **Synthetic / demo data:** every interactive claim, catch-all statement, figure card (monochrome inline SVG placeholder), concept count, individual relation row (with synthetic rule/version/store/pin provenance), Ask retrieval result, and PDF-drop simulation is synthetic demo data clearly labelled `SYNTHETIC / DEMO`. Real relation/claim-claim rows (IDs/relations/evidence metadata) are not exported publicly; only real aggregate counts are shown. Claim–claim has no interactive synthetic rows or search mode in this public demo.
- **Never exported:** verbatim quotes, claim text, anchors, catch-all paraphrases, figure captions, figure crops/thumbnails, PDFs, internal release/work/store ids, catalogue file paths/row keys, local filesystem paths, or localhost/API URLs.

## Regenerating
```bash
python3 scripts/build_public_demo.py
# or against a specific local index:
python3 scripts/build_public_demo.py --index /path/to/local/index.sqlite
# or without an index (degraded fallback snapshot: real aggregates, but an EMPTY paper library;
# the build prints an explicit warning — use an index for the full Library/map):
python3 scripts/build_public_demo.py --no-index
```

## Publishing to GitHub Pages (`jo01ji.github.io`)
Copy the contents of `public_demo/` into the site's `/metallurgy-atlas/` directory. All asset references (`style.css`, `app.js`, `data.js`, `favicon.svg`) are relative, so the site works identically under `/metallurgy-atlas/`, any other subpath, and locally via `file://`.
