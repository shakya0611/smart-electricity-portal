const districtData = {
  aligarh: {
    name: "Aligarh District",
    description:
      "District-level electricity status and officer information for Aligarh.",

    issues: [7, 3, 2, 4],

    restoration: {
      title: "Civil Lines Area",
      time: "By 2:00 PM today",
      text: "Field team is working to restore normal supply."
    },

    complaints: [
      [
        "#ALG10245",
        "Power outage",
        "Civil Lines, Aligarh",
        "Open",
        "10 mins ago"
      ],
      [
        "#ALG10244",
        "Transformer fault",
        "Ramghat Road, Aligarh",
        "In progress",
        "25 mins ago"
      ],
      [
        "#ALG10243",
        "Low voltage",
        "Marris Road, Aligarh",
        "Resolved",
        "1 hour ago"
      ],
      [
        "#ALG10242",
        "Damaged pole",
        "Sasni Gate, Aligarh",
        "Resolved",
        "2 hours ago"
      ]
    ],

    officers: [
      [
        "DSO",
        "Rajesh Kumar",
        "District Superintendent Officer",
        "District electricity administration",
        "0522-2401912"
      ],
      [
        "Executive Engineer",
        "Amit Sharma",
        "Executive Engineer",
        "District operations & complaints",
        "0522-2401913"
      ],
      [
        "Nodal Officer",
        "Priya Singh",
        "Nodal Officer",
        "Consumer grievance coordination",
        "0522-2401914"
      ]
    ],

    stations: {
      "civil-lines": {
        label: "Civil Lines 33/11 kV",
        area: "Civil Lines, Aligarh",
        status: "Normal",

        je: {
          name: "Suresh Yadav",
          phone: "98765 43210"
        },

        workers: [
          ["Lineman", "Ravi Kumar", "98765 43211"],
          ["Field Worker", "Mohan Singh", "98765 43212"]
        ],

        update: {
          title: "Routine inspection completed",
          text:
            "JE has completed the routine inspection and confirmed normal operation.",
          time: "Updated: 10:30 AM"
        },

        progress: {
          title: "No active maintenance",
          text:
            "No repair or maintenance work is currently in progress.",
          percent: 0
        },

        shutdown: {
          title: "No scheduled shutdown",
          text:
            "No planned shutdown is currently reported for this sub-station.",
          time: "Next update: As required"
        }
      },

      ramghat: {
        label: "Ramghat Road 33/11 kV",
        area: "Ramghat Road, Aligarh",
        status: "Fault repair in progress",

        je: {
          name: "Anil Verma",
          phone: "98765 43310"
        },

        workers: [
          ["Lineman", "Deepak Kumar", "98765 43311"],
          ["Field Worker", "Arjun Singh", "98765 43312"]
        ],

        update: {
          title: "Transformer fault inspection",
          text:
            "JE is coordinating field inspection of the reported transformer fault.",
          time: "Updated: 10:25 AM"
        },

        progress: {
          title: "Fault inspection in progress",
          text:
            "Field team is checking the transformer and feeder connection.",
          percent: 55
        },

        shutdown: {
          title: "Possible controlled shutdown",
          text:
            "A short controlled shutdown may be required during repair if safety isolation is needed.",
          time: "JE update: 10:25 AM"
        }
      }
    }
  },

  lucknow: {
    name: "Lucknow District",
    description:
      "District-level electricity status and officer information for Lucknow.",

    issues: [5, 2, 1, 3],

    restoration: {
      title: "Gomti Nagar Area",
      time: "By 1:30 PM today",
      text: "Maintenance team is attending the reported issue."
    },

    complaints: [
      [
        "#LKO20231",
        "Power outage",
        "Gomti Nagar, Lucknow",
        "Open",
        "12 mins ago"
      ],
      [
        "#LKO20230",
        "Low voltage",
        "Aliganj, Lucknow",
        "In progress",
        "32 mins ago"
      ],
      [
        "#LKO20229",
        "Damaged pole",
        "Hazratganj, Lucknow",
        "Resolved",
        "1 hour ago"
      ],
      [
        "#LKO20228",
        "Transformer fault",
        "Indira Nagar, Lucknow",
        "Resolved",
        "2 hours ago"
      ]
    ],

    officers: [
      [
        "DSO",
        "Vivek Mishra",
        "District Superintendent Officer",
        "District electricity administration",
        "0522-2402001"
      ],
      [
        "Executive Engineer",
        "Neha Gupta",
        "Executive Engineer",
        "District operations & complaints",
        "0522-2402002"
      ],
      [
        "Nodal Officer",
        "Rahul Singh",
        "Nodal Officer",
        "Consumer grievance coordination",
        "0522-2402003"
      ]
    ],

    stations: {
      "hazratganj": {
        label: "Hazratganj 33/11 kV",
        area: "Hazratganj, Lucknow",
        status: "Normal",

        je: {
          name: "Rakesh Singh",
          phone: "98765 44010"
        },

        workers: [
          ["Lineman", "Kamal Verma", "98765 44011"],
          ["Field Worker", "Pankaj Kumar", "98765 44012"]
        ],

        update: {
          title: "Routine inspection completed",
          text:
            "JE has confirmed normal operation after the scheduled inspection.",
          time: "Updated: 10:15 AM"
        },

        progress: {
          title: "No active maintenance",
          text:
            "No repair or maintenance work is currently in progress.",
          percent: 0
        },

        shutdown: {
          title: "No scheduled shutdown",
          text:
            "No planned shutdown is currently reported.",
          time: "Next update: As required"
        }
      },

      "gomti-nagar": {
        label: "Gomti Nagar 33/11 kV",
        area: "Gomti Nagar, Lucknow",
        status: "Maintenance completed",

        je: {
          name: "Manoj Tiwari",
          phone: "98765 44110"
        },

        workers: [
          ["Lineman", "Sanjay Yadav", "98765 44111"],
          ["Field Worker", "Vikas Singh", "98765 44112"]
        ],

        update: {
          title: "Feeder check completed",
          text:
            "JE has completed the local feeder check and confirmed normal supply.",
          time: "Updated: 10:10 AM"
        },

        progress: {
          title: "Work completed",
          text:
            "Scheduled maintenance work has been completed successfully.",
          percent: 100
        },

        shutdown: {
          title: "Shutdown ended",
          text:
            "The planned maintenance shutdown has ended and supply is normal.",
          time: "Restored: 9:45 AM"
        }
      }
    }
  },

  kanpur: {
    name: "Kanpur District",
    description:
      "District-level electricity status and officer information for Kanpur.",

    issues: [6, 4, 2, 5],

    restoration: {
      title: "Kalyanpur Area",
      time: "By 3:00 PM today",
      text:
        "Repair crew has been assigned to the affected feeder."
    },

    complaints: [
      [
        "#KNP30125",
        "Transformer fault",
        "Kalyanpur, Kanpur",
        "In progress",
        "15 mins ago"
      ],
      [
        "#KNP30124",
        "Power outage",
        "Govind Nagar, Kanpur",
        "Open",
        "28 mins ago"
      ],
      [
        "#KNP30123",
        "Low voltage",
        "Arya Nagar, Kanpur",
        "Resolved",
        "1 hour ago"
      ],
      [
        "#KNP30122",
        "Damaged pole",
        "Kidwai Nagar, Kanpur",
        "Resolved",
        "2 hours ago"
      ]
    ],

    officers: [
      [
        "DSO",
        "Arun Srivastava",
        "District Superintendent Officer",
        "District electricity administration",
        "0512-2403001"
      ],
      [
        "Executive Engineer",
        "Kavita Jain",
        "Executive Engineer",
        "District operations & complaints",
        "0512-2403002"
      ],
      [
        "Nodal Officer",
        "Nitin Gupta",
        "Nodal Officer",
        "Consumer grievance coordination",
        "0512-2403003"
      ]
    ],

    stations: {
      kalyanpur: {
        label: "Kalyanpur 33/11 kV",
        area: "Kalyanpur, Kanpur",
        status: "Repair in progress",

        je: {
          name: "Manoj Tiwari",
          phone: "98765 45010"
        },

        workers: [
          ["Lineman", "Ajay Kumar", "98765 45011"],
          ["Field Worker", "Vijay Singh", "98765 45012"]
        ],

        update: {
          title: "Fault repair work",
          text:
            "JE has assigned the field team to inspect and repair the reported supply fault.",
          time: "Updated: 10:05 AM"
        },

        progress: {
          title: "Repair in progress",
          text:
            "Field workers are working on the reported fault.",
          percent: 40
        },

        shutdown: {
          title: "Shutdown under review",
          text:
            "JE will confirm any required shutdown before isolating equipment for repair.",
          time: "JE update: 10:05 AM"
        }
      },

      "govind-nagar": {
        label: "Govind Nagar 33/11 kV",
        area: "Govind Nagar, Kanpur",
        status: "Normal",

        je: {
          name: "Rohit Sharma",
          phone: "98765 45110"
        },

        workers: [
          ["Lineman", "Dinesh Kumar", "98765 45111"],
          ["Field Worker", "Harish Singh", "98765 45112"]
        ],

        update: {
          title: "Normal operation",
          text:
            "No active issue has been reported by the JE for this sub-station.",
          time: "Updated: 10:00 AM"
        },

        progress: {
          title: "No active maintenance",
          text:
            "No repair or maintenance work is currently in progress.",
          percent: 0
        },

        shutdown: {
          title: "No scheduled shutdown",
          text:
            "No planned shutdown is currently reported.",
          time: "Next update: As required"
        }
      }
    }
  }
};


