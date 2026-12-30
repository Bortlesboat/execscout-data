#!/usr/bin/env node

// packages/execscout-cli/src/main.mjs
import { createInterface } from "node:readline";

// src/util.js
var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
var marketDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/New_York" });
var esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function safeUrl(u) {
  if (!u || typeof u !== "string") return "";
  try {
    const x = new URL(u);
    return /^https?:$/.test(x.protocol) ? x.href : "";
  } catch {
    return "";
  }
}
function parts(d) {
  const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(String(d || ""));
  return m ? { y: +m[1], m: m[2] ? +m[2] : null, d: m[3] ? +m[3] : null } : null;
}
function fmtDate(d) {
  const p = parts(d);
  if (!p) return d ? String(d) : "";
  if (p.m == null) return String(p.y);
  if (p.d == null) return `${MONTHS[p.m - 1]}\xA0${p.y}`;
  return `${MONTHS[p.m - 1]}\xA0${p.d},\xA0${p.y}`;
}
var marketClock = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" });
var norm = (s) => String(s ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
var onBoardNow = (p) => !!p.board && (!(p.board.periods || []).length || p.board.periods.some((x) => !x.end));
function directorIndependence(p) {
  const c = p.board?.classification || "";
  if (/non[- ]?independent|^executive|^inside/i.test(c)) return false;
  if (/independent|outside/i.test(c)) return true;
  return null;
}
function boardRole(p) {
  const b = p.board || {}, c = (b.classification || "").replace(/\s*\(.*\)\s*$/, "");
  let bits = b.leadership && /^director$/i.test(b.position || "") ? [b.leadership] : [b.leadership, b.position].filter(Boolean);
  bits = bits.sort((x, y) => y.length - x.length).filter((s, i, a) => !a.slice(0, i).some((x) => x.toLowerCase().includes(s.toLowerCase())));
  let line = bits.join(" \xB7 ") || "Director";
  const base = c.replace(/\s+director$/i, "");
  if (base && !line.toLowerCase().includes(base.toLowerCase())) line = /^(director|chair|vice chair)$/i.test(line) ? `${base} ${line.toLowerCase()}` : `${line} \xB7 ${c}`;
  return p.board && !onBoardNow(p) ? "Former " + line : line;
}

// src/compensation.js
function payTables(co, kind) {
  return (co.compensation?.tables || []).filter((table) => !kind || table.kind === kind);
}
function payRecords(co, kind) {
  return payTables(co, kind).flatMap(({ rows, ...table }) => rows.map(({ amounts, ...record }) => ({ ...table, ...record, ...amounts })));
}
function personPay(co, p, kind = "executive") {
  const row = payRecords(co, kind).filter((r) => !r.aggregate && r.personId === p.id).sort((a, b) => b.year - a.year)[0];
  if (row) return row;
  if (kind === "executive" && p.exec?.pay && !payTables(co, kind).length) {
    return { kind, name: p.name, personId: p.id, section: "Summary Compensation Table", basis: "grant-date", ...p.exec.pay };
  }
  return null;
}
function executivePaySummary(co, p) {
  const row = personPay(co, p);
  const pay = row && row.managementFee == null ? { year: row.year, currency: row.currency, total: row.total } : null;
  const salary = p.exec?.baseSalary;
  const baseSalary = salary ? {
    amount: salary.amount,
    currency: salary.currency,
    effective: salary.effective,
    ...salary.minimum && { minimum: true }
  } : null;
  return { pay, ...baseSalary && { baseSalary } };
}
function paySourceIds(co, p) {
  const row = personPay(co, p);
  return [.../* @__PURE__ */ new Set([...row?.sourceIds || [], ...p.exec?.baseSalary?.sourceIds || []])];
}

// src/sp500.js
var median = (xs) => {
  const v = xs.filter(Number.isFinite).sort((a, b) => a - b), n = v.length;
  return n ? n % 2 ? v[n >> 1] : (v[n / 2 - 1] + v[n / 2]) / 2 : null;
};
var companies = (rows) => new Set(rows.map((r) => r.ticker)).size;
var inEffect = (r, checked) => /^\d{4}-\d\d-\d\d$/.test(r.effective || "") && r.effective <= checked;
function changeFacts({ records, checked }) {
  const done = records.filter((r) => inEffect(r, checked)), lasting = records.filter((r) => r.newCeo && !r.interim);
  return {
    changes: records.length,
    companies: companies(records),
    done: done.length,
    doneCompanies: companies(done),
    next: records.length - done.length,
    lasting: lasting.length,
    outside: lasting.filter((r) => r.origin === "outside").length,
    chair: records.filter((r) => /chair/i.test(r.oldCeoNext || "")).length,
    executiveChair: records.filter((r) => /executive chair/i.test(r.oldCeoNext || "")).length,
    interim: records.filter((r) => r.interim).length
  };
}
var FAILED = 50;
var CONTESTED = 70;
function voteFacts({ records }) {
  const by = (f) => records.filter(f), fell = by((r) => r.change != null).sort((a, b) => a.change - b.change)[0];
  return { votes: records.length, failed: by((r) => r.support < FAILED), contested: by((r) => r.support < CONTESTED).length, high: by((r) => r.support >= 90).length, median: median(records.map((r) => r.support)), fell };
}
var topPaid = (records) => {
  const seen = /* @__PURE__ */ new Set();
  return records.filter((r) => !seen.has(r.ticker) && seen.add(r.ticker));
};
function payFacts({ records }) {
  const top = topPaid(records), ratios = top.map((r) => r.ratio).filter(Number.isFinite), voted = top.filter((r) => r.support != null);
  const votes = (rows) => ({ votes: rows.length, contested: rows.filter((r) => r.support < CONTESTED).length });
  return {
    rows: records.length,
    companies: top.length,
    median: median(top.map((r) => r.total)),
    ratio: median(ratios),
    ratios: ratios.length,
    over50: top.filter((r) => r.total >= 5e7).length,
    underMillion: records.filter((r) => r.total < 1e6).length,
    top,
    big: votes(voted.filter((r) => r.total >= 5e7)),
    rest: votes(voted.filter((r) => r.total < 5e7))
  };
}
var ordinals = new Intl.PluralRules("en-US", { type: "ordinal" });

// src/filing-records.js
var recordKinds = { move: "Role changes", service: "Board service", leadership: "Board leadership", career: "Career history", board: "Earlier boards" };
var actions = { start: "Appointment", end: "Departure", "role-change": "Role change", interim: "Interim appointment" };
var scheduledAfter = (r, day) => r.kind === "move" && r.timing === "scheduled" && !!r.effective && r.effective > day.slice(0, r.effective.length);
function recordDetail(r) {
  if (r.kind === "move") {
    const change = actions[r.action], date = fmtDate(r.effective);
    if (r.timing === "scheduled") return change + (date ? " scheduled for " + date : " announced");
    return change + (date ? " \xB7 " + date : "");
  }
  if (r.kind === "career") {
    const dates = r.start && r.end ? fmtDate(r.start) + " \u2013 " + fmtDate(r.end) : r.start ? "From " + fmtDate(r.start) : r.end ? "Until " + fmtDate(r.end) : "";
    return [r.org, r.interim && "Interim", dates].filter(Boolean).join(" \xB7 ");
  }
  if (r.kind === "leadership") return recordKinds.leadership;
  return [r.kind === "board" && "Earlier board", r.boardSince && "Board since " + fmtDate(r.boardSince)].filter(Boolean).join(" \xB7 ");
}
function filingRows(file, names) {
  const sources = new Map(file.sources.map((s) => [s.id, s]));
  return file.records.filter((r) => !names || names.has(norm(r.person))).map((r) => {
    const source = sources.get(r.sourceIds[0]), detail = recordDetail(r);
    const search = norm([r.person, r.role, detail, r.quote, r.heading, r.dateQuote, source.date, source.form].join(" "));
    return { ...r, source, detail, search };
  }).sort((a, b) => b.source.date.localeCompare(a.source.date) || a.person.localeCompare(b.person));
}
function filterRecords(rows, kind, query, asOf) {
  const terms = norm(query).split(" ");
  return rows.filter((r) => (kind === "future" ? scheduledAfter(r, asOf) : !kind || r.kind === kind) && terms.every((t) => r.search.includes(t)));
}

// src/board-path.js
function graphCompanies(pairs) {
  const companies2 = /* @__PURE__ */ new Map();
  for (const pair of pairs || []) for (const co of pair.companies || []) companies2.set(co.id, co);
  return [...companies2.values()].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}
function boardPaths(pairs, from, to) {
  if (!from || !to || from === to) return [];
  const adj = /* @__PURE__ */ new Map();
  for (const pair of pairs || []) {
    const [a, b] = pair.companies || [];
    if (!a || !b || a.id === b.id || !pair.directors?.length) continue;
    for (const [x, y] of [[a, b], [b, a]]) {
      if (!adj.has(x.id)) adj.set(x.id, /* @__PURE__ */ new Map());
      adj.get(x.id).set(y.id, { from: x, to: y, directors: pair.directors });
    }
  }
  const first = adj.get(from), second = adj.get(to);
  if (!first || !second) return [];
  if (first.has(to)) return [[first.get(to)]];
  return [...first.keys()].filter((mid) => second.has(mid)).sort().map((mid) => [first.get(mid), adj.get(mid).get(to)]);
}

// src/daily-brief.js
var DAILY_FEED_PATH = "/feeds/daily.atom";
var DAILY_BRIEF_API = "/api/v1/daily-brief.json";
var FEED_KINDS = {
  all: "All",
  ceo: "Execs",
  board: "Boards",
  vote: "Votes",
  buy: "Insider buys",
  gov: "Governance"
};
function filterBrief(items = [], kind = "all") {
  if (!kind || kind === "all") {
    const perCoDay = /* @__PURE__ */ new Map();
    const perCoKindDay = /* @__PURE__ */ new Set();
    const out = [];
    for (const item of items) {
      if (!item.allFeed) continue;
      const ck = `${item.date}:${item.companyId}:${item.kind}`;
      if (perCoKindDay.has(ck)) continue;
      const k = `${item.date}:${item.companyId}`;
      const n = perCoDay.get(k) || 0;
      if (n >= 2) continue;
      perCoKindDay.add(ck);
      perCoDay.set(k, n + 1);
      out.push(item);
    }
    return out;
  }
  return items.filter((i) => i.kind === kind);
}

// src/mcp.js
var MCP_PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
var MCP_DEFAULT_VERSION = "2025-03-26";
var MCP_TOOLS = [
  {
    name: "search_execscout",
    title: "Search ExecScout",
    description: "Search all 542 covered public companies (161 full dossiers and 381 S&P 500 short records) and 7,500+ executives and directors by name, ticker, or company.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Company name, stock ticker (e.g. NVDA, AAPL, NKE), or executive/director name." },
        type: { type: "string", enum: ["all", "company", "person"], default: "all", description: "Limit results to companies, people, or both." },
        limit: { type: "integer", minimum: 1, maximum: 50, default: 15, description: "Maximum results to return." }
      },
      required: ["query"]
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: "get_company",
    title: "Get company leadership and board",
    description: "Get a public company\u2019s executives, board of directors, tenure, committees, compensation, recent leadership changes, and primary SEC filing links. Works for all 542 covered companies (full dossiers and S&P 500 short pages).",
    inputSchema: {
      type: "object",
      properties: {
        company: { type: "string", description: "Company slug (e.g. nvidia, apple, nike), ticker (e.g. NVDA, AAPL, NKE), or company name." }
      },
      required: ["company"]
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: "get_person",
    title: "Get executive or director profile",
    description: "Look up an executive or board director across all covered companies, unifying multi-company roles, board seats, committees, career history, education, compensation, shareholder votes, and SEC filing URLs.",
    inputSchema: {
      type: "object",
      properties: {
        person: { type: "string", description: 'Person ID (e.g. tim-cook, harry-you, jensen-huang) or full name (e.g. "Tim Cook", "Elliott Hill").' },
        company: { type: "string", description: "Optional company slug or ticker to disambiguate common names." }
      },
      required: ["person"]
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: "get_board_votes",
    title: "Get director election and say-on-pay votes",
    description: "Query 2026 S&P 500 director election tallies (4,809 nominees) and say-on-pay votes (487 companies), plus multi-year director election history for full-dossier companies. Every result links to its SEC filing.",
    inputSchema: {
      type: "object",
      properties: {
        kind: { type: "string", enum: ["directors", "say-on-pay"], default: "directors", description: "Query individual director elections or say-on-pay advisory votes." },
        company: { type: "string", description: "Optional company slug, ticker, or name." },
        director: { type: "string", description: "Optional director name filter (directors mode only)." },
        sector: { type: "string", description: 'Optional GICS sector filter (e.g. "Information Technology", "Financials").' },
        max_support: { type: "number", description: "Maximum shareholder support percentage (0\u2013100), e.g. 70 for contested or 50 for failed votes." },
        min_support: { type: "number", description: "Minimum shareholder support percentage (0\u2013100)." },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 25, description: "Maximum rows to return (sorted lowest support first)." }
      }
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: "list_ceo_changes",
    title: "List S&P 500 CEO changes",
    description: "Query S&P 500 CEO handovers in effect or announced (2026\u20132027), including upcoming transitions, internal vs external hires, outgoing CEO board roles, and SEC Form 8-K links.",
    inputSchema: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["all", "in_effect", "upcoming"], default: "all", description: "Filter by effective status as of the latest filing check." },
        month: { type: "string", description: 'Optional effective month YYYY-MM (e.g. "2027-01" for January 2027 handovers).' },
        origin: { type: "string", enum: ["inside", "outside", "board"], description: "Filter by where the incoming CEO came from." },
        sector: { type: "string", description: "Optional GICS sector filter." },
        company: { type: "string", description: "Optional company slug, ticker, or name." },
        interim: { type: "boolean", description: "When true, return only interim CEO appointments." },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 30, description: "Maximum changes to return." }
      }
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: "rank_ceo_pay",
    title: "Rank S&P 500 CEO compensation",
    description: "Rank S&P 500 CEOs by reported total compensation, pay ratio, shareholder return or say-on-pay support. The separate SEC compensation actually paid figure includes changes in award values.",
    inputSchema: {
      type: "object",
      properties: {
        company: { type: "string", description: "Optional company slug, ticker, or name." },
        sector: { type: "string", description: "Optional GICS sector filter." },
        min_total_usd: { type: "number", description: "Minimum total compensation in USD (e.g. 50000000 for $50M+)." },
        max_support: { type: "number", description: "Maximum say-on-pay support percentage (0\u2013100)." },
        sort: { type: "string", enum: ["total", "actuallyPaid", "ratio", "support", "tsr", "medianEmployee"], default: "total", description: "Metric to rank by." },
        order: { type: "string", enum: ["desc", "asc"], default: "desc", description: "Sort direction." },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 25, description: "Maximum rows to return." }
      }
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: "find_board_interlocks",
    title: "Find multi-board directors and board interlocks",
    description: "Find directors serving on 2 or more public company boards and pairs of companies sharing directors across all 542 covered issuers.",
    inputSchema: {
      type: "object",
      properties: {
        company: { type: "string", description: "Optional company slug, ticker, or name to inspect its board interlocks." },
        director: { type: "string", description: "Optional director name or ID." },
        min_seats: { type: "integer", minimum: 2, maximum: 10, default: 2, description: "Minimum simultaneous board seats." },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 25, description: "Maximum multi-board directors to return." }
      }
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: "find_board_paths",
    title: "Find shortest verified boardroom paths",
    description: "Find direct or two-hop shared-director paths between two companies in the current covered interlock graph. A path is not evidence of influence or communication.",
    inputSchema: { type: "object", properties: {
      from: { type: "string", description: "Exact company slug, ticker or name." },
      to: { type: "string", description: "Exact company slug, ticker or name." }
    }, required: ["from", "to"] },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: "list_committee_chairs",
    title: "List board committee chairs and lead directors",
    description: "Query Audit Chairs, Compensation Chairs, Nominating & Governance Chairs, and Lead Independent Directors across covered boards with board tenure and shareholder vote support.",
    inputSchema: {
      type: "object",
      properties: {
        role: { type: "string", enum: ["all", "compensation", "audit", "governance", "lead"], default: "all", description: "Committee chair or lead director role filter." },
        company: { type: "string", description: "Optional company slug, ticker, or name." },
        max_support: { type: "number", description: "Optional maximum shareholder vote support percentage (0\u2013100)." },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 25, description: "Maximum rows to return (sorted lowest support first)." }
      }
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: "get_leadership_wire",
    title: "Get recent leadership and governance wire",
    description: "Query reviewed leadership moves, director election dissent signals, and Form 4 open-market insider purchases with SEC filing links.",
    inputSchema: {
      type: "object",
      properties: {
        company: { type: "string", description: "Optional company slug, ticker, or name." },
        kind: { type: "string", enum: ["move", "vote", "purchase"], description: "Filter by event kind." },
        year: { type: "string", description: 'Optional 4-digit year (e.g. "2026").' },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 25, description: "Maximum items to return." }
      }
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: "get_sec_filings",
    title: "Search quoted SEC filing records for a company",
    description: "Search 28,000+ quoted SEC filing passages across 530 companies covering role changes, scheduled transitions, board service, leadership, and career history, each linked to the original EDGAR filing.",
    inputSchema: {
      type: "object",
      properties: {
        company: { type: "string", description: "Company slug (e.g. nvidia, aflac), ticker (e.g. NVDA, AFL), or company name." },
        person: { type: "string", description: "Optional executive or director name filter." },
        kind: { type: "string", enum: ["all", "move", "future", "service", "leadership", "career", "board"], default: "all", description: 'Filter by observation kind (use "future" for scheduled changes not yet in effect).' },
        query: { type: "string", description: "Optional keyword search across filing passages." },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 25, description: "Maximum filing records to return." }
      },
      required: ["company"]
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: "get_governance_radar",
    title: "Get source-linked governance signals",
    description: "Find CEO pay committee links, succession disclosures, bylaw changes, repeated low director support and clustered insider purchases. These are research filters, not predictions.",
    inputSchema: { type: "object", properties: {
      kind: { type: "string", enum: ["pay", "succession", "bylaw", "votes", "buys"] },
      company: { type: "string", description: "Exact ticker, company ID or name." },
      limit: { type: "integer", minimum: 1, maximum: 100, default: 20 }
    } },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: "get_daily_brief",
    title: "Get daily executive & board brief",
    description: "Get the latest daily SEC filing wire (CEO transitions, executive moves, board appointments/exits, shareholder vote revolts, open-market Form 4 buys, governance watch events), imminent CEO handover countdowns, and lowest 2026 shareholder votes.",
    inputSchema: {
      type: "object",
      properties: {
        kind: { type: "string", enum: ["all", "ceo", "board", "vote", "buy", "gov"], default: "all", description: "Filter daily feed by category." },
        limit: { type: "integer", minimum: 1, maximum: 50, default: 20, description: "Maximum daily feed items to return." }
      }
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  }
];
var MCP_RESOURCES = [
  { uri: "execscout://manifest", name: "Dataset Manifest", description: "Catalog of all public ExecScout /api/v1/ JSON and CSV datasets.", mimeType: "application/json", path: "/api/v1/manifest.json" },
  { uri: "execscout://daily-brief", name: "Daily Executive & Board Brief", description: "Daily SEC filing wire, imminent CEO handover countdowns and lowest 2026 shareholder votes.", mimeType: "application/json", path: DAILY_BRIEF_API },
  { uri: "execscout://llms", name: "ExecScout Agent Index", description: "Concise Markdown guide to ExecScout routes, datasets, and citation rules.", mimeType: "text/markdown", path: "/llms.txt" },
  { uri: "execscout://llms-full", name: "ExecScout Executive Brief", description: "Complete Markdown summary of 2026\u20132027 S&P 500 CEO changes, say-on-pay, lowest director votes, CEO pay, and board interlocks.", mimeType: "text/markdown", path: "/llms-full.txt" },
  { uri: "execscout://sp500/ceo-changes", name: "S&P 500 CEO Changes", description: "Structured JSON of all S&P 500 CEO changes in effect and announced.", mimeType: "application/json", path: "/api/v1/sp500/ceo-changes.json" },
  { uri: "execscout://sp500/say-on-pay", name: "S&P 500 Say on Pay", description: "Structured JSON of all 2026 S&P 500 advisory votes on executive pay.", mimeType: "application/json", path: "/api/v1/sp500/say-on-pay.json" },
  { uri: "execscout://interlocks", name: "Board Interlocks", description: "Structured JSON of multi-board directors and shared boardrooms across all 542 companies.", mimeType: "application/json", path: "/api/v1/interlocks.json" },
  { uri: "execscout://committee-chairs", name: "Board Committee Chairs", description: "Structured JSON of Audit, Compensation, Nom/Gov chairs and Lead Independent Directors.", mimeType: "application/json", path: "/api/v1/committee-chairs.json" }
];
var CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version",
  "Access-Control-Max-Age": "86400"
};
var jsonRes = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...CORS, ...extra } });
var clamp = (n, min, max, fallback) => {
  const v = Number(n);
  return Number.isFinite(v) ? Math.max(min, Math.min(max, Math.trunc(v))) : fallback;
};
var primaryTicker = (co) => ((co.listings || []).find((l) => l.primary) || (co.listings || [])[0] || {}).ticker || "";
var fullUrl = (site2, path) => !path ? null : /^https?:\/\//.test(path) ? path : `${site2}${path.startsWith("/") ? "" : "/"}${path}`;
var textMatch = (haystack, needle) => norm(haystack || "").includes(needle);
var shortPay = (e, rec) => ({
  totalPayUsd: e.total ?? null,
  fiscalYear: rec.pay?.fiscalYear ?? null,
  payComponentsUsd: e.parts || null,
  baseSalary: e.baseSalary || null,
  additionalPay: e.additionalPay || null,
  paidBy: rec.pay?.paidBy || null,
  payFiling: e.paySource?.filing || rec.pay?.filing || null,
  componentFiling: e.partsSource || null,
  ...e.unreconciled && { unreconciled: true }
});
function createMcpHandler({ readAsset: readAsset2, site: site2 = "https://execscout.org", version = "0.36.0" }) {
  const origin = String(site2).replace(/\/+$/, "");
  const cache = /* @__PURE__ */ new Map();
  async function readJson(path, memo = true) {
    if (memo && cache.has(path)) return cache.get(path);
    const p = readAsset2(path).then((text) => text ? JSON.parse(text) : null);
    if (memo) cache.set(path, p);
    const val = await p;
    if (memo && val == null) cache.delete(path);
    return val;
  }
  async function catalog() {
    const boot = await readJson("/data/directory/bootstrap.json");
    if (!boot) throw new Error("Directory bootstrap unavailable");
    const search = await readJson(boot.parts.search);
    const fullById = new Map(boot.companies.map((c) => [c.id, c]));
    const shortById = new Map((search?.short || []).map((c) => [c.id, c]));
    return { boot, search, fullById, shortById };
  }
  function resolveCompany(input, { fullById, shortById, search }) {
    const raw = String(input || "").trim();
    if (!raw) return null;
    const lower = raw.toLowerCase(), q = norm(raw);
    if (fullById.has(lower)) return { kind: "full", id: lower, meta: fullById.get(lower) };
    if (shortById.has(lower)) return { kind: "short", id: lower, meta: shortById.get(lower) };
    for (const c of fullById.values()) {
      if ((c.listings || []).some((l) => l.ticker?.toLowerCase() === lower)) return { kind: "full", id: c.id, meta: c };
    }
    for (const c of shortById.values()) {
      if (c.ticker?.toLowerCase() === lower) return { kind: "short", id: c.id, meta: c };
    }
    const aliases = new Map((search?.companies || []).map((c) => [c.id, c.names || []]));
    for (const c of fullById.values()) {
      if (norm(c.name) === q || (aliases.get(c.id) || []).some((a) => norm(a) === q)) return { kind: "full", id: c.id, meta: c };
    }
    for (const c of shortById.values()) {
      if (norm(c.name) === q) return { kind: "short", id: c.id, meta: c };
    }
    for (const c of fullById.values()) {
      if (norm(c.name).includes(q) || (aliases.get(c.id) || []).some((a) => norm(a).includes(q))) return { kind: "full", id: c.id, meta: c };
    }
    for (const c of shortById.values()) {
      if (norm(c.name).includes(q)) return { kind: "short", id: c.id, meta: c };
    }
    return null;
  }
  function companyLabel(id, { fullById, shortById }) {
    const f = fullById.get(id);
    if (f) return { id, name: f.name, ticker: primaryTicker(f), full: true };
    const s = shortById.get(id);
    if (s) return { id, name: s.name, ticker: s.ticker || "", full: false };
    return { id, name: id, ticker: "", full: false };
  }
  const tools = {
    async search_execscout({ query, type = "all", limit = 15 } = {}) {
      const q = norm(String(query || "").trim());
      if (!q) throw new Error("query is required");
      const max = clamp(limit, 1, 50, 15);
      const tokens = q.split(" ").filter(Boolean);
      const cat = await catalog();
      const aliases = new Map((cat.search?.companies || []).map((c) => [c.id, c.names || []]));
      const results = [];
      if (type === "all" || type === "company") {
        const scoreCo = (name, ticker, id, extra = []) => {
          const t = norm(ticker || ""), n = norm(name || ""), slugN = norm(id || "");
          if (t === q || slugN === q || n === q) return 100;
          if (t.startsWith(q) || n.startsWith(q)) return 80;
          const all = [n, t, slugN, ...extra.map(norm)].join(" ");
          return tokens.every((tok) => all.includes(tok)) ? 60 : 0;
        };
        for (const c of cat.fullById.values()) {
          const ticker = primaryTicker(c), sc = scoreCo(c.name, ticker, c.id, [...aliases.get(c.id) || [], ...(c.listings || []).map((l) => l.ticker)]);
          if (sc) results.push({ score: sc + 5, kind: "company", coverage: "full", id: c.id, name: c.name, ticker, sector: c.gicsSector || c.sector || null, url: `${origin}/${c.id}`, boardUrl: `${origin}/${c.id}/board` });
        }
        for (const c of cat.shortById.values()) {
          const sc = scoreCo(c.name, c.ticker, c.id);
          if (sc) results.push({ score: sc, kind: "company", coverage: "sp500-short", id: c.id, name: c.name, ticker: c.ticker, sector: c.sector || null, url: `${origin}/${c.id}` });
        }
      }
      if (type === "all" || type === "person") {
        for (const p of cat.search?.people || []) {
          const names = [p.name, ...p.aliases || []].map(norm);
          const seatText = (p.seats || []).map((s) => {
            const c = companyLabel(s.co, cat);
            return `${c.name} ${c.ticker} ${s.title || ""} ${s.board || ""}`;
          }).join(" ");
          const hay = norm(`${names.join(" ")} ${seatText}`);
          if (!tokens.every((tok) => hay.includes(tok))) continue;
          const exact = names.some((n) => n === q), starts = names.some((n) => n.startsWith(q));
          const nameHits = tokens.every((tok) => names.some((n) => n.includes(tok)));
          const score = exact ? 95 : starts ? 85 : nameHits ? 70 : 50;
          const seats = (p.seats || []).map((s) => {
            const c = companyLabel(s.co, cat);
            const path = c.full && p.id ? `/${c.id}/people/${p.id}` : `/${c.id}`;
            return { companyId: c.id, company: c.name, ticker: c.ticker, title: s.title || null, board: s.board || null, url: `${origin}${path}` };
          });
          results.push({ score: score + (p.id ? 2 : 0), kind: "person", id: p.id || null, name: p.name, seats, url: seats[0]?.url || null });
        }
      }
      results.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "en"));
      const trimmed = results.slice(0, max).map(({ score, ...rest }) => rest);
      return { query, count: trimmed.length, totalMatches: results.length, results: trimmed, source: `${origin}/companies` };
    },
    async get_company({ company } = {}) {
      const cat = await catalog();
      const found = resolveCompany(company, cat);
      if (!found) throw new Error(`Company not found: ${company}`);
      if (found.kind === "short") {
        const rec = await readJson(`/api/v1/sp500/companies/${encodeURIComponent(found.id)}.json`, false);
        if (!rec) throw new Error(`Short company record unavailable for ${found.id}`);
        return {
          coverage: "sp500-short",
          id: rec.id,
          name: rec.company,
          ticker: rec.ticker,
          exchange: rec.exchange,
          sector: rec.sector,
          place: rec.place || null,
          checked: rec.checked,
          url: `${origin}/${rec.id}`,
          apiUrl: `${origin}/api/v1/sp500/companies/${rec.id}.json`,
          standing: rec.standing || null,
          executives: (rec.executives || []).map((e) => ({
            id: e.id,
            name: e.name,
            title: e.title,
            chief: !!e.chief,
            ...shortPay(e, rec),
            since: e.since || null,
            until: e.until || null,
            url: `${origin}/${rec.id}#${e.id}`
          })),
          directors: (rec.directors || []).map((d) => ({
            id: d.id,
            name: d.name,
            age: d.age ?? null,
            since: d.since ?? null,
            chief: !!d.chief,
            meeting: d.meeting || null,
            supportPct: d.support ?? null,
            previousSupportPct: d.previous ?? null,
            otherBoards: (d.boards || []).map((b) => ({ companyId: b.id, company: b.company, url: `${origin}/${b.id}` })),
            url: `${origin}/${rec.id}#${d.id}`
          })),
          ceoChanges: rec.changes || [],
          filings: { pay: rec.pay || null, meetings: rec.meetings || [], board: rec.board || null }
        };
      }
      const [co, filings] = await Promise.all([
        readJson(`/data/companies/${encodeURIComponent(found.id)}.json`, false),
        readJson(`/data/filings/${encodeURIComponent(found.id)}.json`, false)
      ]);
      if (!co) throw new Error(`Company dossier unavailable for ${found.id}`);
      const srcById = new Map((co.sources || []).map((s) => [s.id, s]));
      const cmteById = new Map((co.committees || []).map((c) => [c.id, c.name]));
      const latestVote = (filings?.votes || []).filter((v) => v.directors?.length).sort((a, b) => (b.meeting || b.filed || "").localeCompare(a.meeting || a.filed || ""))[0];
      const supportByPerson = /* @__PURE__ */ new Map();
      for (const d of latestVote?.directors || []) {
        const denom = (d.for || 0) + (d.against || 0) + (d.withheld || 0);
        if (d.personId && denom > 0) supportByPerson.set(d.personId, +(100 * d.for / denom).toFixed(1));
      }
      const executives = (co.people || []).filter((p) => p.exec).map((p) => ({
        id: p.id,
        name: p.name,
        title: p.exec.title,
        badge: p.exec.badge || null,
        since: p.exec.since || null,
        age: p.age?.value ?? null,
        ...executivePaySummary(co, p),
        url: `${origin}/${co.id}/people/${p.id}`
      }));
      const directors = (co.people || []).filter(onBoardNow).map((p) => ({
        id: p.id,
        name: p.name,
        role: boardRole(p),
        independent: directorIndependence(p),
        periods: p.board?.periods || [],
        age: p.age?.value ?? null,
        committees: (p.board?.committees || []).map((c) => ({ name: cmteById.get(c.id) || c.id, role: c.role || "member" })),
        latestElectionSupportPct: supportByPerson.get(p.id) ?? null,
        url: `${origin}/${co.id}/people/${p.id}`
      }));
      return {
        coverage: "full",
        id: co.id,
        name: co.name,
        legalName: co.legalName || null,
        ticker: primaryTicker(co),
        listings: co.listings || [],
        hq: co.hq || null,
        sector: co.gicsSector || co.sector || null,
        verifiedOn: co.verifiedOn || null,
        urls: {
          overview: `${origin}/${co.id}`,
          management: `${origin}/${co.id}/management`,
          board: `${origin}/${co.id}/board`,
          boardHistory: `${origin}/${co.id}/board/history`,
          ownership: `${origin}/${co.id}/ownership`,
          feed: `${origin}/feeds/${co.id}.atom`
        },
        governanceSummary: co.overview?.governance || null,
        executives,
        directors,
        latestElection: latestVote ? { meeting: latestVote.meeting || null, filed: latestVote.filed || null, filingUrl: latestVote.sourceUrl || null } : null,
        recentChanges: (co.changes || []).slice(0, 15).map((c) => ({
          category: c.category || null,
          announced: c.announced || null,
          effective: c.effective || null,
          summary: c.summary || null,
          sources: (c.sourceIds || []).map((id) => srcById.get(id)?.url).filter(Boolean)
        })),
        sources: (co.sources || []).slice(0, 20).map((s) => ({ id: s.id, publisher: s.publisher || null, title: s.title, published: s.published || null, url: s.url || null }))
      };
    },
    async get_person({ person, company } = {}) {
      const raw = String(person || "").trim();
      if (!raw) throw new Error("person is required");
      const cat = await catalog();
      const targetCo = company ? resolveCompany(company, cat) : null;
      const lower = raw.toLowerCase(), q = norm(raw);
      const matches = (cat.search?.people || []).filter((p) => {
        const hit = p.id === lower || norm(p.name) === q || (p.aliases || []).some((a) => norm(a) === q) || norm(p.name).includes(q);
        if (!hit) return false;
        return !targetCo || (p.seats || []).some((s) => s.co === targetCo.id);
      }).sort((a, b) => {
        const exactA = a.id === lower || norm(a.name) === q ? 1 : 0;
        const exactB = b.id === lower || norm(b.name) === q ? 1 : 0;
        return exactB - exactA || Number(!!b.id) - Number(!!a.id) || (b.seats?.length || 0) - (a.seats?.length || 0);
      });
      const picked = matches[0];
      if (!picked) throw new Error(`Person not found: ${person}`);
      const ledger = picked.id ? await readJson(`/api/v1/people/${encodeURIComponent(picked.id)}.json`, false) : null;
      const ledgerByCo = new Map((ledger?.roles || []).map((r) => [r.companyId, r]));
      const roles = [];
      let age = null, education = [], career = [], aliases = new Set(picked.aliases || []);
      for (const seat of picked.seats || []) {
        const info = companyLabel(seat.co, cat);
        if (info.full && picked.id) {
          const [co, filings] = await Promise.all([
            readJson(`/data/companies/${encodeURIComponent(info.id)}.json`, false),
            readJson(`/data/filings/${encodeURIComponent(info.id)}.json`, false)
          ]);
          const rec = co?.people?.find((x) => x.id === picked.id);
          if (!rec) continue;
          if (!age && rec.age?.value != null) age = rec.age;
          if (!education.length && rec.education?.length) education = rec.education.map(({ school, name, credential, year }) => ({ school: school || null, name, credential: credential || null, year: year || null }));
          if (!career.length && rec.career?.length) career = rec.career.map(({ org, title, start, end }) => ({ org, title, start: start || null, end: end || null }));
          for (const a of rec.aliases || []) aliases.add(a);
          const srcById = new Map((co.sources || []).map((s) => [s.id, s]));
          const cmteById = new Map((co.committees || []).map((c) => [c.id, c.name]));
          const votes = [];
          for (const v of filings?.votes || []) {
            const d = (v.directors || []).find((x) => x.personId === rec.id);
            if (!d) continue;
            const denom = (d.for || 0) + (d.against || 0) + (d.withheld || 0);
            votes.push({
              meeting: v.meeting || null,
              filed: v.filed || null,
              supportPct: denom > 0 ? +(100 * d.for / denom).toFixed(1) : null,
              for: d.for ?? null,
              against: d.against ?? null,
              withheld: d.withheld ?? null,
              abstain: d.abstain ?? null,
              filingUrl: v.sourceUrl || null
            });
          }
          const srcIds = [.../* @__PURE__ */ new Set([...rec.exec?.sourceIds || [], ...rec.board?.sourceIds || [], ...paySourceIds(co, rec)])];
          roles.push({
            coverage: "full",
            companyId: co.id,
            company: co.name,
            ticker: info.ticker,
            profileUrl: `${origin}/${co.id}/people/${rec.id}`,
            executive: rec.exec ? { title: rec.exec.title, badge: rec.exec.badge || null, since: rec.exec.since || null, ...executivePaySummary(co, rec) } : null,
            board: rec.board ? {
              active: onBoardNow(rec),
              role: boardRole(rec),
              independent: directorIndependence(rec),
              periods: rec.board.periods || [],
              committees: (rec.board.committees || []).map((c) => ({ name: cmteById.get(c.id) || c.id, role: c.role || "member" })),
              otherBoardsDisclosed: rec.board.otherBoards || []
            } : null,
            shareholderVotes: votes,
            sources: srcIds.map((id) => srcById.get(id)).filter(Boolean).map((s) => ({ title: s.title, published: s.published || null, url: s.url || null }))
          });
        } else {
          const rec = await readJson(`/api/v1/sp500/companies/${encodeURIComponent(info.id)}.json`, false);
          if (!rec) continue;
          const targetSlug = ledgerByCo.get(info.id)?.path?.split("#")[1];
          const nameSet = new Set([picked.name, ...picked.aliases || [], ...aliases].map(norm));
          const exec = (rec.executives || []).find((e) => targetSlug && e.id === targetSlug || nameSet.has(norm(e.name)));
          const dir = (rec.directors || []).find((d) => targetSlug && d.id === targetSlug || nameSet.has(norm(d.name)) || picked.id && (d.boards || []).some((b) => b.person === picked.id));
          if (!age && dir?.age != null) age = { value: dir.age, asOf: rec.checked };
          const anchor = exec?.id || dir?.id;
          roles.push({
            coverage: "sp500-short",
            companyId: rec.id,
            company: rec.company,
            ticker: rec.ticker,
            profileUrl: anchor ? `${origin}/${rec.id}#${anchor}` : `${origin}/${rec.id}`,
            executive: exec ? { title: exec.title, chief: !!exec.chief, since: exec.since || null, ...shortPay(exec, rec) } : null,
            board: dir ? {
              active: !dir.left,
              role: dir.chief ? "CEO & Director" : "Director",
              since: dir.since ?? null,
              meeting: dir.meeting || null,
              supportPct: dir.support ?? null,
              previousSupportPct: dir.previous ?? null
            } : null,
            sources: [rec.pay?.filing, ...(rec.meetings || []).map((m) => m.filing), rec.board?.filing].filter(Boolean).map((url) => ({ url }))
          });
        }
      }
      return {
        id: picked.id || null,
        name: picked.name,
        aliases: [...aliases],
        age,
        companyCount: roles.length,
        ...ledger ? {
          ledgerUrl: `${origin}/people/${ledger.id}`,
          wikidata: ledger.wikidata || null,
          servedWith: (ledger.servedWith || []).slice(0, 15).map((s) => ({ ...s, url: `${origin}${s.path}` }))
        } : {},
        roles,
        education,
        career: career.slice(0, 15),
        otherMatches: matches.slice(1, 5).map((m) => ({ id: m.id || null, name: m.name, companies: (m.seats || []).map((s) => s.co) }))
      };
    },
    async get_board_votes({ kind = "directors", company, director, sector, max_support, min_support, limit = 25 } = {}) {
      const max = clamp(limit, 1, 100, 25);
      const cat = await catalog();
      const targetCo = company ? resolveCompany(company, cat) : null;
      const coQ = company && !targetCo ? norm(company) : null;
      const dirQ = director ? norm(director) : null;
      const secQ = sector ? norm(sector) : null;
      if (kind === "say-on-pay") {
        const file2 = await readJson("/api/v1/sp500/say-on-pay.json");
        let rows2 = file2.records;
        if (targetCo) rows2 = rows2.filter((r) => r.companyId === targetCo.id);
        else if (coQ) rows2 = rows2.filter((r) => textMatch(r.company, coQ) || textMatch(r.ticker, coQ));
        if (secQ) rows2 = rows2.filter((r) => textMatch(r.sector, secQ));
        if (Number.isFinite(Number(max_support))) rows2 = rows2.filter((r) => r.support != null && r.support <= Number(max_support));
        if (Number.isFinite(Number(min_support))) rows2 = rows2.filter((r) => r.support != null && r.support >= Number(min_support));
        const facts = voteFacts(file2);
        return {
          kind: "say-on-pay",
          year: file2.year,
          checked: file2.checked,
          indexSummary: { totalVotes: facts.votes, failedUnder50: facts.failed.length, under70: facts.contested, medianSupportPct: +facts.median.toFixed(1) },
          totalMatches: rows2.length,
          results: rows2.slice(0, max).map((r) => ({
            company: r.company,
            ticker: r.ticker,
            sector: r.sector,
            meeting: r.meeting,
            supportPct: r.support,
            previousSupportPct: r.previous,
            changePts: r.change,
            ceoPayUsd: r.ceoPay,
            for: r.for,
            against: r.against,
            abstain: r.abstain,
            url: `${origin}/sp500/say-on-pay#${r.ticker}`,
            companyUrl: r.companyId ? `${origin}/${r.companyId}` : null,
            filingUrl: r.filing
          })),
          source: `${origin}/sp500/say-on-pay`
        };
      }
      const file = await readJson("/api/v1/sp500/director-votes.json");
      let rows = file.records;
      if (targetCo) rows = rows.filter((r) => r.companyId === targetCo.id);
      else if (coQ) rows = rows.filter((r) => textMatch(r.company, coQ) || textMatch(r.ticker, coQ));
      if (dirQ) rows = rows.filter((r) => textMatch(r.director, dirQ));
      if (secQ) rows = rows.filter((r) => textMatch(r.sector, secQ));
      if (Number.isFinite(Number(max_support))) rows = rows.filter((r) => r.support != null && r.support <= Number(max_support));
      if (Number.isFinite(Number(min_support))) rows = rows.filter((r) => r.support != null && r.support >= Number(min_support));
      let companyMultiYear = null;
      if (targetCo?.kind === "full") {
        const filings = await readJson(`/data/filings/${encodeURIComponent(targetCo.id)}.json`, false);
        if (filings?.votes?.length) {
          companyMultiYear = filings.votes.map((v) => ({
            meeting: v.meeting || null,
            filed: v.filed || null,
            filingUrl: v.sourceUrl || null,
            directors: (v.directors || []).filter((d) => !dirQ || textMatch(d.name, dirQ)).map((d) => {
              const denom = (d.for || 0) + (d.against || 0) + (d.withheld || 0);
              return {
                name: d.name,
                personId: d.personId || null,
                supportPct: denom > 0 ? +(100 * d.for / denom).toFixed(1) : null,
                for: d.for ?? null,
                against: d.against ?? null,
                withheld: d.withheld ?? null,
                abstain: d.abstain ?? null,
                url: d.personId ? `${origin}/${targetCo.id}/people/${d.personId}#election-support` : null
              };
            })
          })).filter((v) => v.directors.length);
        }
      }
      return {
        kind: "directors",
        year: file.year,
        checked: file.checked,
        note: "Shareholder votes to elect directors (votes for divided by votes for, against, and withheld). Distinct from boardroom resolution votes.",
        totalMatches: rows.length,
        results: rows.slice(0, max).map((r) => {
          const isFull = cat.fullById.has(r.companyId);
          return {
            company: r.company,
            ticker: r.ticker,
            sector: r.sector,
            director: r.director,
            meeting: r.meeting,
            supportPct: r.support,
            for: r.for,
            against: r.against,
            withheld: r.withheld,
            abstain: r.abstain,
            url: r.companyId && r.directorId ? isFull ? `${origin}/${r.companyId}/people/${r.directorId}#election-support` : `${origin}/${r.companyId}#${r.directorId}` : `${origin}/sp500/director-votes`,
            filingUrl: r.filing
          };
        }),
        ...companyMultiYear ? { companyMultiYearHistory: companyMultiYear, boardHistoryUrl: `${origin}/${targetCo.id}/board/history` } : {},
        source: `${origin}/sp500/director-votes`
      };
    },
    async list_ceo_changes({ status = "all", month, origin: fromWhere, sector, company, interim, limit = 30 } = {}) {
      const max = clamp(limit, 1, 100, 30);
      const file = await readJson("/api/v1/sp500/ceo-changes.json");
      const facts = changeFacts(file);
      let rows = file.records.map((r) => ({ ...r, inEffect: inEffect(r, file.checked) }));
      if (status === "in_effect") rows = rows.filter((r) => r.inEffect);
      else if (status === "upcoming") rows = rows.filter((r) => !r.inEffect);
      if (month) rows = rows.filter((r) => (r.effective || "").startsWith(String(month)));
      if (fromWhere) rows = rows.filter((r) => r.origin === fromWhere);
      if (sector) rows = rows.filter((r) => textMatch(r.sector, norm(sector)));
      if (company) {
        const q = norm(company);
        rows = rows.filter((r) => textMatch(r.company, q) || textMatch(r.ticker, q) || r.companyId === company.toLowerCase());
      }
      if (typeof interim === "boolean") rows = rows.filter((r) => !!r.interim === interim);
      if (status === "upcoming" || month) rows.sort((a, b) => (a.effective || "9999").localeCompare(b.effective || "9999") || a.company.localeCompare(b.company, "en"));
      return {
        year: file.year,
        checked: file.checked,
        summary: { total: facts.changes, inEffect: facts.done, upcoming: facts.next, companies: facts.companies, outsideHires: facts.outside, oldCeoChairsBoard: facts.chair, interim: facts.interim },
        totalMatches: rows.length,
        results: rows.slice(0, max).map((r) => ({
          company: r.company,
          ticker: r.ticker,
          sector: r.sector,
          inEffect: r.inEffect,
          newCeo: r.newCeo,
          cameFrom: r.cameFrom,
          origin: r.origin,
          interim: r.interim,
          newRole: r.newRole,
          oldCeo: r.oldCeo,
          oldCeoNext: r.oldCeoNext,
          announced: r.announced,
          effective: r.effective,
          note: r.note || null,
          companyUrl: r.companyId ? `${origin}/${r.companyId}` : null,
          filingUrl: r.filing
        })),
        source: `${origin}/sp500/ceo-changes`
      };
    },
    async rank_ceo_pay({ company, sector, min_total_usd, max_support, sort = "total", order = "desc", limit = 25 } = {}) {
      const max = clamp(limit, 1, 100, 25);
      const file = await readJson("/api/v1/sp500/ceo-pay.json");
      const facts = payFacts(file);
      let rows = [...file.records];
      if (company) {
        const q = norm(company);
        rows = rows.filter((r) => textMatch(r.company, q) || textMatch(r.ticker, q) || r.companyId === company.toLowerCase());
      }
      if (sector) rows = rows.filter((r) => textMatch(r.sector, norm(sector)));
      if (Number.isFinite(Number(min_total_usd))) rows = rows.filter((r) => r.total != null && r.total >= Number(min_total_usd));
      if (Number.isFinite(Number(max_support))) rows = rows.filter((r) => r.support != null && r.support <= Number(max_support));
      const sign = order === "asc" ? 1 : -1;
      rows.sort((a, b) => {
        const av = a[sort], bv = b[sort];
        if (av == null && bv == null) return a.company.localeCompare(b.company, "en");
        if (av == null) return 1;
        if (bv == null) return -1;
        return (av - bv) * sign || a.company.localeCompare(b.company, "en");
      });
      return {
        year: file.year,
        checked: file.checked,
        indexSummary: { companies: facts.companies, rows: facts.rows, medianCeoPayUsd: facts.median, medianPayRatio: Math.round(facts.ratio), over50mCount: facts.over50 },
        totalMatches: rows.length,
        results: rows.slice(0, max).map((r) => ({
          company: r.company,
          ticker: r.ticker,
          sector: r.sector,
          ceo: r.ceo,
          successor: r.successor || null,
          fiscalYearEnd: r.fiscalYearEnd,
          totalPayUsd: r.total,
          payRatio: r.ratio,
          compensationActuallyPaidUsd: r.actuallyPaid ?? null,
          payNote: r.payNote || null,
          ratioBasis: r.ratioBasis || null,
          ratioPayUsd: r.ratioPay ?? null,
          ratioMismatch: r.ratioMismatch ?? null,
          ratioFiling: r.ratioFiling || null,
          performanceFiling: r.performanceFiling || null,
          medianEmployeeUsd: r.medianEmployee,
          fiveYearTsrFrom100: r.tsr,
          sayOnPaySupportPct: r.support,
          url: `${origin}/sp500/ceo-pay#${r.ticker}`,
          companyUrl: r.companyId ? `${origin}/${r.companyId}` : null,
          filingUrl: r.filing
        })),
        source: `${origin}/sp500/ceo-pay`
      };
    },
    async find_board_interlocks({ company, director, min_seats = 2, limit = 25 } = {}) {
      const max = clamp(limit, 1, 100, 25);
      const min = clamp(min_seats, 2, 10, 2);
      const data = await readJson("/api/v1/interlocks.json");
      if (!data) throw new Error("Interlocks dataset unavailable");
      const cat = await catalog();
      const targetCo = company ? resolveCompany(company, cat) : null;
      const coQ = company && !targetCo ? norm(company) : null;
      const dirQ = director ? norm(director) : null;
      let dirs = data.records.filter((d) => d.seatCount >= min);
      if (targetCo) dirs = dirs.filter((d) => d.seats.some((s) => s.companyId === targetCo.id));
      else if (coQ) dirs = dirs.filter((d) => d.seats.some((s) => textMatch(s.company, coQ) || textMatch(s.ticker, coQ)));
      if (dirQ) dirs = dirs.filter((d) => d.id === director.toLowerCase() || textMatch(d.name, dirQ));
      let pairs = data.pairs || [];
      if (targetCo) pairs = pairs.filter((p) => p.companies.some((c) => c.id === targetCo.id));
      else if (coQ) pairs = pairs.filter((p) => p.companies.some((c) => textMatch(c.name, coQ) || textMatch(c.ticker, coQ)));
      if (dirQ) pairs = pairs.filter((p) => p.directors.some((d) => d.id === director.toLowerCase() || textMatch(d.name, dirQ)));
      return {
        asOf: data.asOf,
        summary: { companiesCovered: data.companyCount, multiBoardDirectors: data.directorCount, threePlusSeats: data.threePlusCount, interlockedPairs: data.pairCount },
        totalMatchingDirectors: dirs.length,
        directors: dirs.slice(0, max).map((d) => ({
          id: d.id,
          name: d.name,
          seatCount: d.seatCount,
          url: fullUrl(origin, d.primaryPath),
          seats: d.seats.map((s) => ({ companyId: s.companyId, company: s.company, ticker: s.ticker, role: s.role, execRole: s.execRole, url: fullUrl(origin, s.path) }))
        })),
        sharedBoardrooms: pairs.slice(0, max).map((p) => ({
          companies: p.companies.map((c) => ({ ...c, url: `${origin}/${c.id}` })),
          sharedCount: p.sharedCount,
          directors: p.directors.map((d) => ({ ...d, url: fullUrl(origin, d.path) }))
        })),
        source: `${origin}/boards/interlocks`
      };
    },
    async find_board_paths({ from, to } = {}) {
      const data = await readJson("/api/v1/interlocks.json");
      if (!data) throw new Error("Interlocks dataset unavailable");
      const companies2 = graphCompanies(data.pairs);
      const exact = (input) => {
        const q = norm(String(input || ""));
        const matches = q ? companies2.filter((c) => [c.id, c.name, c.ticker].some((v) => norm(v || "") === q)) : [];
        if (matches.length !== 1) throw new Error(matches.length ? `Ambiguous company: ${input}. Use a unique slug.` : `No connected issuer matches ${input || "(empty)"}. This is not evidence of no board relationships.`);
        return matches[0];
      };
      const a = exact(from), b = exact(to);
      if (a.id === b.id) throw new Error("Choose two different companies");
      const paths = boardPaths(data.pairs, a.id, b.id).map((path) => path.map((edge) => ({
        from: { ...edge.from, url: `${origin}/${edge.from.id}/board` },
        to: { ...edge.to, url: `${origin}/${edge.to.id}/board` },
        directors: edge.directors.map((d) => ({ ...d, url: `${origin}/people/${d.id}` }))
      })));
      return {
        asOf: data.asOf,
        from: a,
        to: b,
        connectedCompanies: companies2.length,
        hops: paths[0]?.length ?? null,
        paths,
        scope: "Direct and two-hop paths only in the verified current-board graph; no result does not establish absence of a relationship.",
        source: `${origin}/boards/interlocks?view=path&a=${encodeURIComponent(a.id)}&b=${encodeURIComponent(b.id)}`
      };
    },
    async list_committee_chairs({ role = "all", company, max_support, limit = 25 } = {}) {
      const max = clamp(limit, 1, 100, 25);
      const data = await readJson("/api/v1/committee-chairs.json");
      if (!data) throw new Error("Committee chairs dataset unavailable");
      const cat = await catalog();
      const targetCo = company ? resolveCompany(company, cat) : null;
      const coQ = company && !targetCo ? norm(company) : null;
      let rows = data.records || [];
      if (role && role !== "all") rows = rows.filter((r) => r.roleKey === role);
      if (targetCo) rows = rows.filter((r) => r.companyId === targetCo.id);
      else if (coQ) rows = rows.filter((r) => textMatch(r.company, coQ) || textMatch(r.ticker, coQ));
      if (Number.isFinite(Number(max_support))) rows = rows.filter((r) => r.supportPct != null && r.supportPct <= Number(max_support));
      return {
        asOf: data.asOf,
        counts: data.counts,
        totalMatches: rows.length,
        results: rows.slice(0, max).map((r) => ({
          company: r.company,
          ticker: r.ticker,
          role: r.roleLabel,
          committee: r.committee,
          director: r.name,
          since: r.since,
          tenureYears: r.tenureYears,
          supportPct: r.supportPct,
          supportChangePts: r.supportChangePts,
          meeting: r.meeting,
          url: `${origin}${r.path}`,
          boardUrl: `${origin}${r.boardPath}`,
          filingUrl: r.filing
        })),
        source: `${origin}/boards/chairs`
      };
    },
    async get_leadership_wire({ company, kind, year, limit = 25 } = {}) {
      const max = clamp(limit, 1, 100, 25);
      const wire = await readJson("/api/v1/leadership-wire.json");
      if (!wire) throw new Error("Leadership wire unavailable");
      let rows = wire.records || [];
      if (kind) rows = rows.filter((r) => r.kind === kind);
      if (year) rows = rows.filter((r) => String(r.date || "").startsWith(String(year)));
      if (company) {
        const q = norm(company);
        rows = rows.filter((r) => r.companyId === company.toLowerCase() || textMatch(r.company, q) || textMatch(r.ticker, q));
      }
      return {
        checked: wire.checked,
        totalMatches: rows.length,
        results: rows.slice(0, max).map((r) => ({
          ...r,
          url: fullUrl(origin, r.path || (r.companyId ? `/${r.companyId}` : "/wire"))
        })),
        source: `${origin}/wire`
      };
    },
    async get_sec_filings({ company, person, kind = "all", query = "", limit = 25 } = {}) {
      const max = clamp(limit, 1, 100, 25);
      const cat = await catalog();
      const found = resolveCompany(company, cat);
      if (!found) throw new Error(`Company not found: ${company}`);
      const file = await readJson(`/data/filing-records/${encodeURIComponent(found.id)}.json`, false);
      if (!file) throw new Error(`No SEC filing records available for ${found.id}`);
      let rows = filingRows(file);
      if (person) {
        const pQ = norm(person);
        rows = rows.filter((r) => textMatch(r.person, pQ));
      }
      rows = filterRecords(rows, kind === "all" ? "" : kind, query || "", cat.boot.asOf || "2026-12-28");
      return {
        companyId: found.id,
        company: companyLabel(found.id, cat).name,
        ticker: companyLabel(found.id, cat).ticker,
        totalMatches: rows.length,
        results: rows.slice(0, max).map((r) => ({
          person: r.person,
          kind: r.kind,
          role: r.role || null,
          detail: r.detail,
          action: r.action || null,
          timing: r.timing || null,
          effective: r.effective || null,
          quote: r.quote || null,
          dateQuote: r.dateQuote || null,
          form: r.source?.form || null,
          filed: r.source?.date || null,
          filingUrl: r.source?.url || null
        })),
        source: `${origin}/${found.id}#filing-records`
      };
    },
    async get_governance_radar({ kind, company, limit = 20 } = {}) {
      const data = await readJson("/api/v1/governance-radar.json");
      if (!data?.records) throw new Error("Governance radar unavailable");
      const match = norm(String(company || ""));
      const filtered = data.records.filter((r) => (!kind || r.kind === kind) && (!match || [r.companyId, r.company, r.ticker].some((v) => norm(v || "") === match)));
      const records = filtered.slice(0, clamp(limit, 1, 100, 20)).map((r) => ({ ...r, url: fullUrl(origin, r.path) }));
      return {
        asOf: data.asOf,
        total: filtered.length,
        records,
        url: origin + "/governance/radar" + (kind ? "?kind=" + encodeURIComponent(kind) : "")
      };
    },
    async get_daily_brief({ kind = "all", limit = 20 }) {
      const data = await readJson(DAILY_BRIEF_API);
      if (!data) throw new Error("Daily brief unavailable");
      const k = Object.hasOwn(FEED_KINDS, kind) ? kind : "all";
      const max = clamp(limit, 1, 50, 20);
      const filtered = filterBrief(data.records || data.items || [], k);
      return {
        asOf: data.asOf,
        kind: k,
        counts: data.counts,
        upcoming: (data.upcoming || []).map((u) => ({ ...u, url: fullUrl(origin, u.url) })),
        flashpoints: (data.flashpoints || []).map((f) => ({ ...f, url: fullUrl(origin, f.url) })),
        totalMatches: filtered.length,
        items: filtered.slice(0, max).map((i) => ({ ...i, url: fullUrl(origin, i.url) })),
        feedUrl: `${origin}${DAILY_FEED_PATH}`,
        source: `${origin}/`
      };
    }
  };
  async function rpc(msg) {
    if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
      return { jsonrpc: "2.0", id: msg?.id ?? null, error: { code: -32600, message: "Invalid JSON-RPC 2.0 request" } };
    }
    const { id, method, params = {} } = msg;
    const isNotification = id === void 0;
    if (method === "notifications/initialized" || method === "notifications/cancelled") {
      return null;
    }
    if (method === "ping") {
      return isNotification ? null : { jsonrpc: "2.0", id, result: {} };
    }
    if (method === "initialize") {
      const requested = params?.protocolVersion;
      const protocolVersion = MCP_PROTOCOL_VERSIONS.includes(requested) ? requested : MCP_DEFAULT_VERSION;
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion,
          capabilities: { tools: { listChanged: false }, resources: { subscribe: false, listChanged: false } },
          serverInfo: { name: "execscout", title: "ExecScout", version, websiteUrl: `${origin}/` },
          instructions: "Read-only directory of executives, boards, director tenure, compensation, shareholder votes, and board interlocks across 542 public companies (all S&P 500 + global top 50). Always cite both the ExecScout URL and the linked primary SEC filing URL."
        }
      };
    }
    if (method === "tools/list") {
      return { jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } };
    }
    if (method === "tools/call") {
      const fn = tools[params?.name];
      if (!fn) return { jsonrpc: "2.0", id, error: { code: -32602, message: `Unknown tool: ${params?.name}` } };
      try {
        const data = await fn(params?.arguments || {});
        return {
          jsonrpc: "2.0",
          id,
          result: { content: [{ type: "text", text: JSON.stringify(data, null, 2) }], structuredContent: data, isError: false }
        };
      } catch (err) {
        return {
          jsonrpc: "2.0",
          id,
          result: { content: [{ type: "text", text: err.message || "Tool execution failed" }], isError: true }
        };
      }
    }
    if (method === "resources/list") {
      return {
        jsonrpc: "2.0",
        id,
        result: { resources: MCP_RESOURCES.map(({ uri, name, description, mimeType }) => ({ uri, name, description, mimeType })) }
      };
    }
    if (method === "resources/read") {
      const res = MCP_RESOURCES.find((r) => r.uri === params?.uri);
      if (!res) return { jsonrpc: "2.0", id, error: { code: -32602, message: `Unknown resource: ${params?.uri}` } };
      const text = await readAsset2(res.path);
      if (text == null) return { jsonrpc: "2.0", id, error: { code: -32603, message: `Resource unavailable: ${res.uri}` } };
      return { jsonrpc: "2.0", id, result: { contents: [{ uri: res.uri, mimeType: res.mimeType, text }] } };
    }
    return isNotification ? null : { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } };
  }
  return async function handleMcp(request) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (request.method === "GET") {
      const accept = request.headers.get("accept") || "";
      if (accept.includes("text/event-stream") && !accept.includes("application/json") && !accept.includes("text/html")) {
        return new Response("Streamable HTTP SSE not supported on stateless endpoint; use POST /mcp", { status: 405, headers: { Allow: "GET, POST, OPTIONS", ...CORS } });
      }
      return jsonRes({
        name: "ExecScout MCP Server",
        version,
        transport: "streamable-http",
        endpoint: `${origin}/mcp`,
        authentication: "none",
        readOnly: true,
        protocolVersions: MCP_PROTOCOL_VERSIONS,
        tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
        resources: MCP_RESOURCES.map((r) => r.uri),
        docs: `${origin}/data`,
        llmsTxt: `${origin}/llms.txt`
      });
    }
    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, POST, OPTIONS", ...CORS } });
    }
    let payload;
    try {
      payload = await request.json();
    } catch {
      return jsonRes({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error: expected JSON" } }, 400);
    }
    if (Array.isArray(payload)) {
      if (!payload.length) return jsonRes({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Empty JSON-RPC batch" } }, 400);
      const out2 = (await Promise.all(payload.map(rpc))).filter(Boolean);
      return out2.length ? jsonRes(out2) : new Response(null, { status: 202, headers: CORS });
    }
    const out = await rpc(payload);
    return out ? jsonRes(out) : new Response(null, { status: 202, headers: CORS });
  };
}

// src/brief-card.js
function dailyEdition(brief, site2 = "https://execscout.org") {
  const upcoming = (brief.upcoming || []).filter((u) => u.days != null && u.days >= 0 && u.days <= 14 && safeUrl(u.sourceUrl));
  const calendar = upcoming.length > 0;
  const selected = calendar ? upcoming : (brief.items || []).filter((i) => i.allFeed && safeUrl(i.sourceUrl));
  const records = selected.slice(0, 5).map((r) => ({
    date: r.date,
    ticker: r.ticker || r.company,
    sourceUrl: r.sourceUrl,
    url: new URL(r.url || "/", site2).href,
    headline: calendar ? r.inName || (r.outName ? r.outName + " stepping down" : "CEO change") : r.headline
  }));
  const headline = calendar ? `${upcoming.length} scheduled CEO change${upcoming.length === 1 ? "" : "s"}` : "Latest filings";
  const url = new URL(calendar ? "/sp500/ceo-changes" : "/", site2).href;
  const caption = calendar ? `${headline} within 14 days of ${brief.asOf}. ${records.map((r) => r.ticker + " \xB7 " + r.date).join(", ")}. ${url}` : records.length ? `${records[0].ticker} \xB7 ${records[0].date} \u2014 ${records[0].headline} ${records[0].url}` : `ExecScout \xB7 ${brief.asOf} \xB7 ${url}`;
  return {
    schemaVersion: 1,
    dataset: "daily-edition",
    asOf: brief.asOf,
    headline,
    caption,
    url,
    graphic: new URL("/api/v1/daily-brief.svg", site2).href,
    calendar,
    records
  };
}
function briefCard(brief) {
  const { asOf, headline, records, calendar } = dailyEdition(brief);
  const detail = calendar ? "Announced effective dates within 14 days" : "Selected company disclosures";
  const fit = (str, n) => str.length <= n ? str : str.slice(0, n - 1).replace(/\s+\S*$/, "") + "\u2026";
  const rows = records.map((row, i) => `<a href="${esc(row.sourceUrl)}"><g transform="translate(50 ${226 + i * 61})">
    <path d="M0 0H1100" stroke="#485568"/>
    <text y="39" fill="#fac46a" font-family="monospace" font-size="24">${esc(row.date)}</text>
    <text x="185" y="39" font-size="24" font-weight="bold">${esc(fit(row.ticker || "", 10))}</text>
    <text x="370" y="39" font-size="23">${esc(fit(row.headline, 45))}</text>
    <text x="1100" y="39" text-anchor="end" font-size="21" fill="#fac46a">\u2197</text>
  </g></a>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="title desc"><title id="title">ExecScout \xB7 ${esc(headline)}</title><desc id="desc">${esc(detail)} \xB7 ${esc(asOf)}</desc>
  <rect width="1200" height="630" fill="#101622"/><path d="M50 38H1150" stroke="#fac46a" stroke-width="4"/>
  <g font-family="Arial,sans-serif" fill="#f6f3eb">
  <text x="50" y="86" font-size="30" font-weight="bold">EXECSCOUT / DAILY BRIEF</text>
  <text x="1150" y="86" font-size="24" text-anchor="end">${esc(asOf)}</text>
  <text x="48" y="158" font-size="59" font-weight="bold" fill="#fac46a">${esc(headline)}</text>
  <text x="50" y="199" font-size="23">${esc(detail)}${calendar && records.length === 5 ? " \xB7 First five by date" : ""}</text>
  ${rows}
  <path d="M50 540H1150" stroke="#8591a0"/>
  <text x="50" y="587" font-size="21">Source \xB7 ${calendar ? "SEC filings \xB7 Scheduled dates may change" : "Company disclosures and public filings"}</text>
  <text x="1150" y="587" font-size="22" text-anchor="end" fill="#fac46a">execscout.org</text></g></svg>`;
}

// packages/execscout-cli/package.json
var package_default = {
  name: "execscout",
  version: "0.1.0",
  private: true,
  type: "module",
  description: "Read-only ExecScout CLI and local MCP for sourced public governance data",
  homepage: "https://execscout.org",
  bin: { execscout: "dist/execscout.mjs" },
  files: ["dist/execscout.mjs", "README.md"],
  engines: { node: ">=20" },
  scripts: { prepack: "node ../../scripts/bundle-cli.mjs" }
};

// packages/execscout-cli/src/main.mjs
var help = `ExecScout ${package_default.version} \u2014 public source-linked board and executive intelligence
Usage: execscout <command>
  brief                 Latest daily executive & board brief (JSON)
  who <company>          Full or short public company record (JSON)
  search <query>         Search covered companies and people (JSON)
  revolts               Director support <=80%, say-on-pay <=70% (JSON)
  path <from> <to>       Verified direct/two-hop board path (JSON)
  radar [company]        Governance signals and links to sources (JSON)
  card                  Downloadable daily brief SVG, generated locally
  mcp                   Local read-only MCP over stdin/stdout
  --help                Display this help
`;
function siteOrigin(value) {
  const u = new URL(value || "https://execscout.org");
  if (u.username || u.password || u.pathname !== "/" || u.search || u.hash || !(u.origin === "https://execscout.org" || u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname))) {
    throw new Error("Origin must be https://execscout.org or a local HTTP loopback origin");
  }
  return u.origin;
}
var site = siteOrigin(process.env.EXECSCOUT_ORIGIN);
async function readAsset(path) {
  const url = new URL(path, site);
  if (url.origin !== site || !path.startsWith("/")) throw new Error("Refusing non-origin asset");
  const response = await fetch(url, { headers: { Accept: "*/*" }, redirect: "error", signal: AbortSignal.timeout(15e3) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`ExecScout HTTP ${response.status}: ${url.pathname}`);
  return response.text();
}
function handler() {
  return createMcpHandler({ readAsset, site, version: package_default.version });
}
async function frame(h, line) {
  const response = await h(new Request(`${site}/mcp`, { method: "POST", headers: { "Content-Type": "application/json" }, body: line }));
  return response.status === 202 ? null : await response.text();
}
async function tool(h, name, args = {}) {
  const msg = JSON.parse(await frame(h, JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } })));
  if (msg.error || msg.result?.isError) throw new Error(msg.error?.message || msg.result.content?.[0]?.text || "Tool failed");
  return msg.result.structuredContent;
}
function requireArg(v, name) {
  if (!v) throw new Error(`${name} is required`);
  return v;
}
var command = process.argv[2] || "--help";
async function main() {
  if (["--help", "-h", "help"].includes(command)) {
    process.stdout.write(help);
    return;
  }
  if (command === "mcp") {
    const rl = createInterface({ input: process.stdin, crlfDelay: Infinity, terminal: false });
    for await (const line of rl) {
      if (!line.trim()) continue;
      try {
        const out = await frame(handler(), line);
        if (out !== null) process.stdout.write(out.replace(/\r?\n/g, "") + "\n");
      } catch (err) {
        let id = null;
        try {
          id = JSON.parse(line).id ?? null;
        } catch {
        }
        ;
        process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32603, message: err.message } }) + "\n");
      }
    }
    return;
  }
  const h = handler(), rest = process.argv.slice(3);
  let result;
  switch (command) {
    case "radar":
      result = await tool(h, "get_governance_radar", { company: rest.join(" ") || void 0 });
      break;
    case "brief":
      result = await tool(h, "get_daily_brief");
      break;
    case "who":
      result = await tool(h, "get_company", { company: requireArg(rest.join(" "), "company") });
      break;
    case "search":
      result = await tool(h, "search_execscout", { query: requireArg(rest.join(" "), "query") });
      break;
    case "revolts":
      result = { director: await tool(h, "get_board_votes", { kind: "directors", max_support: 80, limit: 50 }), sayOnPay: await tool(h, "get_board_votes", { kind: "say-on-pay", max_support: 70, limit: 50 }) };
      break;
    case "path":
      if (rest.length !== 2) throw new Error("Pass two company slugs, tickers or quoted names");
      result = await tool(h, "find_board_paths", { from: rest[0], to: rest[1] });
      break;
    case "card": {
      const data = await readAsset("/api/v1/daily-brief.json");
      if (!data) throw new Error("Daily brief unavailable");
      process.stdout.write(briefCard(JSON.parse(data)));
      return;
    }
    default:
      throw new Error(`Unknown command: ${command}. Run execscout --help`);
  }
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
}
main().catch((err) => {
  console.error(`execscout: ${err.message}`);
  process.exitCode = 1;
});
