# Metallurgy Atlas — public demo (`public_demo/`)

*A living atlas of metallurgy* (slug: `metallurgy-atlas`). Self-contained static, offline-capable public demonstration built by `scripts/build_public_demo.py`, using the **Solvus design language** and a **2-tab lean UI**:

1. **Search** — unified claim search (with optional P9 catch-all deduped by `covered_by`), figure search, default-safe typed relation view (synthetic demo rows with review/judge toggles), and grounded Ask/Q&A in one place.
2. **Library / Map** — interactive monochrome paper/knowledge map, concise aggregate overview strip with real quote-free relation counts by kind/scope and cross-wave summary, and filterable real paper metadata with on-demand drill-in drawers.

## Public-safe data contract
- **Real (public-safe) data:** aggregate counts (papers, claims, catch-all, cases, measurements, figures, relations total/default-visible/gated by kind and scope, relation methods 1,110, judge-pilot breakdown, concepts, releases), aggregate facet distributions, cross-wave relation counts (labelled PT-01 / wave 1–5), and public bibliographic metadata (title, first author, year, venue, DOI, non-reversible public ID).
- **Synthetic / demo data:** every interactive claim, catch-all statement, figure card (monochrome inline SVG placeholder), concept count, individual relation row, Ask retrieval result, and PDF-drop simulation is synthetic demo data clearly labelled `SYNTHETIC / DEMO`. Real relation rows (IDs/relations/evidence metadata) are not exported publicly; only real aggregate counts are shown.
- **Never exported:** verbatim quotes, claim text, anchors, catch-all paraphrases, figure captions, figure crops/thumbnails, PDFs, local filesystem paths, or localhost/API URLs.

## Regenerating
```bash
python3 scripts/build_public_demo.py
# or against a specific local index:
python3 scripts/build_public_demo.py --index /path/to/local/index.sqlite
# or without an index (committed fallback snapshot):
python3 scripts/build_public_demo.py --no-index
```

## Publishing to GitHub Pages (`jo01ji.github.io`)
Copy the contents of `public_demo/` into the site's `/metallurgy-atlas/` directory. All asset references (`style.css`, `app.js`, `data.js`, `favicon.svg`) are relative, so the site works identically under `/metallurgy-atlas/`, any other subpath, and locally via `file://`.
