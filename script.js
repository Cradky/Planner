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
const firebaseConfigInput = document.getElementById("firebaseConfigInput");
const saveFirebaseConfigButton = document.getElementById("saveFirebaseConfigButton");
const clearFirebaseConfigButton = document.getElementById("clearFirebaseConfigButton");
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const createAccountButton = document.getElementById("createAccountButton");
const signInButton = document.getElementById("signInButton");
const signOutButton = document.getElementById("signOutButton");
const authStatus = document.getElementById("authStatus");
const jumpToSyncButton = document.getElementById("jumpToSyncButton");
const syncSetup = document.getElementById("syncSetup");

const storageKey = "planner-data-v1";
const metaKey = "planner-data-meta-v1";
const firebaseConfigKey = "planner-firebase-config-v1";
const today = new Date();
const appState = {
  year: today.getFullYear(),
  month: today.getMonth(),
  selectedDate: new Date(today.getFullYear(), today.getMonth(), today.getDate()),
  view: "home",
  shiftPressed: false,
};

const cloudState = {
  ready: false,
  app: null,
  auth: null,
  db: null,
  user: null,
  docRef: null,
  saveTimer: null,
  suppressSave: false,
  sdk: null,
  unsubscribeAuth: null,
};

let savedData = normalizePlannerState(loadState());
let localStateUpdatedAt = loadMeta().updatedAt;

if (!localStateUpdatedAt && Object.keys(savedData).length > 0) {
  localStateUpdatedAt = Date.now();
  saveMeta(localStateUpdatedAt);
}

function loadState() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) ?? {};
  } catch {
    return {};
  }
}

function loadMeta() {
  try {
    return JSON.parse(localStorage.getItem(metaKey)) ?? { updatedAt: 0 };
  } catch {
    return { updatedAt: 0 };
  }
}

function saveMeta(updatedAt = Date.now()) {
  localStateUpdatedAt = updatedAt;
  localStorage.setItem(metaKey, JSON.stringify({ updatedAt }));
}

function loadFirebaseConfig() {
  try {
    return JSON.parse(localStorage.getItem(firebaseConfigKey)) ?? null;
  } catch {
    return null;
  }
}

function saveFirebaseConfig(config) {
  localStorage.setItem(firebaseConfigKey, JSON.stringify(config));
  renderFirebaseConfig();
}

function clearFirebaseConfig() {
  localStorage.removeItem(firebaseConfigKey);
  renderFirebaseConfig();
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
  const updatedAt = Date.now();
  localStorage.setItem(storageKey, JSON.stringify(savedData));
  saveMeta(updatedAt);
  if (syncCloud) {
    queueCloudSave(updatedAt);
  }
  updateAuthStatus();
}

function replacePlannerState(nextState, { updatedAt = Date.now(), writeLocal = true } = {}) {
  savedData = normalizePlannerState(nextState);
  if (writeLocal) {
    localStorage.setItem(storageKey, JSON.stringify(savedData));
    saveMeta(updatedAt);
  } else {
    localStateUpdatedAt = updatedAt;
  }
  renderCurrentView();
}

function renderCurrentView() {
  if (appState.view === "month") {
    renderDays();
  } else if (appState.view === "day") {
    renderPlanner();
  }
}

function renderFirebaseConfig() {
  const config = loadFirebaseConfig();
  firebaseConfigInput.value = config ? JSON.stringify(config, null, 2) : "";
}

function getFirebaseConfigFromTextarea() {
  const text = firebaseConfigInput.value.trim();
  if (!text) {
    return null;
  }

  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Firebase config must be an object.");
  }

  const requiredFields = ["apiKey", "authDomain", "projectId", "appId"];
  for (const field of requiredFields) {
    if (typeof parsed[field] !== "string" || !parsed[field].trim()) {
      throw new Error(`Firebase config is missing ${field}.`);
    }
  }

  return parsed;
}

