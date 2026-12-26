# living-corpus public demo (`public_demo/`)

Self-contained static, offline-capable public demonstration of **living-corpus** built by `scripts/build_public_demo.py`.

## Public-safe data contract
- **Real (public-safe) data:** aggregate counts (papers, claims, catch-all, cases, measurements, figures, relations, concepts, releases), aggregate facet distributions, and public bibliographic metadata (title, first author, year, venue, DOI, non-reversible public ID).
- **Synthetic / demo data:** every interactive claim, catch-all statement, figure card (inline SVG placeholder), concept count, relation, Ask retrieval result, and PDF-drop simulation is synthetic demo data clearly labelled `SYNTHETIC / DEMO`.
- **Never exported:** verbatim quotes, claim text, anchors, catch-all paraphrases, figure captions, figure crops/thumbnails, PDFs, local filesystem paths, or localhost/API URLs.

## Regenerating
```bash
python3 scripts/build_public_demo.py
# or against a specific local index:
python3 scripts/build_public_demo.py --index /path/to/local/index.sqlite
# or without an index (committed fallback snapshot):
python3 scripts/build_public_demo.py --no-index
```

## Publishing to `jo01ji.github.io`
Copy the contents of `public_demo/` into the site's `/living-corpus/` directory. All asset references (`style.css`, `app.js`, `data.js`, `favicon.svg`) are relative, so the site works both under `https://jo01ji.github.io/living-corpus/` and locally via `file://`.
