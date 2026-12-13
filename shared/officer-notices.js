(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var auth = window.UPPCL_AUTH;
    var session = auth && auth.session();
    var role = session && session.user && String(session.user.role).toLowerCase();
    if (!session || !["je", "sdo"].includes(role)) return;

    var main = document.querySelector("main.main-content");
    if (!main) return;

    var panel = document.createElement("section");
    panel.className = "officer-panel officer-publish-notice";
    panel.hidden = role === "sdo";
    var heading = document.createElement("h2");
    heading.textContent = "Publish a public notice";
    var help = document.createElement("p");
    help.textContent = "Published notices are shown to residents in your assigned service area.";
    var form = document.createElement("form");
    var status = document.createElement("p");
    status.className = "officer-message";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.hidden = true;

    function addField(labelText, name, control) {
      var label = document.createElement("label");
      label.textContent = labelText;
      control.name = name;
      label.appendChild(control);
      form.appendChild(label);
    }

    var title = document.createElement("input");
    title.type = "text";
    title.maxLength = 200;
    title.required = true;
    addField("Notice title", "title", title);

    var category = document.createElement("select");
    category.required = true;
    [
      ["shutdown", "Power shutdown"],
      ["emergency", "Emergency"],
      ["update", "Service update"],
      ["tender", "Tender"],
      ["bill_relief", "Bill relief"]
    ].forEach(function (item) {
      var option = document.createElement("option");
      option.value = item[0];
      option.textContent = item[1];
      category.appendChild(option);
    });
    addField("Category", "category", category);

    var area = document.createElement("input");
    area.type = "text";
    area.maxLength = 200;
    area.placeholder = "Optional street or affected area";
    addField("Affected area", "area", area);

    var body = document.createElement("textarea");
    body.maxLength = 18000;
    body.required = true;
    body.rows = 4;
    addField("Notice details", "body", body);

    var submit = document.createElement("button");
    submit.type = "submit";
    submit.className = "officer-button";
    submit.textContent = "Publish notice";
    form.appendChild(submit);
    panel.append(heading, help, status, form);

    var anchor = main.querySelector(".officer-work-head, .page-head");
    if (anchor) anchor.insertAdjacentElement("afterend", panel);
    else main.insertAdjacentElement("afterbegin", panel);

    function open() {
      panel.hidden = false;
      panel.scrollIntoView({ behavior: "smooth", block: "start" });
      title.focus({ preventScroll: true });
    }

    window.UPPCL_OFFICER_NOTICES = { open: open };
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      submit.disabled = true;
      status.hidden = true;
      try {
        var response = await fetch(auth.apiBase + "/api/notices", {
          method: "POST",
          headers: {
            "Authorization": "Bearer " + session.token,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            title: title.value.trim(),
            category: category.value,
            area: area.value.trim(),
            body: body.value.trim(),
            status: "Published"
          })
        });
        var result = await response.json().catch(function () { return {}; });
        if (!response.ok) throw new Error(result.message || "Could not publish the notice.");
        status.className = "officer-message";
        status.textContent = result.message || "Notice published successfully.";
        form.reset();
      } catch (error) {
        status.className = "officer-message is-error";
        status.textContent = error.message;
      } finally {
        status.hidden = false;
        submit.disabled = false;
      }
    });
  });
})();
