const STORAGE_KEY = "aeromaint-planner-v1";
const teams = ["Line Maintenance", "Avionics", "Structures", "Engine", "Cabin"];
const teamCapacity = { "Line Maintenance": 80, Avionics: 64, Structures: 48, Engine: 56, Cabin: 40 };

const today = new Date();
today.setHours(0, 0, 0, 0);
let weekStart = startOfWeek(today);
let tasks = loadTasks();

const $ = (id) => document.getElementById(id);

function startOfWeek(date) {
  const result = new Date(date);
  const day = result.getDay();
  result.setDate(result.getDate() - (day === 0 ? 6 : day - 1));
  return result;
}

function toISO(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function loadTasks() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) return JSON.parse(saved);
  return [
    { id: crypto.randomUUID(), aircraft: "G-AERO", title: "A Check", team: "Line Maintenance", hours: 32, start: toISO(addDays(startOfWeek(today), 0)), status: "In progress", lead: "M. Taylor" },
    { id: crypto.randomUUID(), aircraft: "G-LNKR", title: "Avionics inspection", team: "Avionics", hours: 18, start: toISO(addDays(startOfWeek(today), 1)), status: "Scheduled", lead: "S. Patel" },
    { id: crypto.randomUUID(), aircraft: "G-WING", title: "Wing repair", team: "Structures", hours: 26, start: toISO(addDays(startOfWeek(today), 2)), status: "At risk", lead: "A. Morgan" },
    { id: crypto.randomUUID(), aircraft: "G-JET1", title: "Engine bore-scope", team: "Engine", hours: 12, start: toISO(addDays(startOfWeek(today), 3)), status: "Scheduled", lead: "J. Silva" },
    { id: crypto.randomUUID(), aircraft: "G-CAB1", title: "Cabin IFE check", team: "Cabin", hours: 8, start: toISO(addDays(startOfWeek(today), 4)), status: "Completed", lead: "R. Chen" }
  ];
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function formatDate(dateString) {
  return new Intl.DateTimeFormat("en", { day: "2-digit", month: "short" }).format(new Date(`${dateString}T00:00:00`));
}

function statusClass(status) {
  return status.toLowerCase().replace(" ", "-");
}

function render() {
  renderSummary();
  renderSchedule();
  renderCapacity();
  renderTable();
}

function renderSummary() {
  const planned = tasks.filter(task => task.status !== "Completed").reduce((sum, task) => sum + Number(task.hours), 0);
  const completed = tasks.filter(task => task.status === "Completed").length;
  const atRisk = tasks.filter(task => task.status === "At risk").length;
  const totalCapacity = Object.values(teamCapacity).reduce((sum, value) => sum + value, 0);
  const utilization = totalCapacity ? Math.round(planned / totalCapacity * 100) : 0;
  const readiness = tasks.length ? Math.round((tasks.length - atRisk) / tasks.length * 100) : 100;
  $("plannedHours").textContent = `${planned} h`;
  $("plannedSubtext").textContent = `Across ${tasks.length} work packages`;
  $("utilization").textContent = `${Math.min(utilization, 999)}%`;
  $("utilizationSubtext").textContent = `${planned} of ${totalCapacity} available hours`;
  $("readiness").textContent = `${readiness}%`;
  $("riskCount").textContent = atRisk;
}

function renderSchedule() {
  const end = addDays(weekStart, 6);
  $("weekTitle").textContent = `${formatDate(toISO(weekStart))} – ${formatDate(toISO(end))}`;
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const aircraft = [...new Set(tasks.map(task => task.aircraft))].slice(0, 4);
  let html = '<div class="schedule-head"><div>Aircraft</div>';
  days.forEach(day => {
    const isToday = toISO(day) === toISO(today);
    html += `<div class="${isToday ? "today" : ""}">${new Intl.DateTimeFormat("en", { weekday: "short" }).format(day)}<br>${day.getDate()}</div>`;
  });
  html += "</div>";

  aircraft.forEach(registration => {
    const aircraftTasks = tasks.filter(task => task.aircraft === registration);
    html += '<div class="schedule-row">';
    html += `<div class="aircraft-cell"><strong>${registration}</strong><small>${aircraftTasks.length} package${aircraftTasks.length === 1 ? "" : "s"}</small></div>`;
    days.forEach(day => {
      const iso = toISO(day);
      const isToday = iso === toISO(today);
      const task = aircraftTasks.find(item => item.start === iso);
      html += `<div class="day-cell ${isToday ? "today" : ""}">`;
      if (task) {
        const taskClass = task.status === "At risk" ? "at-risk" : task.status === "Completed" ? "completed" : task.status === "In progress" ? "progress" : "";
        html += `<div class="task-bar ${taskClass}" title="${task.title}">${task.title}</div>`;
      }
      html += "</div>";
    });
    html += "</div>";
  });
  if (!aircraft.length) html += '<div class="schedule-row"><div class="aircraft-cell"><small>No work packages</small></div></div>';
  $("schedule").innerHTML = html;
}

