const API_BASE = "http://localhost:3000/api";

const moodLabels = {
  1: "Very bad",
  2: "Bad",
  3: "Indifferent",
  4: "Good",
  5: "Very good",
};

const riskFromMood = (level) => {
  if (Number(level) <= 2 && Number(level) > 0) return "Moderate";
  return "Low";
};

const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");

const normalizeClient = (client = {}) => ({
  id: client.id || client.userId || client.email,
  name: client.name || client.displayName || client.email || client.id || "Unknown client",
  email: client.email || client.userId || client.id || "No email on file",
  role: "client",
  moodTrend: client.moodTrend || moodLabels[client.latestMoodLevel] || client.latestMoodLabel || "No entries yet",
  lastCheckIn: client.lastCheckIn || client.latestMoodDate || "No check-ins yet",
  adherence: client.adherence || "—",
  riskLevel: client.riskLevel || riskFromMood(client.latestMoodLevel || 0),
  journalPreview: client.journalPreview || client.latestNotes || "No journal notes yet.",
  focusArea: client.focusArea || "General support",
  appointments: client.appointments || "Not scheduled",
  assignedTherapist: client.assignedTherapist || "",
  moodCount: Number(client.moodCount || 0),
  latestMoodLevel: Number(client.latestMoodLevel || 0),
  hasMoodEntries: !!client.hasMoodEntries || Number(client.moodCount || 0) > 0,
});

const isClientLike = (user = {}) => {
  const role = String(user.role || "").toLowerCase();
  if (role === "admin" || role === "therapist") return false;
  return true;
};

const fetchAllClients = async () => {
  const response = await fetch(`${API_BASE}/users`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || "Failed to fetch clients");
  return Array.isArray(data?.users) ? data.users.filter(isClientLike).map(normalizeClient) : [];
};

const saveClient = async (payload) => {
  const response = await fetch(`${API_BASE}/users`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || "Failed to save client");
  return data.user;
};