// ----------------------------------------
// GET HTML ELEMENTS
// ----------------------------------------

const districtSelect = document.getElementById("districtSelect");
const stationSelect = document.getElementById("stationSelect");
const viewBtn = document.getElementById("viewBtn");

const districtView = document.getElementById("districtView");
const stationView = document.getElementById("stationView");
let districtNoticeRequest = 0;

async function loadDistrictNotices(selectedDistrict) {
  const container = document.getElementById("districtNoticeList");
  const api = window.CITIZEN_API;
  const district = districtData[selectedDistrict].name.replace(/\s+District$/i, "");
  const requestId = ++districtNoticeRequest;
  container.replaceChildren();

  if (!api) {
    container.textContent = "Public notices are currently unavailable.";
    return;
  }

  const loading = document.createElement("p");
  loading.textContent = "Loading district notices…";
  container.appendChild(loading);

  try {
    const result = await api.request(
      "/api/notices?district=" + encodeURIComponent(district),
      { anonymous: true }
    );
    if (requestId !== districtNoticeRequest) return;

    container.replaceChildren();
    const notices = result.notices || [];
    if (!notices.length) {
      const empty = document.createElement("p");
      empty.textContent = "There are no published public notices for this district.";
      container.appendChild(empty);
      return;
    }

    notices.forEach(notice => {
      const card = document.createElement("article");
      card.className = "district-public-notice";
      const category = document.createElement("span");
      category.className = "notice-category";
      category.textContent = String(notice.category || "update").replace(/_/g, " ");
      const title = document.createElement("h4");
      title.textContent = notice.title;
      const body = document.createElement("p");
      body.textContent = notice.content;
      const details = document.createElement("div");
      details.className = "district-notice-details";
      const area = [notice.district, notice.subdivision].filter(Boolean).join(" · ");
      if (area) {
        const areaLabel = document.createElement("span");
        areaLabel.textContent = area;
        details.appendChild(areaLabel);
      }
      if (notice.created_at) {
        const date = document.createElement("time");
        const parsedDate = new Date(notice.created_at);
        date.textContent = Number.isNaN(parsedDate.getTime())
          ? notice.created_at
          : parsedDate.toLocaleString("en-IN");
        details.appendChild(date);
      }
      card.append(category, title, body, details);
      container.appendChild(card);
    });
  } catch (error) {
    if (requestId !== districtNoticeRequest) return;
    console.error("Could not load district notices:", error);
    container.replaceChildren();
    const message = document.createElement("p");
    message.textContent = "Could not load public notices. Please try again later.";
    container.appendChild(message);
  }
}