function renderCapacity() {
  const usedByTeam = Object.fromEntries(teams.map(team => [team, 0]));
  tasks.filter(task => task.status !== "Completed").forEach(task => { usedByTeam[task.team] = (usedByTeam[task.team] || 0) + Number(task.hours); });
  $("capacityList").innerHTML = teams.map(team => {
    const used = usedByTeam[team] || 0;
    const capacity = teamCapacity[team];
    const percent = Math.round(used / capacity * 100);
    const fillClass = percent >= 90 ? "high" : percent === 0 ? "complete" : "";
    return `<div class="capacity-item"><div class="capacity-meta"><strong>${team}</strong><span>${used} / ${capacity} h</span></div><div class="capacity-track"><div class="capacity-fill ${fillClass}" style="width:${Math.min(percent, 100)}%"></div></div></div>`;
  }).join("");
}

function renderTable() {
  const query = $("searchInput").value.trim().toLowerCase();
  const status = $("statusFilter").value;
  const filtered = tasks.filter(task => {
    const matchesQuery = !query || `${task.aircraft} ${task.title} ${task.lead}`.toLowerCase().includes(query);
    const matchesStatus = status === "all" || task.status === status;
    return matchesQuery && matchesStatus;
  }).sort((a, b) => a.start.localeCompare(b.start));

  $("taskTable").innerHTML = filtered.map(task => `
    <tr>
      <td><div class="package-name"><strong>${escapeHtml(task.aircraft)} · ${escapeHtml(task.title)}</strong><span>${escapeHtml(task.lead || "Unassigned")}</span></div></td>
      <td>${escapeHtml(task.team)}</td>
      <td>${task.hours} h</td>
      <td>${formatDate(task.start)}</td>
      <td><span class="status ${statusClass(task.status)}">${escapeHtml(task.status)}</span></td>
      <td class="row-actions"><button title="Edit" data-edit="${task.id}">✎</button><button title="Delete" data-delete="${task.id}">⌫</button></td>
    </tr>`).join("");
  if (!filtered.length) $("taskTable").innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--muted)">No work packages match these filters</td></tr>';
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

function openDialog(task = null) {
  $("taskForm").reset();
  $("taskId").value = task?.id || "";
  $("dialogTitle").textContent = task ? "Edit work package" : "Add work package";
  $("aircraftInput").value = task?.aircraft || "";
  $("titleInput").value = task?.title || "";
  $("teamInput").value = task?.team || teams[0];
  $("hoursInput").value = task?.hours || 8;
  $("startInput").value = task?.start || toISO(today);
  $("statusInput").value = task?.status || "Scheduled";
  $("leadInput").value = task?.lead || "";
  $("taskDialog").showModal();
  $("aircraftInput").focus();
}

$("addTaskButton").addEventListener("click", () => openDialog());
$("closeDialog").addEventListener("click", () => $("taskDialog").close());
$("cancelDialog").addEventListener("click", () => $("taskDialog").close());
$("taskForm").addEventListener("submit", event => {
  event.preventDefault();
  const id = $("taskId").value;
  const task = {
    id: id || crypto.randomUUID(),
    aircraft: $("aircraftInput").value.trim().toUpperCase(),
    title: $("titleInput").value.trim(),
    team: $("teamInput").value,
    hours: Number($("hoursInput").value),
    start: $("startInput").value,
    status: $("statusInput").value,
    lead: $("leadInput").value.trim()
  };
  if (id) tasks = tasks.map(item => item.id === id ? task : item);
  else tasks.push(task);
  saveTasks();
  $("taskDialog").close();
  render();
});

$("taskTable").addEventListener("click", event => {
  const editButton = event.target.closest("[data-edit]");
  const deleteButton = event.target.closest("[data-delete]");
  if (editButton) openDialog(tasks.find(task => task.id === editButton.dataset.edit));
  if (deleteButton) {
    const task = tasks.find(item => item.id === deleteButton.dataset.delete);
    if (task && confirm(`Delete ${task.aircraft} · ${task.title}?`)) {
      tasks = tasks.filter(item => item.id !== task.id);
      saveTasks();
      render();
    }
  }
});

$("searchInput").addEventListener("input", renderTable);
$("statusFilter").addEventListener("change", renderTable);
$("previousWeek").addEventListener("click", () => { weekStart = addDays(weekStart, -7); renderSchedule(); });
$("nextWeek").addEventListener("click", () => { weekStart = addDays(weekStart, 7); renderSchedule(); });
$("todayButton").addEventListener("click", () => { weekStart = startOfWeek(today); renderSchedule(); });
$("themeButton").addEventListener("click", () => {
  document.body.classList.toggle("dark");
  $("themeButton").textContent = document.body.classList.contains("dark") ? "☀" : "☾";
});

document.querySelectorAll(".nav-item").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
  button.classList.add("active");
  if (button.dataset.view === "dashboard") document.querySelector(".summary-grid").scrollIntoView({ behavior: "smooth" });
  if (button.dataset.view === "work") document.querySelector(".work-panel").scrollIntoView({ behavior: "smooth" });
  if (button.dataset.view === "resources") document.querySelector(".capacity-panel").scrollIntoView({ behavior: "smooth" });
  if (button.dataset.view === "reports") window.print();
}));

render();
