/* =========================================================
   SMART ELECTRICITY PORTAL
   EXECUTIVE ENGINEER MODULE
   COMMON JAVASCRIPT
========================================================= */


/* =========================================================
   PAGE LOAD
========================================================= */

window.UPPCL_XEN_API = (function () {
    "use strict";
    var localDevelopment = window.location.protocol === "file:" ||
        (["localhost", "127.0.0.1"].includes(window.location.hostname) && window.location.port && window.location.port !== "3000");
    var base = String(window.UPPCL_API_BASE || (localDevelopment ? "http://localhost:3000" : "")).replace(/\/+$/, "");
    function session() {
        try {
            var value = JSON.parse(localStorage.getItem("uppcl_officer_session"));
            return value && value.token ? value : null;
        } catch (error) {
            return null;
        }
    }
    async function request(path, options) {
        options = options || {};
        var current = session();
        if (!current) throw new Error("Please sign in to the XEN portal.");
        var headers = Object.assign({}, options.headers || {}, {
            "Authorization": "Bearer " + current.token
        });
        if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
            headers["Content-Type"] = "application/json";
        }
        var response = await fetch(base + path, {
            method: options.method || "GET",
            headers: headers,
            body: options.body && !(options.body instanceof FormData)
                ? JSON.stringify(options.body)
                : options.body
        });
        var data = await response.json().catch(function () { return {}; });
        if (!response.ok) throw new Error(data.message || "The XEN API request failed.");
        return data;
    }
    return { baseUrl: base, session: session, request: request };
})();

document.addEventListener("DOMContentLoaded", function () {

    console.log("Executive Engineer Portal loaded successfully.");

    setupNoticeForm();
    setupComplaintFilters();
    setupNotifications();
    setupButtons();

});


/* =========================================================
   NOTICE FORM
========================================================= */

function setupNoticeForm() {

    const noticeForm = document.getElementById("noticeForm");

    if (!noticeForm) {
        return;
    }

    noticeForm.addEventListener("submit", function (event) {

        event.preventDefault();

        const title = document.getElementById("noticeTitle");
        const type = document.getElementById("noticeType");
        const area = document.getElementById("noticeArea");
        const description = document.getElementById("noticeDescription");
        const status = document.getElementById("noticeStatus");

        if (!title || !type || !area || !description) {
            return;
        }

        if (
            title.value.trim() === "" ||
            type.value === "" ||
            area.value.trim() === "" ||
            description.value.trim() === ""
        ) {
            showMessage(
                "Please fill in all required notice details.",
                "error"
            );

            return;
        }


        const categoryMap = {
            shutdown: "shutdown",
            emergency: "emergency",
            safety: "update",
            general: "update"
        };
        const submitButton = noticeForm.querySelector("button[type='submit']");
        if (submitButton) submitButton.disabled = true;

        window.UPPCL_XEN_API.request("/api/notices", {
            method: "POST",
            body: {
                title: title.value.trim(),
                category: categoryMap[type.value] || "update",
                area: area.value.trim(),
                body: description.value.trim(),
                status: status && status.value === "draft" ? "Draft" : "Published"
            }
        }).then(function (result) {
            showMessage(result.message || "Notice published successfully.", "success");
            noticeForm.reset();
        }).catch(function (error) {
            showMessage(error.message, "error");
        }).finally(function () {
            if (submitButton) submitButton.disabled = false;
        });

    });

}


/* =========================================================
   SHOW MESSAGE
========================================================= */

function showMessage(message, type = "success") {

    const existingMessage =
        document.querySelector(".xen-message");

    if (existingMessage) {
        existingMessage.remove();
    }


    const messageBox =
        document.createElement("div");

    messageBox.className =
        "xen-message";


    if (type === "error") {

        messageBox.style.background = "#fee2e2";
        messageBox.style.color = "#b91c1c";
        messageBox.style.border =
            "1px solid #fecaca";

    }

    else {

        messageBox.style.background = "#dcfce7";
        messageBox.style.color = "#166534";
        messageBox.style.border =
            "1px solid #bbf7d0";

    }


    messageBox.style.position = "fixed";
    messageBox.style.top = "95px";
    messageBox.style.right = "30px";
    messageBox.style.padding = "14px 20px";
    messageBox.style.borderRadius = "7px";
    messageBox.style.fontSize = "14px";
    messageBox.style.fontWeight = "600";
    messageBox.style.zIndex = "2000";
    messageBox.style.boxShadow =
        "0 5px 20px rgba(0,0,0,0.12)";

    messageBox.textContent = message;


    document.body.appendChild(messageBox);


    setTimeout(function () {

        messageBox.style.opacity = "0";
        messageBox.style.transition =
            "opacity 0.3s ease";

        setTimeout(function () {

            messageBox.remove();

        }, 300);

    }, 3000);

}


