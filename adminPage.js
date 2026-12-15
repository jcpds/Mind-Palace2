import { buildMockUser } from "./sampleData.js";

const API_BASE = "http://localhost:3000/api";

const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");

const normalizeUser = (person = {}) => ({
  id: person.id || person.userId || person.email,
  name: person.name || person.displayName || person.email || person.id || "Unknown user",
  email: person.email || person.userId || person.id || "No email on file",
  role: (person.role || "client").toLowerCase(),
  assignedTherapist: person.assignedTherapist || "",
  focusArea: person.focusArea || "",
  specialty: person.specialty || "",
  latestMoodDate: person.latestMoodDate || "No check-ins yet",
  latestNotes: person.latestNotes || "",
  moodCount: Number(person.moodCount || 0),
  hasMoodEntries: !!person.hasMoodEntries || Number(person.moodCount || 0) > 0,
});

const isTherapistLike = (user = {}) => String(user.role || "").toLowerCase() === "therapist";
const isAdminLike = (user = {}) => String(user.role || "").toLowerCase() === "admin";
const isClientLike = (user = {}) => !isTherapistLike(user) && !isAdminLike(user);

const fetchUsers = async () => {
  const response = await fetch(`${API_BASE}/users`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || "Failed to fetch users");
  return Array.isArray(data?.users) ? data.users.map(normalizeUser) : [];
};

const saveUser = async (payload) => {
  const response = await fetch(`${API_BASE}/users`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || "Failed to save user");
  return normalizeUser(data.user || payload);
};