// ----------------------------------------
// POPULATE SUB-STATION DROPDOWN
// ----------------------------------------

function populateStations() {

  const selectedDistrict = districtSelect.value;
  const data = districtData[selectedDistrict];

  stationSelect.innerHTML = "";

  const districtOption = document.createElement("option");

  districtOption.value = "district";
  districtOption.textContent = "District Level";

  stationSelect.appendChild(districtOption);


  Object.entries(data.stations).forEach(([key, station]) => {

    const option = document.createElement("option");

    option.value = key;
    option.textContent = station.label;

    stationSelect.appendChild(option);

  });

}


// ----------------------------------------
// SHOW DISTRICT INFORMATION
// ----------------------------------------

function renderDistrict() {

  const selectedDistrict = districtSelect.value;
  const data = districtData[selectedDistrict];
  loadDistrictNotices(selectedDistrict);


  // District heading

  document.getElementById("districtName").textContent =
    data.name;

  document.getElementById("districtDescription").textContent =
    data.description;


  // Current issues

  document.getElementById("outageCount").textContent =
    data.issues[0];

  document.getElementById("transformerCount").textContent =
    data.issues[1];

  document.getElementById("poleCount").textContent =
    data.issues[2];

  document.getElementById("voltageCount").textContent =
    data.issues[3];


  // Restoration information

  document.getElementById("restorationTitle").textContent =
    data.restoration.title;

  document.getElementById("restorationTime").textContent =
    data.restoration.time;

  document.getElementById("restorationText").textContent =
    data.restoration.text;


  // ----------------------------------------
  // RECENT COMPLAINTS
  // ----------------------------------------

  const complaintsList =
    document.getElementById("complaintsList");

  complaintsList.innerHTML = "";


  data.complaints.forEach(complaint => {

    const id = complaint[0];
    const type = complaint[1];
    const location = complaint[2];
    const status = complaint[3];
    const time = complaint[4];


    let statusClass = "status-open";

    if (status === "Resolved") {
      statusClass = "status-resolved";
    }

    if (status === "In progress") {
      statusClass = "status-progress";
    }


    complaintsList.insertAdjacentHTML(
      "beforeend",
      `
      <article class="complaint">

        <div class="complaint-top">

          <span class="complaint-id">
            ${id}
          </span>

          <span class="complaint-status ${statusClass}">
            ${status}
          </span>

        </div>

        <h4>
          ${type}
        </h4>

        <p>
          ${location}
        </p>

        <time>
          ${time}
        </time>

      </article>
      `
    );

  });


  // ----------------------------------------
  // DISTRICT OFFICERS
  // ----------------------------------------

  const officers =
    document.getElementById("districtOfficers");

  officers.innerHTML = "";


  data.officers.forEach(officer => {

    const role = officer[0];
    const name = officer[1];
    const designation = officer[2];
    const department = officer[3];
    const phone = officer[4];


    officers.insertAdjacentHTML(
      "beforeend",
      `
      <article class="officer">

        <div class="officer-head">

          <div class="officer-avatar">
            ${role.charAt(0)}
          </div>

          <div>

            <h4>
              ${name}
            </h4>

            <div class="designation">
              ${designation}
            </div>

          </div>

        </div>

        <p>

          ${department}

          <br>

          <span class="phone">
            ☎ ${phone}
          </span>

        </p>

      </article>
      `
    );

  });


  // Show district page

  districtView.hidden = false;

  stationView.hidden = true;

}


