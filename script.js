const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const scheduleHours = [
  "5-6 AM",
  "6-7 AM",
  "7-8 AM",
  "8-9 AM",
  "9-10 AM",
  "10-11 AM",
  "11-12 AM",
  "12-1 PM",
  "1-2 PM",
  "2-3 PM",
  "3-4 PM",
  "4-5 PM",
  "5-6 PM",
  "6-7 PM",
  "7-8 PM",
  "8-9 PM",
  "9-10 PM",
  "10-11 PM",
];

const homeView = document.getElementById("homeView");
const monthView = document.getElementById("monthView");
const dayView = document.getElementById("dayView");
const monthsGrid = document.getElementById("monthsGrid");
const daysGrid = document.getElementById("daysGrid");
const monthTitle = document.getElementById("monthTitle");
const monthSubtitle = document.getElementById("monthSubtitle");
const plannerTitle = document.getElementById("plannerTitle");
const dayLabel = document.getElementById("dayLabel");
const scheduleList = document.getElementById("scheduleList");
const priorityList = document.getElementById("priorityList");
const todoList = document.getElementById("todoList");
const tomorrowNote = document.getElementById("tomorrowNote");
const notesField = document.getElementById("notesField");
const backToHome = document.getElementById("backToHome");
const backToMonth = document.getElementById("backToMonth");
const todayButton = document.getElementById("todayButton");
const clearDayButton = document.getElementById("clearDayButton");

const storageKey = "planner-data-v1";
const today = new Date();
const appState = {
  year: today.getFullYear(),
  month: today.getMonth(),
  selectedDate: new Date(today.getFullYear(), today.getMonth(), today.getDate()),
  view: "home",
  shiftPressed: false,
};

let savedData = normalizePlannerState(loadState());

function loadState() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) ?? {};
  } catch {
    return {};
  }
}

function normalizePlannerState(rawState) {
  if (!rawState || typeof rawState !== "object" || Array.isArray(rawState)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(rawState).map(([dateKey, dayData]) => [dateKey, normalizeDayData(dayData)]),
  );
}

function normalizeDayData(dayData) {
  const current = dayData && typeof dayData === "object" ? dayData : {};
  return {
    label: typeof current.label === "string" ? current.label : "",
    frontLabel: typeof current.frontLabel === "string" ? current.frontLabel : "",
    schedule: scheduleHours.map((_, index) => normalizeScheduleEntry(current.schedule?.[index])),
    priorities: [0, 1, 2].map((index) => (typeof current.priorities?.[index] === "string" ? current.priorities[index] : "")),
    todos: Array.from({ length: 8 }, (_, index) => normalizeTodoEntry(current.todos?.[index])),
    tomorrow: typeof current.tomorrow === "string" ? current.tomorrow : "",
    notes: typeof current.notes === "string" ? current.notes : "",
  };
}

function normalizeScheduleEntry(entry) {
  return {
    done: Boolean(entry?.done),
    text: typeof entry?.text === "string" ? entry.text : "",
  };
}

function normalizeTodoEntry(entry) {
  return {
    done: Boolean(entry?.done),
    text: typeof entry?.text === "string" ? entry.text : "",
  };
}

function saveState({ syncCloud = true } = {}) {
  localStorage.setItem(storageKey, JSON.stringify(savedData));
}

function getDateKey(date) {
  return date.toISOString().slice(0, 10);
}

function ensureDayData(key) {
  if (!savedData[key]) {
    savedData[key] = {
      label: "",
      frontLabel: "",
      schedule: scheduleHours.map(() => ({ done: false, text: "" })),
      priorities: ["", "", ""],
      todos: Array.from({ length: 8 }, () => ({ done: false, text: "" })),
      tomorrow: "",
      notes: "",
    };
  }

  const current = savedData[key];
  if (!Array.isArray(current.schedule) || current.schedule.length !== scheduleHours.length) {
    current.schedule = scheduleHours.map((_, index) => current.schedule?.[index] ?? { done: false, text: "" });
  }
  if (!Array.isArray(current.priorities) || current.priorities.length !== 3) {
    current.priorities = ["", "", ""];
  }
  if (!Array.isArray(current.todos) || current.todos.length !== 8) {
    current.todos = Array.from({ length: 8 }, (_, index) => current.todos?.[index] ?? { done: false, text: "" });
  }
  if (typeof current.frontLabel !== "string") {
    current.frontLabel = "";
  }
  return current;
}

