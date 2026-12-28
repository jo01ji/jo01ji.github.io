/* Metallurgy Atlas public demo SPA — offline, zero network calls, 3-tab Solvus design language.
   Tab 1: search (claims + figures + relations + grounded ask, synthetic demo records).
   Tab 2: library / map (monochrome knowledge map + real public bibliographic metadata + overview).
   Tab 3: how it works (open method page; shared data-driven content). */
(function () {
  "use strict";

  const DATA = window.MA_PUBLIC_DEMO;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const app = $("#app");

  if (!DATA || !app) {
    if (app) app.innerHTML = '<div class="notfound-box">Demo data failed to load.</div>';
    return;
  }

  /* Theme */
  const themeBtn = $("#theme-toggle");
  if (themeBtn) {
    const sync = () => themeBtn.setAttribute("aria-pressed", String(document.documentElement.getAttribute("data-theme") === "dark"));
    themeBtn.addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
      const next = cur === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("ma-demo-theme", next); } catch (e) {}
      sync();
    });
    sync();
  }

  /* Helpers */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function fmt(n) { return Number(n || 0).toLocaleString("en-US"); }
  function short(s, n) {
    s = String(s || "").replace(/\s+/g, " ").trim();
    return s.length > (n || 160) ? s.slice(0, (n || 160) - 1) + "…" : s;
  }
  function qs(obj) {
    const p = new URLSearchParams();
    Object.keys(obj || {}).forEach(k => { if (obj[k] !== null && obj[k] !== undefined && obj[k] !== "") p.set(k, obj[k]); });
    const s = p.toString();
    return s ? "?" + s : "";
  }
  function hashState() {
    const raw = (location.hash || "#/search").replace(/^#\/?/, "");
    const parts = raw.split("?");
    const segs = (parts[0] || "").split("/").filter(Boolean);
    const params = Object.fromEntries(new URLSearchParams(parts[1] || ""));
    return { route: segs[0] || "search", sub: segs.slice(1).join("/"), params };
  }
  function go(h) { location.hash = h; }

  /* Dialog focus management (F5): save trigger, focus inside, trap Tab, inert background, restore on close */
  let dialogReturnFocus = null;
  function dialogBackground() { return [$("#app"), $("header.top"), $("footer.foot")].filter(Boolean); }
  function focusFirst(root) {
    const sel = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const list = $$(sel, root).filter(el => el.offsetParent !== null && !el.closest('details:not([open])'));
    const target = list[0] || root;
    if (target === root) root.setAttribute("tabindex", "-1");
    try { target.focus(); } catch (e) {}
  }
  function openDialog(root) {
    if (root.classList.contains("hidden")) dialogReturnFocus = document.activeElement;
    root.classList.remove("hidden");
    dialogBackground().forEach(el => { el.inert = true; el.setAttribute("aria-hidden", "true"); });
    requestAnimationFrame(() => focusFirst(root));
  }
  function focusDialog(root) { requestAnimationFrame(() => focusFirst(root)); }
  function closeDialog(root) {
    root.classList.add("hidden");
    root.innerHTML = "";
    const d = $("#drawer"), m = $("#modal");
    if ((!d || d.classList.contains("hidden")) && (!m || m.classList.contains("hidden"))) {
      dialogBackground().forEach(el => { el.inert = false; el.removeAttribute("aria-hidden"); });
      const r = dialogReturnFocus;
      dialogReturnFocus = null;
      if (r && typeof r.focus === "function") { try { r.focus(); } catch (e) {} }
    }
  }
  function activeDialog() {
    const m = $("#modal"), d = $("#drawer");
    if (m && !m.classList.contains("hidden")) return m;
    if (d && !d.classList.contains("hidden")) return d;
    return null;
  }
  function trapTab(e, root) {
    if (e.key !== "Tab") return;
    const list = $$('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', root)
      .filter(el => el.offsetParent !== null && !el.closest('details:not([open])'));
    if (!list.length) { e.preventDefault(); root.focus(); return; }
    const first = list[0], last = list[list.length - 1];
    if (e.shiftKey && (document.activeElement === first || !root.contains(document.activeElement))) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !root.contains(document.activeElement))) {
      e.preventDefault(); first.focus();
    }
  }

  const STOP = new Set(["a", "an", "the", "of", "in", "on", "for", "to", "and", "or", "is", "are", "was", "were", "be", "by", "with", "at", "as", "from", "that", "this", "what", "which", "who", "how", "when", "where", "why", "does", "do", "did", "can", "about", "there", "any", "all", "some", "corpus", "paper", "papers", "say", "says"]);
  function tokens(s) {
    return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(t => t.length > 1 && !STOP.has(t));
  }
  function looksLikeQuestion(q) {
    const s = (q || "").trim();
    return s.endsWith("?") || /^(what|why|how|when|where|which|who|does|do|is|are|can)\b/i.test(s) || s.split(/\s+/).length >= 5;
  }

  const demoPaperMap = {};
  (DATA.demo.papers || []).forEach(p => { demoPaperMap[p.dpid] = p; });

  /* Monochrome technical SVG placeholders (Solvus drafting aesthetic) */
  function placeholderSvg(fig) {
    const ftype = fig.figure_type || "plot_or_graph";
    let shapes = "";
    if (ftype.indexOf("plot") >= 0 || ftype.indexOf("phase") >= 0 || ftype.indexOf("xrd") >= 0) {
      shapes =
        '<line x1="30" y1="132" x2="292" y2="132" stroke="currentColor" stroke-width="1.3"/>' +
        '<line x1="30" y1="22" x2="30" y2="132" stroke="currentColor" stroke-width="1.3"/>' +
        '<polyline fill="none" stroke="currentColor" stroke-width="1.8" points="34,122 82,104 132,84 190,62 246,48 286,38"/>' +
        '<line x1="34" y1="110" x2="286" y2="68" stroke="currentColor" stroke-width="1" stroke-dasharray="4 3" opacity=".55"/>' +
        '<circle cx="82" cy="104" r="3" fill="currentColor"/><circle cx="190" cy="62" r="3" fill="currentColor"/>';
    } else if (ftype.indexOf("ebsd") >= 0 || ftype.indexOf("micrograph") >= 0 || ftype.indexOf("sem") >= 0 || ftype.indexOf("tem") >= 0) {
      shapes =
        '<polygon points="22,24 136,20 166,94 46,120" fill="currentColor" fill-opacity="0.09" stroke="currentColor" stroke-width="1.2"/>' +
        '<polygon points="136,20 294,30 274,132 166,94" fill="currentColor" fill-opacity="0.04" stroke="currentColor" stroke-width="1.2"/>' +
        '<line x1="166" y1="94" x2="218" y2="54" stroke="currentColor" stroke-width="1.8"/>' +
        '<line x1="166" y1="94" x2="232" y2="78" stroke="currentColor" stroke-width="1.8"/>' +
        '<line x1="214" y1="142" x2="286" y2="142" stroke="currentColor" stroke-width="2.4"/>';
    } else {
      shapes =
        '<rect x="38" y="34" width="92" height="86" fill="currentColor" fill-opacity="0.05" stroke="currentColor" stroke-width="1.3"/>' +
        '<rect x="190" y="34" width="92" height="86" fill="currentColor" fill-opacity="0.11" stroke="currentColor" stroke-width="1.3"/>' +
        '<line x1="130" y1="77" x2="190" y2="77" stroke="currentColor" stroke-width="1.3" stroke-dasharray="4 3"/>';
    }
    return '<svg viewBox="0 0 320 165" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Synthetic placeholder for ' + esc(fig.id) + '">' +
      shapes +
      '<text x="12" y="156" font-size="9.5" fill="currentColor" opacity="0.62">SYNTHETIC / DEMO · ' + esc(fig.id) + " · " + esc(ftype) + "</text>" +
    "</svg>";
  }

  /* Deterministic client-side retrieval (claims, P9 catch-all, figures, ask) */
  function matchScore(toks, hay) {
    if (!toks.length) return { score: 1, cov: 1, missing: 0 };
    const h = String(hay || "").toLowerCase();
    let hit = 0;
    toks.forEach(t => {
      const stem = (t.length > 4 && t.endsWith("s")) ? t.slice(0, -1) : t;
      if (h.indexOf(t) >= 0 || h.indexOf(stem) >= 0) hit += 1;
    });
    return { score: hit / toks.length, cov: hit / toks.length, missing: toks.length - hit };
  }

  function searchDemoClaims(q, opts) {
    const toks = tokens(q);
    const out = [];
    (DATA.demo.claims || []).forEach(c => {
      if (opts.claim_type && c.claim_type !== opts.claim_type) return;
      if (opts.morphology && c.morphology !== opts.morphology) return;
      if (opts.paper && c.paper !== opts.paper) return;
      const hay = [c.text, c.claim_type, c.morphology, c.mechanism, (c.topics || []).join(" "), c.claim_outcome].join(" ");
      const m = matchScore(toks, hay);
      if (!toks.length || m.cov > 0) out.push({ row: c, score: m.score, cov: m.cov, missing: m.missing });
    });
    out.sort((a, b) => b.score - a.score);
    return out;
  }

  function searchDemoCatchall(q, includeCovered) {
    const toks = tokens(q);
    const out = [];
    (DATA.demo.catchall || []).forEach(c => {
      if (!includeCovered && c.covered_by) return;
      const hay = [c.text, c.category, c.covered_by || ""].join(" ");
      const m = matchScore(toks, hay);
      if (!toks.length || m.cov > 0) out.push({ row: c, score: m.score, cov: m.cov, missing: m.missing });
    });
    out.sort((a, b) => b.score - a.score);
    return out;
  }

  function searchDemoFigures(q, opts) {
    const toks = tokens(q);
    const out = [];
    (DATA.demo.figures || []).forEach(f => {
      if (opts.type && f.figure_type !== opts.type) return;
      if (opts.tag && (f.tags || []).indexOf(opts.tag) < 0) return;
      const hay = [f.description, f.figure_type, (f.tags || []).join(" "), f.id].join(" ");
      const m = matchScore(toks, hay);
      if (!toks.length || m.cov > 0) out.push({ row: f, score: m.score, cov: m.cov, missing: m.missing });
    });
    out.sort((a, b) => b.score - a.score);
    return out;
  }

  /* Synthetic demo relations: default-safe filtering mirrors the local Atlas UI.
     Deterministic/high-precision rows show by default; needs_judge_review, judge-uncertain/rejected,
     and unjudged lower-precision heuristics (alias_designation, same_route, replication,
     method_developed_from) are hidden until the matching toggle is enabled. */
  const GATED_RELATIONS = ["alias_designation", "same_route", "replication", "method_developed_from"];
  function relationDefaultVisible(r) {
    const jd = String(r.judge_decision || "").toLowerCase();
    if (jd === "accept") return true;
    if (jd === "reject" || jd === "uncertain") return false;
    if (r.needs_judge_review) return false;
    return GATED_RELATIONS.indexOf(r.relation) < 0;
  }
  function filterDemoRelations(q, params) {
    const toks = tokens(q);
    const incReview = params.include_review === "1";
    const incRejected = params.include_rejected === "1";
    const rows = (DATA.demo.relations || []).filter(r => {
      if (params.scope && r.scope !== params.scope) return false;
      if (params.kind && r.kind !== params.kind) return false;
      if (params.relation && r.relation !== params.relation) return false;
      const jd = String(r.judge_decision || "").toLowerCase();
      if (jd === "reject") { if (!incRejected) return false; }
      else if (!relationDefaultVisible(r)) { if (!incReview) return false; }
      if (!toks.length) return true;
      const hay = [r.kind, r.relation, r.scope, r.a, r.b, r.review_badge || "", JSON.stringify(r.evidence || {})].join(" ");
      return matchScore(toks, hay).cov > 0;
    });
    return rows;
  }
  function relationCard(r) {
    const badge = r.review_badge || "";
    const badgeCls = badge === "judge: accept" ? "chip strong" : (badge.indexOf("review") >= 0 || badge.indexOf("reject") >= 0 || badge.indexOf("uncertain") >= 0) ? "chip warn" : "chip";
    const ev = r.evidence || {};
    const bits = [];
    if (ev.elements && ev.elements.length) bits.push("elements: " + ev.elements.join(", "));
    if (ev.basis) bits.push("basis: " + ev.basis);
    if (ev.rule_reason) bits.push(ev.rule_reason);
    const prov = [r.rule || (r.kind + ":" + r.relation), r.rule_version || "synthetic-demo-rule-v1",
                  "store " + (r.store || "synthetic-demo"), "pin " + (r.pin || "synthetic-demo-pin")].join(" · ");
    return '<article class="rec-card compact">' +
      '<div class="row">' +
        '<span class="chip strong">' + esc(r.kind) + ':' + esc(r.relation) + '</span>' +
        (r.scope === "cross_release" ? '<span class="chip">cross-release</span>' : '') +
        (badge ? '<span class="' + badgeCls + '">' + esc(badge) + '</span>' : '') +
        (bits.length ? '<span class="muted" style="font-size:12px">' + esc(bits.join(" · ")) + '</span>' : '') +
        '<span class="chip dashed">SYNTHETIC / DEMO</span>' +
        '<span class="spacer"></span><code>' + esc(r.id) + '</code>' +
      '</div>' +
      '<div class="rec-text cc-row-main">' +
        '<span class="cc-side"><span class="chip">' + esc(r.a_kind) + '</span> <code>' + esc(r.a) + '</code></span>' +
        '<span class="muted">→</span>' +
        '<span class="cc-side"><span class="chip">' + esc(r.b_kind) + '</span> <code>' + esc(r.b) + '</code></span>' +
      '</div>' +
      '<details class="prov-line"><summary>provenance · ' + esc(prov) + '</summary>' +
        '<div class="prov-body"><div><span class="muted">rule</span> <code>' + esc(r.rule || (r.kind + ":" + r.relation)) + '</code> · <span class="muted">rule_version</span> <code>' + esc(r.rule_version || "synthetic-demo-rule-v1") + '</code></div>' +
        '<div><span class="muted">store</span> <code>' + esc(r.store || "synthetic-demo") + '</code> · <span class="muted">pin</span> <code>' + esc(r.pin || "synthetic-demo-pin") + '</code></div></div>' +
      '</details>' +
    '</article>';
  }

  function runDemoAsk(question) {
    const toks = tokens(question);
    const notFound = (DATA.meta && DATA.meta.labels && DATA.meta.labels.not_found) || "Not found in the demo corpus.";
    if (!toks.length) return { found: false, answer: notFound, citations: [] };
    const maxMiss = toks.length >= 4 ? 1 : 0;
    const ql = question.toLowerCase();
    const negHint = ql.indexOf("negative result") >= 0;
    const cHits = searchDemoClaims(question, negHint ? { claim_type: "negative_result" } : {})
      .filter(x => x.cov >= 0.75 && x.missing <= maxMiss).slice(0, 4);
    const fHits = searchDemoFigures(question, {}).filter(x => x.cov >= 0.75 && x.missing <= maxMiss).slice(0, 2);
    if (!cHits.length && !fHits.length) {
      return { found: false, answer: notFound, citations: [] };
    }
    const lines = [];
    const cites = [];
    if (cHits.length) {
      lines.push("From the synthetic demo corpus:");
      cHits.forEach(x => {
        const c = x.row;
        lines.push("- " + c.text + " [" + c.id + "] (" + c.claim_type + ")");
        cites.push({ kind: "claim", id: c.id, label: c.id + " · " + c.claim_type, text: c.text, paper: c.paper });
      });
    }
    if (fHits.length) {
      lines.push("Matching synthetic demo figures:");
      fHits.forEach(x => {
        const f = x.row;
        lines.push("- " + f.figure_type + " [" + f.id + "] — " + f.description);
        cites.push({ kind: "figure", id: f.id, label: f.id + " · " + f.figure_type, text: f.description, paper: f.paper });
      });
    }
    return { found: true, answer: lines.join("\n"), citations: cites };
  }

  /* Renderers */
  function claimCard(c) {
    const dp = demoPaperMap[c.paper];
    return '<article class="rec-card">' +
      '<div class="row">' +
        '<span class="chip strong">' + esc(c.claim_type) + '</span>' +
        '<span class="chip">' + esc(c.morphology) + '</span>' +
        '<span class="chip dashed">SYNTHETIC / DEMO</span>' +
        '<span class="spacer"></span>' +
        '<button type="button" class="link" data-open-paper="' + esc(c.paper) + '">' + esc(short(dp ? dp.title : c.paper, 52)) + '</button>' +
      '</div>' +
      '<div class="rec-text">' + esc(c.text) + '</div>' +
      '<div class="rec-meta"><code>' + esc(c.id) + '</code><span>mechanism: ' + esc(c.mechanism) + '</span><span>outcome: ' + esc(c.claim_outcome) + '</span></div>' +
    '</article>';
  }

  function catchallCard(c) {
    return '<article class="rec-card">' +
      '<div class="row">' +
        '<span class="chip strong">p9 · ' + esc(c.category) + '</span>' +
        (c.covered_by ? '<span class="chip dashed">covered by ' + esc(c.covered_by) + '</span>' : '<span class="chip">uncovered</span>') +
        '<span class="chip dashed">SYNTHETIC / DEMO</span>' +
        '<span class="spacer"></span><code>' + esc(c.id) + '</code>' +
      '</div>' +
      '<div class="rec-text">' + esc(c.text) + '</div>' +
    '</article>';
  }

  function figureCard(f) {
    return '<article class="fig-card" role="button" data-open-fig="' + esc(f.id) + '" tabindex="0">' +
      '<div class="fig-thumb">' + placeholderSvg(f) + '</div>' +
      '<div class="fig-body">' +
        '<div class="row"><span style="font-weight:500">' + esc(f.id) + '</span><span class="chip">' + esc(f.figure_type) + '</span></div>' +
        '<div class="fig-cap">' + esc(f.description) + '</div>' +
        '<div class="row" style="gap:4px;margin-top:2px">' + (f.tags || []).slice(0, 3).map(t => '<span class="chip">' + esc(t) + '</span>').join("") + '</div>' +
      '</div>' +
    '</article>';
  }

  function answerCard(a, compact) {
    const cites = (a.citations || []).map(c => {
      if (compact) {
        return '<button type="button" class="chip" ' + (c.kind === "figure" ? 'data-open-fig="' + esc(c.id) + '"' : 'data-open-paper="' + esc(c.paper) + '"') + '>[' + esc(c.id) + '] ' + esc(c.kind) + '</button>';
      }
      return '<div class="cite-item">' +
        '<div class="row"><code>[' + esc(c.id) + ']</code><span class="chip">' + esc(c.kind) + '</span>' +
        '<button type="button" class="link" ' + (c.kind === "figure" ? 'data-open-fig="' + esc(c.id) + '"' : 'data-open-paper="' + esc(c.paper) + '"') + '>' + esc(c.label) + '</button></div>' +
        '<div class="muted" style="margin-top:2px">' + esc(short(c.text, 180)) + '</div>' +
      '</div>';
    }).join("");
    const ansText = compact ? String(a.answer || "").split("\n").slice(0, 4).join("\n") : String(a.answer || "");
    return '<section class="answer-card">' +
      '<div class="row">' +
        '<span class="chip strong">grounded ask · retrieval only</span>' +
        '<span class="chip dashed">SYNTHETIC / DEMO</span>' +
        (a.found ? '<span class="chip">' + a.citations.length + ' citations</span>' : '<span class="chip dashed">not found</span>') +
      '</div>' +
      (a.found ? '<div class="answer-body">' + esc(ansText) + '</div>' : '<div class="notfound-box">' + esc(a.answer) + '</div>') +
      (cites ? (compact ? '<div class="row" style="gap:5px;margin-top:6px">' + cites + '</div>' : cites) : "") +
    '</section>';
  }

  function wireCards(root) {
    $$("[data-open-paper]", root).forEach(b => b.addEventListener("click", () => openPaperDrawer(b.dataset.openPaper)));
    $$("[data-open-fig]", root).forEach(b => {
      const open = () => openFigureModal(b.dataset.openFig);
      b.addEventListener("click", open);
      if (b.tagName !== "BUTTON") b.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
      });
    });
  }

  /* ---------------------------------------------------------------- TAB 1: SEARCH */
  function viewSearch(params) {
    const mode = ["all", "claims", "figures", "relations", "ask"].indexOf(params.mode) >= 0 ? params.mode : "all";
    const q = params.q || "";
    const incP9 = params.p9 === "1";
    const incCov = params.include_covered === "1";
    const incReview = params.include_review === "1";
    const incRejected = params.include_rejected === "1";

    const cTypes = Array.from(new Set((DATA.demo.claims || []).map(c => c.claim_type))).sort();
    const morphs = Array.from(new Set((DATA.demo.claims || []).map(c => c.morphology))).sort();
    const fTypes = Array.from(new Set((DATA.demo.figures || []).map(f => f.figure_type))).sort();
    const fTags = Array.from(new Set((DATA.demo.figures || []).flatMap(f => f.tags || []))).sort();
    const rScopes = Array.from(new Set((DATA.demo.relations || []).map(r => r.scope))).sort();
    const rKinds = Array.from(new Set((DATA.demo.relations || []).map(r => r.kind))).sort();
    const rRels = Array.from(new Set((DATA.demo.relations || []).map(r => r.relation))).sort();

    let filters = "";
    if (mode === "claims") {
      filters = '<div class="filter-strip">' +
        '<select id="f-ct" aria-label="Claim type"><option value="">claim type: any</option>' + cTypes.map(t => '<option value="' + esc(t) + '"' + (params.claim_type === t ? " selected" : "") + '>' + esc(t) + '</option>').join("") + '</select>' +
        '<select id="f-m" aria-label="Morphology"><option value="">morphology: any</option>' + morphs.map(t => '<option value="' + esc(t) + '"' + (params.morphology === t ? " selected" : "") + '>' + esc(t) + '</option>').join("") + '</select>' +
        '<label class="filter-check"><input type="checkbox" id="f-p9"' + (incP9 ? " checked" : "") + '><span>include p9 catch-all</span></label>' +
        (incP9 ? '<label class="filter-check"><input type="checkbox" id="f-cov"' + (incCov ? " checked" : "") + '><span>include covered</span></label>' : "") +
      '</div>';
    } else if (mode === "figures") {
      filters = '<div class="filter-strip">' +
        '<select id="f-ft" aria-label="Figure type"><option value="">figure type: any</option>' + fTypes.map(t => '<option value="' + esc(t) + '"' + (params.type === t ? " selected" : "") + '>' + esc(t) + '</option>').join("") + '</select>' +
        '<select id="f-ftag" aria-label="Figure tag"><option value="">tag: any</option>' + fTags.map(t => '<option value="' + esc(t) + '"' + (params.tag === t ? " selected" : "") + '>' + esc(t) + '</option>').join("") + '</select>' +
      '</div>';
    } else if (mode === "relations") {
      filters = '<div class="filter-strip">' +
        '<select id="f-rscope" aria-label="Relation scope"><option value="">scope: any</option>' + rScopes.map(t => '<option value="' + esc(t) + '"' + (params.scope === t ? " selected" : "") + '>' + esc(t) + '</option>').join("") + '</select>' +
        '<select id="f-rkind" aria-label="Relation kind"><option value="">kind: any</option>' + rKinds.map(t => '<option value="' + esc(t) + '"' + (params.kind === t ? " selected" : "") + '>' + esc(t) + '</option>').join("") + '</select>' +
        '<select id="f-rrel" aria-label="Relation type"><option value="">relation: any</option>' + rRels.map(t => '<option value="' + esc(t) + '"' + (params.relation === t ? " selected" : "") + '>' + esc(t) + '</option>').join("") + '</select>' +
        '<label class="filter-check"><input type="checkbox" id="f-rrev"' + (incReview ? " checked" : "") + '><span>include flagged / uncertain</span></label>' +
        '<label class="filter-check"><input type="checkbox" id="f-rrej"' + (incRejected ? " checked" : "") + '><span>include rejected</span></label>' +
      '</div>';
    }

    app.innerHTML = '<div class="search-shell view-enter">' +
      '<form id="search-form" class="search-box">' +
        '<input type="search" id="sq" value="' + esc(q) + '" placeholder="Enter a phrase, claim, question, or experiment…" aria-label="Search or ask">' +
        '<button type="submit" class="go">' + (mode === "ask" ? "ask" : "search") + '</button>' +
      '</form>' +
      '<div class="search-bar-sub">' +
        '<div class="arms" role="tablist" aria-label="Search scope">' +
          [["all", "everything at once"], ["claims", "directly related claims"], ["figures", "figures"], ["relations", "relationships between demo records"], ["ask", "grounded question answering"]].map(pair => '<button type="button" class="arm' + (mode === pair[0] ? " on" : "") + '" data-scope="' + pair[0] + '" role="tab" aria-selected="' + (mode === pair[0]) + '" title="' + esc(pair[1]) + '">' + pair[0] + '</button>').join("") +
        '</div>' +
        '<span class="chip dashed">SYNTHETIC / DEMO records · offline</span>' +
      '</div>' +
      filters +
      '<div id="search-results"></div>' +
    '</div>';

    function submitWith(nextMode) {
      const p = { mode: nextMode, q: ($("#sq").value || "").trim() };
      if (nextMode === "claims") {
        if ($("#f-ct")) p.claim_type = $("#f-ct").value;
        if ($("#f-m")) p.morphology = $("#f-m").value;
        if ($("#f-p9") && $("#f-p9").checked) p.p9 = "1";
        if ($("#f-cov") && $("#f-cov").checked) p.include_covered = "1";
      } else if (nextMode === "figures") {
        if ($("#f-ft")) p.type = $("#f-ft").value;
        if ($("#f-ftag")) p.tag = $("#f-ftag").value;
      } else if (nextMode === "relations") {
        if ($("#f-rscope")) p.scope = $("#f-rscope").value;
        if ($("#f-rkind")) p.kind = $("#f-rkind").value;
        if ($("#f-rrel")) p.relation = $("#f-rrel").value;
        if ($("#f-rrev") && $("#f-rrev").checked) p.include_review = "1";
        if ($("#f-rrej") && $("#f-rrej").checked) p.include_rejected = "1";
      }
      go("#/search" + qs(p));
    }

    $("#search-form").addEventListener("submit", e => { e.preventDefault(); submitWith(mode); });
    $$(".arm[data-scope]").forEach(b => b.addEventListener("click", () => submitWith(b.dataset.scope)));
    ["#f-ct", "#f-m", "#f-p9", "#f-cov", "#f-ft", "#f-ftag", "#f-rscope", "#f-rkind", "#f-rrel", "#f-rrev", "#f-rrej"].forEach(s => {
      const el = $(s); if (el) el.addEventListener("change", () => submitWith(mode));
    });

    const out = $("#search-results");
    const hasFilter = Boolean(mode === "relations" || q || params.claim_type || params.morphology || params.type || params.tag || incP9);
    if (!hasFilter) {
      out.innerHTML = '<section class="empty-guide">' +
        '<h1>search the metallurgy atlas</h1>' +
        '<p class="muted" style="margin:4px 0 0">Enter a phrase, claim, question, or experiment above. Directly related demo claims, figures and relationships appear here (SYNTHETIC / DEMO records). Real corpus totals and public paper metadata live in <strong>library / map</strong>. <button type="button" class="link" id="to-method">how this Atlas is built →</button></p>' +
        '<div class="prompt-list">' +
          '<button type="button" class="prompt-btn" data-q="sympathetic nucleation" data-m="all">sympathetic nucleation</button>' +
          '<button type="button" class="prompt-btn" data-q="optical micrograph ferrite" data-m="figures">optical micrograph ferrite</button>' +
          '<button type="button" class="prompt-btn" data-q="" data-m="relations" data-rel="same_alloy">same_alloy relations (default-safe demo)</button>' +
          '<button type="button" class="prompt-btn" data-q="Are there negative results about bainite?" data-m="ask">Are there negative results about bainite?</button>' +
          '<button type="button" class="prompt-btn" data-q="What is the boiling point of mercury?" data-m="ask">off-topic guard test (mercury)</button>' +
        '</div>' +
      '</section>';
      $$(".prompt-btn", out).forEach(b => b.addEventListener("click", () => go("#/search" + qs({ mode: b.dataset.m, q: b.dataset.q, relation: b.dataset.rel || "" }))));
      if ($("#to-method")) $("#to-method").onclick = () => go("#/method");
      return;
    }

    if (mode === "relations") {
      const allRel = DATA.demo.relations || [];
      const rows = filterDemoRelations(q, params);
      const defaultRows = allRel.filter(relationDefaultVisible).filter(r => !params.scope || r.scope === params.scope);
      const hidden = Math.max(0, allRel.filter(r => (!params.scope || r.scope === params.scope) && (!params.kind || r.kind === params.kind) && (!params.relation || r.relation === params.relation)).length - rows.length);
      out.innerHTML = '<p class="muted" style="margin:0 0 8px">This shows the relationships between demo records. Each row carries its rule and provenance; rejected and flagged rows stay hidden until you include them.</p>' +
        '<div class="row" style="margin-bottom:8px"><span class="num"><strong>' + rows.length + '</strong> relationships between demo records</span>' +
        (hidden ? '<span class="chip dashed">' + hidden + ' flagged / uncertain / rejected hidden by default</span>' : '<span class="chip">quote-free metadata</span>') +
        '<span class="spacer"></span><span class="muted" style="font-size:12px">REAL aggregate counts live in library / map</span></div>' +
        (rows.length ? rows.map(relationCard).join("") : '<div class="card muted">No matching demo relationships under current filter. Try a broader term or clear the filters.</div>');
      return;
    }

    if (mode === "ask") {
      out.innerHTML = q ? answerCard(runDemoAsk(q)) : '<p class="muted">Enter a question above.</p>';
      wireCards(out);
      return;
    }

    if (mode === "claims") {
      const cHits = searchDemoClaims(q, { claim_type: params.claim_type, morphology: params.morphology });
      let html = '<div class="row" style="margin-bottom:8px"><span class="num"><strong>' + cHits.length + '</strong> directly related demo claims</span><span class="chip dashed">SYNTHETIC / DEMO</span></div>' +
        (cHits.length ? cHits.map(x => claimCard(x.row)).join("") : '<div class="card muted">No matching demo claims. Try a broader term, clear claim type or morphology, or switch to all.</div>');
      if (incP9) {
        const caHits = searchDemoCatchall(q, incCov);
        html += '<div class="sec-head"><h2>p9 catch-all (' + caHits.length + (incCov ? ", incl. covered" : ", deduped") + ')</h2></div>' +
          (caHits.length ? caHits.map(x => catchallCard(x.row)).join("") : '<div class="card muted">No matching P9 statements. Try a broader term, or turn include p9 catch-all on or off.</div>');
      }
      out.innerHTML = html;
      wireCards(out);
      return;
    }

    if (mode === "figures") {
      const fHits = searchDemoFigures(q, { type: params.type, tag: params.tag });
      out.innerHTML = '<div class="row" style="margin-bottom:8px"><span class="num"><strong>' + fHits.length + '</strong> related demo figures</span><span class="chip dashed">SYNTHETIC / DEMO</span></div>' +
        '<div class="fig-grid">' + (fHits.length ? fHits.map(x => figureCard(x.row)).join("") : '<div class="card muted">No matching demo figures. Try a broader description, or clear the figure type or tag filter.</div>') + '</div>';
      wireCards(out);
      return;
    }

    // Unified 'all'
    const cHits = searchDemoClaims(q, {});
    const fHits = searchDemoFigures(q, {});
    const ans = q ? runDemoAsk(q) : null;
    let html = "";
    if (ans && (ans.found || looksLikeQuestion(q))) {
      html += answerCard(ans, true);
    }
    html += '<div class="sec-head"><h2>directly related claims <span class="muted num">(' + cHits.length + ')</span></h2>' +
      (cHits.length > 5 ? '<button type="button" class="link" id="more-claims">all ' + cHits.length + ' demo claims →</button>' : "") + '</div>' +
      (cHits.length ? cHits.slice(0, 5).map(x => claimCard(x.row)).join("") : '<p class="muted">No matching demo claims. Try a broader term or switch mode.</p>');
    html += '<div class="sec-head"><h2>related figures <span class="muted num">(' + fHits.length + ')</span></h2>' +
      (fHits.length > 4 ? '<button type="button" class="link" id="more-figs">all ' + fHits.length + ' figures →</button>' : "") + '</div>' +
      (fHits.length ? '<div class="fig-grid">' + fHits.slice(0, 4).map(x => figureCard(x.row)).join("") + '</div>' : '<p class="muted">No matching demo figures. Try a broader description or switch mode.</p>');
    const rHits = filterDemoRelations(q, {});
    html += '<div class="sec-head"><h2>relationships between demo records <span class="muted num">(' + rHits.length + ')</span></h2>' +
      '<button type="button" class="link" id="more-rels">all relationships →</button></div>' +
      (rHits.length ? rHits.slice(0, 3).map(relationCard).join("") : '<p class="muted">No matching demo relationships. Try a broader term or clear the filters.</p>');
    out.innerHTML = html;
    if ($("#more-claims")) $("#more-claims").onclick = () => go("#/search" + qs({ mode: "claims", q }));
    if ($("#more-figs")) $("#more-figs").onclick = () => go("#/search" + qs({ mode: "figures", q }));
    if ($("#more-rels")) $("#more-rels").onclick = () => go("#/search" + qs({ mode: "relations", q }));
    wireCards(out);
  }

  /* ---------------------------------------------------------------- TAB 3: HOW IT WORKS (open method) */
  function methodValues(m) {
    const c = (m && m.counts) || {}, v = (m && m.verification) || {}, t = v.tiers || {}, e = (m && m.relations_export) || {};
    const vals = {};
    Object.keys(c).forEach(k => { vals[k] = fmt(c[k]); });
    vals.tier_exact = fmt(t.exact || 0);
    vals.tier_normalised = fmt(t.normalised || 0);
    vals.tier_not_found = fmt(t.not_found || 0);
    vals.pin_checks = fmt(e.pin_checks ?? 0);
    vals.pin_checks_passed = fmt(e.pin_checks_passed ?? 0);
    vals.stores_pinned = fmt(e.stores_pinned ?? 0);
    vals.pins_verified = fmt(e.pins_verified ?? e.stores_pinned ?? 0);
    vals.pin_stale_count = fmt(e.pin_stale_releases || 0);
    vals.pin_status_note = e.pin_status_note || "";
    vals.raw_relations_total = fmt(e.raw_relations_total || 0);
    vals.raw_methods = fmt(e.raw_methods || 0);
    vals.dropped_relations = fmt(e.dropped_relations || 0);
    vals.dropped_methods = fmt(e.dropped_methods || 0);
    vals.dropped_external_relations = fmt(e.dropped_external_relations || 0);
    vals.dropped_unlinked_relations = fmt(e.dropped_unlinked_relations || 0);
    vals.dropped_external_methods = fmt(e.dropped_external_methods || 0);
    vals.dropped_unlinked_methods = fmt(e.dropped_unlinked_methods || 0);
    vals.relation_export_version = e.export_version || "";
    vals.rule_version = e.rule_version || "";
    vals.judge_version = e.judge_version || "";
    vals.cross_release_version = e.cross_release_version || "";
    vals.manifest_counts_verified = e.manifest_counts_verified ? "yes" : "no";
    vals.claim_claim_version = e.claim_claim_version || "";
    vals.claim_claim_judge_version = e.claim_claim_judge_version || "";
    const cat = (m && m.catalogue) || {}, sp = (m && m.scope_provenance) || {};
    const rels = (m && m.releases) || [];
    const grp = r => r.group || ((r.label === "H2 wave 4a") ? "wave_4a" : "core");
    const sumP = g => rels.filter(r => grp(r) === g).reduce((a, r) => a + (Number(r.papers) || 0), 0);
    vals.core_papers = fmt(sumP("core"));
    vals.wave4_papers = fmt(sumP("wave_4a"));
    vals.extended_papers = fmt(sumP("wave_4a"));
    vals.later_papers = fmt(sumP("later_wave"));
    vals.core_releases = fmt(rels.filter(r => grp(r) === "core").length);
    vals.wave4_releases = fmt(rels.filter(r => grp(r) === "wave_4a").length);
    vals.extended_releases = fmt(rels.filter(r => grp(r) === "wave_4a").length);
    vals.later_releases = fmt(rels.filter(r => grp(r) === "later_wave").length);
    vals.catalogue_source_sha256 = cat.source_catalogue_sha256 || "";
    vals.catalogue_snapshot_sha256 = cat.snapshot_sha256 || "";
    vals.catalogue_snapshot_date = cat.snapshot_date || "";
    vals.catalogue_mapped = fmt(cat.mapped || 0);
    vals.catalogue_non_pt = fmt(cat.non_pt || 0);
    vals.catalogue_unmatched = fmt(cat.unmatched || 0);
    vals.withdrawn_strays = fmt(sp.withdrawn_off_category_strays ?? 49);
    vals.future_waves = sp.future_waves || "none (waves 4h-13h synced)";
    return vals;
  }

  function fillTpl(text, vals) {
    return String(text == null ? "" : text).replace(/\{\{(\w+)\}\}/g, (_, k) =>
      (vals[k] !== undefined && vals[k] !== null) ? String(vals[k]) : "");
  }

  function methodPageHtml(m) {
    const c = (m && m.counts) || {}, ver = (m && m.verification) || {}, exp = (m && m.relations_export) || {};
    const rels = (m && m.releases) || [], ct = (m && m.content) || {};
    const vals = methodValues(m);
    const T = s => esc(fillTpl(s, vals));
    const card = (items, cls) => (items || []).map(x => `<article class="method-card ${cls || ""}">
      <div class="row"><h3>${T(x.title)}</h3>${x.tag ? `<span class="chip">${T(x.tag)}</span>` : ""}</div>
      <p>${T(x.text)}</p></article>`).join("");
    const stats = [
      ["papers", c.papers], ["claims", c.claims], ["cases", c.cases], ["figures", c.figures],
      ["P9 catch-all", c.catchall], ["default-visible relations", c.relations_default_visible],
      ["claim–claim edges", c.claim_claim_total], ["frozen releases", c.releases],
    ].map(([lbl, n]) => `<span><b>${fmt(n)}</b> ${esc(lbl)}</span>`).join("");
    const flow = (ct.flow || []).map((f, i) => `<li class="flow-step">
      <div class="flow-num" aria-hidden="true">${esc(f.step || (i + 1))}</div>
      <div class="flow-card">
        <div class="row between"><h3>${esc(f.title)}</h3><span class="chip">${esc(f.badge || "")}</span></div>
        <p>${T(f.text)}</p>
      </div></li>`).join("");
    const lanes = (ct.lanes || []).map(l => `<article class="method-lane lane-${esc(l.key || "")}">
      <div class="row between"><h3>${esc(l.title)}</h3><span class="chip ${l.key === "deterministic" ? "strong" : (l.key === "llm-judged" ? "warn" : "")}">${esc(l.tag || "")}</span></div>
      <ul>${(l.items || []).map(x => `<li>${T(x)}</li>`).join("")}</ul></article>`).join("");
    const groupLbl = g => g === "wave_4a" ? "wave 4a (cleaned PT)" : (g === "later_wave" ? "later released waves" : (g === "core" ? "core waves 1-3" : ""));
    const releaseRows = rels.map(r => `<tr>
      <td>${esc(r.label || r.name || "release")}${(r.group || r.label) ? ` <span class="chip">${esc(groupLbl(r.group || ((r.label === "H2 wave 4a") ? "wave_4a" : "core")))}</span>` : ""}</td>
      <td>${esc(r.role || "")}${r.kind ? ` · ${esc(r.kind)}` : ""}</td>
      <td class="num">${fmt(r.papers)}</td><td class="num">${fmt(r.claims)}</td>
      <td class="num">${fmt(r.catchall)}</td><td class="num">${fmt(r.figures)}</td>
      <td><code class="hash" title="${esc(r.manifest_sha256 || "")}">${esc(r.manifest_sha256 || "—")}</code></td>
    </tr>`).join("");
    const exportRows = [
      ["export version", exp.export_version], ["rule version", exp.rule_version],
      ["cross-release version", exp.cross_release_version], ["judge version", exp.judge_version],
      ["claim-claim version", exp.claim_claim_version], ["claim-claim judge version", exp.claim_claim_judge_version],
      ["export manifest SHA-256", exp.manifest_sha256], ["export database SHA-256", exp.sqlite_sha256],
      ["export schema SHA-256", exp.schema_sha256],
      ["catalogue source SHA-256", ((m || {}).catalogue || {}).source_catalogue_sha256],
      ["catalogue snapshot SHA-256", ((m || {}).catalogue || {}).snapshot_sha256],
    ].filter(x => x[1]).map(([k, v]) => `<tr><td>${esc(k)}</td><td><code class="hash">${esc(v)}</code></td></tr>`).join("");
    const extraExport = exp.pin_checks || exp.stores_pinned
      ? `<div class="row" style="gap:6px;margin-top:6px">
          <span class="chip">${fmt(exp.pin_checks_passed != null ? exp.pin_checks_passed : (exp.pin_checks || 0))}/${fmt(exp.pin_checks || 0)} pin checks passed</span>
          <span class="chip strong">${fmt(exp.pins_verified != null ? exp.pins_verified : (exp.stores_pinned || 0))}/${fmt(exp.pins_total != null ? exp.pins_total : (exp.stores_pinned || 0))} pins verified</span>
          <span class="chip ${exp.pin_stale_releases ? "warn" : "strong"}">${fmt(exp.pin_stale_releases || 0)} stale</span>
          <span class="chip ${exp.manifest_counts_verified ? "strong" : "warn"}">manifest counts ${exp.manifest_counts_verified ? "verified" : "unverified"}</span>
          ${exp.export_pin_verified ? `<span class="chip strong">export pin verified</span>` : ""}
          ${ver.smoke_gate ? `<span class="chip">${esc(ver.smoke_gate.label || "smoke gate")}</span>` : ""}
        </div>${exp.pin_status_note ? `<div class="method-callout"><strong>Pin verification.</strong> ${esc(exp.pin_status_note)}</div>` : ""}` : "";
    const openness = (ct.openness || []).map(x => `<li>${T(x)}</li>`).join("");
    const scopeNotice = ct.scope_notice ? `<div class="scope-notice"><span class="chip strong">catalogue scope</span> <span>${T(ct.scope_notice)}</span></div>` : "";
    const tourWhat = ct.tutorial_what_public || ct.tutorial_what_local || [];
    const tourPanes = ct.tutorial_panes_public || ct.tutorial_panes_local || [];
    const tourSteps = ct.tutorial_steps_public || ct.tutorial_steps_local || [];
    const tourLink = l => `<a class="chip" href="${esc(l.href || '#/search')}">${T(l.label || 'open')}</a>`;
    const tourHtml = tourSteps.length ? `<details class="method-sec" id="m-tutorial"><summary><span class="m-num">00</span><span>${esc(ct.tutorial_title_public || "Quick guided example")}</span><span class="muted">optional quick tour</span></summary>
        <div class="method-sec-body">
          <p class="muted">${T(ct.tutorial_intro_public || "")}</p>
          <h3 style="margin-top:10px">${esc(ct.tutorial_what_title || "What you can do here")}</h3>
          <ul class="method-list tour-what">${(tourWhat || []).map(x => `<li>${T(x)}</li>`).join("")}</ul>
          <h3 style="margin-top:10px">What each part means</h3>
          <div class="method-grid">${tourPanes.map(p => `<article class="method-card"><div class="row"><h3>${T(p.area)}</h3></div><p>${T(p.text)}</p></article>`).join("")}</div>
          <h3 style="margin-top:14px">Worked example</h3>
          <ol class="tour-steps">${tourSteps.map((st, i) => `<li class="tour-step">
            <div class="tour-num" aria-hidden="true">${i + 1}</div>
            <article class="tour-card">
              <h3>${T(st.title)}</h3>
              <p>${T(st.what)}</p>
              <p class="tour-try"><span class="chip strong">Try it</span> <span>${T(st.try)}</span>${(st.links || []).length ? `<span class="tour-links">${(st.links || []).map(tourLink).join("")}</span>` : ""}</p>
              <details class="tour-notes">
                <summary>Means / does NOT mean</summary>
                <dl>
                  <div><dt>What you should see</dt><dd>${T(st.see)}</dd></div>
                  <div><dt>What it means</dt><dd>${T(st.means)}</dd></div>
                  <div><dt>What it does NOT mean</dt><dd>${T(st.not_mean)}</dd></div>
                </dl>
              </details>
            </article></li>`).join("")}</ol>
        </div></details>` : "";

    return `<div class="method-shell view-enter">
      <header class="method-hero">
        <div class="eyebrow">${esc(ct.eyebrow || "open method")}</div>
        <h1>${esc(ct.title || "How Metallurgy Atlas works")}</h1>
        <p class="lede">${esc(ct.lede || "")}</p>
        <div class="method-stats">${stats}</div>
        ${scopeNotice}
        <nav class="method-jump" aria-label="Jump to method sections">
          <button type="button" class="prompt-btn" data-method-open="m-tutorial">quick tour</button>
          <button type="button" class="prompt-btn" data-method-open="m-inside">what's inside</button>
          <button type="button" class="prompt-btn" data-method-open="m-checks">checks &amp; gates</button>
          <button type="button" class="prompt-btn" data-method-open="m-graph">graph layers</button>
          <button type="button" class="prompt-btn" data-method-open="m-limits">limits</button>
          <button type="button" class="prompt-btn" data-method-open="m-repro">pins</button>
          <button type="button" class="prompt-btn" data-method-open="m-open">openness</button>
        </nav>
      </header>

      <section class="method-flow" aria-label="${esc(ct.flow_title || "Extraction pipeline")}">
        <div class="sec-head"><h2>${esc(ct.flow_title || "From PDF to searchable claim")}</h2><span class="muted">pipeline overview</span></div>
        <p class="muted method-intro">${esc(ct.flow_intro || "")}</p>
        <ol class="flow-list">${flow}</ol>
      </section>

      <section class="method-lanes-sec" aria-label="${esc(ct.lanes_title || "Deterministic vs extracted vs judged")}">
        <div class="sec-head"><h2>${esc(ct.lanes_title || "")}</h2></div>
        <p class="muted method-intro">${esc(ct.lanes_intro || "")}</p>
        <div class="method-lanes">${lanes}</div>
      </section>

      <section class="method-details" aria-label="Method details">
        ${tourHtml}
        <details class="method-sec" id="m-inside"><summary><span class="m-num">01</span><span>${esc(ct.contains_title || "What the Atlas contains")}</span><span class="muted">counts generated from this index</span></summary>
          <div class="method-sec-body"><p class="muted">${esc(ct.contains_intro || "")}</p><div class="method-grid">${card(ct.contains)}</div></div></details>
        <details class="method-sec" id="m-checks"><summary><span class="m-num">02</span><span>${esc(ct.checks_title || "Checks and gates")}</span><span class="muted">anchoring · schema · invariants · pins</span></summary>
          <div class="method-sec-body"><p class="muted">${esc(ct.checks_intro || "")}</p><div class="method-grid">${card(ct.checks)}</div></div></details>
        <details class="method-sec" id="m-graph"><summary><span class="m-num">03</span><span>${esc(ct.graph_title || "Reading the graph layers")}</span><span class="muted">provenance ≠ rule links ≠ judge overlay</span></summary>
          <div class="method-sec-body"><p class="muted">${esc(ct.graph_intro || "")}</p><div class="method-grid">${card(ct.graph_layers)}</div></div></details>
        <details class="method-sec" id="m-local"><summary><span class="m-num">04</span><span>${esc(ct.local_title || "What is public, what is local-only")}</span><span class="muted">public-safe slice</span></summary>
          <div class="method-sec-body"><p class="muted">${esc(ct.local_intro || "")}</p><div class="method-grid">${card(ct.local_public)}</div></div></details>
        <details class="method-sec" id="m-limits"><summary><span class="m-num">05</span><span>${esc(ct.limits_title || "What we do not claim")}</span><span class="muted">honest limits</span></summary>
          <div class="method-sec-body"><p class="muted">${esc(ct.limits_intro || "")}</p><div class="method-grid">${card(ct.limits)}</div></div></details>
        <details class="method-sec" id="m-ui"><summary><span class="m-num">06</span><span>${esc(ct.ui_title || "Reading claims, evidence & relationships in the UI")}</span><span class="muted">how to read the screen</span></summary>
          <div class="method-sec-body"><div class="method-grid">${card(ct.ui_guide_public || ct.ui_guide)}</div></div></details>
        <details class="method-sec" id="m-repro"><summary><span class="m-num">07</span><span>${esc(ct.repro_title || "Reproducibility, releases & pins")}</span><span class="muted">${fmt(c.releases)} releases · ${esc(exp.export_version || "relations export")}</span></summary>
          <div class="method-sec-body">
            <p class="muted">${T(ct.repro_intro || "")}</p>
            <div class="table-scroll"><table class="slim method-table"><thead><tr><th>release</th><th>role</th><th>papers</th><th>claims</th><th>P9</th><th>figures</th><th>manifest SHA-256 pin</th></tr></thead><tbody>${releaseRows}</tbody></table></div>
            <h3 style="margin-top:14px">relation export pins</h3>
            <div class="table-scroll"><table class="slim method-table"><tbody>${exportRows}</tbody></table></div>
            ${extraExport}
          </div></details>
        <details class="method-sec" id="m-open"><summary><span class="m-num">08</span><span>${esc(ct.openness_title || "Openness")}</span><span class="muted">open method · proposals only</span></summary>
          <div class="method-sec-body"><ul class="method-list">${openness}</ul>
            <div class="method-callout"><strong>Openness note.</strong> The method and schemas are open with the project; releases are versioned and pinned; collaboration and credit ideas are proposals only — there is no leaderboard or account system.</div>
          </div></details>
      </section>
    </div>`;
  }

  function wireMethod(root) {
    $$("[data-method-open]", root).forEach(btn => btn.addEventListener("click", () => {
      const el = document.getElementById(btn.dataset.methodOpen);
      if (!el) return;
      el.open = true;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }));
    $$("details.method-sec", root).forEach(d => d.addEventListener("toggle", () => {
      d.classList.toggle("open", d.open);
    }));
  }

  function viewMethod() {
    const m = DATA.method || {
      content: {}, counts: DATA.overview || {}, releases: DATA.releases || [],
      verification: {}, relations_export: {},
    };
    app.innerHTML = methodPageHtml(m);
    wireMethod(app);
  }

  /* ---------------------------------------------------------------- TAB 2: LIBRARY / MAP */
  function buildRealPaperGraph() {
    const papers = DATA.papers || [];
    const nodes = papers.map(p => ({
      id: p.pid,
      label: (p.first_author || "paper") + (p.year ? " " + p.year : ""),
      title: p.title,
      first_author: p.first_author || "unknown",
      year: p.year || null,
      venue: p.venue || "other",
      doi: p.doi || "",
      wave_group: p.wave_group || "",
      catalogue_category: p.catalogue_category || "",
      scope_pt: Boolean(p.scope_pt),
      real: true,
    }));
    const byVenue = {};
    const byAuthor = {};
    nodes.forEach(n => {
      if (n.venue && n.venue !== "other") (byVenue[n.venue] = byVenue[n.venue] || []).push(n.id);
      if (n.first_author && n.first_author !== "unknown") (byAuthor[n.first_author] = byAuthor[n.first_author] || []).push(n.id);
    });
    const edges = [];
    const seen = new Set();
    function addLink(a, b, label, weight) {
      const k = a < b ? a + "|" + b : b + "|" + a;
      if (seen.has(k) || a === b) return;
      seen.add(k);
      edges.push({ a, b, label, weight });
    }
    Object.keys(byAuthor).forEach(au => {
      const ids = byAuthor[au];
      for (let i = 0; i < ids.length - 1 && i < 6; i++) addLink(ids[i], ids[i + 1], "author: " + au, 3);
    });
    Object.keys(byVenue).forEach(v => {
      const ids = byVenue[v];
      for (let i = 0; i < ids.length - 1 && i < 8; i++) addLink(ids[i], ids[i + 1], v, 1);
    });
    return { nodes, edges };
  }

  function buildDemoConceptGraph() {
    const papers = (DATA.demo.papers || []).map(p => ({
      id: p.dpid, label: (p.first_author || p.dpid) + " " + p.year, title: p.title,
      first_author: p.first_author, year: p.year, venue: p.venue, doi: "", real: false,
    }));
    const edges = [];
    const byMorph = {};
    (DATA.demo.claims || []).forEach(c => {
      (byMorph[c.morphology] = byMorph[c.morphology] || new Set()).add(c.paper);
    });
    Object.keys(byMorph).forEach(m => {
      const arr = Array.from(byMorph[m]);
      for (let i = 0; i < arr.length; i++) {
        for (let j = i + 1; j < arr.length; j++) edges.push({ a: arr[i], b: arr[j], label: m, weight: 2 });
      }
    });
    return { nodes: papers, edges };
  }

  function viewLibrary(params) {
    const ov = DATA.overview || {};
    const realPapers = DATA.papers || [];
    const years = Array.from(new Set(realPapers.map(p => p.year).filter(Boolean))).sort((a, b) => b - a);
    const renderBars = (items, limit) => {
      const list = (items || []).slice(0, limit || 8);
      const mx = Math.max(1, ...list.map(x => x.count || 0));
      return list.map(x => '<div class="bar-row"><span class="bar-lbl" title="' + esc(x.value) + '">' + esc(x.value) + '</span><div class="bar-track"><div class="bar-fill" style="width:' + Math.max(3, Math.round((x.count / mx) * 100)) + '%"></div></div><span class="bar-val">' + fmt(x.count) + '</span></div>').join("");
    };

    app.innerHTML = '<div class="view-enter">' +
      '<div class="overview-strip">' +
        '<div class="overview-nums">' +
          '<span class="chip strong">REAL AGGREGATES</span>' +
          '<span><b>' + fmt(ov.papers) + '</b> papers</span>' +
          '<span><b>' + fmt(ov.claims) + '</b> claims</span>' +
          '<span><b>' + fmt(ov.figures) + '</b> figures' + (ov.figure_text_with_text ? ' (' + fmt(ov.figure_text_with_text) + ' text)' : '') + '</span>' +
          '<span title="' + fmt(ov.relations_total) + ' total · ' + fmt(ov.relations_hidden_review) + ' flagged/rejected hidden · ' + fmt(ov.relations_methods) + ' methods"><b>' + fmt(ov.relations_default_visible || ov.relations) + '</b> relations</span>' +
          '<span><b>' + fmt(ov.catchall) + '</b> p9</span>' +
          '<span><b>' + fmt(ov.releases) + '</b> releases</span>' +
        '</div>' +
        '<button type="button" class="link" id="toggle-ov">corpus breakdown ▾</button>' +
      '</div>' +
      (function () {
        var rls = DATA.releases || [];
        if (!rls.length) return '';
        var grp = function (r) { return r.group || (String(r.label || '').indexOf('4a') >= 0 ? 'wave_4a' : 'core'); };
        var cp = rls.filter(function (r) { return grp(r) === 'core'; }).reduce(function (a, r) { return a + Number(r.papers || 0); }, 0);
        var wp = rls.filter(function (r) { return grp(r) === 'wave_4a'; }).reduce(function (a, r) { return a + Number(r.papers || 0); }, 0);
        var lp = rls.filter(function (r) { return grp(r) === 'later_wave'; }).reduce(function (a, r) { return a + Number(r.papers || 0); }, 0);
        var cat = DATA.catalogue || {};
        return '<div class="scope-note"><span class="chip strong">catalogue scope</span> <span>Catalogue-synced phase-transformation scope: <b>' + fmt(ov.papers) + '</b> active H2 papers in <b>' + fmt(rls.length) + '</b> active releases (' + fmt(cp) + ' waves 1-3 + ' + fmt(wp) + ' cleaned wave 4a + ' + fmt(lp) + ' waves 4-13) — all mapped to held catalogue PT rows (status have + is_phase_transformation true; ' + fmt(cat.scope_pt_have || 0) + '/' + fmt(cat.papers_total || ov.papers) + ' mapped, ' + fmt(cat.non_pt || 0) + ' non-PT). Wave 4b was withdrawn after removing 49 off-category strays; every release in this snapshot is pinned and filtered by the catalogue scope (snapshot ' + esc(cat.snapshot_date || '') + '). <button type="button" class="link" onclick="go(\'#/method\')">how it works</button>.</span></div>';
      })() +
      '<div id="ov-details" class="overview-details hidden">' +
        '<div class="row" style="gap:14px;margin-bottom:10px;font-size:12px;color:var(--ink-2)">' +
          '<span><b>' + fmt(ov.cases) + '</b> cases</span>' +
          '<span><b>' + fmt(ov.measurements) + '</b> measurements</span>' +
          '<span><b>' + fmt(ov.parameters) + '</b> parameters</span>' +
          '<span><b>' + fmt(ov.equations) + '</b> equations</span>' +
          '<span><b>' + fmt(ov.evidence) + '</b> evidence</span>' +
          '<span><b>' + fmt(ov.computations) + '</b> computations</span>' +
          '<span><b>' + fmt(ov.materials) + '</b> materials</span>' +
          '<span><b>' + fmt(ov.processings) + '</b> processings</span>' +
          (ov.relations_methods ? '<span><b>' + fmt(ov.relations_methods) + '</b> methods</span>' : '') +
          (ov.relations_judged ? '<span><b>' + fmt(ov.relations_judged) + '</b> judged (' + fmt(ov.relations_accept) + ' accept / ' + fmt(ov.relations_reject) + ' reject / ' + fmt(ov.relations_uncertain) + ' uncertain)</span>' : '') +
          (ov.claim_claim_total ? '<span><b>' + fmt(ov.claim_claim_total) + '</b> claim–claim edges (' + fmt(ov.claim_claim_direct_judged) + ' direct judged / ' + fmt(ov.claim_claim_needs_review) + ' uncertain / ' + fmt(ov.claim_claim_hidden_rejected) + ' rejected hidden)</span>' : '') +
          (ov.catchall_uncovered ? '<span><b>' + fmt(ov.catchall_uncovered) + '</b> p9 uncovered</span>' : '') +
        '</div>' +
        '<div class="bars-grid">' +
          '<div><h3>claim types (real)</h3>' + renderBars(DATA.facets.claim_type, 8) + '</div>' +
          '<div><h3>figure types (real)</h3>' + renderBars(DATA.facets.figure_type, 8) + '</div>' +
          ((DATA.facets.relation_kind_relation || []).length ? '<div><h3>relations by kind (real, default-visible)</h3>' + renderBars((DATA.facets.relation_kind_relation || []).filter(x => (x.count || 0) > 0).map(x => ({ value: x.kind + ":" + x.relation + (x.scope === "cross_release" ? " (cross)" : ""), count: x.count })), 8) + '</div>' : '') +
        '</div>' +
        ((DATA.facets.relation_cross_wave || []).length ? '<div style="margin-top:10px;padding-top:8px;border-top:1px solid var(--line)" class="row">' +
          '<span class="muted">cross-release relation overview (real, default-visible):</span>' +
          (DATA.facets.relation_cross_wave || []).map(x => {
            const br = x.by_relation || {};
            const bits = [];
            if (br.same_work) bits.push(fmt(br.same_work) + " work");
            if (br.same_claim) bits.push(fmt(br.same_claim) + " claim");
            if (br.same_alloy) bits.push(fmt(br.same_alloy) + " alloy");
            if (br.earlier_than) bits.push(fmt(br.earlier_than) + " earlier");
            return '<span class="chip">' + esc(x.a) + ' ↔ ' + esc(x.b) + ': ' + esc(bits.slice(0, 3).join(", ")) + '</span>';
          }).join("") +
        '</div>' : '') +
        '<div style="margin-top:12px;padding-top:8px;border-top:1px solid var(--line)" class="row">' +
          '<span class="muted">releases:</span>' +
          (DATA.releases || []).map((r, i) => '<span class="chip">' + esc(r.label || ('wave ' + (i + 1))) + ' · ' + fmt(r.papers) + ' papers · ' + fmt(r.claims) + ' claims' + (r.figures ? ' · ' + fmt(r.figures) + ' figs' : '') + (r.group ? ' · ' + esc(r.group === 'wave_4a' ? 'wave 4a cleaned PT' : (r.group === 'core' ? 'core waves 1-3' : 'later released waves')) : '') + '</span>').join("") +
        '</div>' +
      '</div>' +
      '<section class="rwin" id="map-win">' +
        '<div class="rwin-head">' +
          '<span class="rwin-title">paper &amp; knowledge map</span>' +
          '<span class="muted num" id="map-meta"></span>' +
          '<div class="rwin-controls">' +
            '<select id="map-source" aria-label="Map source"><option value="real">real papers (' + realPapers.length + ')</option><option value="demo">synthetic demo map</option></select>' +
            '<select id="map-axis" aria-label="Map grouping"><option value="venue">group: venue</option><option value="free">free layout</option></select>' +
            '<input type="search" id="map-find" placeholder="highlight author or title…" aria-label="Highlight on map">' +
            '<button type="button" class="link" id="map-toggle">hide</button>' +
          '</div>' +
        '</div>' +
        '<div class="rwin-body" id="map-body">' +
          '<div class="rgraph">' +
            '<div class="rgraph-stage">' +
              '<svg id="map-svg" class="rgraph-svg" viewBox="0 0 920 440" role="img" aria-label="Interactive paper map"></svg>' +
              '<div class="rgraph-zoom">' +
                '<button type="button" id="mz-out" aria-label="Zoom out">−</button>' +
                '<button type="button" id="mz-fit">fit</button>' +
                '<button type="button" id="mz-in" aria-label="Zoom in">+</button>' +
              '</div>' +
            '</div>' +
            '<aside id="map-side" class="rgraph-side"></aside>' +
          '</div>' +
        '</div>' +
      '</section>' +
      '<div class="sec-head">' +
        '<h2>papers <span class="muted num" id="lib-count">(' + fmt(realPapers.length) + ')</span> <span class="chip">REAL METADATA</span></h2>' +
        '<div class="row">' +
          '<input type="search" id="lib-q" value="' + esc(params.q || "") + '" placeholder="filter papers by title, author, venue or DOI…" aria-label="Filter papers" >' +
          '<select id="lib-year" aria-label="Filter by year"><option value="">all years</option>' + years.map(y => '<option value="' + y + '">' + y + '</option>').join("") + '</select>' +
          '<select id="lib-scope" aria-label="Filter by catalogue scope"><option value="">scope: all</option><option value="pt">catalogue PT · have (' + fmt((DATA.catalogue || {}).scope_pt_have || realPapers.length) + ')</option><option value="non_pt">non-PT (' + fmt((DATA.catalogue || {}).non_pt || 0) + ')</option></select>' +
          '<select id="lib-wave" aria-label="Filter by wave provenance"><option value="">all waves (catalogue PT)</option><option value="core">core waves 1-3 (' + fmt(realPapers.filter(p => p.wave_group === "core").length) + ')</option><option value="wave_4a">wave 4a cleaned PT (' + fmt(realPapers.filter(p => p.wave_group === "wave_4a").length) + ')</option><option value="later_wave">later released waves (' + fmt(realPapers.filter(p => p.wave_group === "later_wave").length) + ')</option></select>' +
          '<select id="lib-sort" aria-label="Sort papers"><option value="year">sort: newest</option><option value="author">sort: author</option></select>' +
        '</div>' +
      '</div>' +
      '<div id="lib-list"></div>' +
      '<div id="lib-more" style="margin-top:10px;text-align:center"></div>' +
    '</div>';

    $("#toggle-ov").onclick = () => {
      const hidden = $("#ov-details").classList.toggle("hidden");
      $("#toggle-ov").textContent = hidden ? "corpus breakdown ▾" : "corpus breakdown ▴";
    };
    $("#map-toggle").onclick = () => {
      const shut = $("#map-body").classList.toggle("hidden");
      $("#map-win").classList.toggle("shut", shut);
      $("#map-toggle").textContent = shut ? "show" : "hide";
    };

    initMap();
    initPaperList(realPapers);
  }

  function initMap() {
    const svg = $("#map-svg");
    const side = $("#map-side");
    const NS = "http://www.w3.org/2000/svg";
    const W = 920, H = 440;
    let cam = { x: 0, y: 0, k: 1 };
    let selId = null;
    let query = "";
    let src = "real";
    let axis = "venue";
    const gRoot = document.createElementNS(NS, "g");
    svg.replaceChildren(gRoot);

    function sv(tag, attrs) {
      const el = document.createElementNS(NS, tag);
      Object.keys(attrs || {}).forEach(k => el.setAttribute(k, String(attrs[k])));
      return el;
    }

    function renderGraph() {
      const g = src === "demo" ? buildDemoConceptGraph() : buildRealPaperGraph();
      const nodes = g.nodes.map((n, i) => Object.assign({}, n, { idx: i, x: W / 2, y: H / 2 }));
      const byId = {};
      nodes.forEach(n => { byId[n.id] = n; });
      const edges = g.edges.filter(e => byId[e.a] && byId[e.b]);
      const adj = {};
      nodes.forEach(n => { adj[n.id] = []; });
      edges.forEach(e => { adj[e.a].push({ id: e.b, label: e.label }); adj[e.b].push({ id: e.a, label: e.label }); });
      $("#map-meta").textContent = nodes.length + " papers · " + edges.length + " links";

      const years = nodes.map(n => Number(n.year)).filter(Boolean);
      const minY = years.length ? Math.min.apply(null, years) : 1970;
      const maxY = years.length ? Math.max.apply(null, years) : 2025;
      const spanY = Math.max(1, maxY - minY);
      const xForYear = y => y ? 125 + ((Number(y) - minY) / spanY) * (W - 170) : 95;

      const bands = [];
      if (axis === "free") {
        nodes.forEach((n, i) => {
          const ang = i * 2.39996, rad = 28 + Math.sqrt(i + 1) * 24;
          n.x = Math.max(55, Math.min(W - 55, xForYear(n.year) * 0.55 + (W / 2 + Math.cos(ang) * rad) * 0.45));
          n.y = Math.max(45, Math.min(H - 55, H / 2 + Math.sin(ang) * (rad * 0.65)));
        });
      } else {
        const counts = {};
        nodes.forEach(n => { const k = n.venue || "other"; counts[k] = (counts[k] || 0) + 1; });
        const top = Object.entries(counts).filter(x => x[0] !== "other").sort((a, b) => b[1] - a[1]).slice(0, 7).map(x => x[0]);
        const hasOther = nodes.some(n => top.indexOf(n.venue || "other") < 0);
        const list = top.concat(hasOther ? ["other"] : []);
        const rowH = (H - 72) / Math.max(1, list.length);
        list.forEach((lbl, idx) => bands.push({ label: lbl, y: 34 + rowH * (idx + 0.5) }));
        const bandY = Object.fromEntries(bands.map(b => [b.label, b.y]));
        const seen = {};
        nodes.forEach(n => {
          const grp = top.indexOf(n.venue) >= 0 ? n.venue : (list.indexOf("other") >= 0 ? "other" : list[0]);
          const slot = (seen[grp + ":" + (n.year || "x")] = (seen[grp + ":" + (n.year || "x")] || 0) + 1) - 1;
          n.x = Math.max(130, Math.min(W - 40, xForYear(n.year) + ((slot % 3) - 1) * 9));
          n.y = Math.max(24, Math.min(H - 42, (bandY[grp] || H / 2) + (Math.floor(slot / 3) % 2 === 0 ? 1 : -1) * Math.min(rowH * 0.34, 7 + slot * 4)));
        });
      }
      for (let it = 0; it < 20; it++) {
        for (let i = 0; i < nodes.length; i++) {
          for (let j = i + 1; j < nodes.length; j++) {
            const dx = nodes[j].x - nodes[i].x, dy = nodes[j].y - nodes[i].y, d2 = dx * dx + dy * dy;
            if (d2 > 0.01 && d2 < 324) {
              const d = Math.sqrt(d2), f = (18 - d) * 0.35;
              nodes[i].x -= (dx / d) * f; nodes[i].y -= (dy / d) * f;
              nodes[j].x += (dx / d) * f; nodes[j].y += (dy / d) * f;
            }
          }
        }
      }

      gRoot.replaceChildren();
      bands.forEach(b => {
        gRoot.appendChild(sv("line", { x1: 118, y1: b.y, x2: W - 20, y2: b.y, stroke: "var(--line)", "stroke-width": 0.7, "stroke-dasharray": "2 4" }));
        const t = sv("text", { x: 112, y: b.y + 4, "text-anchor": "end", fill: "var(--muted)", "font-size": 10 });
        t.textContent = short(b.label, 20);
        gRoot.appendChild(t);
      });
      if (years.length) {
        gRoot.appendChild(sv("line", { x1: 120, y1: H - 22, x2: W - 30, y2: H - 22, stroke: "var(--line-strong)", "stroke-width": 0.8 }));
        Array.from(new Set([minY, Math.round((minY + maxY) / 2), maxY])).forEach(yr => {
          const tx = xForYear(yr);
          gRoot.appendChild(sv("line", { x1: tx, y1: H - 22, x2: tx, y2: H - 17, stroke: "var(--line-strong)", "stroke-width": 0.8 }));
          const t = sv("text", { x: tx, y: H - 7, "text-anchor": "middle", fill: "var(--muted)", "font-size": 10 });
          t.textContent = String(yr);
          gRoot.appendChild(t);
        });
      }
      const edgeEls = edges.map(e => {
        const a = byId[e.a], b = byId[e.b];
        const l = sv("line", { class: "g-edge", x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: "var(--line-strong)", "stroke-width": 1 });
        l.dataset.a = e.a; l.dataset.b = e.b;
        gRoot.appendChild(l);
        return l;
      });
      const nodeEls = nodes.map(n => {
        const r = n.real ? 5.2 : 7;
        const ng = sv("g", { class: "g-node", transform: "translate(" + n.x.toFixed(1) + "," + n.y.toFixed(1) + ")", style: "cursor:pointer" });
        const c = sv("circle", { r, fill: "var(--paper)", stroke: "var(--ink)", "stroke-width": 1.4 });
        const tt = sv("title"); tt.textContent = n.label + " — " + n.title;
        const lbl = sv("text", { x: r + 4, y: 3.5, fill: "var(--ink-2)", "font-size": 10 }); lbl.textContent = n.label;
        ng.append(tt, c, lbl);
        ng.addEventListener("click", ev => { ev.stopPropagation(); selId = selId === n.id ? null : n.id; paint(); });
        gRoot.appendChild(ng);
        return { ng, c, lbl, n };
      });

      function paint() {
        const nbrs = new Set(selId ? (adj[selId] || []).map(x => x.id) : []);
        if (selId) nbrs.add(selId);
        const q = query.trim().toLowerCase();
        nodeEls.forEach(({ ng, c, lbl, n }) => {
          const hitQ = !q || (n.title + " " + n.first_author + " " + n.venue + " " + (n.year || "")).toLowerCase().indexOf(q) >= 0;
          const on = selId ? nbrs.has(n.id) : hitQ;
          ng.style.opacity = on ? "1" : "0.18";
          c.setAttribute("fill", n.id === selId ? "var(--red)" : "var(--paper)");
          lbl.style.opacity = (n.id === selId || (q && hitQ) || (selId && nbrs.has(n.id)) || nodes.length <= 18) ? "1" : "0";
        });
        edgeEls.forEach(l => {
          const on = selId ? (l.dataset.a === selId || l.dataset.b === selId) : !q;
          l.style.opacity = selId ? (on ? "0.9" : "0.05") : (q ? "0.08" : "0.24");
          l.setAttribute("stroke", selId && on ? "var(--red)" : "var(--line-strong)");
        });
        if (!selId || !byId[selId]) {
          const cw = DATA.facets.relation_cross_wave || [];
          const relBar = cw.length ? '<div class="muted" style="font-size:11.5px;margin-top:6px">relation layer overview (real aggregates; individual relation rows are not exported publicly):</div>' +
            '<div class="row" style="gap:4px;margin-top:3px">' + cw.slice(0, 6).map(x => '<span class="chip">' + esc(x.a) + ' ↔ ' + esc(x.b) + ' · ' + fmt(x.total) + '</span>').join("") + '</div>' : "";
          side.innerHTML = '<div class="muted">Click any paper node to inspect its bibliography and connected papers. Keyboard/touch: use the paper list below to open any paper. The map shows public bibliographic links only; the separate relation layer is summarised above/right and in corpus breakdown.</div>' +
            '<div class="row" style="gap:5px"><span class="chip">' + (src === "demo" ? "SYNTHETIC / DEMO" : "REAL METADATA") + '</span><span class="chip">' + nodes.length + ' nodes</span>' +
            '<span class="chip">' + fmt((DATA.overview || {}).relations_default_visible || 0) + ' default-visible relations</span></div>' + relBar;
        } else {
          const n = byId[selId];
          const nl = (adj[selId] || []).slice(0, 8);
          side.innerHTML =
            '<div style="font-weight:500">' + esc(n.title) + '</div>' +
            '<div class="muted" style="font-size:12px">' + esc(n.first_author) + ' · ' + esc(n.year || "–") + (n.venue ? " · " + esc(n.venue) : "") + '</div>' +
            '<div class="row" style="gap:5px">' + (n.scope_pt ? '<span class="chip strong" title="' + esc(n.catalogue_category || "catalogue PT scope") + '">catalogue PT · have</span>' : '') + (n.wave_group ? '<span class="chip" title="provenance group (all active catalogue PT papers stay indexed)">' + esc(n.wave_group === "wave_4a" ? "wave 4a cleaned PT" : (n.wave_group === "later_wave" ? "later released waves" : "core waves 1-3")) + '</span>' : '') + '</div>' +
            '<div class="row"><button type="button" class="go" style="padding:4px 10px" id="map-open-p">open paper</button></div>' +
            (nl.length ? '<div><div class="muted" style="font-size:12px">connected (' + nl.length + ')</div><ul class="rgraph-links">' +
              nl.map(x => '<li><button type="button" class="link" data-j="' + esc(x.id) + '">' + esc(byId[x.id].label) + '</button> <span class="muted" style="font-size:11px">(' + esc(short(x.label, 24)) + ')</span></li>').join("") +
            '</ul></div>' : "");
          $("#map-open-p").onclick = () => openPaperDrawer(n.id);
          $$("[data-j]", side).forEach(b => b.onclick = () => { selId = b.dataset.j; paint(); });
        }
      }

      svg.onclick = () => { if (selId) { selId = null; paint(); } };
      $("#map-find").oninput = e => { query = e.target.value; paint(); };
      gRoot.setAttribute("transform", "translate(" + cam.x.toFixed(1) + "," + cam.y.toFixed(1) + ") scale(" + cam.k.toFixed(3) + ")");
      paint();
    }

    let drag = null;
    svg.addEventListener("mousedown", e => { drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y }; });
    window.addEventListener("mousemove", e => {
      if (!drag) return;
      cam.x = drag.cx + (e.clientX - drag.x); cam.y = drag.cy + (e.clientY - drag.y);
      gRoot.setAttribute("transform", "translate(" + cam.x.toFixed(1) + "," + cam.y.toFixed(1) + ") scale(" + cam.k.toFixed(3) + ")");
    });
    window.addEventListener("mouseup", () => { drag = null; });
    const zoomBy = f => {
      const nk = Math.max(0.65, Math.min(4, cam.k * f));
      cam.x = W / 2 - (W / 2 - cam.x) * (nk / cam.k);
      cam.y = H / 2 - (H / 2 - cam.y) * (nk / cam.k);
      cam.k = nk;
      gRoot.setAttribute("transform", "translate(" + cam.x.toFixed(1) + "," + cam.y.toFixed(1) + ") scale(" + cam.k.toFixed(3) + ")");
    };
    $("#mz-in").onclick = () => zoomBy(1.25);
    $("#mz-out").onclick = () => zoomBy(0.8);
    $("#mz-fit").onclick = () => { cam = { x: 0, y: 0, k: 1 }; gRoot.setAttribute("transform", "translate(0,0) scale(1)"); };
    $("#map-source").onchange = e => { src = e.target.value; selId = null; renderGraph(); };
    $("#map-axis").onchange = e => { axis = e.target.value; renderGraph(); };
    renderGraph();
  }

  function initPaperList(realPapers) {
    let shown = 25;
    function draw() {
      const q = ($("#lib-q").value || "").trim().toLowerCase();
      const yr = $("#lib-year").value;
      const wg = $("#lib-wave").value;
      const scopeF = ($("#lib-scope") || {}).value || "";
      const sort = $("#lib-sort").value;
      let rows = realPapers.filter(p => {
        if (yr && String(p.year || "") !== yr) return false;
        if (wg && (p.wave_group || "") !== wg) return false;
        if (scopeF === "pt" && !p.scope_pt) return false;
        if (scopeF === "non_pt" && p.scope_pt) return false;
        if (q && (p.title + " " + (p.first_author || "") + " " + (p.venue || "") + " " + (p.doi || "")).toLowerCase().indexOf(q) < 0) return false;
        return true;
      });
      rows = rows.slice().sort((a, b) => sort === "author"
        ? String(a.first_author || "").localeCompare(String(b.first_author || ""))
        : ((b.year || 0) - (a.year || 0)) || String(a.first_author || "").localeCompare(String(b.first_author || "")));
      $("#lib-count").textContent = "(" + fmt(rows.length) + ")";
      const slice = rows.slice(0, shown);
      $("#lib-list").innerHTML = slice.length ? slice.map(p =>
        '<div class="paper-row" role="button" data-open-paper="' + esc(p.pid) + '" tabindex="0">' +
          '<div class="paper-row-main">' +
            '<div class="paper-row-title">' + esc(p.title) + '</div>' +
            '<div class="paper-row-sub">' + esc(p.first_author || "–") + ' · ' + esc(p.year || "–") + (p.venue ? " · " + esc(p.venue) : "") + (p.doi ? " · doi " + esc(p.doi) : "") + (p.catalogue_category ? ' · <span class="chip" title="' + esc(p.catalogue_category) + '">' + esc(String(p.catalogue_category).split("/").pop()) + '</span>' : '') + (p.wave_group ? ' · <span class="chip">' + esc(p.wave_group === "wave_4a" ? "wave 4a cleaned PT" : (p.wave_group === "later_wave" ? "later released waves" : "core waves 1-3")) + '</span>' : '') + '</div>' +
          '</div>' +
          '<div class="paper-row-counts"><code>' + esc(p.pid) + '</code></div>' +
        '</div>'
      ).join("") : '<div class="card muted">No matching papers. Try a shorter search, clear the year, scope or wave filter, or switch scope to all.</div>';
      $$("[data-open-paper]", $("#lib-list")).forEach(el => {
        const open = () => openPaperDrawer(el.dataset.openPaper);
        el.onclick = open;
        el.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } };
      });
      $("#lib-more").innerHTML = rows.length > shown ? '<button type="button" class="btn-ghost" id="btn-more-p">show more (' + (rows.length - shown) + ' remaining)</button>' : "";
      if ($("#btn-more-p")) $("#btn-more-p").onclick = () => { shown += 25; draw(); };
    }
    $("#lib-q").oninput = () => { shown = 25; draw(); };
    $("#lib-year").onchange = () => { shown = 25; draw(); };
    $("#lib-scope").onchange = () => { shown = 25; draw(); };
    $("#lib-wave").onchange = () => { shown = 25; draw(); };
    $("#lib-sort").onchange = () => { shown = 25; draw(); };
    draw();
  }

  /* On-demand Paper Detail Drawer */
  function openPaperDrawer(id) {
    const rp = (DATA.papers || []).find(p => p.pid === id);
    const dp = demoPaperMap[id];
    const p = rp || dp;
    if (!p) return;
    const isReal = Boolean(rp);
    const claims = isReal ? (DATA.demo.claims || []).slice(0, 3) : (DATA.demo.claims || []).filter(c => c.paper === dp.dpid);
    const drawer = $("#drawer");
    drawer.onclick = ev => { if (ev.target === drawer) closeDrawer(); };
    drawer.innerHTML = '<div class="drawer-panel">' +
      '<div class="drawer-head">' +
        '<div style="flex:1;min-width:0">' +
          '<div class="row" style="margin-bottom:4px"><span class="chip ' + (isReal ? "strong" : "dashed") + '">' + (isReal ? "REAL METADATA" : "SYNTHETIC / DEMO PAPER") + '</span><code>' + esc(p.pid || p.dpid) + '</code></div>' +
          '<h1 style="margin:0 0 4px">' + esc(p.title) + '</h1>' +
          '<div class="muted" style="font-size:12px">' + esc(p.first_author || "–") + ' · ' + esc(p.year || "–") + (p.venue ? " · " + esc(p.venue) : "") + (p.doi ? ' · <a href="https://doi.org/' + esc(p.doi) + '" target="_blank" rel="noopener">' + esc(p.doi) + '</a>' : "") + '</div>' +
          (isReal && p.catalogue_category ? '<div class="row" style="margin-top:6px;gap:5px"><span class="chip strong" title="' + esc(p.catalogue_category) + '">catalogue: ' + esc(String(p.catalogue_category).replace("papers/01_phase-transformations/solid-state/", "")) + '</span><span class="chip">status ' + esc(p.catalogue_status || "") + ' · is_pt ' + (p.scope_pt ? "true" : "false") + '</span><span class="chip dashed">pinned catalogue snapshot ' + esc((DATA.catalogue || {}).snapshot_date || "") + '</span></div>' : '') +
        '</div>' +
        '<button type="button" class="link" id="close-drawer">close ✕</button>' +
      '</div>' +
      '<div class="drawer-body">' +
        (isReal ? '<p class="muted" style="margin:0 0 12px">Public bibliographic metadata only. No verbatim quotes, claim text, captions, figure crops, or PDFs are exported. Expand below to inspect illustrative <strong>SYNTHETIC / DEMO</strong> claim cards.</p>' +
          '<details class="card"><summary>illustrative synthetic claim cards (' + claims.length + ')</summary><div style="margin-top:10px">' + claims.map(claimCard).join("") + '</div></details>'
          : '<h3>synthetic demo claims for this paper (' + claims.length + ')</h3>' + claims.map(claimCard).join("")) +
      '</div>' +
    '</div>';
    $("#close-drawer").onclick = closeDrawer;
    wireCards(drawer);
    openDialog(drawer);
  }
  function closeDrawer() { closeDialog($("#drawer")); }

  /* On-demand Figure Modal */
  function openFigureModal(id) {
    const f = (DATA.demo.figures || []).find(x => x.id === id);
    if (!f) return;
    const m = $("#modal");
    m.onclick = ev => { if (ev.target === m) closeModal(); };
    m.innerHTML = '<div class="modal-box">' +
      '<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">' + esc(f.id) + ' · ' + esc(f.figure_type) + '</h2><button type="button" class="link" id="close-modal">close ✕</button></div>' +
      '<div style="background:var(--grey-100);border:1px solid var(--line);padding:10px;margin-bottom:10px">' + placeholderSvg(f) + '</div>' +
      '<p style="margin:6px 0">' + esc(f.description) + '</p>' +
      '<div class="row" style="gap:5px"><span class="chip dashed">SYNTHETIC / DEMO</span>' + (f.tags || []).map(t => '<span class="chip">' + esc(t) + '</span>').join("") + '</div>' +
    '</div>';
    $("#close-modal").onclick = closeModal;
    openDialog(m);
  }

  /* On-demand PDF Drop Simulation Modal */
  function openUploadModal() {
    const cfg = DATA.demo.upload_simulation || {};
    const m = $("#modal");
    m.onclick = ev => { if (ev.target === m) closeModal(); };
    m.innerHTML = '<div class="modal-box">' +
      '<div class="row between" style="margin-bottom:8px"><h2 style="margin:0">drop a pdf <span class="chip dashed">PUBLIC DEMO SIMULATION</span></h2><button type="button" class="link" id="close-modal">close ✕</button></div>' +
      '<p class="muted" style="margin:0 0 12px">' + esc(cfg.note || "Browser-only validation.") + ' Checks <code>.pdf</code> suffix, size &le; 60 MB, and <code>%PDF-</code> header locally. Nothing is uploaded or stored.</p>' +
      '<div class="dropzone" id="dz" tabindex="0" role="button">' +
        '<div><strong>drop a pdf here</strong> or click to choose a file</div>' +
        '<div class="muted" style="font-size:12px;margin-top:3px">browser-only validation · nothing leaves your machine</div>' +
        '<input type="file" id="pdf-in" accept=".pdf,application/pdf" class="hidden">' +
      '</div>' +
      '<div class="row" style="margin-top:10px"><button type="button" class="btn-ghost" id="sim-btn">simulate with synthetic sample pdf</button></div>' +
      '<div id="up-out" style="margin-top:10px"></div>' +
    '</div>';
    $("#close-modal").onclick = closeModal;
    openDialog(m);
    const dz = $("#dz"), inp = $("#pdf-in"), out = $("#up-out");
    function sim(name, bytes) {
      const stages = DATA.demo.stages || [];
      out.innerHTML = '<div class="card"><div class="row"><span class="chip strong">validated in browser</span><span>' + esc(name) + ' (' + fmt(bytes) + ' B) · stored remotely: false</span></div>' +
        '<ul class="stage-list">' + stages.map(s => '<li><span class="dot"></span><code>' + esc(s.stage) + '</code><span>' + esc(s.label) + '</span></li>').join("") + '</ul></div>';
    }
    function check(file) {
      if (!file) return;
      if (!file.name.toLowerCase().endsWith(cfg.suffix || ".pdf")) { out.innerHTML = '<div class="notfound-box">Rejected: file must end with .pdf</div>'; return; }
      if (file.size > (cfg.max_bytes || 62914560)) { out.innerHTML = '<div class="notfound-box">Rejected: file exceeds 60 MB limit</div>'; return; }
      const r = new FileReader();
      r.onload = () => {
        const b = new Uint8Array(r.result || new ArrayBuffer(0));
        const head = String.fromCharCode.apply(null, Array.from(b.slice(0, 5)));
        if (head !== (cfg.header || "%PDF-")) { out.innerHTML = '<div class="notfound-box">Rejected: missing %PDF- header</div>'; return; }
        sim(file.name, file.size);
      };
      r.readAsArrayBuffer(file.slice(0, 8));
    }
    dz.onclick = () => inp.click();
    dz.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); inp.click(); } };
    inp.onchange = () => { if (inp.files && inp.files[0]) check(inp.files[0]); };
    dz.ondragover = e => { e.preventDefault(); dz.classList.add("dragover"); };
    dz.ondragleave = () => dz.classList.remove("dragover");
    dz.ondrop = e => { e.preventDefault(); dz.classList.remove("dragover"); if (e.dataTransfer && e.dataTransfer.files[0]) check(e.dataTransfer.files[0]); };
    $("#sim-btn").onclick = () => sim("synthetic_demo_paper.pdf", 428192);
  }
  function closeModal() { closeDialog($("#modal")); }

  /* Router (3 primary tabs: search, library, method; legacy hashes supported) */
  function route() {
    const st = hashState();
    const isMethod = ["method", "how-it-works", "about", "openness"].indexOf(st.route) >= 0;
    const isLib = !isMethod && ["library", "papers", "paper", "overview", "concepts"].indexOf(st.route) >= 0;
    const active = isMethod ? "method" : (isLib ? "library" : "search");
    $$("#tabs a[data-tab]").forEach(a => a.classList.toggle("on", a.getAttribute("data-tab") === active));

    if (st.route === "upload") {
      viewLibrary({});
      openUploadModal();
    } else if (isMethod) {
      viewMethod();
    } else if (isLib) {
      viewLibrary(st.params);
      if ((st.route === "papers" || st.route === "paper") && st.sub) openPaperDrawer(st.sub);
    } else {
      const p = Object.assign({}, st.params);
      if (st.route === "claims") p.mode = "claims";
      else if (st.route === "catchall") { p.mode = "claims"; p.p9 = "1"; }
      else if (st.route === "figures") p.mode = "figures";
      else if (st.route === "relations") p.mode = "relations";
      else if (st.route === "ask") p.mode = "ask";
      viewSearch(p);
    }
    window.scrollTo(0, 0);
  }

  $("#rel-count").textContent = fmt((DATA.overview || {}).papers) + " papers · " + fmt((DATA.overview || {}).claims) + " claims · " + fmt((DATA.overview || {}).relations_default_visible || (DATA.overview || {}).relations) + " relations";
  $("#btn-upload").addEventListener("click", openUploadModal);
  window.addEventListener("keydown", e => {
    const dlg = activeDialog();
    if (!dlg) return;
    if (e.key === "Escape") { if (dlg.id === "modal") closeModal(); else closeDrawer(); }
    else if (e.key === "Tab") trapTab(e, dlg);
  });
  window.addEventListener("hashchange", route);
  route();
})();