// ----------------------------------------
// SHOW SUB-STATION INFORMATION
// ----------------------------------------

function renderStation() {

  const selectedDistrict = districtSelect.value;

  const stationKey = stationSelect.value;

  const data = districtData[selectedDistrict];

  const station = data.stations[stationKey];


  if (!station) {

    renderDistrict();

    return;

  }


  // Hide district information

  districtView.hidden = true;

  stationView.hidden = false;


  // ----------------------------------------
  // SUB-STATION BASIC INFORMATION
  // ----------------------------------------

  document.getElementById("stationName").textContent =
    station.label;

  document.getElementById("stationArea").textContent =
    station.area;


  document.getElementById("stationStatus").innerHTML =
    `<i></i> ${station.status}`;


  // ----------------------------------------
  // JE UPDATE
  // ----------------------------------------

  document.getElementById("jeTitle").textContent =
    station.update.title;

  document.getElementById("jeText").textContent =
    station.update.text;

  document.getElementById("jeTime").textContent =
    station.update.time;


  // ----------------------------------------
  // WORKING PROGRESS
  // ----------------------------------------

  document.getElementById("progressTitle").textContent =
    station.progress.title;

  document.getElementById("progressText").textContent =
    station.progress.text;


  document.getElementById("progressBar").style.width =
    station.progress.percent + "%";


  document.getElementById("progressPercent").textContent =
    station.progress.percent + "% complete";


  // ----------------------------------------
  // SHUTDOWN INFORMATION
  // ----------------------------------------

  document.getElementById("shutdownTitle").textContent =
    station.shutdown.title;

  document.getElementById("shutdownText").textContent =
    station.shutdown.text;

  document.getElementById("shutdownTime").textContent =
    station.shutdown.time;


  // ----------------------------------------
  // CONTACT DETAILS
  // ----------------------------------------

  const contacts =
    document.getElementById("stationContacts");

  contacts.innerHTML = "";


  // JE contact

  contacts.insertAdjacentHTML(
    "beforeend",
    `
    <article class="contact-person">

      <span class="contact-role">
        Junior Engineer (JE)
      </span>

      <h4>
        ${station.je.name}
      </h4>

      <p>
        Responsible JE • ${station.area}
      </p>

      <a
        class="contact-phone"
        href="tel:${station.je.phone.replaceAll(" ", "")}"
      >
        ☎ ${station.je.phone}
      </a>

    </article>
    `
  );


  // Worker contacts

  station.workers.forEach(worker => {

    const role = worker[0];
    const name = worker[1];
    const phone = worker[2];


    contacts.insertAdjacentHTML(
      "beforeend",
      `
      <article class="contact-person">

        <span class="contact-role">
          ${role}
        </span>

        <h4>
          ${name}
        </h4>

        <p>
          Field staff • ${station.area}
        </p>

        <a
          class="contact-phone"
          href="tel:${phone.replaceAll(" ", "")}"
        >
          ☎ ${phone}
        </a>

      </article>
      `
    );

  });

}


// ----------------------------------------
// DISTRICT CHANGE
// ----------------------------------------

districtSelect.addEventListener(
  "change",
  function () {

    populateStations();

    stationSelect.value = "district";

    renderDistrict();

  }
);


// ----------------------------------------
// VIEW INFORMATION BUTTON
// ----------------------------------------

viewBtn.addEventListener(
  "click",
  function () {

    if (stationSelect.value === "district") {

      renderDistrict();

    } else {

      renderStation();

    }


    const heading =
      document.querySelector(".selection-heading");


    if (heading) {

      window.scrollTo({
        top: heading.offsetTop - 20,
        behavior: "smooth"
      });

    }

  }
);


// ----------------------------------------
// INITIAL PAGE LOAD
// ----------------------------------------

populateStations();

renderDistrict();