import logoImage from "./assets/logo.png";

const tabSets = {
  client: [
    { id: "home", label: "Home" },
    { id: "calendar", label: "Calendar" },
    { id: "journal", label: "Journal" },
    { id: "insights", label: "Insights" },
    { id: "settings", label: "Settings" },
  ],
  therapist: [
    { id: "therapist", label: "Home" },
    { id: "therapist-clients", label: "Clients" },
    { id: "therapist-schedule", label: "Calendar" },
    { id: "therapist-alerts", label: "Insights" },
    { id: "therapist-settings", label: "Settings" },
  ],
  admin: [
    { id: "admin", label: "Admin Home" },
    { id: "admin-users", label: "User Control" },
    { id: "admin-site", label: "Site Health" },
  ],
};

export const createHeader = (user, onNavigate, onLogout, activeTarget = "home") => {
  const role = user?.app_metadata?.role || "client";
  const tabs = tabSets[role] || tabSets.client;

  const header = document.createElement("header");
  header.classList.add("home-header");

  const logoContainer = document.createElement("div");
  logoContainer.classList.add("logo-container");
  const logoIcon = document.createElement("img");
  logoIcon.classList.add("logo-icon");
  logoIcon.src = logoImage;
  logoIcon.alt = "MindTrack";
  const logoText = document.createElement("span");
  logoText.classList.add("logo-text");
  logoText.textContent = "MindTrack";

  logoContainer.addEventListener("click", () => {
    if (onNavigate) onNavigate(role === "admin" ? "admin" : role === "therapist" ? "therapist" : "home");
  });

  logoContainer.appendChild(logoIcon);
  logoContainer.appendChild(logoText);

  const headerTabs = document.createElement("nav");
  headerTabs.classList.add("header-tabs");

  tabs.forEach((tab) => {
    const tabButton = document.createElement("button");
    tabButton.type = "button";
    tabButton.classList.add("header-tab");
    if (activeTarget === tab.id) tabButton.classList.add("active");
    tabButton.textContent = tab.label;
    tabButton.dataset.target = tab.id;

    tabButton.addEventListener("click", () => {
      if (onNavigate) onNavigate(tab.id);
    });
    headerTabs.appendChild(tabButton);
  });

  const userNav = document.createElement("nav");
  userNav.classList.add("user-nav");

  if (user?.picture) {
    const avatar = document.createElement("img");
    avatar.classList.add("user-avatar");
    avatar.src = user.picture;
    avatar.alt = "User avatar";
    userNav.appendChild(avatar);
  }

  const profileBlock = document.createElement("div");
  profileBlock.classList.add("user-profile-block");

  const userGreeting = document.createElement("span");
  userGreeting.classList.add("user-greeting");
  const name = user?.nickname || user?.name || user?.email || "User";
  userGreeting.textContent = `Welcome, ${name}`;

  const roleLabel = document.createElement("span");
  roleLabel.classList.add("user-role-label");
  roleLabel.textContent = role.charAt(0).toUpperCase() + role.slice(1);

  profileBlock.appendChild(userGreeting);
  profileBlock.appendChild(roleLabel);

  const logoutBtn = document.createElement("button");
  logoutBtn.classList.add("btn-logout");
  logoutBtn.textContent = "Logout";
  logoutBtn.addEventListener("click", () => {
    if (onLogout) onLogout();
  });

  userNav.appendChild(profileBlock);
  userNav.appendChild(logoutBtn);

  header.appendChild(logoContainer);
  header.appendChild(headerTabs);
  header.appendChild(userNav);

  return header;
};
