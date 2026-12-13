/* =========================================================
   UPPER OFFICER PORTAL
   COMMON JAVASCRIPT
   ========================================================= */

document.addEventListener("DOMContentLoaded", function () {

    /* =====================================================
       ACTIVE SIDEBAR LINK
       ===================================================== */

    const currentPage = window.location.pathname.split("/").pop();

    const sidebarLinks = document.querySelectorAll(".sidebar nav a");

    sidebarLinks.forEach(function (link) {

        const linkPage = link.getAttribute("href");

        if (
            linkPage &&
            linkPage !== "#" &&
            !linkPage.includes("/") &&
            linkPage === currentPage
        ) {
            link.classList.add("active");
        }
    });


    /* =====================================================
       NOTIFICATION
       ===================================================== */

    const notification = document.querySelector(".notification");

    if (notification) {

        notification.addEventListener("click", function () {
            alert("You have new notifications.");
        });

    }


    /* =====================================================
       PROFILE MENU
       ===================================================== */

    const officerProfile = document.querySelector(".officer-profile");

    if (officerProfile) {

        officerProfile.addEventListener("click", function () {
            window.location.href = "profile.html";
        });

    }


    /* =====================================================
       LOGOUT
       ===================================================== */

    const logoutButtons = document.querySelectorAll(".logout");

    logoutButtons.forEach(function (logout) {

        logout.addEventListener("click", function (event) {

            event.preventDefault();

            const confirmLogout = confirm(
                "Are you sure you want to logout?"
            );

            if (confirmLogout) {
                window.location.href = "../frontend/login.html?logout=1";
            }

        });

    });


    /* =====================================================
       SEARCH TABLE
       ===================================================== */

    const searchInputs = document.querySelectorAll(
        'input[type="search"], input[placeholder*="Search"], input[placeholder*="search"]'
    );

    searchInputs.forEach(function (input) {

        input.addEventListener("input", function () {

            const searchText = input.value.toLowerCase().trim();

            const table = input.closest(".filter-card, .notice-filter-card, .officer-filters");

            if (!table) {
                return;
            }

            const parentSection = table.parentElement;

            const rows = parentSection.querySelectorAll(
                "tbody tr"
            );

            rows.forEach(function (row) {

                const rowText = row.textContent.toLowerCase();

                if (rowText.includes(searchText)) {
                    row.style.display = "";
                } else {
                    row.style.display = "none";
                }

            });

        });

    });


    /* =====================================================
       NOTICE SEARCH
       ===================================================== */

    const noticeSearch = document.querySelector(
        '.notice-filter-group input[type="text"], .notice-filter-group input[type="search"]'
    );

    if (noticeSearch) {

        noticeSearch.addEventListener("input", function () {

            const searchText =
                noticeSearch.value.toLowerCase().trim();

            const notices =
                document.querySelectorAll(".notice-card");

            notices.forEach(function (notice) {

                const text =
                    notice.textContent.toLowerCase();

                notice.style.display =
                    text.includes(searchText) ? "" : "grid";

            });

        });

    }


    /* =====================================================
       PROFILE EDIT BUTTON
       ===================================================== */

    const editProfileButton =
        document.querySelector(".edit-profile-btn");

    if (editProfileButton) {

        editProfileButton.addEventListener("click", function () {

            alert(
                "Profile editing will be connected to the backend later."
            );

        });

    }


    /* =====================================================
       ADD NOTICE BUTTON
       ===================================================== */

    const addNoticeButton =
        document.querySelector(".add-notice-btn");

    if (addNoticeButton) {

        addNoticeButton.addEventListener("click", function () {

            if (window.UPPCL_OFFICER_NOTICES) {
                window.UPPCL_OFFICER_NOTICES.open();
            }

        });

    }


    /* =====================================================
       ASSIGN TASK BUTTON
       ===================================================== */

    const assignButtons =
        document.querySelectorAll(
            ".assign-task-btn, .form-actions button"
        );

    assignButtons.forEach(function (button) {

        if (
            button.textContent
                .toLowerCase()
                .includes("assign task")
        ) {

            button.addEventListener("click", function (event) {

                event.preventDefault();

                alert(
                    "Task assignment will be saved to the database after backend integration."
                );

            });

        }

    });


    /* =====================================================
       FILTER BUTTONS
       ===================================================== */

    const filterButtons =
        document.querySelectorAll(
            ".notice-filter-btn, .filter-btn, .report-generate-btn"
        );

    filterButtons.forEach(function (button) {

        button.addEventListener("click", function (event) {

            event.preventDefault();

            console.log("Filter applied.");

        });

    });


    /* =====================================================
       VIEW BUTTONS
       ===================================================== */

    const viewButtons =
        document.querySelectorAll(
            ".view-btn, .notice-view-btn, .officer-view-btn, .escalation-view-btn"
        );

    viewButtons.forEach(function (button) {

        button.addEventListener("click", function () {

            const href = button.getAttribute("href");

            if (href && href !== "#") {
                return;
            }

            alert("Details page will be connected here.");

        });

    });


    /* =====================================================
       REFRESH BUTTON
       ===================================================== */

    const refreshButtons =
        document.querySelectorAll(
            ".refresh-btn, [title='Refresh']"
        );

    refreshButtons.forEach(function (button) {

        button.addEventListener("click", function () {

            window.location.reload();

        });

    });


    /* =====================================================
       PASSWORD / SECURITY BUTTON
       ===================================================== */

    const securityButtons =
        document.querySelectorAll(".security-btn");

    securityButtons.forEach(function (button) {

        button.addEventListener("click", function () {

            alert(
                "Password management will be connected to the authentication system later."
            );

        });

    });


    /* =====================================================
       CONSOLE MESSAGE
       ===================================================== */

    console.log(
        "Sub Divisional Officer Portal JavaScript loaded successfully."
    );

});