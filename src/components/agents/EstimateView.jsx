import { fixFooterLine } from "../../utils/helpers";
import React, { useState, useRef, useEffect } from "react";
import { estFmt, estRowTotal, estSectionTotal, isFeeSec, PRINT_CLEANUP_CSS, getEstPhases, estCalcPhaseTotals, estCalcCombinedTotals, flattenPhaseSections, emptyPhase } from "../../utils/helpers";
import { EstHl, EstCell, EstSignaturePad, EST_F, EST_LS, EST_LS_HDR, EST_YELLOW, EST_SA_FIELDS, DEFAULT_TCS, DEFAULT_SA_INTRO, ESTIMATE_INIT } from "../ui/DocHelpers";
import { CSLogoSlot } from "../ui/DocHelpers";
import { ONNA_O_MARK } from "../../utils/onnaMark";
import { downloadStyledXlsxMultiSheet } from "../../utils/templateExport";

const EST_CURRENCIES = [
  { code: "AED", label: "AED — UAE Dirham", symbol: "AED", rates: { USD: 0.2722, GBP: 0.2043, EUR: 0.2300, SAR: 1.0206 } },
  { code: "USD", label: "USD — US Dollar", symbol: "USD", rates: { AED: 3.6725, GBP: 0.7505, EUR: 0.8452, SAR: 3.7500 } },
  { code: "GBP", label: "GBP — British Pound", symbol: "GBP", rates: { AED: 4.8940, USD: 1.3325, EUR: 1.1262, SAR: 4.9975 } },
  { code: "EUR", label: "EUR — Euro", symbol: "EUR", rates: { AED: 4.3478, USD: 1.1832, GBP: 0.8879, SAR: 4.4398 } },
  { code: "SAR", label: "SAR — Saudi Riyal", symbol: "SAR", rates: { AED: 0.9798, USD: 0.2667, GBP: 0.2001, EUR: 0.2252 } },
];
function EstimateView({ estData, onSet: _rawOnSet, exchangeRate = 0.27, pendingReview, onAcceptMarker, onDeclineMarker, projectName, projectId }) {
  const [estTab, setEstTab] = useState("topsheet");
  const [showAll, setShowAll] = useState(false);
  // Which phase's sections/rows are shown in the ESTIMATES tab when there's
  // more than one phase — phases are edited one at a time, tab-style, but
  // export/print always renders every phase (showAll overrides this).
  const [activePhase, setActivePhase] = useState(0);
  // Responsive: measure container width
  const _containerRef = useRef(null);
  const [_cw, _setCw] = useState(900);
  useEffect(() => {
    const el = _containerRef.current; if (!el) return;
    const ro = new ResizeObserver(entries => { for (const e of entries) _setCw(e.contentRect.width); });
    ro.observe(el); _setCw(el.offsetWidth);
    return () => ro.disconnect();
  }, []);
  const _narrow = _cw < 600;
  const printRef = useRef(null);
  const [baseCurrency, setBaseCurrency] = useState(() => (estData.currency || "AED"));
  const [secondCurrency, setSecondCurrency] = useState(() => (estData.currency2 || "USD"));
  const [showCurrency2, setShowCurrency2] = useState(() => estData.showCurrency2 !== false);
  const [showRateLine, setShowRateLine] = useState(() => estData.showRateLine !== false);
  const [showAdvance, setShowAdvance] = useState(() => estData.showAdvance !== false);
  // VAT can never be hidden — it was possible to toggle it off while the
  // TOTAL figure kept silently including it anyway, charging VAT with no
  // visible line explaining it. Always true now, regardless of any stored
  // showVat value from before this was locked down.
  const showVat = true;
  const baseCurr = EST_CURRENCIES.find(c => c.code === baseCurrency) || EST_CURRENCIES[0];
  const customRateKey = `${baseCurrency}_${secondCurrency}`;
  const xRate = (estData.customRates && estData.customRates[customRateKey] != null) ? estData.customRates[customRateKey] : (baseCurr.rates[secondCurrency] || exchangeRate);
  const [rateInput, setRateInput] = useState(xRate.toFixed(4));
  const [rateEditing, setRateEditing] = useState(false);
  useEffect(() => { if (!rateEditing) setRateInput(xRate.toFixed(4)); }, [xRate, rateEditing]);

  // ── Undo / Redo stack (⌘Z / ⌘⇧Z) ──
  const undoStack = useRef([]);
  const redoStack = useRef([]);
  const estDataRef = useRef(estData);
  estDataRef.current = estData;
  const onSet = (updater) => {
    undoStack.current.push(JSON.parse(JSON.stringify(estDataRef.current)));
    if (undoStack.current.length > 50) undoStack.current.shift();
    redoStack.current = []; // new change clears redo
    _rawOnSet(updater);
  };
  const undo = () => {
    if (undoStack.current.length === 0) return false;
    redoStack.current.push(JSON.parse(JSON.stringify(estDataRef.current)));
    const prev = undoStack.current.pop();
    _rawOnSet(() => prev);
    return true;
  };
  const redo = () => {
    if (redoStack.current.length === 0) return false;
    undoStack.current.push(JSON.parse(JSON.stringify(estDataRef.current)));
    const next = redoStack.current.pop();
    _rawOnSet(() => next);
    return true;
  };
  useEffect(() => {
    const handler = (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.key !== 'z') return;
      // Always consume ⌘Z/⌘⇧Z when an estimate is open — prevents global/agent undo from wiping the whole estimate
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.shiftKey) {
        redo();
      } else {
        undo();
      }
    };
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, []);

  // Backfill the standard Notes clause for estimates saved before it existed —
  // only when notes is still blank, so anything actually typed is untouched.
  const ts = estData.ts ? { ...estData.ts, notes: estData.ts.notes || ESTIMATE_INIT.ts.notes } : ESTIMATE_INIT.ts;
  // Saved filename: "CLIENT | PRODUCTION ESTIMATE V1" (client from the top
  // sheet, title as typed). Client is skipped while still the placeholder.
  const estFileLabel = () => {
    const clean = (v) => String(v || "").replace(/[\\/:*?"<>]/g, "").replace(/\s+/g, " ").trim();
    const title = clean(ts.version) || "PRODUCTION ESTIMATE";
    const client = clean(ts.client).toUpperCase();
    return client && client !== "[CLIENT]" ? `${client} | ${title}` : title;
  };
  // ── Phases: an estimate is a list of phases, each its own sections/subtotal/VAT.
  // Legacy estimates (flat `sections`, no `phases`) are normalized into one
  // implicit, untitled phase — they render exactly as before, no phase chrome
  // shown, until the user explicitly adds a second phase.
  const phases = getEstPhases(estData);
  const multiPhase = phases.length > 1;
  useEffect(() => {
    if (activePhase > phases.length - 1) setActivePhase(Math.max(0, phases.length - 1));
  }, [phases.length]);
  const saFields = estData.saFields || (() => { const init = {}; EST_SA_FIELDS.forEach((f,i) => { init[i] = f.defaultValue; }); return init; })();
  const saLabels = estData.saLabels || (() => { const init = {}; EST_SA_FIELDS.forEach((f,i) => { init[i] = f.label; }); return init; })();
  const saIntro = estData.saIntro ?? DEFAULT_SA_INTRO;
  const tcsText = estData.tcsText || DEFAULT_TCS;
  const saSigs = estData.saSigs || {};
  const prodLogo = estData.prodLogo || null;

  // ── Phase-aware mutation helper: rewrites `phases`, keeps a flattened
  // `sections` mirror in sync (for single-phase estimates this mirror is
  // byte-identical to the legacy shape, so anything reading `.sections`
  // directly — e.g. AI agent tooling not yet updated for phases — keeps
  // working unchanged as long as the estimate has only one phase).
  const setPhases = (fn) => {
    onSet(d => {
      const curPhases = getEstPhases(d);
      const nextPhases = fn(JSON.parse(JSON.stringify(curPhases)));
      return { ...d, phases: nextPhases, sections: flattenPhaseSections(nextPhases) };
    });
  };

  const reRefRows = (sec) => { sec.rows.forEach((r, i) => { r.ref = sec.num + String.fromCharCode(65 + i); }); };
  const tsSet = (k, v) => onSet(d => ({...d, ts: {...(d.ts||ESTIMATE_INIT.ts), [k]: v}}));
  const logoSet = (v) => onSet(d => ({...d, prodLogo: v}));

  const updateRow = (pi,si,ri,field,val) => {
    setPhases(ps => { ps[pi].sections[si].rows[ri][field] = val; return ps; });
  };
  const addRow = (pi,si) => {
    setPhases(ps => {
      const sec = ps[pi].sections[si];
      const nextRef = sec.num + String.fromCharCode(65 + sec.rows.length);
      sec.rows.push({ref:nextRef,desc:"",notes:"",days:"0",qty:"0",rate:"0"});
      return ps;
    });
  };
  const removeRow = (pi,si,ri) => {
    setPhases(ps => {
      const sec = ps[pi].sections[si];
      if (sec.rows.length > 1) { sec.rows.splice(ri, 1); reRefRows(sec); }
      return ps;
    });
  };
  // Hidden (not deleted) sections drop out of totals, the Top Sheet, and
  // print/export, but stay in the document so they can be brought back.
  const toggleSectionHidden = (pi,si) => {
    setPhases(ps => { ps[pi].sections[si].hidden = !ps[pi].sections[si].hidden; return ps; });
  };

  const EST_STATUSES = ["", "Pending", "Confirmed", "Paid"];
  const EST_ST_BG = { "": "transparent", Pending: "#fff8e8", Confirmed: "#e8f4fd", Paid: "#edfaf3" };
  const EST_ST_COLOR = { "": "#ccc", Pending: "#92680a", Confirmed: "#0066cc", Paid: "#147d50" };
  const EST_ST_DOT = { "": "#ddd", Pending: "#d4a800", Confirmed: "#3399ff", Paid: "#2e7d32" };
  const statusLabels = estData.statusLabels || {};
  const setStatusLabel = (key, val) => onSet(d => ({ ...d, statusLabels: { ...(d.statusLabels || {}), [key]: val } }));
  const cycleRowStatus = (pi,si,ri) => {
    setPhases(ps => {
      const row = ps[pi].sections[si].rows[ri];
      const cur = row.rowStatus || "";
      row.rowStatus = EST_STATUSES[(EST_STATUSES.indexOf(cur) + 1) % EST_STATUSES.length];
      return ps;
    });
  };

  // ── Phase CRUD ──
  const addPhase = () => {
    setActivePhase(phases.length);
    setPhases(ps => {
      // First time a second phase is added, name the (previously untitled) first phase too.
      if (ps.length === 1 && !ps[0].title) ps[0] = { ...ps[0], title: "Estimate 1" };
      ps.push(emptyPhase(`Estimate ${ps.length + 1}`));
      return ps;
    });
  };
  // Duplicate one specific estimate, inserted right after it.
  const duplicatePhase = (pi) => {
    setActivePhase(pi + 1);
    setPhases(ps => {
      // First time a second estimate is added, name the (previously untitled) first one too.
      if (ps.length === 1 && !ps[0].title) ps[0] = { ...ps[0], title: "Estimate 1" };
      const src = ps[pi];
      const dup = JSON.parse(JSON.stringify(src));
      dup.id = Date.now() + Math.random();
      dup.title = "";
      ps.splice(pi + 1, 0, dup);
      return ps;
    });
  };
  const renamePhase = (pi, title) => setPhases(ps => { ps[pi].title = title; return ps; });
  const setPhaseVat = (pi, val) => setPhases(ps => { ps[pi].vatPct = val; return ps; });
  const setPhaseNotes = (pi, val) => setPhases(ps => { ps[pi].notes = val; return ps; });
  const removePhase = (pi) => {
    if (phases.length <= 1) return;
    if (!confirm(`Delete "${phases[pi].title || "this estimate"}"? This removes all its sections and cannot be undone via redo of this action.`)) return;
    setPhases(ps => { ps.splice(pi, 1); if (ps.length === 1) ps[0] = { ...ps[0], title: "" }; return ps; });
  };
  // Drag-to-reorder for the top-bar estimate tabs — moves `from` to sit at `to`.
  const reorderPhases = (from, to) => {
    if (from === to) return;
    setPhases(ps => {
      const [moved] = ps.splice(from, 1);
      ps.splice(to, 0, moved);
      return ps;
    });
    setActivePhase(cur => {
      if (cur === from) return to;
      if (from < to) return (cur > from && cur <= to) ? cur - 1 : cur;
      return (cur >= to && cur < from) ? cur + 1 : cur;
    });
  };

  // ── Tally scratchpad ──
  const [tallyItems, setTallyItems] = useState([]);
  const toggleTally = (pi, si, ri, tot) => {
    const key = `${pi}-${si}-${ri}`;
    setTallyItems(prev => {
      if (prev.find(t => t.key === key)) return prev.filter(t => t.key !== key);
      const row = phases[pi]?.sections[si]?.rows[ri]; if (!row) return prev;
      return [...prev, { key, ref: row.ref, desc: row.desc, amount: tot }];
    });
  };
  const toggleTallySection = (pi, si, secTotal) => {
    const key = `sec-${pi}-${si}`;
    setTallyItems(prev => {
      if (prev.find(t => t.key === key)) return prev.filter(t => t.key !== key);
      const sec = phases[pi]?.sections[si]; if (!sec) return prev;
      return [...prev, { key, ref: sec.num, desc: sec.title, amount: secTotal, isSection: true }];
    });
  };
  const isTallied = (pi, si, ri) => tallyItems.some(t => t.key === `${pi}-${si}-${ri}`);
  const isSectionTallied = (pi, si) => tallyItems.some(t => t.key === `sec-${pi}-${si}`);
  const tallyTotal = Math.round(tallyItems.reduce((s, t) => s + t.amount, 0) * 100) / 100;

  const _bprMarkers = pendingReview ? new Set(pendingReview.markers) : null;
  const _hasBM = (m) => _bprMarkers && _bprMarkers.has(m);
  const _bRevBtn = (type) => ({width:16,height:16,borderRadius:3,border:"none",background:type==="accept"?"#4caf50":"#ef5350",color:"#fff",fontSize:9,fontWeight:700,cursor:"pointer",display:"inline-flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginLeft:2,lineHeight:1,verticalAlign:"middle"});
  const _bHL = {borderLeft:"3px solid #4caf50",paddingLeft:4,marginLeft:-7};

  // ── Drag & reorder state (within a phase only — sections/rows don't drag across phases) ──
  const dragRef = useRef(null);
  const phaseDragRef = useRef(null);
  const [phaseDropIdx, setPhaseDropIdx] = useState(null);
  const [dropIndicator, setDropIndicator] = useState(null); // {type:"row"|"section", pi, si, ri?}

  const reorderRows = (pi, si, fromRi, toRi) => {
    if (fromRi === toRi) return;
    setPhases(ps => {
      const sec = ps[pi].sections[si];
      const [moved] = sec.rows.splice(fromRi, 1);
      sec.rows.splice(toRi > fromRi ? toRi - 1 : toRi, 0, moved);
      reRefRows(sec);
      return ps;
    });
  };

  const moveRowToSection = (pi, fromSi, fromRi, toSi, toRi) => {
    setPhases(ps => {
      const secs = ps[pi].sections;
      const [moved] = secs[fromSi].rows.splice(fromRi, 1);
      secs[toSi].rows.splice(toRi, 0, moved);
      reRefRows(secs[fromSi]);
      reRefRows(secs[toSi]);
      return ps;
    });
  };

  const reorderSections = (pi, fromSi, toSi) => {
    if (fromSi === toSi) return;
    setPhases(ps => {
      const secs = ps[pi].sections;
      const [moved] = secs.splice(fromSi, 1);
      secs.splice(toSi > fromSi ? toSi - 1 : toSi, 0, moved);
      return ps;
    });
  };

  const notesW = showCurrency2 ? 120 : 210;
  const hdr = { fontFamily:EST_F,fontSize:9,fontWeight:700,letterSpacing:EST_LS,textTransform:"uppercase",padding:"4px 6px",background:"#fff",borderBottom:"1px solid #ddd" };
  const ETABS = [{id:"topsheet",label:"TOP SHEET"},{id:"estimates",label:"ESTIMATES"},{id:"services",label:"SERVICES AGREEMENT"},{id:"tcs",label:"T&Cs"},{id:"notes",label:"NOTES"}];
  const notesText = estData.notesText || "";
  const setNotesText = (v) => onSet(d => ({ ...d, notesText: v }));

  const [showExportMenu, setShowExportMenu] = useState(false);
  const [footerHovered, setFooterHovered] = useState(false);
  const [exportPages, setExportPages] = useState(["topsheet","estimates","services","tcs","notes"]);
  const toggleExportPage = (id) => setExportPages(prev => prev.includes(id) ? prev.filter(p=>p!==id) : [...prev,id]);
  // Which individual estimates to include when the ESTIMATES page is exported —
  // null means "all of them" (the common case); only built into a concrete
  // id list once the user deselects at least one.
  const [exportPhaseIds, setExportPhaseIds] = useState(null);
  const isPhaseExported = (id) => exportPhaseIds === null || exportPhaseIds.includes(id);
  const toggleExportPhase = (id) => setExportPhaseIds(prev => {
    const cur = prev === null ? phases.map(p=>p.id) : prev;
    return cur.includes(id) ? cur.filter(x=>x!==id) : [...cur,id];
  });
  const doPrint = (pages) => {
    // pages = array of page ids to include, e.g. ["topsheet","estimates","services","tcs"]
    setShowAll(true);
    setTimeout(() => {
      const el=printRef.current; if(!el){setShowAll(false);return;}
      const clone=el.cloneNode(true);
      clone.querySelectorAll('[data-noprint]').forEach(n=>n.remove());
      clone.querySelectorAll('[data-cs-placeholder]').forEach(n=>n.remove());
      clone.querySelectorAll('textarea').forEach(n=>n.remove());
      clone.querySelectorAll('button').forEach(n=>n.remove());
      clone.querySelectorAll('input[type=file]').forEach(n=>n.remove());
      clone.querySelectorAll('input').forEach(inp=>{const sp=document.createElement('span');sp.textContent=inp.value||"";sp.style.cssText=inp.style.cssText;sp.style.border="none";sp.style.outline="none";sp.style.background="transparent";inp.parentNode.replaceChild(sp,inp);});
      clone.querySelectorAll('select').forEach(sel=>{const sp=document.createElement('span');sp.textContent=sel.options[sel.selectedIndex]?.text||sel.value||"";sp.style.cssText=sel.style.cssText;sel.parentNode.replaceChild(sp,sel);});
      // Remove pages not selected
      if (pages) {
        clone.querySelectorAll('[data-page]').forEach(pg => {
          if (!pages.includes(pg.getAttribute('data-page'))) pg.remove();
        });
      }
      // Within the Estimates page, drop any individual estimates the user
      // deselected (exportPhaseIds === null means all of them are included).
      if (exportPhaseIds !== null) {
        const keepIds = exportPhaseIds.map(String);
        clone.querySelectorAll('[data-phase-id]').forEach(el => {
          if (!keepIds.includes(el.getAttribute('data-phase-id'))) el.remove();
        });
      }
      // Filename browsers default "Save as PDF" to (via document.title below) —
      // "CLIENT | PRODUCTION ESTIMATE V1", see estFileLabel.
      const docTitle = estFileLabel();
      clone.style.padding="0";clone.style.maxWidth="none";clone.style.width="100%";clone.style.minWidth="0";
      const iframe=document.createElement("iframe");iframe.style.cssText="position:fixed;top:0;left:0;width:100%;height:100%;border:none;z-index:-9999;opacity:0;";document.body.appendChild(iframe);
      const _d=iframe.contentDocument;_d.open();_d.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${docTitle}</title><style>@import url("https://fonts.googleapis.com/css2?family=Nunito+Sans:wght@400;500;700&display=swap");*{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;color-adjust:exact!important;}body{background:#fff;font-family:"Avenir","Nunito Sans",sans-serif;font-size:10px;color:#1a1a1a;margin:0;padding:0;}[data-page]+[data-page]{break-before:page;}@page{size:A4;margin:10mm 12mm;}@media print{*{overflow:visible!important;}}${PRINT_CLEANUP_CSS}</style></head><body></body></html>`);_d.close();_d.body.appendChild(_d.adoptNode(clone));const prevTitle=document.title;document.title=docTitle;const restoreTitle=()=>{document.title=prevTitle;document.body.removeChild(iframe);window.removeEventListener("afterprint",restoreTitle);};window.addEventListener("afterprint",restoreTitle);setTimeout(()=>{_d.querySelectorAll('[class*="lusha"],[id*="lusha"],[class*="Lusha"],[id*="Lusha"],[data-lusha],[class*="chrome-extension"],[id*="chrome-extension"],[class*="grammarly"],[id*="grammarly"],[class*="lastpass"],[id*="lastpass"],[class*="honey"],[id*="honey"]').forEach(el=>el.remove());iframe.contentWindow.focus();iframe.contentWindow.print();},300);
      setShowAll(false);
    }, 150);
  };

  // Client-facing read-only preview link — captures the same static snapshot
  // as doPrint (same page/estimate filtering) but posts it to /api/estimate-share
  // instead of opening a print dialog. Reuses the stored token/resourceId so
  // re-sharing after edits updates the same link rather than minting a new one.
  const [sharingLink, setSharingLink] = useState(false);
  const generateShareLink = (pages) => {
    setSharingLink(true);
    setShowAll(true);
    setTimeout(async () => {
      const el = printRef.current; if (!el) { setShowAll(false); setSharingLink(false); return; }
      const clone = el.cloneNode(true);
      clone.querySelectorAll('[data-noprint]').forEach(n=>n.remove());
      clone.querySelectorAll('[data-cs-placeholder]').forEach(n=>n.remove());
      clone.querySelectorAll('textarea').forEach(n=>n.remove());
      clone.querySelectorAll('button').forEach(n=>n.remove());
      clone.querySelectorAll('input[type=file]').forEach(n=>n.remove());
      clone.querySelectorAll('input').forEach(inp=>{const sp=document.createElement('span');sp.textContent=inp.value||"";sp.style.cssText=inp.style.cssText;sp.style.border="none";sp.style.outline="none";sp.style.background="transparent";inp.parentNode.replaceChild(sp,inp);});
      clone.querySelectorAll('select').forEach(sel=>{const sp=document.createElement('span');sp.textContent=sel.options[sel.selectedIndex]?.text||sel.value||"";sp.style.cssText=sel.style.cssText;sel.parentNode.replaceChild(sp,sel);});
      if (pages) {
        clone.querySelectorAll('[data-page]').forEach(pg => { if (!pages.includes(pg.getAttribute('data-page'))) pg.remove(); });
      }
      if (exportPhaseIds !== null) {
        const keepIds = exportPhaseIds.map(String);
        clone.querySelectorAll('[data-phase-id]').forEach(ph => { if (!keepIds.includes(ph.getAttribute('data-phase-id'))) ph.remove(); });
      }
      clone.querySelectorAll('img').forEach(im => { if (im.src && !im.src.startsWith('data:') && !im.src.startsWith('http')) im.src = window.location.origin + im.getAttribute('src'); });
      const html = clone.innerHTML;
      setShowAll(false);
      try {
        const body = { html, projectName: projectName || ts.version || "", projectId: projectId || "" };
        if (estData.shareToken) body.token = estData.shareToken;
        if (estData.shareResourceId) body.resourceId = estData.shareResourceId;
        const resp = await fetch("/api/estimate-share", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        const data = await resp.json();
        if (data.url) {
          if (data.token !== estData.shareToken || data.id !== estData.shareResourceId) {
            onSet(d => ({ ...d, shareToken: data.token, shareResourceId: data.id }));
          }
          await navigator.clipboard.writeText(data.url).catch(() => {});
          window.alert("Preview link copied to clipboard!\n\n" + data.url + "\n\nThis link stops working once the project is archived.");
        } else {
          window.alert("Failed to generate link: " + (data.error || "Unknown error"));
        }
      } catch (err) {
        window.alert("Error generating link: " + err.message);
      }
      setSharingLink(false);
    }, 150);
  };

  useEffect(() => {
    const handler = () => doPrint(null);
    window.addEventListener('onna-export-estimate', handler);
    return () => window.removeEventListener('onna-export-estimate', handler);
  });

  const combined = estCalcCombinedTotals(phases);
  const phaseTotals = phases.map(ph => estCalcPhaseTotals(ph));

  // Excel export — a full workbook with one tab per document page (Top Sheet,
  // Estimate, Services Agreement, T&Cs), each mirroring that tab's on-screen
  // content exactly, not just whichever tab happens to be open.
  const doExcelExport = () => {
    setShowExportMenu(false);
    try {
    const r2v = (n) => Math.round((n || 0) * 100) / 100;

    // ── Top Sheet ──
    const topSheetFieldRows = [["DATE",ts.date],["CLIENT",ts.client],["ATTENTION",ts.attention],["PROJECT",ts.project],["PHOTOGRAPHER / DIRECTOR",ts.photographer],["DELIVERABLES",ts.deliverables],["DEADLINES",ts.deadlines],["USAGE TERMS",ts.usage],["SHOOT DATE",ts.shootDate],["NUMBER OF SHOOT DAYS",ts.shootDays],["SHOOT HOURS",ts.shootHours],["SHOOT LOCATION",ts.location],["PAYMENT TERMS",ts.payment]]
      .map(([label,value])=>({label,value:value||""}));
    const topSheetBlocks = [{ title: ts.version || "PRODUCTION ESTIMATE", columns: [{key:"label",label:"Field"},{key:"value",label:"Value"}], rows: topSheetFieldRows }];
    phases.forEach((phase, pi) => {
      const pt = phaseTotals[pi];
      const catRows = phase.sections.filter(sec=>!sec.hidden).map(sec => {
        const isF = isFeeSec(sec);
        const amt = isF ? sec.rows.reduce((sum,row)=>{ const pctMatch=!row.manualRate&&(row.notes||"").match(/(\d+(?:\.\d+)?)%/); if(pctMatch) return sum+pt.subtotal*(parseFloat(pctMatch[1])/100); return sum+estRowTotal(row); },0) : estSectionTotal(sec);
        return { category: `${sec.num}  ${sec.title}`, amount: r2v(amt) };
      });
      topSheetBlocks.push({
        title: multiPhase ? (phase.title || `ESTIMATE ${pi+1}`) : "CATEGORY SUMMARY",
        columns: [{key:"category",label:"Category"},{key:"amount",label:"Amount",align:"right"}],
        rows: catRows,
      });
      topSheetBlocks.push({
        title: multiPhase ? "ESTIMATE TOTAL" : "TOTAL",
        columns: [{key:"label",label:""},{key:"value",label:"Amount",align:"right"}],
        rows: showVat ? [
          { label: multiPhase ? "ESTIMATE SUB TOTAL" : "SUB TOTAL", value: r2v(pt.grandTotal) },
          { label: `VAT (${pt.vatPct}%)`, value: r2v(pt.vat) },
          { label: multiPhase ? "ESTIMATE TOTAL" : "TOTAL", value: r2v(pt.totalIncVat) },
        ] : [
          { label: multiPhase ? "ESTIMATE TOTAL" : "TOTAL", value: r2v(pt.grandTotal) },
        ],
      });
    });
    if (multiPhase) topSheetBlocks.push({ title: "COMBINED GRAND TOTAL (ALL ESTIMATES)", columns: [{key:"label",label:""},{key:"value",label:"Amount",align:"right"}], rows: [{ label:"TOTAL", value: r2v((showVat ? combined.totalIncVat : combined.grandTotal)) }] });
    const pctMatch = (ts.payment || "").match(/(\d+)%/);
    const advPct = pctMatch ? parseInt(pctMatch[1]) : 75;
    if (showAdvance && advPct > 0) topSheetBlocks.push({ title: `ADVANCE PAYMENT (${advPct}%)`, columns: [{key:"label",label:""},{key:"value",label:"Amount",align:"right"}], rows: [{ label: baseCurrency, value: r2v((showVat ? combined.totalIncVat : combined.grandTotal) * (advPct/100)) }] });
    if (ts.notes) topSheetBlocks.push({ title: "NOTES", columns: [{key:"text",label:"Notes"}], rows: [{ isNote:true, text: ts.notes }] });

    // ── Estimate (full line items — same as before) ──
    const estimateBlocks = [];
    phases.forEach((phase, pi) => {
      const pt = phaseTotals[pi];
      if (multiPhase) estimateBlocks.push({ title: phase.title || `ESTIMATE ${pi + 1}`, columns: [{ key: "label", label: "" }], rows: [] });
      phase.sections.filter(sec => !sec.hidden).forEach(sec => {
        const isF = isFeeSec(sec);
        const rows = sec.rows.map(row => {
          let tot = estRowTotal(row);
          if (isF && !row.manualRate) {
            const pctMatch2 = (row.notes || "").match(/(\d+(?:\.\d+)?)%/);
            if (pctMatch2) tot = pt.subtotal * (parseFloat(pctMatch2[1]) / 100);
          }
          return { ref: row.ref, desc: row.desc, notes: row.notes || "", days: row.days, qty: row.qty, rate: row.rate, total: r2v(tot) };
        });
        const secTotal = rows.reduce((s, r) => s + r.total, 0);
        rows.push({ ref: "", desc: "SECTION TOTAL", notes: "", days: "", qty: "", rate: "", total: r2v(secTotal) });
        estimateBlocks.push({
          title: `${sec.num}  ${sec.title}`,
          columns: [
            { key: "ref", label: "REF" }, { key: "desc", label: "DESCRIPTION" }, { key: "notes", label: "NOTES" },
            { key: "days", label: "DAYS", align: "center" }, { key: "qty", label: "QTY", align: "center" },
            { key: "rate", label: "RATE", align: "right" }, { key: "total", label: "TOTAL", align: "right" },
          ],
          rows,
        });
      });
      if (phase.notes) estimateBlocks.push({ title: "ESTIMATE NOTES", columns: [{ key: "text", label: "" }], rows: [{ isNote: true, text: phase.notes }] });
      estimateBlocks.push({
        title: multiPhase ? "ESTIMATE TOTAL" : "TOTAL",
        columns: [{ key: "label", label: "" }, { key: "value", label: "AMOUNT", align: "right" }],
        rows: showVat ? [
          { label: multiPhase ? "ESTIMATE SUB TOTAL" : "SUB TOTAL", value: r2v(pt.grandTotal) },
          { label: `VAT (${pt.vatPct}%)`, value: r2v(pt.vat) },
          { label: multiPhase ? "ESTIMATE TOTAL" : "TOTAL", value: r2v(pt.totalIncVat) },
        ] : [
          { label: multiPhase ? "ESTIMATE TOTAL" : "TOTAL", value: r2v(pt.grandTotal) },
        ],
      });
    });

    // ── Services Agreement ──
    const servicesBlocks = [{
      title: "PRODUCTION SERVICES AGREEMENT",
      columns: [{key:"label",label:"Field"},{key:"value",label:"Value"}],
      rows: EST_SA_FIELDS.map((f,i)=>({ label: saLabels[i] ?? f.label, value: saFields[i] || "" })),
    }, {
      title: "SIGNATURES",
      columns: [{key:"label",label:"Field"},{key:"value",label:"Value"}],
      rows: [
        { label:"ONNA — Print Name", value: saSigs["left_Print Name:"] || "" },
        { label:"ONNA — Date", value: saSigs["left_Date:"] || "" },
        { label:"Client — Print Name", value: saSigs["right_Print Name:"] || "" },
        { label:"Client — Date", value: saSigs["right_Date:"] || "" },
      ],
    }];

    // ── T&Cs (plain text, one row per line) ──
    const tcsBlocks = [{ title: "GENERAL TERMS & CONDITIONS", columns: [{key:"text",label:"Text"}], rows: tcsText.split("\n").filter(l=>l.trim()).map(l=>({text:l})) }];

    // ── Notes (free text, one row per line) ──
    const notesBlocks = [{ title: "NOTES", columns: [{key:"text",label:"Text"}], rows: notesText.split("\n").filter(l=>l.trim()).map(l=>({text:l})) }];

    // Filename matches PDF export: "CLIENT | PRODUCTION ESTIMATE V1".
    const docLabel = estFileLabel();
    downloadStyledXlsxMultiSheet([
      { name: "Top Sheet", blocks: topSheetBlocks, title: docLabel },
      { name: "Estimate", blocks: estimateBlocks, title: docLabel },
      { name: "Services Agreement", blocks: servicesBlocks, title: docLabel },
      { name: "T&Cs", blocks: tcsBlocks, title: docLabel },
      { name: "Notes", blocks: notesBlocks, title: docLabel },
    ], `${docLabel}.xlsx`)
      .catch(err => { console.error("Estimate Excel export failed:", err); window.alert("Could not export Excel — please try again."); });
    } catch (err) {
      console.error("Estimate Excel export failed:", err);
      window.alert("Could not export Excel — please try again.");
    }
  };

  const phaseHdrBar = { fontFamily:EST_F,fontSize:9,fontWeight:800,letterSpacing:EST_LS_HDR,textTransform:"uppercase",padding:"6px 10px",background:"#fafafa",border:"1px solid #e5e5e5",borderRadius:4,display:"flex",alignItems:"center",gap:8,marginBottom:2 };

  return (
    <div ref={_containerRef} style={{ maxWidth:900,margin:"0 auto",background:"#fff",fontFamily:EST_F,color:"#1a1a1a" }}>
      <div style={{ display:"flex",borderBottom:"2px solid #000" }}>
        <div style={{ display:"flex",overflowX:"auto",flex:1,minWidth:0,WebkitOverflowScrolling:"touch",scrollbarWidth:"none" }}>
        {ETABS.map(t=><React.Fragment key={t.id}>
          <div onClick={()=>setEstTab(t.id)} style={{ fontFamily:EST_F,fontSize:_narrow?8:9,fontWeight:estTab===t.id?700:400,letterSpacing:EST_LS,padding:_narrow?"7px 8px":"10px 16px",cursor:"pointer",whiteSpace:"nowrap",background:estTab===t.id?"#000":"#fff",color:estTab===t.id?"#fff":"#666",transition:"all .15s",textTransform:"uppercase",borderRight:"1px solid #ddd" }}>{_narrow&&t.id==="services"?"SERVICES":t.label}</div>
          {t.id==="estimates" && multiPhase && phases.map((phase,pi)=>(
            <div key={phase.id}
              draggable
              onDragStart={e=>{phaseDragRef.current=pi;e.dataTransfer.effectAllowed="move";e.currentTarget.style.opacity="0.4";}}
              onDragEnd={e=>{e.currentTarget.style.opacity="1";phaseDragRef.current=null;setPhaseDropIdx(null);}}
              onDragOver={e=>{e.preventDefault();if(phaseDragRef.current!==null&&phaseDragRef.current!==pi)setPhaseDropIdx(pi);}}
              onDragLeave={()=>{if(phaseDropIdx===pi)setPhaseDropIdx(null);}}
              onDrop={e=>{e.preventDefault();setPhaseDropIdx(null);const from=phaseDragRef.current;phaseDragRef.current=null;if(from===null||from===pi)return;reorderPhases(from,pi);}}
              onClick={()=>{setEstTab("estimates");setActivePhase(pi);}} style={{ fontFamily:EST_F,fontSize:_narrow?8:9,fontWeight:(estTab==="estimates"&&activePhase===pi)?700:400,letterSpacing:EST_LS,padding:_narrow?"7px 8px":"10px 16px",cursor:"grab",whiteSpace:"nowrap",background:"#fff",color:(estTab==="estimates"&&activePhase===pi)?"#1a1a1a":"#bbb",boxShadow:[phaseDropIdx===pi?"inset 2px 0 0 #2196F3":null,(estTab==="estimates"&&activePhase===pi)?"inset 0 -2px 0 #1a1a1a":null].filter(Boolean).join(", ")||"none",transition:"all .15s",textTransform:"uppercase",borderRight:"1px solid #eee" }}>
              {phase.title || `Estimate ${pi+1}`}
            </div>
          ))}
        </React.Fragment>)}
        </div>
        <div style={{ display:"flex",position:"relative",flexShrink:0 }}>
          <div onClick={()=>{if(!sharingLink)generateShareLink(exportPages);}} title="Generate a read-only client preview link" style={{ fontFamily:EST_F,fontSize:_narrow?8:9,fontWeight:700,letterSpacing:EST_LS,padding:_narrow?"7px 8px":"10px 16px",cursor:sharingLink?"default":"pointer",whiteSpace:"nowrap",background:sharingLink?"#555":"#333",color:"#fff",textTransform:"uppercase",borderLeft:"1px solid #ddd" }}
            onMouseEnter={e=>{if(!sharingLink)e.target.style.background="#222"}} onMouseLeave={e=>{if(!sharingLink)e.target.style.background="#333"}}>{sharingLink?"…":(_narrow?"LINK":"SHARE LINK")}</div>
          <div onClick={doExcelExport} style={{ fontFamily:EST_F,fontSize:_narrow?8:9,fontWeight:700,letterSpacing:EST_LS,padding:_narrow?"7px 8px":"10px 16px",cursor:"pointer",whiteSpace:"nowrap",background:"#147d50",color:"#fff",textTransform:"uppercase",borderLeft:"1px solid #ddd" }}
            onMouseEnter={e=>{e.target.style.background="#0f6640"}} onMouseLeave={e=>{e.target.style.background="#147d50"}}>{_narrow?"XLS":"EXPORT EXCEL"}</div>
          <div onClick={()=>setShowExportMenu(v=>!v)} style={{ fontFamily:EST_F,fontSize:_narrow?8:9,fontWeight:700,letterSpacing:EST_LS,padding:_narrow?"7px 8px":"10px 16px",cursor:"pointer",whiteSpace:"nowrap",background:showExportMenu?"#333":"#000",color:"#fff",textTransform:"uppercase",borderLeft:"1px solid #ddd",userSelect:"none" }}
            onMouseEnter={e=>{e.target.style.background="#333"}} onMouseLeave={e=>{if(!showExportMenu)e.target.style.background="#000"}}>EXPORT ▾</div>
          {showExportMenu && <>
            <div onClick={()=>setShowExportMenu(false)} style={{position:"fixed",inset:0,zIndex:999}} />
            <div style={{position:"absolute",top:"100%",right:0,background:"#fff",border:"1px solid #ddd",boxShadow:"0 4px 16px rgba(0,0,0,0.12)",zIndex:1000,minWidth:190,borderRadius:4,overflow:"hidden",marginTop:2}}>
              {[{id:"topsheet",label:"Top Sheet"},{id:"estimates",label:"Estimates"},{id:"services",label:"Services Agreement"},{id:"tcs",label:"T&Cs"},{id:"notes",label:"Notes"}].map(opt=>(
                <React.Fragment key={opt.id}>
                  <div onClick={()=>toggleExportPage(opt.id)}
                    style={{fontFamily:EST_F,fontSize:9,letterSpacing:EST_LS,padding:"7px 12px",cursor:"pointer",borderBottom:"1px solid #f0f0f0",textTransform:"uppercase",color:"#333",display:"flex",alignItems:"center",gap:8}}
                    onMouseEnter={e=>{e.currentTarget.style.background="#f5f5f5"}} onMouseLeave={e=>{e.currentTarget.style.background="#fff"}}>
                    <span style={{width:14,height:14,border:"1.5px solid #999",borderRadius:2,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,background:exportPages.includes(opt.id)?"#000":"#fff",color:"#fff",fontSize:10,lineHeight:1}}>{exportPages.includes(opt.id)?"✓":""}</span>
                    {opt.label}
                  </div>
                  {opt.id==="estimates" && multiPhase && exportPages.includes("estimates") && phases.map((phase,pi)=>(
                    <div key={phase.id} onClick={()=>toggleExportPhase(phase.id)}
                      style={{fontFamily:EST_F,fontSize:8,letterSpacing:EST_LS,padding:"6px 12px 6px 28px",cursor:"pointer",borderBottom:"1px solid #f0f0f0",textTransform:"uppercase",color:"#777",display:"flex",alignItems:"center",gap:8,background:"#fafafa"}}
                      onMouseEnter={e=>{e.currentTarget.style.background="#f0f0f0"}} onMouseLeave={e=>{e.currentTarget.style.background="#fafafa"}}>
                      <span style={{width:12,height:12,border:"1.5px solid #aaa",borderRadius:2,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,background:isPhaseExported(phase.id)?"#000":"#fff",color:"#fff",fontSize:9,lineHeight:1}}>{isPhaseExported(phase.id)?"✓":""}</span>
                      {phase.title || `Estimate ${pi+1}`}
                    </div>
                  ))}
                </React.Fragment>
              ))}
              <div onClick={()=>{if(exportPages.length>0){setShowExportMenu(false);doPrint(exportPages);}}}
                style={{fontFamily:EST_F,fontSize:9,fontWeight:700,letterSpacing:EST_LS,padding:"8px 12px",cursor:exportPages.length>0?"pointer":"default",textTransform:"uppercase",color:"#fff",background:exportPages.length>0?"#000":"#ccc",textAlign:"center"}}
                onMouseEnter={e=>{if(exportPages.length>0)e.target.style.background="#333"}} onMouseLeave={e=>{if(exportPages.length>0)e.target.style.background="#000"}}>EXPORT {exportPages.length === 5 ? "ALL" : `(${exportPages.length})`}</div>
            </div>
          </>}
        </div>
      </div>
      <div data-noprint style={{ display:"flex", gap:_narrow?6:12, alignItems:"center", padding:_narrow?"6px 10px":"6px 16px", background:"#fafafa", borderBottom:"1px solid #eee", flexWrap:"wrap" }}>
        <span style={{ fontFamily:EST_F, fontSize:8, fontWeight:700, letterSpacing:EST_LS, color:"#999", textTransform:"uppercase" }}>CURRENCY</span>
        <select value={baseCurrency} onChange={e => { setBaseCurrency(e.target.value); onSet(d => ({...d, currency: e.target.value})); }}
          style={{ fontFamily:EST_F, fontSize:9, letterSpacing:EST_LS, border:"1px solid #ddd", borderRadius:2, padding:"3px 6px", background:"#fff", cursor:"pointer", outline:"none" }}>
          {EST_CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
        </select>
        <span style={{ fontFamily:EST_F, fontSize:8, color:"#ccc" }}>→</span>
        <select value={secondCurrency} onChange={e => { setSecondCurrency(e.target.value); onSet(d => ({...d, currency2: e.target.value})); }}
          style={{ fontFamily:EST_F, fontSize:9, letterSpacing:EST_LS, border:"1px solid #ddd", borderRadius:2, padding:"3px 6px", background:"#fff", cursor:"pointer", outline:"none" }}>
          {EST_CURRENCIES.filter(c => c.code !== baseCurrency).map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
        </select>
        <span style={{ fontFamily:EST_F, fontSize:8, color:"#999", letterSpacing:EST_LS }}>1 {baseCurrency} =</span>
        <input
          type="text"
          value={rateEditing ? rateInput : xRate.toFixed(4)}
          onFocus={() => { setRateEditing(true); setRateInput(xRate.toFixed(4)); }}
          onChange={e => setRateInput(e.target.value)}
          onBlur={() => {
            setRateEditing(false);
            const v = parseFloat(rateInput);
            if (!isNaN(v) && v > 0) {
              onSet(d => ({ ...d, customRates: { ...(d.customRates || {}), [customRateKey]: v } }));
            }
          }}
          onKeyDown={e => { if (e.key === "Enter") e.target.blur(); }}
          style={{ fontFamily:EST_F, fontSize:9, letterSpacing:EST_LS, width:52, border:"1px solid #ddd", borderRadius:2, padding:"2px 4px", background:"#fff", textAlign:"center", outline:"none", color:"#333" }}
        />
        <span style={{ fontFamily:EST_F, fontSize:8, color:"#999", letterSpacing:EST_LS }}>{secondCurrency}</span>
        <div style={{ marginLeft:12, display:"flex", alignItems:"center", gap:6, borderLeft:"1px solid #eee", paddingLeft:12 }}>
          <span style={{ fontFamily:EST_F, fontSize:8, fontWeight:700, letterSpacing:EST_LS, color:"#999", textTransform:"uppercase" }}>2ND COL</span>
          <div onClick={() => { const next = !showCurrency2; setShowCurrency2(next); onSet(d => ({...d, showCurrency2: next})); }}
            style={{ width:28, height:16, borderRadius:8, background:showCurrency2?"#1a1a1a":"#ddd", cursor:"pointer", position:"relative", transition:"background 0.2s", flexShrink:0 }}>
            <div style={{ position:"absolute", top:2, left:showCurrency2?12:2, width:12, height:12, borderRadius:6, background:"#fff", transition:"left 0.2s" }} />
          </div>
        </div>
        <div style={{ marginLeft:8, display:"flex", alignItems:"center", gap:6, borderLeft:"1px solid #eee", paddingLeft:12 }}>
          <span style={{ fontFamily:EST_F, fontSize:8, fontWeight:700, letterSpacing:EST_LS, color:"#999", textTransform:"uppercase" }}>RATE LINE</span>
          <div onClick={() => { const next = !showRateLine; setShowRateLine(next); onSet(d => ({...d, showRateLine: next})); }}
            style={{ width:28, height:16, borderRadius:8, background:showRateLine?"#1a1a1a":"#ddd", cursor:"pointer", position:"relative", transition:"background 0.2s", flexShrink:0 }}>
            <div style={{ position:"absolute", top:2, left:showRateLine?12:2, width:12, height:12, borderRadius:6, background:"#fff", transition:"left 0.2s" }} />
          </div>
        </div>
        <div style={{ marginLeft:8, display:"flex", alignItems:"center", gap:6, borderLeft:"1px solid #eee", paddingLeft:12 }}>
          <span style={{ fontFamily:EST_F, fontSize:8, fontWeight:700, letterSpacing:EST_LS, color:"#999", textTransform:"uppercase" }}>ADVANCE</span>
          <div onClick={() => { const next = !showAdvance; setShowAdvance(next); onSet(d => ({...d, showAdvance: next})); }}
            style={{ width:28, height:16, borderRadius:8, background:showAdvance?"#1a1a1a":"#ddd", cursor:"pointer", position:"relative", transition:"background 0.2s", flexShrink:0 }}>
            <div style={{ position:"absolute", top:2, left:showAdvance?12:2, width:12, height:12, borderRadius:6, background:"#fff", transition:"left 0.2s" }} />
          </div>
        </div>
        <div style={{ marginLeft:8, display:"flex", alignItems:"center", gap:6, borderLeft:"1px solid #eee", paddingLeft:12 }}>
          <span onClick={addPhase} style={{ fontFamily:EST_F, fontSize:9, fontWeight:700, letterSpacing:EST_LS, color:"#666", cursor:"pointer", textTransform:"uppercase", border:"1px dashed #ccc", borderRadius:4, padding:"3px 8px" }}
            onMouseEnter={e=>{e.currentTarget.style.borderColor="#999";e.currentTarget.style.color="#333"}} onMouseLeave={e=>{e.currentTarget.style.borderColor="#ccc";e.currentTarget.style.color="#666"}}>+ Add Estimate</span>
          <span onClick={()=>duplicatePhase(activePhase)} title="Duplicate the current estimate, including its sections/rows" style={{ fontFamily:EST_F, fontSize:9, fontWeight:700, letterSpacing:EST_LS, color:"#666", cursor:"pointer", textTransform:"uppercase", border:"1px dashed #ccc", borderRadius:4, padding:"3px 8px" }}
            onMouseEnter={e=>{e.currentTarget.style.borderColor="#999";e.currentTarget.style.color="#333"}} onMouseLeave={e=>{e.currentTarget.style.borderColor="#ccc";e.currentTarget.style.color="#666"}}>Duplicate Estimate</span>
          {multiPhase && <span onClick={()=>{removePhase(activePhase);setActivePhase(0);}} style={{ fontFamily:EST_F, fontSize:9, fontWeight:700, letterSpacing:EST_LS, color:"#c0392b", cursor:"pointer", textTransform:"uppercase", border:"1px dashed #e0b4ac", borderRadius:4, padding:"3px 8px" }}
            onMouseEnter={e=>{e.currentTarget.style.borderColor="#c0392b"}} onMouseLeave={e=>{e.currentTarget.style.borderColor="#e0b4ac"}}>Delete Estimate</span>}
        </div>
      </div>

      <div ref={printRef} id="onna-est-print" style={{ padding:_narrow?"20px 16px":"40px 40px" }}>
        <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:4 }}>
          {/* Rebrand: the ONNA "O" mark sits top-right, as on onnaproduction.com, replacing the wordmark logo slot. On by default (oMark undefined), removable (null), replaceable (data URL). */}
          <div />
          {estData.oMark === null
            ? <div data-noprint onClick={()=>onSet(d=>{const n={...d};delete n.oMark;return n;})} title="Add the ONNA O back"
                style={{ width:100, height:30, border:"1.5px dashed #ccc", borderRadius:4, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", fontSize:9, color:"#aaa", letterSpacing:EST_LS, fontFamily:EST_F }}>+ ONNA O</div>
            : <div style={{ display:"flex", justifyContent:"flex-end" }}>
                <CSLogoSlot label="Logo" align="flex-end" image={estData.oMark || ONNA_O_MARK} onUpload={v=>onSet(d=>({...d, oMark:v}))} onRemove={()=>onSet(d=>({...d, oMark:null}))} />
              </div>}
        </div>
        <div style={{ borderBottom:"2.5px solid #000",marginBottom:16 }} />

        {(estTab === "topsheet" || showAll) && <div data-page="topsheet">
          <div style={{textAlign:"center",fontFamily:EST_F,fontSize:12,fontWeight:700,letterSpacing:EST_LS_HDR,textTransform:"uppercase",marginBottom:12}}>
            <EstCell value={ts.version} onChange={v=>tsSet("version",v)} style={{fontSize:12,fontWeight:700,letterSpacing:EST_LS_HDR,textAlign:"center"}} />
          </div>
          {showRateLine && <div style={{textAlign:"right",fontFamily:EST_F,fontSize:8,letterSpacing:EST_LS,color:"#999",marginBottom:8}}>1 {baseCurrency} = {xRate.toFixed(4)} {secondCurrency}</div>}
          <div style={{marginBottom:10}}>
            {[["DATE:",ts.date,"date"],["CLIENT:",ts.client,"client"],["ATTENTION:",ts.attention,"attention"],["PROJECT:",ts.project,"project"],["PHOTOGRAPHER / DIRECTOR:",ts.photographer,"photographer"],["DELIVERABLES:",ts.deliverables,"deliverables"],["DEADLINES:",ts.deadlines,"deadlines"],["USAGE TERMS:",ts.usage,"usage"],["SHOOT DATE:",ts.shootDate,"shootDate"],["NUMBER OF SHOOT DAYS:",ts.shootDays,"shootDays"],["SHOOT HOURS:",ts.shootHours,"shootHours"],["SHOOT LOCATION:",ts.location,"location"],["PAYMENT TERMS:",ts.payment,"payment"]].map(([lbl,val,key])=>{
              const _tsm = "est:ts:"+key; const _tsHas = _hasBM(_tsm);
              return(
              <div key={key} style={{display:"flex",gap:4,marginBottom:0,minHeight:20,alignItems:"baseline",position:"relative",...(_tsHas?{background:"#E8F5E9"}:{})}}>
                {_tsHas&&<span style={{position:"absolute",left:-28,top:2,display:"flex",gap:1}}><button onClick={()=>onAcceptMarker&&onAcceptMarker(_tsm)} style={_bRevBtn("accept")}>{"✓"}</button><button onClick={()=>onDeclineMarker&&onDeclineMarker(_tsm)} style={_bRevBtn("decline")}>{"✕"}</button></span>}
                <span style={{fontFamily:EST_F,fontSize:_narrow?9:10,fontWeight:700,letterSpacing:EST_LS,minWidth:_narrow?120:190,flexShrink:0}}>{lbl}</span>
                <EstCell value={val} onChange={v=>tsSet(key,v)} multiline={key==="deliverables"} style={{letterSpacing:EST_LS}} />
              </div>);
            })}
          </div>

          {phases.map((phase, pi) => {
            const pt = phaseTotals[pi];
            return (
            <div key={phase.id} style={{marginBottom:14}}>
              {multiPhase && <div style={{fontFamily:EST_F,fontSize:10,fontWeight:800,letterSpacing:EST_LS_HDR,textTransform:"uppercase",padding:"4px 0",borderBottom:"1px solid #ccc",marginBottom:4}}>{phase.title || `Estimate ${pi+1}`}</div>}
              <div style={{borderTop:"2px solid #000"}}>
                <div style={{display:"flex",background:"#fff",borderBottom:"1px solid #ddd"}}>
                  <div style={{flex:1,...hdr}}>CATEGORY</div>
                  <div style={{width:_narrow?70:100,...hdr,textAlign:"right"}}>{baseCurrency}</div>
                  {showCurrency2 && <div style={{width:_narrow?70:100,...hdr,textAlign:"right"}}>{secondCurrency}</div>}
                </div>
                {phase.sections.filter(sec=>!sec.hidden).map((sec)=>{
                  const isF = isFeeSec(sec);
                  const t = isF ? sec.rows.reduce((sum, row) => {
                    const pctMatch = !row.manualRate && (row.notes || "").match(/(\d+(?:\.\d+)?)%/);
                    if (pctMatch) return sum + pt.subtotal * (parseFloat(pctMatch[1]) / 100);
                    return sum + estRowTotal(row);
                  }, 0) : estSectionTotal(sec);
                  return(
                  <div key={sec.id} style={{display:"flex",borderBottom:"1px solid #f0f0f0"}}>
                    <div style={{width:24,padding:"3px 6px",fontFamily:EST_F,fontSize:_narrow?9:10,fontWeight:700,letterSpacing:EST_LS}}>{sec.num}</div>
                    <div style={{flex:1,padding:"3px 6px",fontFamily:EST_F,fontSize:_narrow?9:10,letterSpacing:EST_LS,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{sec.title}</div>
                    <div style={{width:_narrow?70:100,padding:"3px 6px",fontFamily:EST_F,fontSize:_narrow?9:10,textAlign:"right",letterSpacing:EST_LS}}>{estFmt(t)}</div>
                    {showCurrency2 && <div style={{width:_narrow?70:100,padding:"3px 6px",fontFamily:EST_F,fontSize:_narrow?9:10,textAlign:"right",letterSpacing:EST_LS}}>{estFmt(t*xRate)}</div>}
                  </div>);
                })}
                {showVat && <div style={{display:"flex",borderTop:"2px solid #000"}}>
                  <div style={{flex:1,padding:"4px 6px",fontFamily:EST_F,fontSize:_narrow?9:10,fontWeight:700,textAlign:"right",letterSpacing:EST_LS}}>{multiPhase ? "ESTIMATE SUB TOTAL" : "SUB TOTAL"}</div>
                  <div style={{width:_narrow?70:100,padding:"4px 6px",fontFamily:EST_F,fontSize:_narrow?9:10,fontWeight:700,textAlign:"right",letterSpacing:EST_LS}}>{estFmt(pt.grandTotal)}</div>
                  {showCurrency2 && <div style={{width:_narrow?70:100,padding:"4px 6px",fontFamily:EST_F,fontSize:_narrow?9:10,fontWeight:700,textAlign:"right",letterSpacing:EST_LS}}>{estFmt(pt.grandTotal*xRate)}</div>}
                </div>}
                {showVat && <div style={{display:"flex",borderBottom:"1px solid #eee",alignItems:"center"}}>
                  <div style={{flex:1,padding:"4px 6px",fontFamily:EST_F,fontSize:_narrow?9:10,fontWeight:700,textAlign:"right",letterSpacing:EST_LS,display:"flex",alignItems:"center",justifyContent:"flex-end",gap:2}}>VAT (<input value={phase.vatPct} onChange={e=>{const v=parseFloat(e.target.value);setPhaseVat(pi,isNaN(v)?0:v);}} style={{width:28,fontFamily:EST_F,fontSize:_narrow?9:10,fontWeight:700,letterSpacing:EST_LS,border:"none",borderBottom:"1px solid #ccc",textAlign:"center",padding:0,outline:"none",background:"transparent"}} />%)</div>
                  <div style={{width:_narrow?70:100,padding:"4px 6px",fontFamily:EST_F,fontSize:_narrow?9:10,fontWeight:700,textAlign:"right",letterSpacing:EST_LS}}>{estFmt(pt.vat)}</div>
                  {showCurrency2 && <div style={{width:_narrow?70:100,padding:"4px 6px",fontFamily:EST_F,fontSize:_narrow?9:10,fontWeight:700,textAlign:"right",letterSpacing:EST_LS}}>{estFmt(pt.vat*xRate)}</div>}
                </div>}
                <div style={{display:"flex",borderTop:showVat?"none":"2px solid #000",borderBottom:"2px solid #000"}}>
                  <div style={{flex:1,padding:"4px 6px",fontFamily:EST_F,fontSize:_narrow?9:10,fontWeight:700,textAlign:"right",letterSpacing:EST_LS}}>{multiPhase ? "ESTIMATE TOTAL" : "TOTAL"}</div>
                  <div style={{width:_narrow?70:100,padding:"4px 6px",fontFamily:EST_F,fontSize:_narrow?9:10,fontWeight:700,textAlign:"right",letterSpacing:EST_LS}}>{estFmt(showVat ? pt.totalIncVat : pt.grandTotal)}</div>
                  {showCurrency2 && <div style={{width:_narrow?70:100,padding:"4px 6px",fontFamily:EST_F,fontSize:_narrow?9:10,fontWeight:700,textAlign:"right",letterSpacing:EST_LS}}>{estFmt((showVat ? pt.totalIncVat : pt.grandTotal)*xRate)}</div>}
                </div>
              </div>
            </div>
            );
          })}

          {multiPhase && (
            <div style={{borderTop:"3px double #000",marginTop:4}}>
              <div style={{display:"flex",borderBottom:"2px solid #000"}}>
                <div style={{flex:1,padding:"5px 6px",fontFamily:EST_F,fontSize:_narrow?10:11,fontWeight:800,textAlign:"right",letterSpacing:EST_LS}}>COMBINED GRAND TOTAL (ALL ESTIMATES)</div>
                <div style={{width:_narrow?70:100,padding:"5px 6px",fontFamily:EST_F,fontSize:_narrow?10:11,fontWeight:800,textAlign:"right",letterSpacing:EST_LS}}>{estFmt(showVat ? combined.totalIncVat : combined.grandTotal)}</div>
                {showCurrency2 && <div style={{width:_narrow?70:100,padding:"5px 6px",fontFamily:EST_F,fontSize:_narrow?10:11,fontWeight:800,textAlign:"right",letterSpacing:EST_LS}}>{estFmt((showVat ? combined.totalIncVat : combined.grandTotal)*xRate)}</div>}
              </div>
            </div>
          )}

          {(() => {
            const pctMatch = (ts.payment || "").match(/(\d+)%/);
            const advPct = pctMatch ? parseInt(pctMatch[1]) : 75;
            const totalIncVat = showVat ? combined.totalIncVat : combined.grandTotal;
            if (!showAdvance || advPct <= 0) return null;
            return (
              <div style={{display:"flex",alignItems:"baseline",gap:8,marginTop:8}}>
                <span style={{fontFamily:EST_F,fontSize:10,fontWeight:700,letterSpacing:EST_LS}}>ADVANCE PAYMENT ({advPct}%)</span>
                <span style={{fontFamily:EST_F,fontSize:10,fontWeight:700,letterSpacing:EST_LS}}>{baseCurrency} {estFmt(totalIncVat * (advPct / 100))}</span>
              </div>
            ); })()}
          <div style={{marginTop:12}}>
            <div style={{fontFamily:EST_F,fontSize:10,fontWeight:700,letterSpacing:EST_LS,marginBottom:4}}>NOTES:</div>
            <EstCell value={ts.notes || ""} onChange={v=>tsSet("notes",v)} multiline style={{fontSize:9,letterSpacing:EST_LS,lineHeight:1.6,color:"#666"}} />
          </div>
        </div>}

        {(estTab === "estimates" || showAll) && <div data-page="estimates">
          {(() => {
            // Only show a status in the key once at least one row is actually
            // set to it — an unused status cluttering the key just invites
            // "what does that dot mean, nothing's that color" confusion.
            const usedStatuses = new Set();
            phases.forEach(ph => (ph.sections || []).forEach(sec => (sec.rows || []).forEach(row => { if (row.rowStatus) usedStatuses.add(row.rowStatus); })));
            const visibleStatuses = ["Pending", "Confirmed", "Paid"].filter(key => usedStatuses.has(key));
            if (!visibleStatuses.length) return null;
            return (
              <div data-noprint style={{display:"flex",gap:16,alignItems:"center",marginBottom:14,padding:"6px 0",flexWrap:"wrap"}}>
                <span style={{fontFamily:EST_F,fontSize:9,fontWeight:700,letterSpacing:EST_LS,color:"#999",textTransform:"uppercase"}}>KEY:</span>
                {visibleStatuses.map(key=>(
                  <span key={key} style={{display:"flex",alignItems:"center",gap:4}}>
                    <span style={{width:8,height:8,borderRadius:"50%",background:EST_ST_DOT[key],flexShrink:0}}></span>
                    <EstCell value={statusLabels[key] ?? key} onChange={v=>setStatusLabel(key,v)} style={{fontSize:9,letterSpacing:EST_LS,color:"#666"}} />
                  </span>
                ))}
              </div>
            );
          })()}
          {phases.map((phase, pi) => {
            if (multiPhase && !showAll && pi !== activePhase) return null;
            const pt = phaseTotals[pi];
            const subtotal = pt.subtotal;
            return (
            <div key={phase.id} data-phase-id={phase.id} data-phase-label={phase.title || `Estimate ${pi+1}`} style={{marginBottom:24}}>
              {multiPhase && (
                <div style={phaseHdrBar}>
                  <span data-noprint style={{fontSize:9,color:"#aaa"}}>ESTIMATE {pi+1}</span>
                  <div style={{flex:1}}>
                    <EstCell value={phase.title} onChange={v=>renamePhase(pi,v)} style={{fontSize:11,fontWeight:800,letterSpacing:EST_LS_HDR,textTransform:"uppercase"}} />
                  </div>
                </div>
              )}
              {phase.sections.map((sec,si)=>{const secTot=estSectionTotal(sec);
                const isFeesSection = isFeeSec(sec);
                const getRowDisplay = (row) => {
                  let tot = estRowTotal(row);
                  let autoCalc = false;
                  if (isFeesSection && row.notes && !row.manualRate) {
                    const pctMatch = row.notes.match(/(\d+(?:\.\d+)?)%/);
                    if (pctMatch) { tot = subtotal * (parseFloat(pctMatch[1]) / 100); autoCalc = true; }
                  }
                  return { tot, autoCalc };
                };
                const feeSectionTotal = isFeesSection
                  ? sec.rows.reduce((sum, row) => {
                      const pctMatch = !row.manualRate && (row.notes || "").match(/(\d+(?:\.\d+)?)%/);
                      if (pctMatch) return sum + subtotal * (parseFloat(pctMatch[1]) / 100);
                      return sum + estRowTotal(row);
                    }, 0)
                  : secTot;
                return(
                <div key={sec.id} data-noprint={sec.hidden ? "1" : undefined}>
                  <div style={{marginBottom:12}}>
                  <div
                    draggable={!isFeeSec(sec)}
                    onDragStart={e => { if (isFeeSec(sec)) { e.preventDefault(); return; } dragRef.current = { type: "section", pi, si }; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", `section:${pi}:${si}`); e.currentTarget.style.opacity = "0.4"; }}
                    onDragEnd={e => { e.currentTarget.style.opacity = "1"; dragRef.current = null; setDropIndicator(null); }}
                    onDragOver={e => { e.preventDefault(); const src = dragRef.current; if (!src || src.type !== "section" || src.pi !== pi) return; if (src.si !== si && !isFeeSec(sec)) setDropIndicator({ type: "section", pi, si }); }}
                    onDragLeave={() => { if (dropIndicator?.type === "section" && dropIndicator.pi === pi && dropIndicator.si === si) setDropIndicator(null); }}
                    onDrop={e => { e.preventDefault(); setDropIndicator(null); const src = dragRef.current; if (!src || src.type !== "section" || src.pi !== pi || isFeeSec(sec)) return; reorderSections(pi, src.si, si); }}
                    style={{display:"flex",background:sec.hidden?"#999":"#000",color:"#fff",fontFamily:EST_F,fontSize:10,fontWeight:700,letterSpacing:EST_LS,padding:"4px 0",textTransform:"uppercase",alignItems:"center",cursor:isFeeSec(sec)?"default":"grab",position:"relative",
                      ...(dropIndicator?.type === "section" && dropIndicator.pi === pi && dropIndicator.si === si ? { boxShadow: "0 -2px 0 0 #2196F3" } : {})}}>
                    <div data-noprint style={{width:16,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,color:"rgba(255,255,255,0.4)",cursor:isFeeSec(sec)?"default":"grab"}}>{isFeeSec(sec) ? "" : "⠿"}</div>
                    <div style={{width:34,padding:"0 2px",flexShrink:0}}>{sec.num}</div>
                    <div style={{flex:1,padding:"0 6px"}}>{sec.title}{sec.hidden ? " (Hidden)" : ""}</div>
                    {!sec.hidden && <>
                    <div style={{width:notesW,padding:"0 6px",fontSize:9,flexShrink:0}}>NOTES</div>
                    <div style={{width:50,textAlign:"center",padding:"0 4px",flexShrink:0}}>DAYS</div>
                    <div style={{width:40,textAlign:"center",padding:"0 4px",flexShrink:0}}>QTY</div>
                    <div style={{width:90,textAlign:"right",padding:"0 4px",flexShrink:0}}>RATE</div>
                    <div style={{width:90,textAlign:"right",padding:"0 4px",flexShrink:0}}>TOTAL {baseCurrency}</div>
                    {showCurrency2 && <div style={{width:90,textAlign:"right",padding:"0 4px",flexShrink:0}}>TOTAL {secondCurrency}</div>}
                    </>}
                    <div data-noprint onClick={()=>toggleSectionHidden(pi,si)} style={{flexShrink:0,padding:"2px 10px",fontSize:9,fontWeight:700,letterSpacing:EST_LS,cursor:"pointer",color:"rgba(255,255,255,0.75)",whiteSpace:"nowrap"}}
                      onMouseEnter={e=>{e.currentTarget.style.color="#fff"}} onMouseLeave={e=>{e.currentTarget.style.color="rgba(255,255,255,0.75)"}}>{sec.hidden ? "UNHIDE" : "HIDE"}</div>
                  </div>
                  {!sec.hidden && <>
                  {sec.rows.map((row,ri)=>{const {tot,autoCalc}=getRowDisplay(row);const _rm="est:row:"+row.ref;const _rHas=_hasBM(_rm);const _rowBg=_rHas?"#E8F5E9":(EST_ST_BG[row.rowStatus||""]||"transparent");return(
                    <div key={ri}
                      draggable
                      onDragStart={e => { dragRef.current = { type: "row", pi, si, ri }; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", `row:${pi}:${si}:${ri}`); e.currentTarget.style.opacity = "0.4"; }}
                      onDragEnd={e => { e.currentTarget.style.opacity = "1"; dragRef.current = null; setDropIndicator(null); }}
                      onDragOver={e => { e.preventDefault(); const src = dragRef.current; if (!src || src.type !== "row" || src.pi !== pi) return; setDropIndicator({ type: "row", pi, si, ri }); }}
                      onDragLeave={() => { if (dropIndicator?.type === "row" && dropIndicator.pi === pi && dropIndicator.si === si && dropIndicator.ri === ri) setDropIndicator(null); }}
                      onDrop={e => { e.preventDefault(); setDropIndicator(null); const src = dragRef.current; if (!src || src.type !== "row" || src.pi !== pi) return; if (src.si === si) reorderRows(pi, si, src.ri, ri); else moveRowToSection(pi, src.si, src.ri, si, ri); }}
                      style={{display:"flex",borderBottom:"1px solid #f0f0f0",alignItems:"stretch",position:"relative",background:_rowBg,transition:"background 0.15s",
                        ...(dropIndicator?.type === "row" && dropIndicator.pi === pi && dropIndicator.si === si && dropIndicator.ri === ri ? { boxShadow: "0 -2px 0 0 #2196F3" } : {})}}>
                      {_rHas&&<div style={{position:"absolute",left:-28,top:4,display:"flex",gap:1,zIndex:1}}><button onClick={()=>onAcceptMarker&&onAcceptMarker(_rm)} style={_bRevBtn("accept")}>{"✓"}</button><button onClick={()=>onDeclineMarker&&onDeclineMarker(_rm)} style={_bRevBtn("decline")}>{"✕"}</button></div>}
                      <div data-noprint style={{width:16,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",cursor:"grab",fontSize:10,color:"#ccc"}} onMouseEnter={e=>{e.currentTarget.style.color="#666"}} onMouseLeave={e=>{e.currentTarget.style.color="#ccc"}}>
                        <span style={{userSelect:"none",lineHeight:1,pointerEvents:"none"}}>⠿</span>
                      </div>
                      <div data-noprint style={{width:16,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center"}}>
                        <span onClick={()=>cycleRowStatus(pi,si,ri)} title={(row.rowStatus?(statusLabels[row.rowStatus]??row.rowStatus):"No status")+" — click to cycle"} style={{cursor:"pointer",fontSize:8,color:EST_ST_DOT[row.rowStatus||""]||"#ddd",userSelect:"none",lineHeight:1}}>●</span>
                      </div>
                      <div style={{width:34,flexShrink:0,padding:"4px 2px",fontFamily:EST_F,fontSize:9,color:"#999"}}>{row.ref}</div>
                      <div style={{flex:1,minWidth:0}}><EstCell value={row.desc} onChange={v=>updateRow(pi,si,ri,"desc",v)} /></div>
                      <div style={{width:notesW,flexShrink:0}}><EstCell value={row.notes} onChange={v=>updateRow(pi,si,ri,"notes",v)} style={{fontSize:9,color:"#666"}} /></div>
                      <div style={{width:50,flexShrink:0}}><EstCell value={row.days} onChange={v=>updateRow(pi,si,ri,"days",v)} align="center" /></div>
                      <div style={{width:40,flexShrink:0}}><EstCell value={row.qty} onChange={v=>updateRow(pi,si,ri,"qty",v)} align="center" /></div>
                      <div style={{width:90,flexShrink:0}}>{autoCalc
                        ? <div onClick={()=>updateRow(pi,si,ri,"manualRate",true)} title="Auto-calculated from the % in Notes — click to type a figure instead" style={{padding:"4px 6px",fontFamily:EST_F,fontSize:10,textAlign:"right",color:"#999",fontStyle:"italic",letterSpacing:EST_LS,cursor:"pointer"}}>auto</div>
                        : <div style={{display:"flex",alignItems:"center",justifyContent:"flex-end",gap:2}}>
                            {row.manualRate && /\d+(?:\.\d+)?%/.test(row.notes||"") && <span data-noprint onClick={()=>updateRow(pi,si,ri,"manualRate",false)} title="Revert to auto-calculating from the % in Notes" style={{fontSize:8,color:"#aaa",cursor:"pointer",textDecoration:"underline",flexShrink:0}}>auto?</span>}
                            <EstCell value={row.rate} onChange={v=>updateRow(pi,si,ri,"rate",v)} align="right" />
                          </div>}</div>
                      <div onClick={()=>tot>0&&toggleTally(pi,si,ri,tot)} style={{width:90,flexShrink:0,padding:"4px 6px",fontFamily:EST_F,fontSize:10,textAlign:"right",color:tot>0?"#1a1a1a":"#ccc",letterSpacing:EST_LS,cursor:tot>0?"pointer":"default",background:isTallied(pi,si,ri)?"#E8F5E9":"transparent",borderRadius:2,transition:"background 0.15s"}}>{estFmt(tot)}</div>
                      {showCurrency2 && <div style={{width:90,flexShrink:0,padding:"4px 6px",fontFamily:EST_F,fontSize:10,textAlign:"right",color:tot>0?"#1a1a1a":"#ccc",letterSpacing:EST_LS}}>{estFmt(tot*xRate)}</div>}
                      <div style={{width:24,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center"}}>
                        <span onClick={()=>removeRow(pi,si,ri)} style={{cursor:"pointer",fontSize:11,color:"#ccc"}} onMouseEnter={e=>{e.target.style.color="#f44"}} onMouseLeave={e=>{e.target.style.color="#ccc"}}>{"×"}</span></div>
                    </div>);})}
                  <div style={{display:"flex",justifyContent:"space-between"}}>
                    <div data-noprint onClick={()=>addRow(pi,si)} style={{fontFamily:EST_F,fontSize:9,color:"#999",cursor:"pointer",letterSpacing:EST_LS,padding:"4px 6px"}}>+ Add Line</div>
                    <div style={{display:"flex",gap:0}}>
                      <div style={{fontFamily:EST_F,fontSize:10,fontWeight:700,padding:"4px 8px",letterSpacing:EST_LS}}>TOTAL</div>
                      <div onClick={()=>feeSectionTotal>0&&toggleTallySection(pi,si,feeSectionTotal)} style={{width:90,fontFamily:EST_F,fontSize:10,fontWeight:700,textAlign:"right",padding:"4px 6px",letterSpacing:EST_LS,cursor:feeSectionTotal>0?"pointer":"default",background:isSectionTallied(pi,si)?"#E8F5E9":"transparent",borderRadius:2,transition:"background 0.15s"}}>{estFmt(feeSectionTotal)}</div>
                      {showCurrency2 && <div style={{width:90,fontFamily:EST_F,fontSize:10,fontWeight:700,textAlign:"right",padding:"4px 6px",letterSpacing:EST_LS}}>{estFmt(feeSectionTotal*xRate)}</div>}
                      <div style={{width:24}}></div>
                    </div>
                  </div>
                  </>}
                  </div>
                </div>);})}
              <div style={{borderTop:"2px solid #000",marginTop:8,display:"flex",justifyContent:"flex-end"}}>
                <div style={{width:420}}>
                  {showVat && <div style={{display:"flex",justifyContent:"space-between",padding:"4px 0",fontFamily:EST_F,fontSize:10,fontWeight:700,letterSpacing:EST_LS}}>
                    <span>{multiPhase ? "ESTIMATE SUB TOTAL" : "SUB TOTAL"}</span><span>{baseCurrency} {estFmt(pt.grandTotal)}</span>{showCurrency2 && <span style={{width:110,textAlign:"right"}}>{secondCurrency} {estFmt(pt.grandTotal*xRate)}</span>}</div>}
                  {showVat && <div style={{display:"flex",justifyContent:"space-between",padding:"4px 0",fontFamily:EST_F,fontSize:10,fontWeight:700,letterSpacing:EST_LS,borderTop:"1px solid #eee"}}>
                    <span>VAT ({phase.vatPct}%)</span><span>{baseCurrency} {estFmt(pt.vat)}</span>{showCurrency2 && <span style={{width:110,textAlign:"right"}}>{secondCurrency} {estFmt(pt.vat*xRate)}</span>}</div>}
                  <div style={{display:"flex",justifyContent:"space-between",padding:"6px 0",fontFamily:EST_F,fontSize:10,fontWeight:700,letterSpacing:EST_LS,borderTop:showVat?"2px solid #000":"none"}}>
                    <span>{multiPhase ? "ESTIMATE TOTAL" : "TOTAL"}</span><span>{baseCurrency} {estFmt(showVat ? pt.totalIncVat : pt.grandTotal)}</span>{showCurrency2 && <span style={{width:110,textAlign:"right"}}>{secondCurrency} {estFmt((showVat ? pt.totalIncVat : pt.grandTotal)*xRate)}</span>}</div>
                </div>
              </div>
              <div style={{marginTop:10}} data-noprint={phase.notes ? undefined : "1"}>
                <div style={{fontFamily:EST_F,fontSize:9,fontWeight:700,letterSpacing:EST_LS,color:"#999",marginBottom:3}}>ESTIMATE NOTES</div>
                <EstCell value={phase.notes || ""} onChange={v=>setPhaseNotes(pi,v)} multiline style={{fontSize:9,letterSpacing:EST_LS,lineHeight:1.6,color:"#666"}} />
              </div>
            </div>
            );
          })}
          <div data-noprint style={{display:"flex",gap:8,marginBottom:multiPhase?16:0}}>
            <div onClick={addPhase} style={{flex:1,border:"1.5px dashed #ccc",borderRadius:6,padding:"8px 12px",textAlign:"center",fontFamily:EST_F,fontSize:10,fontWeight:700,letterSpacing:EST_LS,color:"#999",cursor:"pointer"}}
              onMouseEnter={e=>{e.currentTarget.style.borderColor="#999";e.currentTarget.style.color="#666"}} onMouseLeave={e=>{e.currentTarget.style.borderColor="#ccc";e.currentTarget.style.color="#999"}}>+ Add Estimate</div>
            <div onClick={()=>duplicatePhase(activePhase)} title="Duplicate the current estimate, including its sections/rows" style={{flex:1,border:"1.5px dashed #ccc",borderRadius:6,padding:"8px 12px",textAlign:"center",fontFamily:EST_F,fontSize:10,fontWeight:700,letterSpacing:EST_LS,color:"#999",cursor:"pointer"}}
              onMouseEnter={e=>{e.currentTarget.style.borderColor="#999";e.currentTarget.style.color="#666"}} onMouseLeave={e=>{e.currentTarget.style.borderColor="#ccc";e.currentTarget.style.color="#999"}}>Duplicate Estimate</div>
          </div>
        </div>}

        {(estTab === "services" || showAll) && <div data-page="services">
          <div style={{textAlign:"center",fontFamily:EST_F,fontSize:12,fontWeight:700,letterSpacing:EST_LS_HDR,textTransform:"uppercase",marginBottom:20}}>PRODUCTION SERVICES AGREEMENT</div>
          {EST_SA_FIELDS.map((f,i)=>(
            <div key={i} style={{display:"flex",borderBottom:"1px solid #eee",minHeight:32}}>
              <div style={{width:220,minWidth:220,padding:"8px 12px",background:"#fafafa",borderRight:"1px solid #eee"}}>
                <EstCell value={saLabels[i] ?? f.label} onChange={v=>onSet(d=>({...d,saLabels:{...(d.saLabels||saLabels),[i]:v}}))} style={{fontWeight:500}} /></div>
              <div style={{flex:1,padding:"8px 12px"}}>
                <EstCell value={saFields[i]} onChange={v=>onSet(d=>({...d,saFields:{...(d.saFields||saFields),[i]:v}}))} multiline /></div>
            </div>
          ))}
          <div style={{fontFamily:EST_F,fontSize:9,letterSpacing:EST_LS,lineHeight:1.6,color:"#666",marginTop:12,padding:"0 12px"}}>
            <EstCell value={saIntro} onChange={v=>onSet(d=>({...d,saIntro:v}))} multiline style={{fontFamily:EST_F,fontSize:9,letterSpacing:EST_LS,lineHeight:1.6,color:"#666"}} />
          </div>
          <div style={{background:"#000",color:"#fff",fontFamily:EST_F,fontSize:10,fontWeight:700,letterSpacing:EST_LS_HDR,textAlign:"center",padding:"4px 0",textTransform:"uppercase",marginTop:24}}>SIGNATURE</div>
          <div style={{display:"flex",borderBottom:"1px solid #eee"}}>
            {[{side:"left",prefix:"Signed by an authorised representative for and on behalf of ",key:"leftEntity",fallback:"ONNA"},
              {side:"right",prefix:"Signed by an authorised representative for and on behalf of ",key:"rightEntity",fallback:"[Client]"}].map(s=>(
              <div key={s.side} style={{flex:1,padding:12,borderRight:s.side==="left"?"1px solid #eee":"none"}}>
                <div style={{fontFamily:EST_F,fontSize:9,fontWeight:700,letterSpacing:EST_LS,marginBottom:12}}>
                  {s.prefix}<EstCell value={saSigs[s.key] ?? s.fallback} onChange={v=>onSet(d=>({...d,saSigs:{...(d.saSigs||{}),[s.key]:v}}))} style={{display:"inline-block",width:"auto",minWidth:40,fontWeight:700,padding:"0 2px"}} />
                </div>
                <div style={{marginBottom:8}}>
                  <span style={{fontFamily:EST_F,fontSize:10,fontWeight:500,letterSpacing:EST_LS,display:"block",marginBottom:4}}>Signature:</span>
                  <EstSignaturePad value={saSigs[s.side+"_sig"]||""} onChange={v=>onSet(d=>({...d,saSigs:{...(d.saSigs||{}),[s.side+"_sig"]:v}}))} />
                </div>
                {["Print Name:","Date:"].map(lbl=>(
                  <div key={lbl} style={{display:"flex",gap:8,marginBottom:8,alignItems:"baseline"}}>
                    <span style={{fontFamily:EST_F,fontSize:10,fontWeight:500,letterSpacing:EST_LS,minWidth:80}}>{lbl}</span>
                    <div style={{flex:1,borderBottom:"1px solid #ccc",minHeight:20}}>
                      <EstCell placeholder="" value={saSigs[s.side+"_"+lbl]||""} onChange={v=>onSet(d=>({...d,saSigs:{...(d.saSigs||{}),[s.side+"_"+lbl]:v}}))} /></div>
                  </div>))}
              </div>))}
          </div>
        </div>}

        {(estTab === "tcs" || showAll) && <div data-page="tcs">
          <div style={{marginTop:8}}>
            {(() => {
              const headings = ["GENERAL TERMS & CONDITIONS","PAYMENTS & INVOICES","PRODUCTION COSTS & OVERAGES","INDEMNITY","TALENT","LICENSE","CANCELLATION & POSTPONMENT","MISCELLANEOUS","INSURANCE","CREDIT","GOVERNING LAW"];
              const lines = tcsText.split("\n");
              return lines.map((line, i) => {
                const trimmed = line.trim();
                if (!trimmed) return <div key={i} style={{height:4}} />;
                const isMainTitle = trimmed === "GENERAL TERMS & CONDITIONS";
                const isHeading = headings.some(h => trimmed.startsWith(h));
                if (isMainTitle) return <div key={i} style={{fontFamily:EST_F,fontSize:12,fontWeight:700,letterSpacing:EST_LS_HDR,textTransform:"uppercase",marginBottom:8,textAlign:"center"}}>{trimmed}</div>;
                if (isHeading) return <div key={i} style={{fontFamily:EST_F,fontSize:10,fontWeight:700,letterSpacing:EST_LS,textTransform:"uppercase",marginTop:10,marginBottom:2}}>{trimmed}</div>;
                return <div key={i} style={{fontFamily:EST_F,fontSize:10,letterSpacing:EST_LS,lineHeight:1.5,marginBottom:1}}>{trimmed}</div>;
              }); })()}
          </div>
          <div data-noprint="1" style={{marginTop:12,padding:"8px 0",borderTop:"1px solid #eee"}}>
            <div style={{fontFamily:EST_F,fontSize:9,color:"#999",letterSpacing:EST_LS,marginBottom:4}}>Edit Terms & Conditions:</div>
            <textarea value={tcsText} onChange={e=>onSet(d=>({...d,tcsText:e.target.value}))}
              style={{width:"100%",boxSizing:"border-box",fontFamily:EST_F,fontSize:10,letterSpacing:EST_LS,lineHeight:1.5,color:"#1a1a1a",border:"1px solid #eee",padding:12,minHeight:200,resize:"vertical",outline:"none",background:"#fff",whiteSpace:"pre-wrap"}}
              onFocus={e=>{e.target.style.borderColor="#E0D9A8";e.target.style.background="#FFFDE7"}}
              onBlur={e=>{e.target.style.borderColor="#eee";e.target.style.background="#fff"}} />
          </div>
        </div>}

        {(estTab === "notes" || showAll) && <div data-page="notes">
          <div style={{textAlign:"center",fontFamily:EST_F,fontSize:12,fontWeight:700,letterSpacing:EST_LS_HDR,textTransform:"uppercase",marginBottom:12}}>NOTES</div>
          <EstCell value={notesText} onChange={setNotesText} multiline style={{fontSize:10,letterSpacing:EST_LS,lineHeight:1.6,color:"#333",minHeight:200}} />
        </div>}

        {(() => {
          const fd = estData.footer || {};
          const footerShow = fd.show !== false;
          const fl1 = fd.leftLine1  !== undefined ? fd.leftLine1  : "@ONNAPRODUCTION";
          const fl2 = fd.leftLine2  !== undefined ? fixFooterLine(fd.leftLine2)  : "DUBAI | NEW YORK";
          const fr1 = fd.rightLine1 !== undefined ? fixFooterLine(fd.rightLine1) : "WWW.ONNAPRODUCTION.COM";
          const fr2 = fd.rightLine2 !== undefined ? fd.rightLine2 : "HELLO@ONNAPRODUCTION.COM";
          const setFd = (patch) => onSet(d => ({ ...d, footer: { ...(d.footer || {}), ...patch } }));
          if (!footerShow) return (
            <div data-noprint style={{marginTop:40,borderTop:"2px solid #000",paddingTop:12}}>
              <div onClick={() => setFd({ show: true })}
                style={{border:"1.5px dashed #ddd",borderRadius:4,padding:"6px 12px",display:"inline-flex",alignItems:"center",gap:6,cursor:"pointer",fontSize:9,color:"#aaa",letterSpacing:EST_LS,fontFamily:EST_F}}
                onMouseEnter={e=>{e.currentTarget.style.borderColor="#999";e.currentTarget.style.color="#666";}}
                onMouseLeave={e=>{e.currentTarget.style.borderColor="#ddd";e.currentTarget.style.color="#aaa";}}>
                + Add Footer
              </div>
            </div>
          );
          return (
            <div style={{marginTop:40,position:"relative"}} onMouseEnter={()=>setFooterHovered(true)} onMouseLeave={()=>setFooterHovered(false)}>
              <div style={{display:"flex",justifyContent:"space-between",fontFamily:EST_F,fontSize:9,letterSpacing:EST_LS,color:"#000",borderTop:"2px solid #000",paddingTop:12}}>
                <div>
                  <div style={{fontWeight:700}}><EstCell value={fl1} onChange={v=>setFd({leftLine1:v})} style={{fontWeight:700}} /></div>
                  <div><EstCell value={fl2} onChange={v=>setFd({leftLine2:v})} /></div>
                </div>
                <div style={{textAlign:"right"}}>
                  <div style={{fontWeight:700}}><EstCell value={fr1} onChange={v=>setFd({rightLine1:v})} style={{fontWeight:700,textAlign:"right"}} /></div>
                  <div><EstCell value={fr2} onChange={v=>setFd({rightLine2:v})} style={{textAlign:"right"}} /></div>
                </div>
              </div>
              {footerHovered && <button data-noprint onClick={()=>setFd({show:false})}
                style={{position:"absolute",top:16,left:"50%",transform:"translateX(-50%)",background:"#eee",border:"none",borderRadius:10,padding:"2px 10px",fontSize:9,fontWeight:700,letterSpacing:EST_LS,cursor:"pointer",color:"#666",fontFamily:EST_F,whiteSpace:"nowrap"}}
                onMouseEnter={e=>{e.currentTarget.style.background="#f44";e.currentTarget.style.color="#fff";}}
                onMouseLeave={e=>{e.currentTarget.style.background="#eee";e.currentTarget.style.color="#666";}}>
                REMOVE FOOTER
              </button>}
            </div>
          );
        })()}
      </div>
      {tallyItems.length > 0 && (
        <div data-noprint style={{position:"fixed",bottom:24,right:24,width:300,background:"#fff",border:"1px solid #ddd",borderRadius:12,boxShadow:"0 8px 32px rgba(0,0,0,0.12)",zIndex:9000,fontFamily:EST_F,overflow:"hidden"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"10px 14px",background:"#f8f8f8",borderBottom:"1px solid #eee"}}>
            <span style={{fontSize:9,fontWeight:700,letterSpacing:EST_LS,textTransform:"uppercase",color:"#666"}}>TALLY ({tallyItems.length} items)</span>
            <span onClick={()=>setTallyItems([])} style={{fontSize:9,fontWeight:700,letterSpacing:EST_LS,color:"#999",cursor:"pointer",textTransform:"uppercase"}} onMouseEnter={e=>{e.target.style.color="#f44"}} onMouseLeave={e=>{e.target.style.color="#999"}}>CLEAR</span>
          </div>
          <div style={{maxHeight:200,overflowY:"auto",padding:"6px 0"}}>
            {tallyItems.map(t => (
              <div key={t.key} style={{display:"flex",alignItems:"center",padding:"4px 14px",gap:8,borderBottom:"1px solid #f5f5f5"}}>
                <span onClick={()=>setTallyItems(prev=>prev.filter(x=>x.key!==t.key))} style={{cursor:"pointer",fontSize:11,color:"#ccc",flexShrink:0}} onMouseEnter={e=>{e.target.style.color="#f44"}} onMouseLeave={e=>{e.target.style.color="#ccc"}}>{"×"}</span>
                <span style={{fontSize:8,color:t.isSection?"#666":"#999",fontWeight:700,letterSpacing:EST_LS,flexShrink:0,width:28}}>{t.ref}</span>
                <span style={{fontSize:9,color:"#333",letterSpacing:EST_LS,flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",fontWeight:t.isSection?700:400,textTransform:t.isSection?"uppercase":"none"}}>{t.desc}</span>
                <span style={{fontSize:9,fontWeight:t.isSection?700:600,letterSpacing:EST_LS,color:"#1a1a1a",flexShrink:0,textAlign:"right",minWidth:60}}>{estFmt(t.amount)}</span>
              </div>
            ))}
          </div>
          <div style={{borderTop:"2px solid #000",padding:"8px 14px",display:"flex",justifyContent:"space-between"}}>
            <span style={{fontSize:9,fontWeight:700,letterSpacing:EST_LS,color:"#666",textTransform:"uppercase"}}>TOTAL</span>
            <span style={{fontSize:10,fontWeight:700,letterSpacing:EST_LS,color:"#1a1a1a"}}>{baseCurrency} {estFmt(tallyTotal)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── AgentDocPreview — live editable document preview for split-pane ────────

export default EstimateView;