function showView(viewName) {
  appState.view = viewName;
  homeView.classList.toggle("active", viewName === "home");
  monthView.classList.toggle("active", viewName === "month");
  dayView.classList.toggle("active", viewName === "day");
}

function formatMonthTitle(year, month) {
  return `${months[month]} ${year}`;
}

function createMonthGrid() {
  monthsGrid.innerHTML = "";
  months.forEach((monthName, monthIndex) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "month-card";
    button.innerHTML = `<strong>${monthName}</strong><span>${appState.year}</span>`;
    button.addEventListener("click", () => openMonth(monthIndex));
    monthsGrid.appendChild(button);
  });
}

function getMonthDays(year, month) {
  const firstDay = new Date(year, month, 1);
  const startDay = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days = [];
  const previousMonthDays = new Date(year, month, 0).getDate();

  for (let i = startDay - 1; i >= 0; i -= 1) {
    days.push({
      date: new Date(year, month - 1, previousMonthDays - i),
      outside: true,
    });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    days.push({ date: new Date(year, month, day), outside: false });
  }

  while (days.length % 7 !== 0) {
    days.push({
      date: new Date(year, month + 1, days.length - (startDay + daysInMonth) + 1),
      outside: true,
    });
  }

  return days;
}

function openMonth(monthIndex) {
  appState.month = monthIndex;
  monthTitle.textContent = formatMonthTitle(appState.year, monthIndex);
  monthSubtitle.textContent = "Click a day to open it. Shift+Click (or Double-click) a day to add an important label.";
  renderDays();
  showView("month");
}

function renderDays() {
  const days = getMonthDays(appState.year, appState.month);
  daysGrid.innerHTML = "";

  days.forEach(({ date, outside }) => {
    const key = getDateKey(date);
    const customLabel = typeof savedData[key]?.frontLabel === "string" ? savedData[key].frontLabel.trim() : "";
    const metaText = customLabel || `${months[date.getMonth()].slice(0, 3)} ${date.getFullYear()}`;
    const button = document.createElement("button");
    button.type = "button";
    button.className = `day-card${outside ? " outside-month" : ""}`;
    if (date.toDateString() === today.toDateString()) {
      button.classList.add("today");
    }
    if (date.toDateString() === appState.selectedDate.toDateString()) {
      button.classList.add("selected");
    }

    button.innerHTML = `
      <strong class="day-number">${date.getDate()}</strong>
      <span class="day-meta${customLabel ? " custom-label" : ""}">${escapeHtml(metaText)}</span>
    `;
    button.title = customLabel ? `Important: ${customLabel}` : "";

    let openTimer = null;
    let shiftWasHeldOnPointerDown = false;

    button.addEventListener("pointerdown", (event) => {
      shiftWasHeldOnPointerDown = event.shiftKey;
    });

    button.addEventListener("click", (event) => {
      const wantsEdit = event.shiftKey || appState.shiftPressed || shiftWasHeldOnPointerDown;
      if (wantsEdit) {
        event.preventDefault();
        if (openTimer) {
          clearTimeout(openTimer);
          openTimer = null;
        }
        shiftWasHeldOnPointerDown = false;
        editDayFrontLabel(date);
        return;
      }
      shiftWasHeldOnPointerDown = false;

      if (openTimer) {
        clearTimeout(openTimer);
      }

      // Delay open slightly so double-click can cancel it and edit instead.
      openTimer = setTimeout(() => {
        openDay(date);
      }, 220);
    });

    button.addEventListener("dblclick", (event) => {
      event.preventDefault();
      if (openTimer) {
        clearTimeout(openTimer);
        openTimer = null;
      }
      shiftWasHeldOnPointerDown = false;
      editDayFrontLabel(date);
    });
    daysGrid.appendChild(button);
  });
}

function editDayFrontLabel(date) {
  const key = getDateKey(date);
  const dayData = ensureDayData(key);
  const updatedLabel = window.prompt(
    "Add an important day label (leave empty to clear it):",
    dayData.frontLabel || "",
  );

  if (updatedLabel === null) {
    return;
  }

  dayData.frontLabel = updatedLabel.trim();
  persistDay(key, dayData);
  renderDays();
}

function openDay(date) {
  appState.selectedDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  appState.month = date.getMonth();
  renderPlanner();
  showView("day");
}