function updateAuthStatus(message) {
  if (message) {
    authStatus.textContent = message;
    return;
  }

  if (!cloudState.ready) {
    authStatus.textContent = "Local save only until cloud sync is connected.";
    return;
  }

  if (!loadFirebaseConfig()) {
    authStatus.textContent = "Paste a Firebase config to enable account creation and cross-device sync.";
    return;
  }

  if (!cloudState.user) {
    authStatus.textContent = "Cloud sync is ready. Create an account or sign in to sync across devices.";
    return;
  }

  authStatus.textContent = `Signed in as ${cloudState.user.email || "your account"}. Planner changes sync to the cloud.`;
}

function canUseCloudSync() {
  return Boolean(cloudState.ready && cloudState.auth && cloudState.db && cloudState.user && cloudState.sdk);
}

function getCloudDocRef() {
  if (!canUseCloudSync()) {
    return null;
  }

  return cloudState.sdk.doc(cloudState.db, "users", cloudState.user.uid, "planner", "main");
}

function queueCloudSave(updatedAt = localStateUpdatedAt) {
  if (!canUseCloudSync() || cloudState.suppressSave) {
    return;
  }

  if (cloudState.saveTimer) {
    clearTimeout(cloudState.saveTimer);
  }

  cloudState.saveTimer = setTimeout(() => {
    pushPlannerStateToCloud(updatedAt).catch((error) => {
      updateAuthStatus(`Cloud sync paused: ${error.message}`);
    });
  }, 750);
}

async function pushPlannerStateToCloud(updatedAt = localStateUpdatedAt) {
  if (!canUseCloudSync()) {
    return;
  }

  const docRef = getCloudDocRef();
  if (!docRef) {
    return;
  }

  cloudState.suppressSave = true;
  try {
    await cloudState.sdk.setDoc(
      docRef,
      {
        state: savedData,
        updatedAt,
        ownerEmail: cloudState.user.email || "",
        ownerUid: cloudState.user.uid,
      },
      { merge: true },
    );
    updateAuthStatus(`Synced to the cloud as ${cloudState.user.email || "your account"}.`);
  } finally {
    cloudState.suppressSave = false;
  }
}

async function reconcileCloudState() {
  if (!canUseCloudSync()) {
    return;
  }

  const docRef = getCloudDocRef();
  if (!docRef) {
    return;
  }

  const snapshot = await cloudState.sdk.getDoc(docRef);
  if (!snapshot.exists()) {
    await pushPlannerStateToCloud(localStateUpdatedAt || Date.now());
    return;
  }

  const cloudData = snapshot.data();
  const cloudUpdatedAt = Number(cloudData?.updatedAt ?? 0);
  const cloudPlannerState = normalizePlannerState(cloudData?.state ?? {});

  if (cloudUpdatedAt > localStateUpdatedAt) {
    cloudState.suppressSave = true;
    try {
      replacePlannerState(cloudPlannerState, { updatedAt: cloudUpdatedAt, writeLocal: true });
    } finally {
      cloudState.suppressSave = false;
    }
    updateAuthStatus(`Loaded your cloud planner for ${cloudState.user.email || "this account"}.`);
    return;
  }

  await pushPlannerStateToCloud(localStateUpdatedAt || Date.now());
}

async function initializeCloudSync() {
  const config = loadFirebaseConfig();
  renderFirebaseConfig();

  if (!config) {
    cloudState.ready = false;
    cloudState.app = null;
    cloudState.auth = null;
    cloudState.db = null;
    cloudState.user = null;
    cloudState.sdk = null;
    signOutButton.disabled = true;
    updateAuthStatus();
    return;
  }

  try {
    if (cloudState.unsubscribeAuth) {
      cloudState.unsubscribeAuth();
      cloudState.unsubscribeAuth = null;
    }

    const firebaseApp = await import("https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js");
    const firebaseAuth = await import("https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js");
    const firebaseFirestore = await import("https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js");

    cloudState.sdk = {
      initializeApp: firebaseApp.initializeApp,
      getApps: firebaseApp.getApps,
      getApp: firebaseApp.getApp,
      getAuth: firebaseAuth.getAuth,
      onAuthStateChanged: firebaseAuth.onAuthStateChanged,
      createUserWithEmailAndPassword: firebaseAuth.createUserWithEmailAndPassword,
      signInWithEmailAndPassword: firebaseAuth.signInWithEmailAndPassword,
      signOut: firebaseAuth.signOut,
      getFirestore: firebaseFirestore.getFirestore,
      doc: firebaseFirestore.doc,
      getDoc: firebaseFirestore.getDoc,
      setDoc: firebaseFirestore.setDoc,
    };

    cloudState.app = cloudState.sdk.getApps().length
      ? cloudState.sdk.getApp()
      : cloudState.sdk.initializeApp(config);
    cloudState.auth = cloudState.sdk.getAuth(cloudState.app);
    cloudState.db = cloudState.sdk.getFirestore(cloudState.app);
    cloudState.ready = true;

    cloudState.unsubscribeAuth = cloudState.sdk.onAuthStateChanged(cloudState.auth, async (user) => {
      cloudState.user = user;
      signOutButton.disabled = !user;

      if (!user) {
        updateAuthStatus();
        return;
      }

      try {
        await reconcileCloudState();
      } catch (error) {
        updateAuthStatus(`Cloud sync error: ${error.message}`);
      }
    });

    updateAuthStatus();
  } catch (error) {
    cloudState.ready = false;
    cloudState.sdk = null;
    updateAuthStatus(`Cloud sync unavailable: ${error.message}`);
  }
}

