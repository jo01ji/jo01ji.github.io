/* living-corpus public demo SPA — fully offline, zero network calls */
(function () {
  "use strict";

  const DATA = window.LC_PUBLIC_DEMO;
  const app = document.getElementById("app");
  const tabsNav = document.getElementById("tabs");
  const themeBtn = document.getElementById("theme-toggle");

  if (!DATA || !app) {
    if (app) app.innerHTML = '<div class="msg-err">Demo data failed to load.</div>';
    return;
  }

  /* Theme toggle */
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
      const next = cur === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("lc-demo-theme", next); } catch (e) {}
    });
  }

  /* Helpers */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtNum(n) {
    return Number(n || 0).toLocaleString("en-US");
  }

  function demoPaperMap() {
    const m = {};
    (DATA.demo.papers || []).forEach(function (p) { m[p.dpid] = p; });
    return m;
  }

  function tokenize(s) {
    return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
  }

  function renderBars(items, limit) {
    const list = (items || []).slice(0, limit || 12);
    if (!list.length) return '<p class="muted small">No aggregate facet rows in this snapshot.</p>';
    const max = Math.max.apply(null, list.map(function (x) { return x.count || 0; })) || 1;
    return list.map(function (x) {
      const pct = Math.max(3, Math.round(((x.count || 0) / max) * 100));
      return (
        '<div class="bar-row">' +
          '<span class="bar-lbl" title="' + esc(x.value) + '">' + esc(x.value) + "</span>" +
          '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%"></div></div>' +
          '<span class="bar-val">' + fmtNum(x.count) + "</span>" +
        "</div>"
      );
    }).join("");
  }

  function placeholderSvg(fig) {
    const seed = (fig.svg_spec && fig.svg_spec.seed) || 1;
    const ftype = fig.figure_type || "plot_or_graph";
    const hue = (seed * 47 + 195) % 360;
    const fg = "hsl(" + hue + ", 42%, 42%)";
    const bg = "hsl(" + hue + ", 30%, 92%)";
    let shapes = "";
    if (ftype.indexOf("plot") >= 0 || ftype.indexOf("phase") >= 0 || ftype.indexOf("xrd") >= 0) {
      shapes =
        '<line x1="28" y1="135" x2="292" y2="135" stroke="' + fg + '" stroke-width="2"/>' +
        '<line x1="28" y1="22" x2="28" y2="135" stroke="' + fg + '" stroke-width="2"/>' +
        '<polyline fill="none" stroke="' + fg + '" stroke-width="2.5" points="32,126 78,108 130,86 190,62 245,48 286,40"/>' +
        '<circle cx="78" cy="108" r="3.5" fill="' + fg + '"/><circle cx="190" cy="62" r="3.5" fill="' + fg + '"/>';
    } else if (ftype.indexOf("ebsd") >= 0 || ftype.indexOf("micrograph") >= 0 || ftype.indexOf("sem") >= 0 || ftype.indexOf("tem") >= 0) {
      shapes =
        '<polygon points="20,25 135,20 165,95 45,120" fill="' + fg + '" fill-opacity="0.24" stroke="' + fg + '" stroke-width="1.5"/>' +
        '<polygon points="135,20 295,30 275,135 165,95" fill="' + fg + '" fill-opacity="0.14" stroke="' + fg + '" stroke-width="1.5"/>' +
        '<line x1="165" y1="95" x2="215" y2="55" stroke="' + fg + '" stroke-width="2.2"/>' +
        '<line x1="165" y1="95" x2="230" y2="78" stroke="' + fg + '" stroke-width="2.2"/>' +
        '<line x1="210" y1="145" x2="286" y2="145" stroke="' + fg + '" stroke-width="3"/>';
    } else {
      shapes =
        '<rect x="36" y="34" width="96" height="96" rx="8" fill="' + fg + '" fill-opacity="0.16" stroke="' + fg + '" stroke-width="1.8"/>' +
        '<rect x="188" y="34" width="96" height="96" rx="8" fill="' + fg + '" fill-opacity="0.28" stroke="' + fg + '" stroke-width="1.8"/>' +
        '<line x1="132" y1="82" x2="188" y2="82" stroke="' + fg + '" stroke-width="2" stroke-dasharray="5,4"/>';
    }
    return (
      '<svg viewBox="0 0 320 170" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Synthetic placeholder graphic for ' + esc(fig.id) + '">' +
        '<rect width="320" height="170" fill="' + bg + '"/>' +
        shapes +
        '<text x="12" y="160" font-size="10" font-family="sans-serif" fill="#444">SYNTHETIC PLACEHOLDER · ' + esc(fig.id) + " · " + esc(ftype) + "</text>" +
      "</svg>"
    );
  }

  /* Views */
  function viewOverview() {
    const ov = DATA.overview || {};
    const stats = [
      ["Papers", ov.papers], ["Claims", ov.claims], ["Catch-all", ov.catchall],
      ["Cases", ov.cases], ["Measurements", ov.measurements], ["Figures", ov.figures],
      ["Relations", ov.relations], ["Concepts", ov.concepts], ["Releases", ov.releases],
    ];
    const prov = DATA.provenance && DATA.provenance.snapshot ? "committed snapshot (2026-12-26)" : "local index (read-only export)";
    const relRows = (DATA.releases || []).map(function (r) {
      return (
        '<div class="card">' +
          '<div class="card-head"><span class="pill accent">' + esc(r.role) + '</span><span class="mono small">' + esc(r.kind) + "</span></div>" +
          '<div class="card-meta"><span>Papers: <strong>' + fmtNum(r.papers) + "</strong></span>" +
          "<span>Claims: <strong>" + fmtNum(r.claims) + "</strong></span>" +
          "<span>Catch-all: <strong>" + fmtNum(r.catchall) + "</strong></span></div>" +
        "</div>"
      );
    }).join("");

    app.innerHTML =
      '<div class="banner"><strong>PUBLIC DEMO (synthetic-redacted):</strong> ' + esc(DATA.meta.notice) + "</div>" +
      '<h1>Overview <span class="badge-real">REAL AGGREGATES</span></h1>' +
      '<p class="muted small">Source: ' + esc(prov) + ". Interactive tabs below use synthetic demo records only; no licensed quotes, claim text, captions, figure crops or PDFs are published.</p>" +
      '<div class="grid-stats">' +
        stats.map(function (s) {
          return '<div class="stat-card"><div class="num">' + fmtNum(s[1]) + '</div><div class="lbl">' + esc(s[0]) + "</div></div>";
        }).join("") +
      "</div>" +
      '<div class="grid-2">' +
        '<section class="card"><h2>Claims by type <span class="badge-real">REAL</span></h2>' + renderBars(DATA.facets.claim_type, 10) + "</section>" +
        '<section class="card"><h2>Figures by type <span class="badge-real">REAL</span></h2>' + renderBars(DATA.facets.figure_type, 10) + "</section>" +
      "</div>" +
      '<h2>Indexed releases (aggregate counts)</h2><div class="grid-2">' + relRows + "</div>" +
      '<section class="card"><h2>Full local version vs public demo</h2>' +
        '<p class="small">The full local app runs on your machine (<code>' + esc(DATA.limits.local_server) + '</code>) with SQLite/FTS5 search over real extracted claims, anchored quotes, figure crops, and local PDF extraction. This public page is a static, offline-capable demonstration.</p>' +
      "</section>";
  }

  function viewPapers(paperId) {
    const realPapers = DATA.papers || [];
    const demoPapers = DATA.demo.papers || [];
    if (paperId) {
      const rp = realPapers.find(function (p) { return p.pid === paperId; });
      const dp = demoPapers.find(function (p) { return p.dpid === paperId; });
      if (!rp && !dp) {
        app.innerHTML = '<h1>Paper not found</h1><p><a href="#/papers">Back to Papers</a></p>';
        return;
      }
      const p = rp || dp;
      const isReal = Boolean(rp);
      const demoClaims = isReal ? (DATA.demo.claims || []).slice(0, 3) : (DATA.demo.claims || []).filter(function (c) { return c.paper === dp.dpid; });
      app.innerHTML =
        '<p class="small"><a href="#/papers">&larr; Back to Papers</a></p>' +
        '<h1>' + esc(p.title) + ' ' + (isReal ? '<span class="badge-real">REAL METADATA</span>' : '<span class="badge-syn">SYNTHETIC DEMO PAPER</span>') + '</h1>' +
        '<div class="card"><div class="card-meta">' +
          '<span>ID: <code>' + esc(p.pid || p.dpid) + '</code></span>' +
          (p.first_author ? '<span>First author: <strong>' + esc(p.first_author) + '</strong></span>' : '') +
          (p.year ? '<span>Year: <strong>' + esc(p.year) + '</strong></span>' : '') +
          (p.venue ? '<span>Venue: <strong>' + esc(p.venue) + '</strong></span>' : '') +
          (p.doi ? '<span>DOI: <code>' + esc(p.doi) + '</code></span>' : '') +
        '</div>' +
        (isReal ? '<p class="muted small" style="margin-top:0.6rem">Public bibliographic metadata only. No abstracts, verbatim quotes, captions, figure crops, or PDFs are exported. Below are sample <strong>SYNTHETIC / DEMO</strong> claims to illustrate the record layout.</p>' : '') +
        '</div>' +
        '<h2>' + (isReal ? 'Illustrative synthetic claims <span class="badge-syn">SYNTHETIC / DEMO</span>' : 'Synthetic demo claims <span class="badge-syn">SYNTHETIC / DEMO</span>') + '</h2>' +
        demoClaims.map(renderClaimCard).join("");
      return;
    }

    app.innerHTML =
      '<h1>Papers <span class="badge-real">REAL PUBLIC METADATA (' + fmtNum(realPapers.length) + ')</span></h1>' +
      '<p class="muted small">' + esc(DATA.paper_metadata.notice) + '</p>' +
      '<div class="controls">' +
        '<input type="search" id="p-q" placeholder="Filter by title, author, venue, DOI…" aria-label="Filter papers">' +
        '<select id="p-year" aria-label="Filter by year"><option value="">All years</option></select>' +
      '</div>' +
      '<div id="p-list"></div>';

    const years = Array.from(new Set(realPapers.map(function (p) { return p.year; }).filter(Boolean))).sort(function (a, b) { return b - a; });
    const ySel = document.getElementById("p-year");
    years.forEach(function (y) {
      const opt = document.createElement("option");
      opt.value = String(y); opt.textContent = String(y);
      ySel.appendChild(opt);
    });

    function draw() {
      const q = (document.getElementById("p-q").value || "").toLowerCase().trim();
      const y = ySel.value;
      const rows = realPapers.filter(function (p) {
        if (y && String(p.year || "") !== y) return false;
        if (!q) return true;
        return (p.title + " " + (p.first_author || "") + " " + (p.venue || "") + " " + (p.doi || "")).toLowerCase().indexOf(q) >= 0;
      });
      const listEl = document.getElementById("p-list");
      if (!rows.length) {
        listEl.innerHTML = '<p class="muted">No matching papers in this public metadata list.</p>';
        return;
      }
      listEl.innerHTML = rows.map(function (p) {
        return (
          '<article class="card">' +
            '<h3><a href="#/papers/' + esc(p.pid) + '">' + esc(p.title) + '</a></h3>' +
            '<div class="card-meta">' +
              '<span><code>' + esc(p.pid) + '</code></span>' +
              (p.first_author ? '<span>' + esc(p.first_author) + '</span>' : '') +
              (p.year ? '<span>' + esc(p.year) + '</span>' : '') +
              (p.venue ? '<span>' + esc(p.venue) + '</span>' : '') +
              (p.doi ? '<span>DOI: <code>' + esc(p.doi) + '</code></span>' : '') +
            '</div>' +
          '</article>'
        );
      }).join("");
    }
    document.getElementById("p-q").addEventListener("input", draw);
    ySel.addEventListener("change", draw);
    draw();
  }

  function renderClaimCard(c) {
    const pm = demoPaperMap();
    const dp = pm[c.paper];
    return (
      '<article class="card">' +
        '<div class="card-head">' +
          '<span class="badge-syn">SYNTHETIC / DEMO</span>' +
          '<span class="pill accent">' + esc(c.claim_type) + '</span>' +
          '<span class="pill">' + esc(c.morphology) + '</span>' +
          '<span class="pill">' + esc(c.mechanism) + '</span>' +
          '<span class="mono small muted">' + esc(c.id) + '</span>' +
        '</div>' +
        '<p class="card-text">' + esc(c.text) + '</p>' +
        '<div class="card-meta">' +
          '<span>Demo paper: <a href="#/papers/' + esc(c.paper) + '">' + esc(dp ? dp.title : c.paper) + '</a></span>' +
          '<span>Outcome: ' + esc(c.claim_outcome) + '</span>' +
        '</div>' +
      '</article>'
    );
  }

  function viewClaims() {
    const claims = DATA.demo.claims || [];
    const types = Array.from(new Set(claims.map(function (c) { return c.claim_type; }))).sort();
    const morphs = Array.from(new Set(claims.map(function (c) { return c.morphology; }))).sort();

    app.innerHTML =
      '<h1>Claims <span class="badge-syn">SYNTHETIC / DEMO (' + claims.length + ')</span></h1>' +
      '<p class="muted small">' + esc(DATA.demo.demo_label) + ' Real index total: ' + fmtNum(DATA.overview.claims) + ' claims (not published here).</p>' +
      '<div class="controls">' +
        '<input type="search" id="c-q" placeholder="Search synthetic claims (e.g. sympathetic, bainite, EBSD)…" aria-label="Search synthetic claims">' +
        '<select id="c-type" aria-label="Claim type"><option value="">All claim types</option>' +
          types.map(function (t) { return '<option value="' + esc(t) + '">' + esc(t) + '</option>'; }).join("") +
        '</select>' +
        '<select id="c-morph" aria-label="Morphology"><option value="">All morphologies</option>' +
          morphs.map(function (m) { return '<option value="' + esc(m) + '">' + esc(m) + '</option>'; }).join("") +
        '</select>' +
      '</div>' +
      '<div id="c-list"></div>';

    function draw() {
      const q = (document.getElementById("c-q").value || "").toLowerCase().trim();
      const t = document.getElementById("c-type").value;
      const m = document.getElementById("c-morph").value;
      const rows = claims.filter(function (c) {
        if (t && c.claim_type !== t) return false;
        if (m && c.morphology !== m) return false;
        if (!q) return true;
        return (c.text + " " + c.id + " " + c.mechanism + " " + c.morphology + " " + (c.topics || []).join(" ")).toLowerCase().indexOf(q) >= 0;
      });
      document.getElementById("c-list").innerHTML = rows.length
        ? rows.map(renderClaimCard).join("")
        : '<p class="muted">No matching synthetic demo claims.</p>';
    }
    document.getElementById("c-q").addEventListener("input", draw);
    document.getElementById("c-type").addEventListener("change", draw);
    document.getElementById("c-morph").addEventListener("change", draw);
    draw();
  }

  function viewCatchall() {
    const rowsAll = DATA.demo.catchall || [];
    const cats = Array.from(new Set(rowsAll.map(function (r) { return r.category; }))).sort();

    app.innerHTML =
      '<h1>Catch-all <span class="badge-syn">SYNTHETIC / DEMO (' + rowsAll.length + ')</span></h1>' +
      '<p class="muted small">' + esc(DATA.demo.demo_label) + ' Real index total: ' + fmtNum(DATA.overview.catchall) + ' catch-all records.</p>' +
      '<div class="controls">' +
        '<input type="search" id="ca-q" placeholder="Search synthetic catch-all…" aria-label="Search catch-all">' +
        '<select id="ca-cat" aria-label="Category"><option value="">All categories</option>' +
          cats.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join("") +
        '</select>' +
      '</div>' +
      '<div id="ca-list"></div>';

    function draw() {
      const q = (document.getElementById("ca-q").value || "").toLowerCase().trim();
      const cat = document.getElementById("ca-cat").value;
      const rows = rowsAll.filter(function (r) {
        if (cat && r.category !== cat) return false;
        if (!q) return true;
        return (r.text + " " + r.id + " " + r.category).toLowerCase().indexOf(q) >= 0;
      });
      document.getElementById("ca-list").innerHTML = rows.length
        ? rows.map(function (r) {
            return (
              '<article class="card">' +
                '<div class="card-head">' +
                  '<span class="badge-syn">SYNTHETIC / DEMO</span>' +
                  '<span class="pill accent">' + esc(r.category) + '</span>' +
                  (r.covered_by ? '<span class="pill">covered by ' + esc(r.covered_by) + '</span>' : '<span class="pill">uncovered</span>') +
                  '<span class="mono small muted">' + esc(r.id) + '</span>' +
                '</div>' +
                '<p class="card-text">' + esc(r.text) + '</p>' +
              '</article>'
            );
          }).join("")
        : '<p class="muted">No matching synthetic catch-all records.</p>';
    }
    document.getElementById("ca-q").addEventListener("input", draw);
    document.getElementById("ca-cat").addEventListener("change", draw);
    draw();
  }

  function viewFigures() {
    const figs = DATA.demo.figures || [];
    const types = Array.from(new Set(figs.map(function (f) { return f.figure_type; }))).sort();

    app.innerHTML =
      '<h1>Figures <span class="badge-syn">SYNTHETIC SVG PLACEHOLDERS (' + figs.length + ')</span></h1>' +
      '<p class="muted small">No real figure crops, thumbnails, or captions are published. Real index total: ' + fmtNum(DATA.overview.figures) + ' figures.</p>' +
      '<section class="card"><h2>Real aggregate figure types <span class="badge-real">REAL</span></h2>' + renderBars(DATA.facets.figure_type, 10) + '</section>' +
      '<div class="controls">' +
        '<input type="search" id="f-q" placeholder="Search synthetic figure cards…" aria-label="Search figures">' +
        '<select id="f-type" aria-label="Figure type"><option value="">All figure types</option>' +
          types.map(function (t) { return '<option value="' + esc(t) + '">' + esc(t) + '</option>'; }).join("") +
        '</select>' +
      '</div>' +
      '<div class="grid-figs" id="f-grid"></div>';

    function draw() {
      const q = (document.getElementById("f-q").value || "").toLowerCase().trim();
      const ft = document.getElementById("f-type").value;
      const rows = figs.filter(function (f) {
        if (ft && f.figure_type !== ft) return false;
        if (!q) return true;
        return (f.description + " " + f.id + " " + f.figure_type + " " + (f.tags || []).join(" ")).toLowerCase().indexOf(q) >= 0;
      });
      document.getElementById("f-grid").innerHTML = rows.length
        ? rows.map(function (f) {
            return (
              '<article class="card">' +
                '<div class="fig-svg-wrap">' + placeholderSvg(f) + '</div>' +
                '<div class="card-head">' +
                  '<span class="badge-syn">SYNTHETIC</span>' +
                  '<span class="pill accent">' + esc(f.figure_type) + '</span>' +
                  '<span class="mono small muted">' + esc(f.id) + '</span>' +
                '</div>' +
                '<p class="small card-text">' + esc(f.description) + '</p>' +
                '<div class="card-meta">' + (f.tags || []).map(function (t) { return '<span class="pill">' + esc(t) + '</span>'; }).join("") + '</div>' +
              '</article>'
            );
          }).join("")
        : '<p class="muted">No matching synthetic figure cards.</p>';
    }
    document.getElementById("f-q").addEventListener("input", draw);
    document.getElementById("f-type").addEventListener("change", draw);
    draw();
  }

  function viewConcepts() {
    const concepts = DATA.demo.concepts || [];
    const relations = DATA.demo.relations || [];
    app.innerHTML =
      '<h1>Concepts &amp; Relations <span class="badge-syn">SYNTHETIC / DEMO</span></h1>' +
      '<p class="muted small">Real index totals: ' + fmtNum(DATA.overview.concepts) + ' concepts, ' + fmtNum(DATA.overview.relations) + ' relations.</p>' +
      '<div class="grid-2">' +
        '<section class="card"><h2>Synthetic concepts (' + concepts.length + ')</h2>' +
          concepts.map(function (c) {
            return (
              '<div class="bar-row">' +
                '<span class="pill">' + esc(c.kind) + '</span>' +
                '<span style="flex:1">' + esc(c.label) + '</span>' +
                '<span class="mono small muted">' + esc(c.demo_count) + '</span>' +
              '</div>'
            );
          }).join("") +
        '</section>' +
        '<section class="card"><h2>Synthetic relations (' + relations.length + ')</h2>' +
          relations.map(function (r) {
            return (
              '<div class="card-meta" style="padding:0.35rem 0;border-bottom:1px solid var(--border)">' +
                '<code>' + esc(r.a) + '</code>' +
                '<span class="pill accent">' + esc(r.relation) + '</span>' +
                '<code>' + esc(r.b) + '</code>' +
              '</div>'
            );
          }).join("") +
        '</section>' +
      '</div>';
  }

  function viewAsk() {
    const samples = [
      "sympathetic nucleation",
      "bainite interrupted cooling",
      "allotriomorph thickening",
      "parent austenite EBSD",
      "superconducting qubit",
    ];

    app.innerHTML =
      '<h1>Ask <span class="badge-syn">RETRIEVAL-ONLY DEMO</span></h1>' +
      '<p class="muted small">' + esc(DATA.limits.ask) + '</p>' +
      '<form class="ask-box" id="ask-form">' +
        '<input type="text" id="ask-q" placeholder="Ask a metallurgy question over the synthetic demo records…" aria-label="Question">' +
        '<button class="btn" type="submit">Ask demo</button>' +
      '</form>' +
      '<div class="samples">' +
        samples.map(function (s) {
          return '<button type="button" class="sample-btn" data-q="' + esc(s) + '">' + esc(s) + '</button>';
        }).join("") +
      '</div>' +
      '<div id="ask-out"></div>';

    function runAsk(query) {
      const tokens = tokenize(query).filter(function (w) { return w.length >= 3; });
      const outEl = document.getElementById("ask-out");
      if (!tokens.length) {
        outEl.innerHTML = '<p class="muted">Enter a query above.</p>';
        return;
      }
      const pool = [];
      (DATA.demo.claims || []).forEach(function (c) {
        pool.push({ id: c.id, kind: "claim", text: c.text, hay: (c.text + " " + c.morphology + " " + c.mechanism + " " + (c.topics || []).join(" ")).toLowerCase() });
      });
      (DATA.demo.catchall || []).forEach(function (c) {
        pool.push({ id: c.id, kind: "catchall", text: c.text, hay: (c.text + " " + c.category).toLowerCase() });
      });

      const scored = pool.map(function (item) {
        let hits = 0;
        tokens.forEach(function (t) { if (item.hay.indexOf(t) >= 0) hits += 1; });
        return { item: item, hits: hits };
      }).filter(function (x) { return x.hits > 0; })
        .sort(function (a, b) { return b.hits - a.hits || a.item.id.localeCompare(b.item.id); })
        .slice(0, 5);

      if (!scored.length) {
        outEl.innerHTML =
          '<div class="card"><span class="badge-syn">SYNTHETIC / DEMO</span>' +
          '<p class="card-text"><strong>' + esc(DATA.meta.labels.not_found) + '</strong></p>' +
          '<p class="muted small">Retrieval-only check found no matching synthetic demo records for that query.</p></div>';
        return;
      }

      outEl.innerHTML =
        '<div class="card">' +
          '<div class="card-head"><span class="badge-syn">SYNTHETIC / DEMO ANSWER</span><span class="pill accent">retrieval-only · ' + scored.length + ' cited records</span></div>' +
          '<ul>' +
            scored.map(function (s) {
              return '<li>' + esc(s.item.text) + ' <span class="mono small">[<code>' + esc(s.item.id) + '</code>]</span></li>';
            }).join("") +
          '</ul>' +
        '</div>';
    }

    document.getElementById("ask-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      runAsk(document.getElementById("ask-q").value);
    });
    app.querySelectorAll(".sample-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        document.getElementById("ask-q").value = b.getAttribute("data-q");
        runAsk(b.getAttribute("data-q"));
      });
    });
  }

  function viewUpload() {
    const cfg = DATA.demo.upload_simulation || { max_bytes: 60 * 1024 * 1024, header: "%PDF-", suffix: ".pdf" };
    app.innerHTML =
      '<h1>Drop a PDF <span class="badge-syn">PUBLIC DEMO SIMULATION</span></h1>' +
      '<p class="muted small">' + esc(cfg.note) + '. Files are validated locally in your browser (suffix <code>.pdf</code>, size &le; 60 MB, <code>%PDF-</code> header) and never uploaded or stored anywhere.</p>' +
      '<div class="dropzone" id="dz" tabindex="0" role="button" aria-label="Drop a PDF file here or click to choose one">' +
        '<p><strong>Drop a PDF here</strong> or click to choose a file</p>' +
        '<p class="muted small">Browser-only validation · nothing leaves your machine</p>' +
        '<input type="file" id="pdf-input" accept=".pdf,application/pdf" style="display:none">' +
      '</div>' +
      '<div class="controls">' +
        '<button type="button" class="btn secondary" id="sim-sample">Simulate with a synthetic sample PDF</button>' +
        '<button type="button" class="btn secondary" id="sim-reset">Reset</button>' +
      '</div>' +
      '<div id="up-out"></div>';

    const dz = document.getElementById("dz");
    const inp = document.getElementById("pdf-input");
    const out = document.getElementById("up-out");

    function renderSimulation(name, sizeBytes) {
      const stages = DATA.demo.stages || [];
      out.innerHTML =
        '<div class="msg-ok"><strong>Validated in browser:</strong> ' + esc(name) + ' (' + fmtNum(sizeBytes) + ' bytes) · <code>%PDF-</code> header OK · stored remotely: <strong>false</strong></div>' +
        '<div class="card" style="margin-top:0.85rem">' +
          '<div class="card-head"><span class="badge-syn">SIMULATED EXTRACTION JOB</span><span class="mono small">job_demo_local_only</span></div>' +
          '<p class="small muted">' + esc(cfg.note) + '</p>' +
          '<ul class="stage-list">' +
            stages.map(function (st) {
              return '<li><span class="dot done" aria-hidden="true"></span><code>' + esc(st.stage) + '</code> — ' + esc(st.label) + '</li>';
            }).join("") +
          '</ul>' +
        '</div>';
    }

    function handleFile(file) {
      if (!file) return;
      if (!file.name.toLowerCase().endsWith(cfg.suffix || ".pdf")) {
        out.innerHTML = '<div class="msg-err">Rejected: file must end with <code>.pdf</code>.</div>';
        return;
      }
      if (file.size > (cfg.max_bytes || 62914560)) {
        out.innerHTML = '<div class="msg-err">Rejected: file exceeds 60 MB limit.</div>';
        return;
      }
      const reader = new FileReader();
      reader.onload = function () {
        const bytes = new Uint8Array(reader.result || new ArrayBuffer(0));
        const head = String.fromCharCode.apply(null, Array.from(bytes.slice(0, 5)));
        if (head !== (cfg.header || "%PDF-")) {
          out.innerHTML = '<div class="msg-err">Rejected: missing <code>%PDF-</code> magic header.</div>';
          return;
        }
        renderSimulation(file.name, file.size);
      };
      reader.readAsArrayBuffer(file.slice(0, 8));
    }

    dz.addEventListener("click", function () { inp.click(); });
    dz.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); inp.click(); } });
    inp.addEventListener("change", function () { if (inp.files && inp.files[0]) handleFile(inp.files[0]); });
    dz.addEventListener("dragover", function (e) { e.preventDefault(); dz.classList.add("dragover"); });
    dz.addEventListener("dragleave", function () { dz.classList.remove("dragover"); });
    dz.addEventListener("drop", function (e) {
      e.preventDefault(); dz.classList.remove("dragover");
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
    });
    document.getElementById("sim-sample").addEventListener("click", function () {
      renderSimulation("synthetic_demo_paper.pdf", 428192);
    });
    document.getElementById("sim-reset").addEventListener("click", function () {
      inp.value = "";
      out.innerHTML = "";
    });
  }

  /* Router */
  function route() {
    const hash = (location.hash || "#/overview").replace(/^#\/?/, "");
    const parts = hash.split("/").filter(Boolean);
    const tab = parts[0] || "overview";

    if (tabsNav) {
      tabsNav.querySelectorAll("a[data-tab]").forEach(function (a) {
        a.classList.toggle("active", a.getAttribute("data-tab") === tab);
      });
    }

    if (tab === "papers") viewPapers(parts[1] || null);
    else if (tab === "claims") viewClaims();
    else if (tab === "catchall") viewCatchall();
    else if (tab === "figures") viewFigures();
    else if (tab === "concepts") viewConcepts();
    else if (tab === "ask") viewAsk();
    else if (tab === "upload") viewUpload();
    else viewOverview();
  }

  window.addEventListener("hashchange", route);
  route();
})();