/* =========================================================
   COMPLAINT FILTERS
========================================================= */

function setupComplaintFilters() {

    const filterButton =
        document.querySelector(".filter-btn");

    if (!filterButton) {
        return;
    }


    filterButton.addEventListener(
        "click",
        function () {

            const searchInput =
                document.querySelector(
                    ".complaint-filters input"
                );

            const selects =
                document.querySelectorAll(
                    ".complaint-filters select"
                );


            const searchValue =
                searchInput
                    ? searchInput.value.trim().toLowerCase()
                    : "";


            const selectedValues = [];


            selects.forEach(function (select) {

                if (select.value !== "") {

                    selectedValues.push(
                        select.value.toLowerCase()
                    );

                }

            });


            const rows =
                document.querySelectorAll(
                    ".xen-table tbody tr"
                );


            if (!rows.length) {

                showMessage(
                    "No complaint records available.",
                    "error"
                );

                return;

            }


            let visibleRows = 0;


            rows.forEach(function (row) {

                const rowText =
                    row.textContent.toLowerCase();


                let showRow = true;


                /* Search */

                if (
                    searchValue &&
                    !rowText.includes(searchValue)
                ) {

                    showRow = false;

                }


                /* Select filters */

                selectedValues.forEach(function (value) {

                    if (
                        value &&
                        !rowText.includes(value)
                    ) {

                        showRow = false;

                    }

                });


                row.style.display =
                    showRow ? "" : "none";


                if (showRow) {
                    visibleRows++;
                }

            });


            showMessage(
                visibleRows +
                " complaint record(s) found.",
                "success"
            );

        }
    );

}


/* =========================================================
   NOTIFICATIONS
========================================================= */

function setupNotifications() {

    const notification =
        document.querySelector(".notification");

    if (!notification) {
        return;
    }


    notification.addEventListener(
        "click",
        function () {

            showMessage(
                "You have 3 new notifications.",
                "success"
            );

        }
    );

}


/* =========================================================
   VIEW NOTICE
========================================================= */

function viewNotice(noticeId) {

    const notices = {

        "N001": {
            title: "Planned Power Shutdown",
            type: "Planned Shutdown",
            area: "City Ward 10–15",
            date: "06 Sep 2026",
            details:
                "Scheduled maintenance work may temporarily interrupt electricity supply in the affected areas."
        },

        "N002": {
            title: "Electrical Safety Advisory",
            type: "Safety Advisory",
            area: "Entire District",
            date: "04 Sep 2026",
            details:
                "Citizens are advised to maintain safe distance from damaged electrical equipment and report faults immediately."
        },

        "N003": {
            title: "Emergency Supply Alert",
            type: "Emergency Notice",
            area: "Rural Zone 4",
            date: "03 Sep 2026",
            details:
                "Emergency maintenance activity is being carried out in the affected area."
        }

    };


    const notice =
        notices[noticeId];


    if (!notice) {

        showMessage(
            "Notice information not available.",
            "error"
        );

        return;

    }


    const message =
        "Notice: " + notice.title +
        "\n\nType: " + notice.type +
        "\nArea: " + notice.area +
        "\nDate: " + notice.date +
        "\n\n" + notice.details;


    alert(message);

}


/* =========================================================
   GENERAL BUTTONS
========================================================= */

function setupButtons() {

    const buttons =
        document.querySelectorAll(
            ".quick-action"
        );


    buttons.forEach(function (button) {

        button.addEventListener(
            "click",
            function () {

                console.log(
                    "Executive Engineer quick action selected:",
                    button.textContent.trim()
                );

            }
        );

    });

}


/* =========================================================
   CONFIRMATION FUNCTION
========================================================= */

function confirmAction(message) {

    return window.confirm(
        message || "Are you sure you want to continue?"
    );

}


/* =========================================================
   LOGOUT FUNCTION
========================================================= */

function logoutXEN() {

    const confirmed =
        confirmAction(
            "Are you sure you want to logout?"
        );


    if (!confirmed) {
        return;
    }


    showMessage(
        "Logging out...",
        "success"
    );


    setTimeout(function () {

        window.location.href =
            "../frontend/login.html?logout=1";

    }, 1000);

}
