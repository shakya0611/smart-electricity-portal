document.addEventListener("DOMContentLoaded", function () {

    console.log("Junior Engineer Portal JavaScript loaded successfully.");

    /* ===============================
       ACTIVE SIDEBAR LINK
       =============================== */

    const currentPage =
        window.location.pathname.split("/").pop();

    const sidebarLinks =
        document.querySelectorAll(".sidebar nav a");

    sidebarLinks.forEach(function (link) {

        const href = link.getAttribute("href");

        if (!href || href === "#" || href.includes("/")) {
            return;
        }

        const linkPage = href.split("/").pop();

        if (linkPage === currentPage) {
            link.classList.add("active");
        }

    });


    /* ===============================
       NOTIFICATION
       =============================== */

    const notification =
    document.querySelector(".notification-btn");

    if (notification) {

        notification.addEventListener("click", function () {

            alert("You have 4 new notifications.");

        });

    }


    /* ===============================
       OFFICER PROFILE
       =============================== */
const officerProfile =
    document.querySelector(".officer-profile");

    if (officerProfile) {

        officerProfile.addEventListener("click", function () {

            window.location.href = "profile.html";

        });

    }


    /* ===============================
       LOGOUT
       =============================== */

    const logout =
        document.querySelector(".logout");

    if (logout) {

        logout.addEventListener("click", function (event) {

            event.preventDefault();

            const confirmLogout =
                confirm("Are you sure you want to logout?");

            if (confirmLogout) {

                window.location.href = "../frontend/login.html?logout=1";

            }

        });

    }

});
/* =========================================================
   COMPLAINTS - SEARCH & FILTER
   ========================================================= */

const searchButton = document.querySelector(".search-btn");

if (searchButton) {

    searchButton.addEventListener("click", function () {

        const filters = document.querySelectorAll(
            ".filter-section select"
        );

        const selectedType = filters[0]?.value || "All Types";
        const selectedStatus = filters[1]?.value || "All Status";
        const selectedPriority = filters[2]?.value || "All Priority";

        const rows = document.querySelectorAll(
            ".complaints-table tbody tr"
        );

        let visibleRows = 0;

        rows.forEach(function (row) {

            const rowText =
                row.textContent.toLowerCase();

            const typeMatch =
                selectedType === "All Types" ||
                rowText.includes(selectedType.toLowerCase());

            const statusMatch =
                selectedStatus === "All Status" ||
                rowText.includes(selectedStatus.toLowerCase());

            const priorityMatch =
                selectedPriority === "All Priority" ||
                rowText.includes(selectedPriority.toLowerCase());

            if (
                typeMatch &&
                statusMatch &&
                priorityMatch
            ) {

                row.style.display = "";

                visibleRows++;

            } else {

                row.style.display = "none";

            }

        });


        if (visibleRows === 0) {

            alert("No complaints found for the selected filters.");

        }

    });

}
/* =========================================================
   ASSIGNED TASKS - FILTER
   ========================================================= */

const taskFilterButton =
    document.querySelector(".task-filter-btn");

if (taskFilterButton) {

    taskFilterButton.addEventListener("click", function () {

        const selectedStatus =
            document.querySelector("#taskStatusFilter")?.value ||
            "All Status";

        const selectedPriority =
            document.querySelector("#taskPriorityFilter")?.value ||
            "All Priority";

        const rows =
            document.querySelectorAll(
                ".tasks-table tbody tr"
            );

        let visibleTasks = 0;

        rows.forEach(function (row) {

            const text =
                row.textContent.toLowerCase();

            const statusMatch =
                selectedStatus === "All Status" ||
                text.includes(selectedStatus.toLowerCase());

            const priorityMatch =
                selectedPriority === "All Priority" ||
                text.includes(selectedPriority.toLowerCase());

            if (statusMatch && priorityMatch) {

                row.style.display = "";
                visibleTasks++;

            } else {

                row.style.display = "none";

            }

        });

        if (visibleTasks === 0) {

            alert("No tasks found for the selected filters.");

        }

    });

}
/* =========================================================
   TASK DETAILS - ACTION BUTTONS
   ========================================================= */

const startTaskBtn =
    document.querySelector(".task-start-btn");

const fieldUpdateBtn =
    document.querySelector(".task-field-btn");

const escalateBtn =
    document.querySelector(".task-escalate-btn");


/* ===============================
   START TASK
   =============================== */

if (startTaskBtn) {

    startTaskBtn.addEventListener("click", function () {

        const confirmStart =
            confirm("Start this task?");

        if (!confirmStart) {
            return;
        }

        alert(
            "Task TASK-001 has been started successfully."
        );

        startTaskBtn.innerHTML =
            '<i class="fa-solid fa-check"></i> Task Started';

        startTaskBtn.disabled = true;

        startTaskBtn.style.opacity = "0.7";

    });

}


/* ===============================
   ADD FIELD UPDATE
   =============================== */

if (fieldUpdateBtn) {

    fieldUpdateBtn.addEventListener("click", function () {

        window.location.href = "field-update.html";

    });

}


/* ===============================
   ESCALATE TASK
   =============================== */

if (escalateBtn) {

    escalateBtn.addEventListener("click", function () {

        const confirmEscalation =
            confirm(
                "Do you want to escalate this task to the SDO?"
            );

        if (!confirmEscalation) {
            return;
        }

        window.location.href = "escalation.html";

    });

}
document.addEventListener("DOMContentLoaded", function () {

    const startTaskBtn = document.querySelector(".task-start-btn");

    if (startTaskBtn) {

        startTaskBtn.addEventListener("click", function () {

            const confirmStart = confirm(
                "Are you sure you want to start this task?"
            );

            if (!confirmStart) {
                return;
            }

            // Change button
            startTaskBtn.innerHTML =
                '<i class="fa-solid fa-check"></i> Task Started';

            startTaskBtn.disabled = true;

            // Change task status
            const status = document.querySelector(".status.pending");

            if (status) {
                status.textContent = "In Progress";
                status.classList.remove("pending");
                status.classList.add("in-progress");
            }

            alert("Task started successfully.");

        });

    }

});
