(function () {
  "use strict";
  var A = window.CITIZEN_API;
  var $ = function (selector) { return document.querySelector(selector); };
  var form = $("#new-complaint-form");
  var message = $("#complaint-message");

  function showMessage(kind, text) {
    message.className = "complaint-message alert alert-" + kind;
    message.textContent = text;
    message.hidden = false;
  }
  function fillSelect(select, placeholder, rows, valueKey, labelKey) {
    select.replaceChildren(new Option(placeholder, ""));
    rows.forEach(function (row) { select.add(new Option(row[labelKey], row[valueKey])); });
  }

  function keywordPrediction(description, selectedCategory) {
    var text = description.toLowerCase();
    var category = selectedCategory || "other";
    if (/theft|illegal connection|meter bypass|power bypass/.test(text)) category = "power_theft";
    else if (/transformer/.test(text)) category = "transformer_fault";
    else if (/meter|metering/.test(text)) category = "meter_problem";
    else if (/pole/.test(text)) category = "damaged_pole";
    else if (/wire|cable|power line/.test(text)) category = "wire_damage";
    else if (/bill|billing|payment|charge/.test(text)) category = "billing_issue";
    else if (/outage|blackout|no electricity|no power|power cut/.test(text)) category = "power_outage";

    var urgent = /live wire|exposed wire|sparking|spark|fire|smoke|electric shock|electrocut|fallen wire|downed wire|burning/.test(text);
    var widespread = /whole (area|neighborhood|colony)|several (streets|homes|blocks)|many homes/.test(text);
    var priority = urgent || widespread ? "High" :
      /outage|blackout|no electricity|no power|power cut|fault|damaged|broken|leak|fluctuat/.test(text) ? "Medium" : "Low";
    return { category: category, priority: priority, fallback: true };
  }

  async function predictComplaint(description, selectedCategory) {
    var controller = new AbortController();
    var timeout = window.setTimeout(function () { controller.abort(); }, 2500);
    try {
      var response = await fetch(A.baseUrl + "/api/ai/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: description }),
        signal: controller.signal
      });
      if (!response.ok) throw new Error("AI prediction request failed");
      var result = await response.json();
      var priority = typeof result.priority === "string" ? result.priority :
        result.priority && result.priority.label;
      if (!["High", "Medium", "Low"].includes(priority) || typeof result.category !== "string") {
        throw new Error("AI prediction response is invalid");
      }
      return { category: result.category, priority: priority, fallback: false };
    } catch (error) {
      return keywordPrediction(description, selectedCategory);
    } finally {
      window.clearTimeout(timeout);
    }
  }

  async function loadDivisions(districtId) {
    var select = $("#division");
    if (!districtId) { fillSelect(select, "Select a district first", [], "id", "name"); return; }
    fillSelect(select, "Loading divisions…", [], "id", "name");
    var result = await A.request("/api/meta/divisions?district_id=" + encodeURIComponent(districtId));
    fillSelect(select, result.divisions.length ? "Select division" : "No division is configured", result.divisions, "id", "name");
  }
  async function loadSubdivisions(divisionId) {
    var select = $("#subdivision"), section = $("#section");
    fillSelect(section, "Select a subdivision first", [], "id", "name");
    if (!divisionId) { fillSelect(select, "Select a division first", [], "id", "name"); return; }
    fillSelect(select, "Loading subdivisions…", [], "id", "name");
    try {
      var result = await A.request("/api/meta/subdivisions?division_id=" + encodeURIComponent(divisionId));
      fillSelect(select, result.subdivisions.length ? "Select subdivision (optional)" : "No subdivision is configured", result.subdivisions, "id", "name");
    } catch (error) {
      fillSelect(select, "Subdivision list is unavailable", [], "id", "name");
    }
  }
  async function loadSections(subdivisionId) {
    var select = $("#section");
    if (!subdivisionId) { fillSelect(select, "Select a subdivision first", [], "id", "name"); return; }
    fillSelect(select, "Loading sections…", [], "id", "name");
    try {
      var result = await A.request("/api/meta/sections?subdivision_id=" + encodeURIComponent(subdivisionId));
      fillSelect(select, result.sections.length ? "Select section (optional)" : "No section is configured", result.sections, "id", "name");
    } catch (error) {
      fillSelect(select, "Section list is unavailable", [], "id", "name");
    }
  }

  document.addEventListener("DOMContentLoaded", async function () {
    var user = await A.requireCitizen("../citizen-login.html?next=complaints%2Fcomplaints.html%23complaint-form");
    if (!user) return;
    var photoInput = $("#photo"), photoPreview = $("#photo-preview"), photoImage = $("#photo-preview-image");
    var photoPreviewUrl = null;
    function clearPhotoPreview() {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
      photoPreviewUrl = null;
      photoPreview.hidden = true;
      photoImage.removeAttribute("src");
      $("#photo-preview-name").textContent = "";
    }
    photoInput.addEventListener("change", function () {
      clearPhotoPreview();
      var file = photoInput.files[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) { showMessage("error", "The photo must be 5 MB or smaller."); return; }
      photoPreviewUrl = URL.createObjectURL(file);
      photoImage.src = photoPreviewUrl;
      $("#photo-preview-name").textContent = file.name;
      photoPreview.hidden = false;
      message.hidden = true;
    });
    $("#photo-remove").addEventListener("click", function () { photoInput.value = ""; clearPhotoPreview(); });
    window.addEventListener("beforeunload", clearPhotoPreview);
    $("#name").value = user.full_name || "";
    $("#mobile").value = user.phone || "";
    $("#email").value = user.email || "";
    try {
      var results = await Promise.all([A.request("/api/meta/categories"), A.request("/api/meta/districts")]);
      fillSelect($("#category"), "Select complaint category", results[0].categories, "code", "label");
      fillSelect($("#district"), "Select district", results[1].districts, "id", "name");
      $("#district").addEventListener("change", function () {
        loadDivisions(this.value).then(function () { return loadSubdivisions(""); }).catch(function (error) { showMessage("error", error.message); });
      });
      $("#division").addEventListener("change", function () { loadSubdivisions(this.value); });
      $("#subdivision").addEventListener("change", function () { loadSections(this.value); });
    } catch (error) { showMessage("error", "Could not load complaint categories and districts. " + error.message); }

    $(".location-btn").addEventListener("click", function () {
      var status = $("#location-message");
      if (!navigator.geolocation) { status.textContent = "Location is not supported by this browser. Enter the address manually."; return; }
      status.textContent = "Requesting your location…";
      navigator.geolocation.getCurrentPosition(function (position) {
        $("#latitude").value = position.coords.latitude.toFixed(7);
        $("#longitude").value = position.coords.longitude.toFixed(7);
        status.textContent = "Location captured. Please keep the address field filled with a nearby address or landmark.";
      }, function (error) {
        status.textContent = error.code === 1 ? "Location permission was denied. You can enter the address manually." : "Could not get your location. You can enter the address manually.";
      }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
    });

    form.addEventListener("submit", async function (event) {
      event.preventDefault(); message.hidden = true;
      var photo = $("#photo").files[0];
      if (photo && photo.size > 5 * 1024 * 1024) { showMessage("error", "The photo must be 5 MB or smaller."); return; }
      var button = form.querySelector("button[type=submit]");
      button.disabled = true; button.textContent = "Submitting…";
      var categorySelect = $("#category");
      var prediction = await predictComplaint($("#description").value, categorySelect.value);
      if (Array.prototype.some.call(categorySelect.options, function (option) { return option.value === prediction.category; })) {
        categorySelect.value = prediction.category;
      } else {
        prediction.category = categorySelect.value;
      }
      var data = new FormData();
      ["complaint_type", "consumer_number", "description", "address", "district_id", "division_id", "subdivision_id", "section_id", "latitude", "longitude"].forEach(function (name) {
        var element = form.elements.namedItem(name);
        if (element && element.value) data.append(name, element.value.trim());
      });
      data.append("priority", prediction.priority);
      if (photo) data.append("photo", photo, photo.name);
      try {
        var result = await A.request("/api/complaints", { method: "POST", body: data });
        var wrapper = document.createElement("div");
        var title = document.createElement("strong"); title.textContent = "Complaint submitted. Your complaint ID is " + result.public_id + ".";
        var aiNote = document.createElement("p");
        var detectedOption = categorySelect.options[categorySelect.selectedIndex];
        var detectedCategory = detectedOption ? detectedOption.textContent : prediction.category.replace(/_/g, " ");
        var aiPriority = result.complaint && result.complaint.priority ? result.complaint.priority : prediction.priority;
        aiNote.textContent = "Detected category: " + detectedCategory + ". ";
        var badge = document.createElement("span");
        badge.textContent = aiPriority + " priority";
        badge.className = "citizen-status";
        aiNote.appendChild(badge);
        aiNote.appendChild(document.createTextNode(prediction.fallback ? " · Keyword estimate used while the AI service was unavailable." : " · AI priority recommendation"));
        if (result.ai_analysis && result.ai_analysis.duplicate && result.ai_analysis.duplicate.is_duplicate) {
          aiNote.textContent += " Similar active complaints were found; an officer will verify whether they are related.";
        }
        var links = document.createElement("p");
        var track = document.createElement("a"); track.href = "track-complaints.html?id=" + encodeURIComponent(result.public_id); track.textContent = "Track this complaint";
        var dashboard = document.createElement("a"); dashboard.href = "../citizen-dashboard.html"; dashboard.textContent = "Open my dashboard";
        links.append(track, document.createTextNode(" · "), dashboard); wrapper.append(title, aiNote, links);
        message.replaceChildren(wrapper); message.className = "complaint-message alert alert-ok"; message.hidden = false;
        form.reset(); clearPhotoPreview(); $("#name").value = user.full_name || ""; $("#mobile").value = user.phone || ""; $("#email").value = user.email || "";
        $("#location-message").textContent = ""; await loadDivisions(""); await loadSubdivisions("");
      } catch (error) { showMessage("error", error.message); }
      finally { button.disabled = false; button.textContent = "⚡ Submit Complaint"; }
    });
  });
})();