const updateClient = async (clientId, payload) => {
  const response = await fetch(`${API_BASE}/users/${encodeURIComponent(clientId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || "Failed to update client");
  return data.user;
};

const logContact = async (clientId, requestedBy, requestedByRole) => {
  const response = await fetch(`${API_BASE}/users/${encodeURIComponent(clientId)}/contact-log`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      requestedBy,
      requestedByRole,
      subject: "MindTrack therapist follow-up",
      message: "Hello, this is a follow-up from your therapist in MindTrack.",
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || "Failed to log contact action");
  return data;
};

export const createTherapistView = async (user, options = {}) => {
  const { onNavigate, previewClient } = options;
  const contentContainer = document.getElementById("app-main");
  const therapistName = user?.name || user?.email || "Therapist";
  const therapistKey = (user?.email || user?.sub || "").toLowerCase();

  const main = document.createElement("main");
  main.classList.add("home-main");

  const hero = document.createElement("section");
  hero.classList.add("welcome-section");
  hero.id = "therapist-home-section";
  hero.innerHTML = `
    <h1>Therapist Page</h1>
    <p>Welcome back, ${escapeHtml(therapistName)}. Review client progress, claim assigned clients, and open each client dashboard.</p>
  `;

  const summary = document.createElement("section");
  summary.classList.add("actions-section");
  summary.innerHTML = `<h2>Caseload Snapshot</h2>`;
  const cards = document.createElement("div");
  cards.classList.add("actions-grid");
  summary.appendChild(cards);

  const controlsSection = document.createElement("section");
  controlsSection.classList.add("activity-section");
  controlsSection.innerHTML = `
    <div class="role-toolbar">
      <div>
        <h2>Client Intake and Assignment</h2>
        <p class="admin-intro">Save a new client record to Firebase or claim an existing client from the roster below.</p>
      </div>
      <div class="role-status-message" id="therapist-status"></div>
    </div>
    <form class="role-form" id="therapist-client-form">
      <input class="role-input" name="name" placeholder="Client name" required />
      <input class="role-input" name="email" type="email" placeholder="Client email" required />
      <input class="role-input" name="focusArea" placeholder="Focus area / care plan" />
      <button class="btn-action btn-inline" type="submit">Add client to Firebase</button>
    </form>
  `;

  const caseloadSection = document.createElement("section");
  caseloadSection.classList.add("activity-section");
  caseloadSection.id = "therapist-clients-section";

  const notesSection = document.createElement("section");
  notesSection.classList.add("activity-section");
  notesSection.id = "therapist-notes-section";

  main.append(hero, summary, controlsSection, caseloadSection, notesSection);
  contentContainer.appendChild(main);

  const statusEl = controlsSection.querySelector("#therapist-status");
  const form = controlsSection.querySelector("#therapist-client-form");

  const setStatus = (message, type = "neutral") => {
    statusEl.textContent = message;
    statusEl.className = `role-status-message ${type}`;
  };

  let clients = previewClient ? [normalizeClient(previewClient)] : [];
  if (!previewClient) {
    try {
      clients = await fetchAllClients();
    } catch (error) {
      setStatus(error.message, "error");
    }
  }

  const render = () => {
    const effectiveClients = clients.map(normalizeClient);
    const assignedClients = therapistKey
      ? effectiveClients.filter((client) => (client.assignedTherapist || "").toLowerCase() === therapistKey)
      : [];
    const rosterClients = effectiveClients.filter((client) => (client.assignedTherapist || "").toLowerCase() !== therapistKey);
    const moderateCount = assignedClients.filter((client) => (client.riskLevel || "").toLowerCase() !== "low").length;

    cards.innerHTML = "";
    [
      ["👥", "Assigned Clients", `${assignedClients.length} clients in your caseload`, caseloadSection],
      ["📝", "Tracked Entries", `${assignedClients.reduce((sum, client) => sum + client.moodCount, 0)} mood check-ins stored`, notesSection],
      ["🚩", "Needs Follow-up", `${moderateCount} clients may need attention`, notesSection],
    ].forEach(([icon, title, desc, target]) => {
      const card = document.createElement("div");
      card.classList.add("action-card");
      card.innerHTML = `<div class="action-icon">${icon}</div><h3>${title}</h3><p>${desc}</p>`;
      const button = document.createElement("button");
      button.classList.add("btn-action");
      button.type = "button";
      button.textContent = "Open";
      button.addEventListener("click", () => target.scrollIntoView({ behavior: "smooth" }));
      card.appendChild(button);
      cards.appendChild(card);
    });

    caseloadSection.innerHTML = `
      <div class="role-toolbar">
        <div>
          <h2>My Clients</h2>
          <p class="admin-intro">Clients assigned to ${escapeHtml(therapistName)} appear here.</p>
        </div>
      </div>
    `;

    if (!assignedClients.length) {
      const empty = document.createElement("p");
      empty.className = "no-activity";
      empty.textContent = "No clients are currently assigned to this therapist.";
      caseloadSection.appendChild(empty);
    } else {
      const table = document.createElement("table");
      table.classList.add("role-table");
      table.innerHTML = `
        <thead>
          <tr>
            <th>Client</th>
            <th>Last Check-in</th>
            <th>Mood</th>
            <th>Risk</th>
            <th>Entries</th>
            <th>Actions</th>
          </tr>
        </thead>
      `;
      const tbody = document.createElement("tbody");
      assignedClients.forEach((client) => {
        const row = document.createElement("tr");
        row.innerHTML = `
          <td><strong>${escapeHtml(client.name)}</strong><div class="table-subtext">${escapeHtml(client.email)}</div></td>
          <td>${escapeHtml(client.lastCheckIn)}</td>
          <td>${escapeHtml(client.moodTrend)}</td>
          <td><span class="status-pill ${(client.riskLevel || "low").toLowerCase()}">${escapeHtml(client.riskLevel)}</span></td>
          <td>${escapeHtml(String(client.moodCount))}</td>
          <td class="action-cell"></td>
        `;
        const actionCell = row.querySelector(".action-cell");

        const openBtn = document.createElement("button");
        openBtn.classList.add("btn-action", "btn-inline");
        openBtn.type = "button";
        openBtn.textContent = "Open Charts";
        openBtn.addEventListener("click", () => {
          onNavigate && onNavigate("client-view", {
            user: {
              sub: client.id,
              email: client.email,
              name: client.name,
              picture: user?.picture,
              app_metadata: { role: "client" },
              user_metadata: { previewMode: true, source: "therapist" },
            },
          });
        });

        const emailBtn = document.createElement("button");
        emailBtn.classList.add("btn-action", "btn-inline", "btn-secondary-inline");
        emailBtn.type = "button";
        emailBtn.textContent = "Email";
        emailBtn.addEventListener("click", async () => {
          try {
            const data = await logContact(client.id, therapistKey || therapistName, "therapist");
            if (data?.mailto) window.location.href = data.mailto;
            setStatus(`Contact action logged for ${client.email}.`, "success");
          } catch (error) {
            setStatus(error.message, "error");
          }
        });

        const unassignBtn = document.createElement("button");
        unassignBtn.classList.add("btn-action", "btn-inline", "btn-danger-inline");
        unassignBtn.type = "button";
        unassignBtn.textContent = "Remove";
        unassignBtn.addEventListener("click", async () => {
          try {
            const updated = normalizeClient(await updateClient(client.id, { assignedTherapist: "" }));
            clients = clients.map((item) => (item.id === client.id ? updated : item));
            setStatus(`${client.name} removed from your caseload.`, "success");
            render();
          } catch (error) {
            setStatus(error.message, "error");
          }
        });

        actionCell.append(openBtn, emailBtn, unassignBtn);
        tbody.appendChild(row);
      });
      table.appendChild(tbody);
      caseloadSection.appendChild(table);
    }

    const directorySection = document.createElement("div");
    directorySection.classList.add("directory-panel");
    directorySection.innerHTML = `<h3>Client roster in Firebase</h3><p class="admin-intro">This includes clients who signed in, were created by admin, or already submitted journal data.</p>`;

    if (!rosterClients.length) {
      const empty = document.createElement("p");
      empty.className = "no-activity";
      empty.textContent = "No other clients are currently available in Firebase.";
      directorySection.appendChild(empty);
    } else {
      const table = document.createElement("table");
      table.classList.add("role-table");
      table.innerHTML = `
        <thead>
          <tr>
            <th>Client</th>
            <th>Focus Area</th>
            <th>Current Therapist</th>
            <th>Mood Entries</th>
            <th>Action</th>
          </tr>
        </thead>
      `;
      const tbody = document.createElement("tbody");
      rosterClients.forEach((client) => {
        const row = document.createElement("tr");
        row.innerHTML = `
          <td><strong>${escapeHtml(client.name)}</strong><div class="table-subtext">${escapeHtml(client.email)}</div></td>
          <td>${escapeHtml(client.focusArea || "General support")}</td>
          <td>${escapeHtml(client.assignedTherapist || "Unassigned")}</td>
          <td>${escapeHtml(String(client.moodCount))}</td>
          <td class="action-cell"></td>
        `;
        const actionCell = row.querySelector(".action-cell");
        const assignBtn = document.createElement("button");
        assignBtn.classList.add("btn-action", "btn-inline");
        assignBtn.type = "button";
        assignBtn.textContent = "Add to My Clients";
        assignBtn.addEventListener("click", async () => {
          try {
            const updated = normalizeClient(await updateClient(client.id, { assignedTherapist: therapistKey }));
            clients = clients.map((item) => (item.id === client.id ? updated : item));
            setStatus(`${client.name} assigned successfully.`, "success");
            render();
          } catch (error) {
            setStatus(error.message, "error");
          }
        });
        actionCell.appendChild(assignBtn);
        tbody.appendChild(row);
      });
      table.appendChild(tbody);
      directorySection.appendChild(table);
    }
    caseloadSection.appendChild(directorySection);

    notesSection.innerHTML = `<h2>Clinical Notes Queue</h2>`;
    const notesList = document.createElement("div");
    notesList.classList.add("activity-list");
    if (!assignedClients.length) {
      notesList.innerHTML = `<div class="feed-item">No assigned clients yet. Ask admin to assign clients to you, or claim one from the Firebase roster above.</div>`;
    } else {
      assignedClients.slice(0, 10).forEach((client) => {
        const item = document.createElement("div");
        item.classList.add("feed-item");
        item.innerHTML = `<strong>${escapeHtml(client.name)}</strong> — ${escapeHtml(client.journalPreview || "No journal notes yet.")}`;
        notesList.appendChild(item);
      });
    }
    notesSection.appendChild(notesList);
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    const payload = {
      name: formData.get("name"),
      email: formData.get("email"),
      role: "client",
      focusArea: formData.get("focusArea"),
      assignedTherapist: therapistKey,
    };

    try {
      const saved = normalizeClient(await saveClient(payload));
      const existingIndex = clients.findIndex((client) => client.id === saved.id);
      if (existingIndex >= 0) clients.splice(existingIndex, 1, saved);
      else clients.unshift(saved);
      form.reset();
      setStatus(`Saved ${saved.name} to Firebase and assigned them to your caseload.`, "success");
      render();
    } catch (error) {
      setStatus(error.message, "error");
    }
  });

  render();
};