async function createCloudAccount() {
  if (!cloudState.ready || !cloudState.sdk || !cloudState.auth) {
    updateAuthStatus("Save a Firebase config first to create an account.");
    return;
  }

  const email = authEmail.value.trim();
  const password = authPassword.value;
  if (!email || !password) {
    updateAuthStatus("Enter an email and password to create an account.");
    return;
  }

  await cloudState.sdk.createUserWithEmailAndPassword(cloudState.auth, email, password);
  updateAuthStatus(`Account created for ${email}.`);
}

async function signIntoCloudAccount() {
  if (!cloudState.ready || !cloudState.sdk || !cloudState.auth) {
    updateAuthStatus("Save a Firebase config first to sign in.");
    return;
  }

  const email = authEmail.value.trim();
  const password = authPassword.value;
  if (!email || !password) {
    updateAuthStatus("Enter an email and password to sign in.");
    return;
  }

  await cloudState.sdk.signInWithEmailAndPassword(cloudState.auth, email, password);
}

async function signOutOfCloudAccount() {
  if (!cloudState.ready || !cloudState.sdk || !cloudState.auth) {
    return;
  }

  await cloudState.sdk.signOut(cloudState.auth);
}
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

jumpToSyncButton.addEventListener("click", () => {
  syncSetup.scrollIntoView({ behavior: "smooth", block: "start" });
  firebaseConfigInput.focus({ preventScroll: true });
});

saveFirebaseConfigButton.addEventListener("click", async () => {
  try {
    const config = getFirebaseConfigFromTextarea();
    if (!config) {
      updateAuthStatus("Paste a Firebase config before saving it.");
      return;
    }

    saveFirebaseConfig(config);
    await initializeCloudSync();
    updateAuthStatus("Firebase config saved. You can create an account or sign in now.");
  } catch (error) {
    updateAuthStatus(error.message);
  }
});

clearFirebaseConfigButton.addEventListener("click", async () => {
  clearFirebaseConfig();
  if (cloudState.user) {
    try {
      await signOutOfCloudAccount();
    } catch {
      // Ignore sign-out issues when disconnecting config.
    }
  }
  cloudState.ready = false;
  cloudState.app = null;
  cloudState.auth = null;
  cloudState.db = null;
  cloudState.user = null;
  cloudState.sdk = null;
  if (cloudState.unsubscribeAuth) {
    cloudState.unsubscribeAuth();
    cloudState.unsubscribeAuth = null;
  }
  signOutButton.disabled = true;
  updateAuthStatus();
});

createAccountButton.addEventListener("click", async () => {
  try {
    await createCloudAccount();
  } catch (error) {
    updateAuthStatus(error.message);
  }
});

signInButton.addEventListener("click", async () => {
  try {
    await signIntoCloudAccount();
  } catch (error) {
    updateAuthStatus(error.message);
  }
});

signOutButton.addEventListener("click", async () => {
  try {
    await signOutOfCloudAccount();
  } catch (error) {
    updateAuthStatus(error.message);
  }
});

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
renderFirebaseConfig();
updateAuthStatus();
initializeCloudSync();