function renderPlanner() {
  const selected = appState.selectedDate;
  const key = getDateKey(selected);
  const dayData = ensureDayData(key);

  plannerTitle.textContent = `${months[selected.getMonth()]} ${selected.getDate()}, ${selected.getFullYear()}`;
  dayLabel.value = dayData.label || selected.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  scheduleList.innerHTML = "";
  scheduleHours.forEach((hour, index) => {
    const row = document.createElement("label");
    row.className = "schedule-row";
    row.innerHTML = `
      <input class="schedule-check" type="checkbox" ${dayData.schedule[index].done ? "checked" : ""} aria-label="Mark ${hour} complete" />
      <span class="schedule-time">${hour}</span>
      <input class="schedule-entry" type="text" value="${escapeHtml(dayData.schedule[index].text)}" placeholder="Type here..." aria-label="Notes for ${hour}" />
      <span class="schedule-remove"></span>
    `;

    const checkbox = row.querySelector("input[type='checkbox']");
    const input = row.querySelector("input[type='text']");

    checkbox.addEventListener("change", () => {
      dayData.schedule[index].done = checkbox.checked;
      persistDay(key, dayData);
    });

    input.addEventListener("input", () => {
      dayData.schedule[index].text = input.value;
      persistDay(key, dayData);
    });

    scheduleList.appendChild(row);
  });

  priorityList.innerHTML = "";
  dayData.priorities.forEach((value, index) => {
    const row = document.createElement("div");
    row.className = "priority-row";
    row.innerHTML = `<input type="text" value="${escapeHtml(value)}" placeholder="Priority ${index + 1}" aria-label="Priority ${index + 1}" />`;
    const input = row.querySelector("input");
    input.addEventListener("input", () => {
      dayData.priorities[index] = input.value;
      persistDay(key, dayData);
    });
    priorityList.appendChild(row);
  });

  todoList.innerHTML = "";
  dayData.todos.forEach((item, index) => {
    const row = document.createElement("label");
    row.className = "todo-row";
    row.innerHTML = `
      <input type="checkbox" ${item.done ? "checked" : ""} aria-label="Check todo ${index + 1}" />
      <input type="text" value="${escapeHtml(item.text)}" placeholder="Add a task..." aria-label="To do item ${index + 1}" />
      <button type="button" aria-label="Clear todo ${index + 1}">×</button>
    `;

    const checkbox = row.querySelector("input[type='checkbox']");
    const input = row.querySelector("input[type='text']");
    const clearButton = row.querySelector("button");

    checkbox.addEventListener("change", () => {
      dayData.todos[index].done = checkbox.checked;
      persistDay(key, dayData);
    });

    input.addEventListener("input", () => {
      dayData.todos[index].text = input.value;
      persistDay(key, dayData);
    });

    clearButton.addEventListener("click", () => {
      dayData.todos[index] = { done: false, text: "" };
      persistDay(key, dayData);
      renderPlanner();
    });

    todoList.appendChild(row);
  });

  tomorrowNote.value = dayData.tomorrow || "";
  notesField.value = dayData.notes || "";

  tomorrowNote.oninput = () => {
    dayData.tomorrow = tomorrowNote.value;
    persistDay(key, dayData);
  };

  notesField.oninput = () => {
    dayData.notes = notesField.value;
    persistDay(key, dayData);
  };

  dayLabel.oninput = () => {
    dayData.label = dayLabel.value;
    persistDay(key, dayData);
  };
}

function persistDay(key, dayData) {
  savedData[key] = dayData;
  saveState();
}

function clearSelectedDay() {
  const key = getDateKey(appState.selectedDate);
  delete savedData[key];
  saveState();
  renderPlanner();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

backToHome.addEventListener("click", () => showView("home"));
backToMonth.addEventListener("click", () => showView("month"));
todayButton.addEventListener("click", () => {
  appState.selectedDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  appState.month = today.getMonth();
  renderPlanner();
});
clearDayButton.addEventListener("click", clearSelectedDay);

document.addEventListener("keydown", (event) => {
  if (event.key === "Shift") {
    appState.shiftPressed = true;
  }

  if (event.key === "Escape") {
    if (appState.view === "day") {
      showView("month");
    } else if (appState.view === "month") {
      showView("home");
    }
  }
});

document.addEventListener("keyup", (event) => {
  if (event.key === "Shift") {
    appState.shiftPressed = false;
  }
});

window.addEventListener("blur", () => {
  appState.shiftPressed = false;
});

createMonthGrid();
openMonth(appState.month);
openDay(appState.selectedDate);
showView("home");
