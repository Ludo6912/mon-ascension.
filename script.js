const STORAGE_KEY = "monAscensionData";

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.objectives) && saved.records) {
      return saved;
    }
  } catch (error) {
    console.error("Erreur de lecture des données", error);
  }

  return {
    objectives: [],
    records: {},
    target: 30
  };
}

let data = loadData();

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function dateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function shiftDate(key, amount) {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(year, month - 1, day + amount);
  return dateKey(date);
}

function getRecord(key = dateKey()) {
  if (!data.records[key]) {
    data.records[key] = {
      done: {},
      complete: false,
      total: data.objectives.length
    };
  }
  return data.records[key];
}

function updateToday() {
  const record = getRecord();
  record.total = data.objectives.length;

  record.complete =
    data.objectives.length > 0 &&
    data.objectives.every(objective => record.done[objective.id] === true);

  saveData();
}

function isComplete(key) {
  const record = data.records[key];
  return Boolean(record && record.complete);
}

function getStreak() {
  let streak = 0;
  const today = dateKey();

  // La série en cours reste acquise pendant la journée.
  let current = isComplete(today) ? today : shiftDate(today, -1);

  while (isComplete(current)) {
    streak++;
    current = shiftDate(current, -1);
  }

  return streak;
}

function getBestStreak() {
  const dates = Object.keys(data.records).sort();
  let best = 0;
  let current = 0;
  let previous = null;

  dates.forEach(key => {
    if (isComplete(key)) {
      if (previous && shiftDate(previous, 1) === key) {
        current++;
      } else {
        current = 1;
      }
      best = Math.max(best, current);
      previous = key;
    } else {
      current = 0;
      previous = null;
    }
  });

  return best;
}

function formatDate(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long"
  });
}

function renderObjectives() {
  const list = document.getElementById("objectives-list");
  const record = getRecord();

  list.innerHTML = "";

  if (data.objectives.length === 0) {
    list.innerHTML =
      '<p class="empty-state">Tu n’as pas encore d’objectif. Ajoute ton premier défi !</p>';
  }

  data.objectives.forEach(objective => {
    const row = document.createElement("div");
    const isDone = record.done[objective.id] === true;
    row.className = `objective ${isDone ? "done" : ""}`;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "objective-check";
    checkbox.checked = isDone;
    checkbox.setAttribute("aria-label", "Valider " + objective.name);

    checkbox.addEventListener("change", () => {
      const today = getRecord();
      today.done[objective.id] = checkbox.checked;
      updateToday();
      render();
    });

    const name = document.createElement("span");
    name.className = "objective-name";
    name.textContent = objective.name;

    const actions = document.createElement("div");
    actions.className = "objective-actions";

    const edit = document.createElement("button");
    edit.className = "icon-button";
    edit.textContent = "✎";
    edit.setAttribute("aria-label", "Modifier");
    edit.addEventListener("click", () => {
      const newName = prompt("Modifier ton objectif :", objective.name);
      if (newName === null) return;
      if (!newName.trim()) return;

      objective.name = newName.trim();
      saveData();
      render();
    });

    const remove = document.createElement("button");
    remove.className = "icon-button delete";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Supprimer");
    remove.addEventListener("click", () => {
      if (!confirm(`Supprimer « ${objective.name} » ?`)) return;

      data.objectives = data.objectives.filter(item => item.id !== objective.id);
      delete getRecord().done[objective.id];
      updateToday();
      render();
    });

    actions.append(edit, remove);
    row.append(checkbox, name, actions);
    list.appendChild(row);
  });

  const completed = data.objectives.filter(
    objective => record.done[objective.id] === true
  ).length;

  document.getElementById("counter").textContent =
    `${completed} / ${data.objectives.length}`;

  const percentage = data.objectives.length
    ? completed / data.objectives.length * 100
    : 0;

  document.getElementById("daily-progress").style.width = percentage + "%";

  const status = document.getElementById("day-status");

  if (data.objectives.length === 0) {
    status.textContent = "Ajoute un objectif pour commencer ta journée.";
  } else if (record.complete) {
    status.textContent = "🔥 Tous tes objectifs sont validés ! Flamme gagnée !";
  } else {
    status.textContent =
      `${data.objectives.length - completed} objectif(s) restant(s) avant ta flamme.`;
  }
}

