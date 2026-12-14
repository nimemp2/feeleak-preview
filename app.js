/* FeeLeak UI. Everything runs in this browser tab. No network calls, no storage, no analytics. */
(function () {
  "use strict";
  // WAITLIST CONFIG. mode: "none" (placeholder, default) | "mailto" (target = email address) | "link" (target = form URL).
  var WAITLIST = { mode: "none", target: "" };

  var $ = function (id) { return document.getElementById(id); };
  function money(n) { if (n === null || n === undefined) return "n/a"; var s = Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); return (n < 0 ? "-$" : "$") + s; }
  function pct(x) { return x === null ? "n/a" : (x * 100).toFixed(1) + "%"; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }

  function card(label, value, sub) {
    var c = el("div", "card");
    c.appendChild(el("div", "card-label", label));
    c.appendChild(el("div", "card-value", value));
    if (sub) c.appendChild(el("div", "card-sub", sub));
    return c;
  }

  function table(headers, rows) {
    var t = el("table"), th = el("thead"), tr = el("tr");
    headers.forEach(function (h) { tr.appendChild(el("th", "", h)); });
    th.appendChild(tr); t.appendChild(th);
    var tb = el("tbody");
    rows.forEach(function (r) { var x = el("tr"); r.forEach(function (c) { x.appendChild(el("td", "", c)); }); tb.appendChild(x); });
    t.appendChild(tb); return t;
  }

  function render(parsed, a, exampleLabel) {
    var out = $("result"); out.innerHTML = "";
    var head = el("div", "report-head");
    head.appendChild(el("h2", "", "FeeLeak report" + (exampleLabel ? " (EXAMPLE DATA, made up)" : "")));
    head.appendChild(el("p", "muted", "Estimates computed in your browser from the text you pasted. Generated " + new Date().toLocaleDateString("en-US") + ". Not affiliated with Vagaro."));
    out.appendChild(head);

    parsed.warnings.forEach(function (w) { out.appendChild(el("p", "warn", w)); });
    if (!parsed.rows.length) { out.hidden = false; return; }

    var grid = el("div", "cards");
    grid.appendChild(card("Deal fees charged", money(a.totalFees), a.dealRowCount + " deal rows of " + a.rowCount));
    grid.appendChild(card("Discount given away (estimate)", a.haveDiscount ? money(a.totalDiscount) : "enter your deal %", a.haveDiscount ? "Revenue \u00F7 (1 \u2212 discount) \u2212 Revenue, on deal rows" : "Needs your deal discount %"));
    grid.appendChild(card("Deal revenue from returning clients", pct(a.returningShare), money(a.returningRevenue) + " of " + money(a.dealRevenue) + " deal revenue"));
    grid.appendChild(card("Cost per truly new client", a.costPerTrulyNew === null ? "n/a" : money(a.costPerTrulyNew), a.trulyNewClients + " truly new client(s); " + (a.haveDiscount ? "fees + discount" : "fees only (no discount % entered)")));
    out.appendChild(grid);

    var h3 = el("h3", "", "Where the deal cost went");
    out.appendChild(h3);
    var rowsT = [
      ["Deal fees, all rows", money(a.totalFees)],
      ["Deal fees paid on returning clients (status Returning or 5% fee)", money(a.returningFees)],
      ["Discount given to returning clients (estimate)", a.haveDiscount ? money(a.returningDiscount || 0) : "needs deal %"],
      ["Total deal cost (fees + discount)", a.haveDiscount ? money(a.totalCost) : "needs deal %"],
      ["Distinct clients marked new on deal rows", String(a.newStatusClients)],
      ["...of which not on your client list", a.clientListCount ? String(a.trulyNewClients) : String(a.trulyNewClients) + " (no client list pasted)"],
      ["Rows without a deal fee (ignored in the totals above)", String(a.noDealRowCount)]
    ];
    out.appendChild(table(["Item", "Amount"], rowsT));

    var fl = el("h3", "", "Rows worth checking with Vagaro");
    out.appendChild(fl);
    var flaggedRows = [];
    a.flagged.forEach(function (r) { flaggedRows.push([r.date, r.customer, r.item, money(r.revenue), r.fee.raw || "", "20% fee, but the name is on your client list"]); });
    a.statusMismatch.forEach(function (r) { flaggedRows.push([r.date, r.customer, r.item, money(r.revenue), r.fee.raw || "", "20% fee, but Appt Status says Returning"]); });
    if (flaggedRows.length) {
      out.appendChild(table(["Date", "Customer", "Item", "Revenue", "Fee", "Why"], flaggedRows));
      out.appendChild(el("p", "muted", "If these were billed at the 5% existing-customer rate instead, the fee would be about " + money(a.potentialSaving) + " lower (estimate). A name match is a lead, not proof: the client may have been added to your list after the deal booking, or may share a name with someone else."));
    } else {
      out.appendChild(el("p", "", a.clientListCount ? "No 20% rows matched your client list, and none were marked Returning." : "Nothing flagged. Paste your client list (names) to check 20% New Customer rows against it."));
    }

    var notes = el("div", "notes");
    notes.appendChild(el("h3", "", "How these numbers are made"));
    var ul = el("ul");
    [
      a.derivedFeeRows ? a.derivedFeeRows + " fee amount(s) were computed as rate \u00D7 Revenue because the Fee column showed a percentage. Vagaro charges on services, classes, memberships and packages after discounts, and not on products, tips, taxes or gift cards, so a computed fee can be higher than the real one. Compare the total with Vagaro's Sales Summary." : "Fee amounts were read directly from the Fee column.",
      "Discount given away = Revenue \u00F7 (1 \u2212 your discount %) \u2212 Revenue on each deal row. It assumes your discount applied to the whole checkout, so treat it as an estimate.",
      "Returning = Appt Status says Returning, or the fee was 5%. Truly new = distinct names on deal rows that are new and not on your client list.",
      a.refundRows ? a.refundRows + " refund row(s) are included in the money totals (negative amounts) but not counted as clients." : "Refund rows, if any, count as negative amounts in the money totals only."
    ].forEach(function (t) { ul.appendChild(el("li", "", t)); });
    notes.appendChild(ul); out.appendChild(notes);
    out.hidden = false;
  }

  function run(exampleLabel) {
    var parsed = window.FeeLeak.parseReport($("report").value);
    var dv = parseFloat($("discount").value);
    var a = window.FeeLeak.analyze(parsed.rows, { discountPct: isNaN(dv) ? null : dv, clientList: $("clients").value });
    render(parsed, a, exampleLabel);
    $("print-btn").hidden = false;
    $("result").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function init() {
    var sel = $("example-select");
    (window.FEELEAK_EXAMPLES || []).forEach(function (ex, i) { var o = el("option", "", ex.title); o.value = String(i); sel.appendChild(o); });
    $("analyze-btn").addEventListener("click", function () { run(false); });
    $("example-btn").addEventListener("click", function () {
      var ex = window.FEELEAK_EXAMPLES[parseInt(sel.value, 10) || 0];
      $("report").value = ex.report; $("discount").value = ex.discount; $("clients").value = ex.clients;
      $("example-note").textContent = "EXAMPLE DATA: made-up numbers and names, not a real report. " + ex.blurb;
      $("example-note").hidden = false;
      run(true);
    });
    $("clear-btn").addEventListener("click", function () { $("report").value = ""; $("clients").value = ""; $("discount").value = ""; $("result").innerHTML = ""; $("result").hidden = true; $("example-note").hidden = true; $("print-btn").hidden = true; });
    $("print-btn").addEventListener("click", function () { window.print(); });
    ["report", "clients", "discount"].forEach(function (id) { $(id).addEventListener("input", function () { $("example-note").hidden = true; }); });

    var box = $("waitlist-body");
    if (WAITLIST.mode === "mailto" && WAITLIST.target) {
      var a1 = el("a", "btn", "Email me when the PDF / dispute-draft version is ready");
      a1.href = "mailto:" + WAITLIST.target + "?subject=" + encodeURIComponent("FeeLeak waitlist") + "&body=" + encodeURIComponent("Please email me when the FeeLeak PDF / dispute-draft version is ready.");
      box.appendChild(a1);
      box.appendChild(el("p", "muted", "This opens your email app. If nothing opens, send a blank email to " + WAITLIST.target + " with the subject \"FeeLeak waitlist\". Your address is used only to tell you when this is ready."));
    } else if (WAITLIST.mode === "link" && WAITLIST.target) {
      var a2 = el("a", "btn", "Email me when the PDF / dispute-draft version is ready");
      a2.href = WAITLIST.target; a2.rel = "noopener"; box.appendChild(a2);
    } else {
      var b = el("button", "btn disabled", "Email me when the PDF / dispute-draft version is ready"); b.disabled = true; box.appendChild(b);
      box.appendChild(el("p", "warn", "Waitlist not connected yet (preview). Nothing you type here is collected. It will be switched on before any public launch."));
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
