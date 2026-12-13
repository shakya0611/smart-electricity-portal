/* Notices page: search box + category chips (All / Notices / Tenders / Bill Relief / Updates) */
(function () {
  "use strict";
  var api = window.CITIZEN_API;
  if (api) {
    api.request("/api/notices", { anonymous: true }).then(function (data) {
      var containers = {};
      function getContainer(key, section, anchor) {
        if (!section) return null;
        var container = section.querySelector(".api-notice-list");
        if (!container) {
          container = document.createElement("div");
          container.className = "api-notice-list";
          if (anchor) anchor.insertAdjacentElement("afterend", container);
          else section.appendChild(container);
        }
        containers[key] = container;
        return container;
      }

      var noticeList = sections.notices && sections.notices.querySelector(".notice-grid, .notice-cards, .notice-list");
      if (noticeList) {
        noticeList.classList.add("api-notice-list");
        containers.notices = noticeList;
      } else {
        getContainer("notices", sections.notices);
      }
      getContainer("tenders", sections.tenders, sections.tenders && sections.tenders.querySelector(".tender-table-wrapper"));
      getContainer("relief", sections.relief, sections.relief && sections.relief.querySelector(".relief-container"));
      getContainer("updates", sections.updates, sections.updates && sections.updates.querySelector(".updates-grid"));

      Object.keys(containers).forEach(function (key) { containers[key].replaceChildren(); });
      (data.notices || []).forEach(function (notice) {
        var category = String(notice.category || "update").toLowerCase();
        var sectionKey = category === "tender" ? "tenders" :
          category === "bill_relief" ? "relief" :
          category === "update" ? "updates" : "notices";
        var container = containers[sectionKey] || containers.notices;
        if (!container) return;
        var card = document.createElement("article");
        card.className = "notice-card api-notice-card";
        var body = document.createElement("div");
        body.className = "notice-content";
        var badge = document.createElement("span");
        badge.className = "notice-badge update";
        badge.textContent = category.replace(/_/g, " ");
        var heading = document.createElement("h3");
        heading.textContent = notice.title;
        var content = document.createElement("p");
        content.textContent = notice.content;
        var meta = document.createElement("div");
        meta.className = "notice-meta";
        var area = [notice.district, notice.subdivision].filter(Boolean).join(" · ");
        if (area) {
          var location = document.createElement("span");
          location.textContent = "📍 " + area;
          meta.appendChild(location);
        }
        var severity = document.createElement("span");
        severity.textContent = (notice.severity || "Medium") + " priority";
        meta.appendChild(severity);
        body.append(badge, heading, content, meta);
        card.appendChild(body);
        container.appendChild(card);
      });
      apply();
    }).catch(function (error) {
      console.warn("Could not load backend notices:", error.message);
    });
  }
  var input = document.querySelector(".search-row input");
  var searchBtn = document.querySelector(".search-row button");
  var chips = Array.prototype.slice.call(document.querySelectorAll(".filter-buttons .filter"));
  if (!chips.length) return;

  var sections = {
    notices: document.querySelector(".content-section"),
    tenders: document.querySelector(".tender-section"),
    relief:  document.querySelector(".relief-section"),
    updates: document.querySelector(".updates-section")
  };
  var emergency = document.querySelector(".emergency-section");
  var tenderRows = Array.prototype.slice.call(document.querySelectorAll(".tender-table tbody tr"));

  var KEY = { "all": "all", "notices": "notices", "tenders": "tenders", "bill relief": "relief", "updates": "updates" };
  var active = "all";

  function show(el, on) { if (el) el.style.display = on ? "" : "none"; }

  function apply() {
    var q = (input && input.value || "").trim().toLowerCase();
    var cards = Array.prototype.slice.call(document.querySelectorAll(".notice-card"));

    Object.keys(sections).forEach(function (k) {
      show(sections[k], active === "all" || active === k);
    });
    show(emergency, active === "all");

    cards.forEach(function (c) { show(c, !q || c.textContent.toLowerCase().indexOf(q) !== -1); });
    tenderRows.forEach(function (r) { show(r, !q || r.textContent.toLowerCase().indexOf(q) !== -1); });

    if (q) {   // when searching, hide whole sections that have no match
      var pairs = [[sections.notices, cards], [sections.tenders, tenderRows]];
      pairs.forEach(function (pr) {
        var any = pr[1].some(function (el) { return el.style.display !== "none"; });
        if (pr[0] && (active === "all" || pr[0] === sections[active])) show(pr[0], any);
      });
      [sections.relief, sections.updates].forEach(function (s) {
        if (s && s.style.display !== "none") show(s, s.textContent.toLowerCase().indexOf(q) !== -1);
      });
    }
  }

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      chips.forEach(function (c) { c.classList.remove("active-filter"); });
      chip.classList.add("active-filter");
      active = KEY[chip.textContent.trim().toLowerCase()] || "all";
      apply();
    });
  });
  if (input) {
    input.addEventListener("input", apply);
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); apply(); } });
  }
  if (searchBtn) searchBtn.addEventListener("click", function (e) { e.preventDefault(); apply(); });
})();