function renderStats() {
  const streak = getStreak();
  const best = getBestStreak();
  const completedDates = Object.keys(data.records).filter(isComplete);
  const total = completedDates.length;

  const recordedDates = Object.keys(data.records).sort();
  const validDays = recordedDates.filter(key => {
    const record = data.records[key];
    return record.total > 0;
  });

  const rate = validDays.length
    ? Math.round(total / validDays.length * 100)
    : 0;

  document.getElementById("streak").textContent = streak;
  document.getElementById("best-streak").textContent = best + " jours";
  document.getElementById("best-display").textContent = best;
  document.getElementById("total-days").textContent = total;
  document.getElementById("success-rate").textContent = rate + "%";

  const message = document.getElementById("streak-message");
  if (isComplete(dateKey())) {
    message.textContent = "Journée validée. Ta flamme est gagnée !";
  } else if (streak > 0) {
    message.textContent = "Continue aujourd'hui pour protéger ta série.";
  } else {
    message.textContent = "Ta prochaine flamme commence aujourd'hui.";
  }

  const targetMessage = document.getElementById("target-message");
  if (streak >= data.target) {
    targetMessage.textContent = "🏆 Objectif atteint ! Tu peux viser encore plus haut.";
  } else {
    targetMessage.textContent =
      `${Math.max(0, data.target - streak)} jour(s) avant ton objectif de ${data.target}.`;
  }
}

function renderWeek() {
  const container = document.getElementById("week-chart");
  container.innerHTML = "";

  const today = new Date();
  const monday = new Date(today);
  const day = (today.getDay() + 6) % 7;
  monday.setDate(today.getDate() - day);

  let completed = 0;

  const labels = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

  for (let i = 0; i < 7; i++) {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    const key = dateKey(date);
    const done = isComplete(key);

    if (done) completed++;

    const item = document.createElement("div");
    item.className = "week-day" + (key === dateKey() ? " today" : "");

    const area = document.createElement("div");
    area.className = "bar-area";

    const bar = document.createElement("div");
    bar.className = "bar" + (done ? " complete" : "");
    bar.style.height = done ? "100%" : "5px";
    area.appendChild(bar);

    const label = document.createElement("span");
    label.textContent = labels[i];

    item.append(area, label);
    container.appendChild(item);
  }

  document.getElementById("week-summary").textContent =
    `${completed} journée(s) validée(s) sur cette semaine.`;
}

function renderHistory() {
  const container = document.getElementById("history-list");
  container.innerHTML = "";

  const dates = Object.keys(data.records)
    .filter(key => key <= dateKey())
    .sort()
    .reverse()
    .slice(0, 7);

  if (dates.length === 0) {
    container.innerHTML =
      '<p class="empty-state">Ton historique apparaîtra ici au fil des jours.</p>';
    return;
  }

  dates.forEach(key => {
    const record = data.records[key];
    const item = document.createElement("div");
    item.className = "history-item";

    const date = document.createElement("span");
    date.textContent = formatDate(key);

    const result = document.createElement("span");
    result.className = "result " + (record.complete ? "success" : "failure");
    result.textContent = record.complete
      ? "🔥 Flamme gagnée"
      : "✕ Journée incomplète";

    item.append(date, result);
    container.appendChild(item);
  });
}

function render() {
  updateToday();

  document.getElementById("today").textContent =
    new Date().toLocaleDateString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    });

  document.getElementById("target-input").value = data.target;

  renderObjectives();
  renderStats();
  renderWeek();
  renderHistory();
}

document.getElementById("objective-form").addEventListener("submit", event => {
  event.preventDefault();

  const input = document.getElementById("objective-input");
  const name = input.value.trim();

  if (!name) return;

  data.objectives.push({
    id: String(Date.now()) + Math.random().toString(16).slice(2),
    name
  });

  input.value = "";
  updateToday();
  saveData();
  render();
});

document.getElementById("save-target").addEventListener("click", () => {
  const value = Number(document.getElementById("target-input").value);

  if (!Number.isInteger(value) || value < 1 || value > 99999) {
    alert("Choisis un objectif entre 1 et 99 999 jours.");
    return;
  }

  data.target = value;
  saveData();
  renderStats();
});

render();

// Vérifie le changement de date lorsque l'application revient au premier plan.
let lastDate = dateKey();

function checkNewDay() {
  const currentDate = dateKey();

  if (currentDate !== lastDate) {
    lastDate = currentDate;
    render();
  }
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) checkNewDay();
});

window.addEventListener("focus", checkNewDay);

const notificationButton = document.getElementById("enable-notifications");

if (notificationButton) {
  notificationButton.addEventListener("click", () => {
    window.OneSignalDeferred = window.OneSignalDeferred || [];

    OneSignalDeferred.push(async function (OneSignal) {
      await OneSignal.Slidedown.promptPush();
    });
  });
}
