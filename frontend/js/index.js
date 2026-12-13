/* =========================================================
   SMART ELECTRICITY PORTAL
   index.js
   Main JavaScript for index.html
   ========================================================= */

document.addEventListener("DOMContentLoaded", function () {

    /* =====================================================
       1. MOBILE / NAVIGATION MENU
       ===================================================== */

    const menuButton = document.querySelector(".menu-toggle");
    const navMenu = document.querySelector(".nav-menu");

    if (menuButton && navMenu) {
        menuButton.addEventListener("click", function () {
            navMenu.classList.toggle("active");
        });
    }


    /* =====================================================
       2. ELECTRICITY SERVICE CARDS
       ===================================================== */

    const serviceCards = document.querySelectorAll(
        ".service-card, .service-item, .quick-service"
    );

    serviceCards.forEach(function (card) {

        card.addEventListener("click", function () {

            const service =
                card.dataset.service ||
                card.getAttribute("data-service");

            if (!service) {
                return;
            }

            switch (service) {

                case "power-outage":
                    window.location.href = "district.html?service=power-outage";
                    break;

                case "equipment-fault":
                    window.location.href = "district.html?service=equipment-fault";
                    break;

                case "location-report":
                    window.location.href = "district.html?service=location";
                    break;

                case "track-complaint":
                    window.location.href = "district.html?service=track";
                    break;

                case "power-theft":
                    openPowerTheftReport();
                    break;

                default:
                    console.log("Service selected:", service);
            }

        });

    });


    /* =====================================================
       3. REPORT SUSPECTED POWER THEFT
       ===================================================== */

    const reportButtons = document.querySelectorAll(
        "#reportTheftBtn, .report-theft-btn, [data-action='power-theft']"
    );

    reportButtons.forEach(function (button) {

        button.addEventListener("click", function (event) {

            event.preventDefault();

            openPowerTheftReport();

        });

    });


    function openPowerTheftReport() {

        const reportSection =
            document.querySelector("#powerTheftReport");

        if (reportSection) {

            reportSection.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

            return;
        }

        alert(
            "Power theft reporting will allow you to upload a photo/video, provide location and submit the complaint to the authorized department."
        );
    }


    /* =====================================================
       4. DISTRICT SELECTOR
       ===================================================== */

    const districtSelect =
        document.getElementById("districtSelect");

    const districtButton =
        document.getElementById("districtBtn") ||
        document.getElementById("viewDistrictBtn");


    if (districtButton && districtSelect) {

        districtButton.addEventListener("click", function () {

            const district = districtSelect.value;

            if (!district || district === "select") {

                alert("Please select a district first.");

                return;
            }

            window.location.href =
                "district.html?district=" +
                encodeURIComponent(district);

        });

    }


    /* =====================================================
       5. DISTRICT SELECT — AUTO OPEN
       ===================================================== */

    if (districtSelect) {

        districtSelect.addEventListener("change", function () {

            const district = this.value;

            if (!district || district === "select") {
                return;
            }

            const selectedName =
                this.options[this.selectedIndex].text;

            const districtName =
                document.getElementById("selectedDistrictName");

            if (districtName) {
                districtName.textContent = selectedName;
            }

        });

    }


    /* =====================================================
       6. BILL / PAYMENT
       
       Bill payment is intentionally NOT added as a
       Quick Service card.

       It can still be used as a notice/banner if your
       index.html contains a bill-relief section.
       ===================================================== */

    const billButtons = document.querySelectorAll(
        "#billReliefBtn, .bill-relief-btn"
    );

    billButtons.forEach(function (button) {

        button.addEventListener("click", function (event) {

            event.preventDefault();

            const billSection =
                document.querySelector("#billRelief");

            if (billSection) {

                billSection.scrollIntoView({
                    behavior: "smooth",
                    block: "center"
                });

            }

        });

    });


    /* =====================================================
       7. NOTICE SECTION
       ===================================================== */

    const noticeLinks =
        document.querySelectorAll(
            ".notice-link, [data-notice]"
        );

    noticeLinks.forEach(function (notice) {

        notice.addEventListener("click", function () {

            const target =
                this.dataset.notice ||
                this.getAttribute("href");

            if (
                target &&
                target.startsWith("#")
            ) {

                const section =
                    document.querySelector(target);

                if (section) {

                    section.scrollIntoView({
                        behavior: "smooth",
                        block: "center"
                    });

                }

            }

        });

    });


    /* =====================================================
       8. SMOOTH SCROLL FOR PAGE LINKS
       ===================================================== */

    document.querySelectorAll(
        'a[href^="#"]'
    ).forEach(function (link) {

        link.addEventListener("click", function (event) {

            const targetId =
                this.getAttribute("href");

            if (
                !targetId ||
                targetId === "#"
            ) {
                return;
            }

            const target =
                document.querySelector(targetId);

            if (target) {

                event.preventDefault();

                target.scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });

            }

        });

    });


    /* =====================================================
       9. BACK TO TOP BUTTON
       ===================================================== */

    const backToTop =
        document.getElementById("backToTop");

    if (backToTop) {

        window.addEventListener("scroll", function () {

            if (window.scrollY > 500) {

                backToTop.classList.add("show");

            } else {

                backToTop.classList.remove("show");

            }

        });


        backToTop.addEventListener("click", function () {

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });

        });

    }


    /* =====================================================
       10. CURRENT YEAR IN FOOTER
       ===================================================== */

    const yearElements =
        document.querySelectorAll(
            "#currentYear, .current-year"
        );

    yearElements.forEach(function (element) {

        element.textContent =
            new Date().getFullYear();

    });


    /* =====================================================
       11. POWER OUTAGE / COMPLAINT BUTTONS
       ===================================================== */

    const complaintButtons =
        document.querySelectorAll(
            "[data-complaint]"
        );

    complaintButtons.forEach(function (button) {

        button.addEventListener("click", function () {

            const type =
                this.dataset.complaint;

            if (!type) {
                return;
            }

            window.location.href =
                "district.html?service=" +
                encodeURIComponent(type);

        });

    });


    /* =====================================================
       12. PAGE LOADED
       ===================================================== */

    console.log(
        "Smart Electricity Portal — index.js loaded successfully."
    );

});