const updateUser = async (userId, payload) => {
  const response = await fetch(`${API_BASE}/users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || "Failed to update user");
  return normalizeUser(data.user || payload);
};

const deleteUser = async (userId) => {
  const response = await fetch(`${API_BASE}/users/${encodeURIComponent(userId)}`, { method: "DELETE" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || "Failed to remove user");
  return data;
};

const queuePasswordReset = async (userId, requestedBy) => {
  const response = await fetch(`${API_BASE}/users/${encodeURIComponent(userId)}/password-reset-request`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ requestedBy, requestedByRole: "admin" }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || "Failed to queue reset request");
  return data;
};

const logContact = async (userId, requestedBy) => {
  const response = await fetch(`${API_BASE}/users/${encodeURIComponent(userId)}/contact-log`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      requestedBy,
      requestedByRole: "admin",
      subject: "MindTrack account support",
      message: "Hello, this is a MindTrack admin follow-up regarding your account.",
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || "Failed to log email action");
  return data;
};

export const createAdminView = async (user, options = {}) => {
  const { onNavigate } = options;
  const contentContainer = document.getElementById("app-main");
  const adminName = user?.name || user?.email || "Admin";
  const adminKey = user?.email || user?.sub || adminName;

  const main = document.createElement("main");
  main.classList.add("home-main");

  const hero = document.createElement("section");
  hero.classList.add("welcome-section");
  hero.id = "admin-home-section";
  hero.innerHTML = `
    <h1>Admin Site</h1>
    <p>Welcome, ${escapeHtml(adminName)}. Manage therapists, assign clients, and review Firebase-backed account data.</p>
  `;

  const metrics = document.createElement("section");
  metrics.classList.add("actions-section");
  metrics.innerHTML = `<h2>Platform Snapshot</h2>`;
  const metricsGrid = document.createElement("div");
  metricsGrid.classList.add("actions-grid");
  metrics.appendChild(metricsGrid);

  const controls = document.createElement("section");
  controls.classList.add("activity-section");
  controls.id = "admin-users-section";
  controls.innerHTML = `
    <div class="role-toolbar">
      <div>
        <h2>User Control Center</h2>
        <p class="admin-intro">Create, edit, assign, and re-role any Firebase user record, including admins.</p>
      </div>
      <div class="role-status-message" id="admin-status"></div>
    </div>
    <form class="role-form role-form-admin" id="admin-user-form">
      <input class="role-input" name="name" placeholder="Full name" required />
      <input class="role-input" name="email" type="email" placeholder="Email" required />
      <select class="role-input" name="role">
        <option value="client">Client</option>
        <option value="therapist">Therapist</option>
        <option value="admin">Admin</option>
      </select>
      <input class="role-input" name="focusArea" placeholder="Focus area / therapist specialty" />
      <button class="btn-action btn-inline" type="submit">Add user to Firebase</button>
    </form>
    <div class="role-filter-row">
      <button class="btn-action btn-inline filter-btn active" data-filter="all" type="button">All</button>
      <button class="btn-action btn-inline filter-btn" data-filter="client" type="button">Clients</button>
      <button class="btn-action btn-inline filter-btn" data-filter="therapist" type="button">Therapists</button>
      <button class="btn-action btn-inline filter-btn" data-filter="admin" type="button">Admins</button>
    </div>
  `;

  const management = document.createElement("section");
  management.classList.add("activity-section");
  management.id = "admin-site-section";
  management.innerHTML = `
    <h2>Administration Tasks</h2>
    <div class="activity-list">
      <div class="feed-item"><strong>Roster assignment</strong> — assign any client record with Firebase activity to a therapist.</div>
      <div class="feed-item"><strong>Support actions</strong> — queue password reset follow-up requests and log outgoing account emails.</div>
      <div class="feed-item"><strong>Preview tools</strong> — inspect the client or therapist experience without leaving the admin surface.</div>
    </div>
    <div class="admin-actions-row">
      <button class="btn-action btn-inline" id="admin-open-client">Preview client page</button>
      <button class="btn-action btn-inline" id="admin-open-therapist">Preview therapist page</button>
    </div>
  `;

  management.querySelector("#admin-open-client").addEventListener("click", () => {
    const previewUser = buildMockUser("client");
    onNavigate && onNavigate("client-view", { user: previewUser });
  });
  management.querySelector("#admin-open-therapist").addEventListener("click", () => {
    const previewUser = buildMockUser("therapist");
    onNavigate && onNavigate("therapist-view", { user: previewUser });
  });

  const tableSection = document.createElement("section");
  tableSection.classList.add("activity-section");
  tableSection.id = "admin-user-table-section";

  main.append(hero, metrics, controls, tableSection, management);
  contentContainer.appendChild(main);

  const statusEl = controls.querySelector("#admin-status");
  const form = controls.querySelector("#admin-user-form");
  const filterButtons = [...controls.querySelectorAll(".filter-btn")];
  let currentFilter = "all";
  let users = [];

  const setStatus = (message, type = "neutral") => {
    statusEl.textContent = message;
    statusEl.className = `role-status-message ${type}`;
  };

  try {
    users = await fetchUsers();
  } catch (error) {
    setStatus(error.message, "error");
  }

  const renderMetrics = () => {
    const therapists = users.filter(isTherapistLike);
    const admins = users.filter(isAdminLike);
    const clients = users.filter(isClientLike);
    const clientAssignments = clients.filter((u) => u.assignedTherapist).length;
    const moodEntries = clients.reduce((sum, item) => sum + item.moodCount, 0);

    metricsGrid.innerHTML = "";
    [
      ["👤", "Total Users", `${users.length} Firebase user records`],
      ["🛡️", "Admins", `${admins.length} admin accounts`],
      ["🩺", "Active Therapists", `${therapists.length} therapist accounts`],
      ["🧑‍🤝‍🧑", "Assigned Clients", `${clientAssignments} clients linked to therapists`],
      ["📈", "Mood Entries", `${moodEntries} stored mood entries`],
    ].forEach(([icon, title, text]) => {
      const card = document.createElement("div");
      card.classList.add("action-card");
      card.innerHTML = `<div class="action-icon">${icon}</div><h3>${title}</h3><p>${text}</p>`;
      metricsGrid.appendChild(card);
    });
  };

  const therapistOptions = () => users.filter(isTherapistLike);

  const renderTable = () => {
    renderMetrics();
    const visibleUsers = currentFilter === "all" ? users : users.filter((person) => person.role === currentFilter);
    const filterLabelMap = { all: "All User Records", client: "Clients", therapist: "Therapists", admin: "Admins" };
    tableSection.innerHTML = `<h2>${filterLabelMap[currentFilter] || "All User Records"}</h2>`;

    if (!visibleUsers.length) {
      const empty = document.createElement("p");
      empty.className = "no-activity";
      empty.textContent = "No matching users found in Firebase.";
      tableSection.appendChild(empty);
      return;
    }

    const userTable = document.createElement("table");
    userTable.classList.add("role-table");
    userTable.innerHTML = `
      <thead>
        <tr>
          <th>Name</th>
          <th>Role</th>
          <th>Assignment / Detail</th>
          <th>Latest Activity</th>
          <th>Actions</th>
        </tr>
      </thead>
    `;

    const tbody = document.createElement("tbody");
    visibleUsers.forEach((person) => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td><strong>${escapeHtml(person.name)}</strong><div class="table-subtext">${escapeHtml(person.email)}</div></td>
        <td><span class="status-pill neutral">${escapeHtml(person.role)}</span></td>
        <td class="assignment-cell"></td>
        <td>${escapeHtml(person.latestMoodDate || "No check-ins yet")}<div class="table-subtext">${escapeHtml(person.moodCount ? `${person.moodCount} mood entries` : "No journal data yet")}</div></td>
        <td class="action-cell"></td>
      `;

      const assignmentCell = row.querySelector(".assignment-cell");
      if (person.role === "client") {
        const wrap = document.createElement("div");
        wrap.style.display = "flex";
        wrap.style.flexDirection = "column";
        wrap.style.gap = ".45rem";

        const top = document.createElement("div");
        top.innerHTML = `<div>${escapeHtml(person.assignedTherapist || "Unassigned")}</div><div class="table-subtext">${escapeHtml(person.focusArea || (person.hasMoodEntries ? "Has Firebase entries" : "No focus area"))}</div>`;
        wrap.appendChild(top);

        const therapists = therapistOptions();
        const select = document.createElement("select");
        select.className = "role-input";
        const defaultOpt = document.createElement("option");
        defaultOpt.value = "";
        defaultOpt.textContent = "Unassigned";
        select.appendChild(defaultOpt);
        therapists.forEach((therapist) => {
          const opt = document.createElement("option");
          opt.value = therapist.email;
          opt.textContent = `${therapist.name} (${therapist.email})`;
          if ((person.assignedTherapist || "").toLowerCase() === (therapist.email || "").toLowerCase()) opt.selected = true;
          select.appendChild(opt);
        });
        select.addEventListener("change", async () => {
          try {
            const updated = await updateUser(person.id, { assignedTherapist: select.value });
            users = users.map((item) => (item.id === person.id ? updated : item));
            setStatus(`${person.name} ${select.value ? "assigned to therapist" : "unassigned"}.`, "success");
            renderTable();
          } catch (error) {
            setStatus(error.message, "error");
          }
        });
        wrap.appendChild(select);
        assignmentCell.appendChild(wrap);
      } else if (person.role === "therapist") {
        assignmentCell.innerHTML = `${escapeHtml(person.specialty || "No specialty listed")}<div class="table-subtext">${escapeHtml(`${users.filter((u) => u.role === "client" && (u.assignedTherapist || "").toLowerCase() === (person.email || "").toLowerCase()).length} assigned clients`)}</div>`;
      } else {
        assignmentCell.innerHTML = `${escapeHtml(person.specialty || "Platform administration")}<div class="table-subtext">Full access role</div>`;
      }

      const actionCell = row.querySelector(".action-cell");

      const previewBtn = document.createElement("button");
      previewBtn.classList.add("btn-action", "btn-inline");
      previewBtn.type = "button";
      previewBtn.textContent = "Preview";
      previewBtn.addEventListener("click", () => {
        const previewUser = buildMockUser(person.role === "therapist" ? "therapist" : "client", {
          sub: person.id,
          name: person.name,
          email: person.email,
          user_metadata: { previewMode: true, source: "admin" },
        });
        onNavigate && onNavigate(person.role === "therapist" ? "therapist-view" : "client-view", { user: previewUser });
      });

      const roleSelectWrap = document.createElement("div");
      roleSelectWrap.style.display = "inline-flex";
      roleSelectWrap.style.gap = ".45rem";
      roleSelectWrap.style.alignItems = "center";

      const roleSelect = document.createElement("select");
      roleSelect.className = "role-input";
      ["client", "therapist", "admin"].forEach((roleOption) => {
        const opt = document.createElement("option");
        opt.value = roleOption;
        opt.textContent = roleOption.charAt(0).toUpperCase() + roleOption.slice(1);
        if (person.role === roleOption) opt.selected = true;
        roleSelect.appendChild(opt);
      });

      const roleBtn = document.createElement("button");
      roleBtn.classList.add("btn-action", "btn-inline", "btn-secondary-inline");
      roleBtn.type = "button";
      roleBtn.textContent = "Update Role";
      roleBtn.addEventListener("click", async () => {
        try {
          const nextRole = roleSelect.value;
          const updated = await updateUser(person.id, {
            role: nextRole,
            assignedTherapist: nextRole === "client" ? (person.assignedTherapist || "") : "",
            specialty: nextRole === "therapist" ? (person.specialty || person.focusArea || "") : "",
            focusArea: nextRole === "client" ? (person.focusArea || person.specialty || "") : "",
          });
          users = users.map((item) => (item.id === person.id ? updated : item));
          setStatus(`${person.name} is now a ${nextRole}.`, "success");
          renderTable();
        } catch (error) {
          setStatus(error.message, "error");
        }
      });
      roleSelectWrap.append(roleSelect, roleBtn);

      const resetBtn = document.createElement("button");
      resetBtn.classList.add("btn-action", "btn-inline", "btn-secondary-inline");
      resetBtn.type = "button";
      resetBtn.textContent = "Queue Reset";
      resetBtn.addEventListener("click", async () => {
        try {
          const data = await queuePasswordReset(person.id, adminKey);
          setStatus(data.message || `Password reset queued for ${person.email}.`, "success");
        } catch (error) {
          setStatus(error.message, "error");
        }
      });

      const emailBtn = document.createElement("button");
      emailBtn.classList.add("btn-action", "btn-inline", "btn-secondary-inline");
      emailBtn.type = "button";
      emailBtn.textContent = "Email";
      emailBtn.addEventListener("click", async () => {
        try {
          const data = await logContact(person.id, adminKey);
          if (data?.mailto) window.location.href = data.mailto;
          setStatus(`Email action logged for ${person.email}.`, "success");
        } catch (error) {
          setStatus(error.message, "error");
        }
      });

      const removeBtn = document.createElement("button");
      removeBtn.classList.add("btn-action", "btn-inline", "btn-danger-inline");
      removeBtn.type = "button";
      removeBtn.textContent = "Delete";
      removeBtn.addEventListener("click", async () => {
        try {
          await deleteUser(person.id);
          users = users.filter((item) => item.id !== person.id);
          setStatus(`${person.name} removed from Firebase.`, "success");
          renderTable();
        } catch (error) {
          setStatus(error.message, "error");
        }
      });

      actionCell.append(previewBtn, roleSelectWrap, resetBtn, emailBtn, removeBtn);
      tbody.appendChild(row);
    });

    userTable.appendChild(tbody);
    tableSection.appendChild(userTable);
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    const role = formData.get("role");
    const focusArea = formData.get("focusArea");
    try {
      const saved = await saveUser({
        name: formData.get("name"),
        email: formData.get("email"),
        role,
        focusArea: role === "client" ? focusArea : "",
        specialty: role !== "client" ? focusArea : "",
      });
      const existingIndex = users.findIndex((item) => item.id === saved.id);
      if (existingIndex >= 0) users.splice(existingIndex, 1, saved);
      else users.unshift(saved);
      form.reset();
      setStatus(`${saved.name} added to Firebase as a ${saved.role}.`, "success");
      renderTable();
    } catch (error) {
      setStatus(error.message, "error");
    }
  });

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      currentFilter = button.dataset.filter;
      filterButtons.forEach((btn) => btn.classList.toggle("active", btn === button));
      renderTable();
    });
  });

  renderTable();
};
