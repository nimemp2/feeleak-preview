/* FeeLeak core: parser + calculations. No network, no storage, no dependencies.
   Works in the browser (window.FeeLeak) and in Node (module.exports) for tests.
   Column names follow Vagaro's help page "Track Vera Fill My Books Fees and Revenue":
   Date, Customer, Appt Status, Item Sold, Service Provider, Revenue, Fee. */
(function (root) {
  "use strict";

  var COLS = ["date", "customer", "status", "item", "provider", "revenue", "fee"];

  function splitLine(line, delim) {
    // Quote-aware split (handles "Dec 3, 2026" inside CSV quotes).
    var out = [], cur = "", q = false, i, ch;
    for (i = 0; i < line.length; i++) {
      ch = line[i];
      if (q) {
        if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += ch;
      } else if (ch === '"' && cur.trim() === "") { q = true; cur = ""; }
      else if (ch === delim) { out.push(cur); cur = ""; }
      else cur += ch;
    }
    out.push(cur);
    return out.map(function (s) { return s.trim(); });
  }

  function detectDelim(lines) {
    var tabs = 0, commas = 0, i;
    for (i = 0; i < lines.length; i++) {
      if (lines[i].indexOf("\t") >= 0) tabs++;
      if (lines[i].indexOf(",") >= 0) commas++;
    }
    if (tabs > 0 && tabs >= commas / 2) return "\t";
    if (commas > 0) return ",";
    return null; // maybe multi-space separated
  }

  function mapHeader(cells) {
    var map = {}, found = 0;
    cells.forEach(function (c, i) {
      var k = c.toLowerCase().replace(/[^a-z ]/g, "").trim();
      var name = null;
      if (k === "date" || k.indexOf("date") === 0) name = "date";
      else if (k === "customer" || k === "client" || k === "customer name") name = "customer";
      else if (k.indexOf("appt") === 0 || k === "status" || k === "appointment status") name = "status";
      else if (k.indexOf("item") === 0 || k === "service") name = "item";
      else if (k.indexOf("provider") >= 0 || k === "employee") name = "provider";
      else if (k === "revenue" || k === "sales") name = "revenue";
      else if (k === "fee" || k === "fees") name = "fee";
      if (name && map[name] === undefined) { map[name] = i; found++; }
    });
    return found >= 3 && map.customer !== undefined && (map.revenue !== undefined || map.fee !== undefined) ? map : null;
  }

  // "$1,234.50" -> 1234.5 ; "(12.00)" or "-$12" or "12.00-" -> -12 ; "--" / "" -> null
  function parseMoney(s) {
    if (s === undefined || s === null) return null;
    var t = String(s).replace(/[\u2212\u2013\u2014]/g, "-").trim();
    if (t === "" || /^-+$/.test(t)) return null;
    var neg = false;
    if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
    if (/-\s*$/.test(t) && !/^-/.test(t)) { neg = true; }
    if (/^-/.test(t)) neg = true;
    t = t.replace(/[^0-9.,]/g, "");
    if (t === "") return null;
    // European style "12,50" (comma decimal, no dot) -> treat last comma as decimal if exactly 2 digits follow
    if (t.indexOf(".") < 0 && /,\d{2}$/.test(t) && (t.match(/,/g) || []).length === 1) t = t.replace(",", ".");
    else t = t.replace(/,/g, "");
    var n = parseFloat(t);
    if (isNaN(n)) return null;
    return neg ? -Math.abs(n) : n;
  }

  // Fee cell: "20% New Customer", "5% Existing Customer", "--", "$12.40", "12.40", "20%", "$12.40 (20% New Customer)"
  function parseFee(raw, revenue) {
    var s = (raw || "").replace(/[\u2212\u2013\u2014]/g, "-").trim();
    var res = { raw: s, kind: "none", rate: null, amount: 0, derived: false };
    if (s === "" || /^-+$/.test(s)) return res;
    var pct = s.match(/(-?\d+(?:[.,]\d+)?)\s*%/);
    var dollar = s.replace(/(-?\d+(?:[.,]\d+)?)\s*%/, "").match(/-?\(?\$?\s*-?\d[\d,]*(?:\.\d+)?\)?/);
    var low = s.toLowerCase();
    var rate = pct ? parseFloat(pct[1].replace(",", ".")) / 100 : null;
    var amt = dollar ? parseMoney(dollar[0]) : null;
    if (amt !== null && rate !== null) { res.amount = amt; res.rate = rate; }
    else if (amt !== null) { res.amount = amt; res.rate = revenue ? Math.abs(amt / revenue) : null; }
    else if (rate !== null) { res.rate = rate; res.amount = revenue !== null ? Math.round(revenue * rate * 100) / 100 : 0; res.derived = true; }
    else return res; // unreadable text with no number: treat as no fee
    if (res.amount === 0 && (res.rate === 0 || res.rate === null)) return res;
    if (low.indexOf("existing") >= 0 || low.indexOf("returning") >= 0) res.kind = "existing";
    else if (/\bnew\b/.test(low)) res.kind = "new";
    else res.kind = res.rate !== null && res.rate >= 0.125 ? "new" : "existing";
    return res;
  }

  function normStatus(s) {
    var t = (s || "").toLowerCase();
    if (t.indexOf("return") >= 0 || t.indexOf("existing") >= 0) return "returning";
    if (t.indexOf("new") >= 0) return "new";
    return "unknown";
  }

  function parseReport(text) {
    var warnings = [], rows = [], skipped = 0, headerSeen = false;
    var lines = String(text || "").replace(/^\uFEFF/, "").split(/\r?\n/).filter(function (l) { return l.trim() !== ""; });
    if (!lines.length) return { rows: rows, warnings: ["Nothing pasted."], headerDetected: false, skipped: 0 };
    var delim = detectDelim(lines);
    var split = delim ? function (l) { return splitLine(l, delim); } : function (l) { return l.split(/\s{2,}/).map(function (x) { return x.trim(); }); };
    if (!delim) warnings.push("No tabs or commas found; splitting on runs of 2+ spaces. If results look wrong, copy the table again.");
    var map = null, defaultMap = {}; COLS.forEach(function (c, i) { defaultMap[c] = i; });
    lines.forEach(function (line) {
      var cells = split(line);
      var hm = mapHeader(cells);
      if (hm) { map = hm; headerSeen = true; return; }
      var m = map || defaultMap;
      if (cells.length < 4) { skipped++; return; }
      var first = (cells[0] || "").toLowerCase();
      if (/^total\b/.test(first) || (m.customer !== undefined && /^total\b/i.test(cells[m.customer] || ""))) return; // Total row
      var get = function (k) { return m[k] === undefined ? "" : (cells[m[k]] === undefined ? "" : cells[m[k]]); };
      var revenue = parseMoney(get("revenue"));
      var customer = get("customer");
      if (revenue === null || !customer) { skipped++; return; }
      var item = get("item");
      var fee = parseFee(get("fee"), revenue);
      rows.push({
        date: get("date"), customer: customer, status: normStatus(get("status")), statusRaw: get("status"),
        item: item, provider: get("provider"), revenue: revenue, fee: fee,
        isRefund: revenue < 0 || /refund/i.test(item)
      });
    });
    if (!headerSeen) warnings.push("No header row found; assumed the documented column order: Date, Customer, Appt Status, Item Sold, Service Provider, Revenue, Fee.");
    if (skipped) warnings.push(skipped + " line(s) could not be read as report rows and were skipped.");
    if (!rows.length) warnings.push("No report rows were recognised.");
    return { rows: rows, warnings: warnings, headerDetected: headerSeen, skipped: skipped };
  }

  function nameKey(s) {
    var t = String(s || "").normalize ? String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "") : String(s);
    t = t.toLowerCase().replace(/[^a-z\s'-]/g, " ").replace(/['-]/g, "");
    var toks = t.split(/\s+/).filter(function (x) { return x.length > 1; });
    toks.sort();
    return toks.join(" ");
  }

  function parseClientList(text) {
    var keys = {}, count = 0;
    var raw = String(text || "").replace(/^\uFEFF/, "");
    var lines = raw.split(/\r?\n/).filter(function (l) { return l.trim() !== ""; });
    var items = [];
    if (lines.length === 1 && lines[0].indexOf("\t") < 0) {
      var parts = lines[0].split(/[;,]/).map(function (x) { return x.trim(); }).filter(Boolean);
      items = parts.length >= 3 ? parts : [lines[0]];
    } else items = lines;
    items.forEach(function (l) {
      l = l.replace(/[^\s,;\t]*@[^\s,;\t]*/g, " ").replace(/[\d()+\-.]{6,}/g, " "); // drop emails and phone numbers
      var k = nameKey(l.replace(/[,;\t]/g, " "));
      if (k && k.indexOf(" ") > 0) { if (!keys[k]) count++; keys[k] = true; }
    });
    return { keys: keys, count: count };
  }

  function r2(n) { return Math.round(n * 100) / 100; }

  // opts: { discountPct: number|null, clientList: string }
  function analyze(rows, opts) {
    opts = opts || {};
    var d = opts.discountPct;
    var haveDiscount = typeof d === "number" && isFinite(d) && d > 0 && d < 100;
    var dm = haveDiscount ? d / 100 : 0;
    var clients = parseClientList(opts.clientList || "");
    var deal = rows.filter(function (r) { return r.fee.kind !== "none"; });
    var out = {
      rowCount: rows.length, dealRowCount: deal.length, noDealRowCount: rows.length - deal.length,
      haveDiscount: haveDiscount, clientListCount: clients.count,
      totalFees: 0, dealRevenue: 0, totalDiscount: null,
      returningRevenue: 0, newRevenue: 0, returningShare: null,
      returningFees: 0, returningDiscount: null,
      trulyNewClients: 0, newStatusClients: 0, costPerTrulyNew: null, feesOnlyPerTrulyNew: null,
      flagged: [], statusMismatch: [], potentialSaving: 0, refundRows: 0, derivedFeeRows: 0
    };
    var trulyNew = {}, newAll = {}, flaggedKeys = {};
    deal.forEach(function (r) {
      out.totalFees += r.fee.amount;
      out.dealRevenue += r.revenue;
      if (r.fee.derived) out.derivedFeeRows++;
      if (r.isRefund) out.refundRows++;
      var disc = haveDiscount ? r.revenue * dm / (1 - dm) : 0; // Revenue is what the client paid after the deal
      if (haveDiscount) out.totalDiscount = (out.totalDiscount || 0) + disc;
      var returning = r.status === "returning" || r.fee.kind === "existing";
      var key = nameKey(r.customer);
      var inList = !!(key && clients.keys[key]);
      if (returning) {
        out.returningRevenue += r.revenue; out.returningFees += r.fee.amount;
        if (haveDiscount) out.returningDiscount = (out.returningDiscount || 0) + disc;
      } else {
        out.newRevenue += r.revenue;
        if (!r.isRefund) {
          if (key) newAll[key] = true;
          if (key && !inList) trulyNew[key] = true;
        }
      }
      if (r.fee.kind === "new" && inList && !r.isRefund) {
        out.flagged.push(r);
        out.potentialSaving += r.fee.amount - r.revenue * 0.05;
      } else if (r.fee.kind === "new" && r.status === "returning" && !r.isRefund) {
        out.statusMismatch.push(r);
        out.potentialSaving += r.fee.amount - r.revenue * 0.05;
      }
    });
    out.trulyNewClients = Object.keys(trulyNew).length;
    out.newStatusClients = Object.keys(newAll).length;
    if (out.dealRevenue !== 0) out.returningShare = out.returningRevenue / out.dealRevenue;
    var cost = out.totalFees + (out.totalDiscount || 0);
    out.totalCost = cost;
    if (out.trulyNewClients > 0) {
      out.costPerTrulyNew = cost / out.trulyNewClients;
      out.feesOnlyPerTrulyNew = out.totalFees / out.trulyNewClients;
    }
    ["totalFees", "dealRevenue", "totalDiscount", "returningRevenue", "newRevenue", "returningFees", "returningDiscount", "costPerTrulyNew", "feesOnlyPerTrulyNew", "potentialSaving", "totalCost"].forEach(function (k) { if (out[k] !== null) out[k] = r2(out[k]); });
    return out;
  }

  var api = { parseReport: parseReport, parseMoney: parseMoney, parseFee: parseFee, parseClientList: parseClientList, analyze: analyze, nameKey: nameKey };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.FeeLeak = api;
})(typeof window !== "undefined" ? window : this);
