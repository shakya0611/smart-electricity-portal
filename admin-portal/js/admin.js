/* ==========================================================================
   ADMIN PORTAL - BEHAVIOUR (no libraries, works offline)
   ========================================================================== */
(function () {
  "use strict";

  var $  = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var icon = function (n, cls) {
    return '<svg class="ic ' + (cls || "") + '"><use href="#i-' + n + '"/></svg>';
  };
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  /* ---------- toast ---------- */
  var toastTimer;
  function toast(msg) {
    var t = $("#toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }

  /* ---------- modal ---------- */
  function openModal(id) { var m = document.getElementById(id); if (m) m.classList.add("open"); }
  function closeModals() { $$(".modal-backdrop.open").forEach(function (m) { m.classList.remove("open"); }); }

  /* ---------- status pill helper ---------- */
  var STATUS_CLASS = {
    "Pending": "pending", "In Progress": "in-progress", "Resolved": "resolved",
    "Escalated": "escalated", "Active": "active", "Inactive": "inactive",
    "Published": "resolved", "Draft": "draft"
  };
  function pill(text) {
    return '<span class="status ' + (STATUS_CLASS[text] || "pending") + '">' + esc(text) + "</span>";
  }

  /* ---------- table filtering (search + selects) ---------- */
  function applyFilters(tableId) {
    var table = document.getElementById(tableId);
    if (!table) return;
    var searchEl = $('[data-search="' + tableId + '"]');
    var q = searchEl ? searchEl.value.trim().toLowerCase() : "";
    var selects = $$('[data-filter="' + tableId + '"]');
    var rows = $$("tbody tr:not(.empty-row)", table);
    var shown = 0;
    rows.forEach(function (tr) {
      var ok = !q || tr.textContent.toLowerCase().indexOf(q) !== -1;
      selects.forEach(function (s) {
        if (ok && s.value) {
          var cell = tr.children[Number(s.dataset.col)];
          ok = !!cell && cell.textContent.trim().toLowerCase() === s.value.toLowerCase();
        }
      });
      tr.hidden = !ok;
      if (ok) shown++;
    });
    var empty = $(".empty-row", table);
    if (empty) empty.hidden = shown !== 0;
    var count = $('[data-count="' + tableId + '"]');
    if (count) count.textContent = "Showing " + shown + " of " + rows.length + " records";
  }
  function initFilters() {
    $$("[data-search]").forEach(function (el) {
      el.addEventListener("input", function () { applyFilters(el.dataset.search); });
      applyFilters(el.dataset.search);
    });
    $$("[data-filter]").forEach(function (el) {
      el.addEventListener("change", function () { applyFilters(el.dataset.filter); });
    });
  }

  /* ---------- row builders for "add" forms ---------- */
  function addUserRow(f) {
    var tb = $("#users-table tbody");
    var n = $$("tr:not(.empty-row)", tb).length + 1;
    var id = "USR-" + String(1000 + n);
    var tr = document.createElement("tr");
    tr.innerHTML =
      "<td><strong>" + id + "</strong></td>" +
      "<td>" + esc(f.name) + "</td>" +
      "<td>" + esc(f.role) + "</td>" +
      "<td>" + esc(f.district) + "</td>" +
      "<td>" + esc(f.phone) + "</td>" +
      "<td>" + pill("Active") + "</td>" +
      '<td><div class="row-actions">' +
      '<button class="ghost-btn table-btn" data-toggle-user type="button">Deactivate</button>' +
      '<button class="danger-btn table-btn" data-del-row type="button">' + icon("trash", "ic-sm") + "</button></div></td>";
    tb.insertBefore(tr, tb.firstChild);
  }
  function addSubstationRow(f) {
    var tb = $("#substation-table tbody");
    var tr = document.createElement("tr");
    tr.innerHTML =
      "<td><strong>" + esc(f.name) + "</strong></td>" +
      "<td>" + esc(f.district) + "</td>" +
      "<td>" + esc(f.capacity) + " MVA</td>" +
      "<td>" + esc(f.je) + "</td>" +
      "<td>" + pill("Active") + "</td>" +
      '<td><div class="row-actions"><button class="danger-btn table-btn" data-del-row type="button">' +
      icon("trash", "ic-sm") + "</button></div></td>";
    tb.insertBefore(tr, tb.firstChild);
  }
  var ADDERS = { "users-table": addUserRow, "substation-table": addSubstationRow };

  /* ---------- notices ---------- */
  function addNotice(f) {
    var list = $("#notice-list");
    var d = f.date ? new Date(f.date) : new Date();
    var dateTxt = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
    var el = document.createElement("div");
    el.className = "notice-item";
    el.innerHTML =
      "<div><h3>" + esc(f.title) + "</h3><p>" + esc(f.body) + "</p>" +
      '<div class="notice-meta"><span class="tag gold">' + esc(f.type) + "</span>" +
      '<span class="tag">' + esc(f.district) + "</span><span>" + dateTxt + "</span></div></div>" +
      '<div class="row-actions" style="align-items:flex-start">' + pill("Published") +
      '<button class="ghost-btn table-btn" data-toggle-notice type="button">Unpublish</button>' +
      '<button class="danger-btn table-btn" data-del-notice type="button">' + icon("trash", "ic-sm") + "</button></div>";
    list.insertBefore(el, list.firstChild);
  }

  /* ---------- csv export ---------- */
  function exportCsv(tableId) {
    var table = document.getElementById(tableId);
    if (!table) return;
    var lines = [];
    var head = $$("thead th", table).filter(function (th) { return !th.hasAttribute("data-noexport"); });
    lines.push(head.map(function (th) { return '"' + th.textContent.trim().replace(/"/g, '""') + '"'; }).join(","));
    $$("tbody tr:not(.empty-row)", table).forEach(function (tr) {
      if (tr.hidden) return;
      var cells = $$("td", tr).filter(function (td, i) {
        return !head[i] ? false : true;
      });
      lines.push(cells.map(function (td) {
        return '"' + td.textContent.trim().replace(/\s+/g, " ").replace(/"/g, '""') + '"';
      }).join(","));
    });
    var blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = tableId.replace("-table", "") + "-export.csv";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    toast("CSV exported");
  }

  /* ---------- complaint detail modal ---------- */
  var activeRow = null;
  function openComplaint(tr) {
    activeRow = tr;
    var c = tr.children;
    $("#cm-id").textContent       = c[0].textContent.trim();
    $("#cm-type").textContent     = c[1].textContent.trim();
    $("#cm-location").textContent = c[2].textContent.trim();
    $("#cm-district").textContent = c[3].textContent.trim();
    $("#cm-priority").textContent = c[4].textContent.trim();
    $("#cm-date").textContent     = c[7].textContent.trim();
    $("#cm-status").value         = c[5].textContent.trim();
    var assigned = c[6].textContent.trim();
    var sel = $("#cm-assign");
    sel.value = assigned;
    if (sel.value !== assigned) sel.value = "";
    $("#cm-remarks").value = "";
    openModal("complaint-modal");
  }
  function saveComplaint() {
    if (!activeRow) return;
    var status = $("#cm-status").value;
    activeRow.children[5].innerHTML = pill(status === "Escalated" ? "Escalated" : status);
    activeRow.children[6].textContent = $("#cm-assign").value || "Unassigned";
    closeModals();
    applyFilters("complaints-table");
    toast("Complaint " + $("#cm-id").textContent + " updated");
  }

  /* ---------- clicks (event delegation) ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-open],[data-close],[data-view],[data-toggle-user],[data-del-row],[data-del-notice],[data-toggle-notice],[data-export],[data-menu],[data-print],[data-save-complaint],[data-save-settings],[data-reset-filters]");
    if (!t) {
      if (e.target.classList && e.target.classList.contains("modal-backdrop")) closeModals();
      if (document.body.classList.contains("nav-open") && !e.target.closest(".sidebar")) {
        document.body.classList.remove("nav-open");
        var menu = document.querySelector("[data-menu]");
        if (menu) menu.setAttribute("aria-expanded", "false");
      }
      return;
    }
    if (t.hasAttribute("data-open")) { openModal(t.getAttribute("data-open")); return; }
    if (t.hasAttribute("data-close")) { closeModals(); return; }
    if (t.hasAttribute("data-menu")) {
      var open = document.body.classList.toggle("nav-open");
      t.setAttribute("aria-expanded", String(open));
      t.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
      e.stopPropagation(); return;
    }
    if (t.hasAttribute("data-print")) { window.print(); return; }
    if (t.hasAttribute("data-export")) { exportCsv(t.getAttribute("data-export")); return; }
    if (t.hasAttribute("data-view")) { openComplaint(t.closest("tr")); return; }
    if (t.hasAttribute("data-save-complaint")) { saveComplaint(); return; }
    if (t.hasAttribute("data-save-settings")) { toast("Settings saved"); return; }
    if (t.hasAttribute("data-reset-filters")) {
      var id = t.getAttribute("data-reset-filters");
      var s = $('[data-search="' + id + '"]'); if (s) s.value = "";
      $$('[data-filter="' + id + '"]').forEach(function (x) { x.value = ""; });
      applyFilters(id);
      return;
    }
    if (t.hasAttribute("data-toggle-user")) {
      var tr = t.closest("tr"), cell = tr.children[5];
      var isActive = cell.textContent.trim() === "Active";
      cell.innerHTML = pill(isActive ? "Inactive" : "Active");
      t.textContent = isActive ? "Activate" : "Deactivate";
      toast("User " + (isActive ? "deactivated" : "activated"));
      return;
    }
    if (t.hasAttribute("data-del-row")) {
      var row = t.closest("tr");
      if (confirm("Remove this record?")) {
        var tid = row.closest("table").id;
        row.remove();
        applyFilters(tid);
        toast("Record removed");
      }
      return;
    }
    if (t.hasAttribute("data-del-notice")) {
      if (confirm("Delete this notice?")) { t.closest(".notice-item").remove(); toast("Notice deleted"); }
      return;
    }
    if (t.hasAttribute("data-toggle-notice")) {
      var item = t.closest(".notice-item"), st = $(".status", item);
      var live = st.textContent.trim() === "Published";
      st.outerHTML = pill(live ? "Draft" : "Published");
      t.textContent = live ? "Publish" : "Unpublish";
      toast(live ? "Notice unpublished" : "Notice published");
    }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || !document.body.classList.contains("nav-open")) return;
    document.body.classList.remove("nav-open");
    var menu = document.querySelector("[data-menu]");
    if (menu) { menu.setAttribute("aria-expanded", "false"); menu.setAttribute("aria-label", "Open navigation menu"); menu.focus(); }
  });
  window.addEventListener("resize", function () {
    if (window.innerWidth <= 900 || !document.body.classList.contains("nav-open")) return;
    document.body.classList.remove("nav-open");
    var menu = document.querySelector("[data-menu]");
    if (menu) { menu.setAttribute("aria-expanded", "false"); menu.setAttribute("aria-label", "Open navigation menu"); }
  });

  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeModals(); });

  /* ---------- forms ---------- */
  document.addEventListener("submit", function (e) {
    var form = e.target;
    if (form.hasAttribute("data-add")) {
      e.preventDefault();
      var data = {};
      $$("[name]", form).forEach(function (el) { data[el.name] = el.value.trim(); });
      var fn = ADDERS[form.getAttribute("data-add")];
      if (fn) fn(data);
      form.reset();
      closeModals();
      applyFilters(form.getAttribute("data-add"));
      toast("Added successfully");
    } else if (form.id === "notice-form") {
      e.preventDefault();
      var f = {};
      $$("[name]", form).forEach(function (el) { f[el.name] = el.value.trim(); });
      addNotice(f);
      form.reset();
      toast("Notice published");
    } else if (form.hasAttribute("data-demo")) {
      e.preventDefault();
      toast(form.getAttribute("data-demo"));
      form.reset();
    }
  });

  /* ---------- init ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    initFilters();
    $$("[data-today]").forEach(function (el) {
      el.textContent = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });
    });
  });
})();
