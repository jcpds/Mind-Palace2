import "./startupStyles.css";
import "./homePage.css";
import "./moodCalendar.css";
import "./logMood.css";
import "./insightsStyles.css";
import "./fonts.css";
import { createHeader } from "./header.js";
import { createStartupView } from "./landingPage.js";
import { createHomeView } from "./homePage.js";
import { createInsightsView } from "./insightsPage.js";
import { createTherapistView } from "./therapistPage.js";
import { createAdminView } from "./adminPage.js";
import { handleAuthRedirectIfPresent, isAuthenticated, getUserProfile, login, logout, getDeveloperPassthrough, getRequestedRole, persistResolvedRole } from "./auth.js";

let currentUser = null;
let currentTarget = "home";

const getDefaultTargetForRole = (role) => {
  if (role === "admin") return "admin";
  if (role === "therapist") return "therapist";
  return "home";
};

const rerenderHeader = () => {
  const content = document.getElementById("content");
  const existingHeader = document.querySelector(".home-header");
  if (existingHeader) existingHeader.remove();
  if (!currentUser) return;
  const header = createHeader(currentUser, navigateTo, () => logout(), currentTarget);
  content.prepend(header);
};

const showLanding = () => {
  currentUser = null;
  currentTarget = "landing";
  createStartupView({
    defaultDeveloperPassthrough: getDeveloperPassthrough(),
    onLogin: (role, opts) => login(role, opts),
  });
};

const ensureAppShell = () => {
  const content = document.getElementById("content");
  let mainContainer = document.getElementById("app-main");
  if (!mainContainer) {
    content.innerHTML = "";
    rerenderHeader();
    mainContainer = document.createElement("div");
    mainContainer.id = "app-main";
    content.appendChild(mainContainer);
  }
  return mainContainer;
};


const syncSessionUser = async (user) => {
  if (!user) return user;
  const payload = {
    userId: user.sub || user.email,
    email: user.email || '',
    name: user.name || user.nickname || user.email || user.sub || 'User',
    picture: user.picture || '',
    requestedRole: getRequestedRole() || user?.app_metadata?.role || 'client',
  };

  try {
    const response = await fetch('http://localhost:3000/api/session-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || 'Failed to sync signed-in user.');
    }

    const resolvedRole = data?.user?.role || 'client';
    persistResolvedRole(resolvedRole);
    return {
      ...user,
      app_metadata: { ...(user.app_metadata || {}), role: resolvedRole },
      user_metadata: { ...(user.user_metadata || {}), firebaseUserId: data?.user?.userId || payload.userId },
    };
  } catch (error) {
    console.warn('Could not sync signed-in user to Firebase', error);
    return user;
  }
};

const renderRoleHome = async () => {
  currentUser = await getUserProfile();
  if (!currentUser) {
    showLanding();
    return;
  }
  currentUser = await syncSessionUser(currentUser);
  const role = currentUser?.app_metadata?.role || "client";
  await navigateTo(getDefaultTargetForRole(role));
};

const scrollToSection = (sectionId) => {
  setTimeout(() => {
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  }, 100);
};

async function navigateTo(target, context = {}) {
  const authed = await isAuthenticated();
  if (!authed) {
    showLanding();
    return;
  }

  if (!currentUser) currentUser = await getUserProfile();
  if (!currentUser) {
    showLanding();
    return;
  }

  currentUser = await syncSessionUser(currentUser);
  const role = currentUser?.app_metadata?.role || "client";

  const roleHomeTarget = getDefaultTargetForRole(role);
  const aliasTarget = target === "home" && role !== "client" ? roleHomeTarget : target;
  currentTarget = aliasTarget;
  rerenderHeader();
  const mainContainer = ensureAppShell();

  if (role === "client") {
    if (["calendar", "journal", "settings"].includes(aliasTarget)) {
      if (!document.getElementById("home-section")) {
        mainContainer.innerHTML = "";
        createHomeView(currentUser, { onNavigate: navigateTo });
      }
      scrollToSection(`${aliasTarget}-section`);
      return;
    }

    mainContainer.innerHTML = "";
    if (aliasTarget === "insights") {
      createInsightsView(currentUser.sub || currentUser.email);
      return;
    }
    createHomeView(currentUser, { onNavigate: navigateTo });
    return;
  }

  if (role === "therapist") {
    if (["therapist-clients", "therapist-schedule", "therapist-alerts", "therapist-settings"].includes(aliasTarget)) {
      if (!document.getElementById("therapist-home-section")) {
        mainContainer.innerHTML = "";
        createTherapistView(currentUser, { onNavigate: navigateTo });
      }
      const sectionMap = {
        "therapist-clients": "therapist-clients-section",
        "therapist-schedule": "therapist-clients-section",
        "therapist-alerts": "therapist-notes-section",
        "therapist-settings": "therapist-notes-section",
      };
      scrollToSection(sectionMap[aliasTarget]);
      return;
    }

    mainContainer.innerHTML = "";
    if (aliasTarget === "client-view") {
      const previewUser = context.user || currentUser;
      createHomeView(previewUser, { onNavigate: navigateTo });
      return;
    }
    createTherapistView(currentUser, { onNavigate: navigateTo, previewClient: context.user });
    return;
  }

  if (role === "admin") {
    mainContainer.innerHTML = "";
    if (aliasTarget === "client-view") {
      createHomeView(context.user || currentUser, { onNavigate: navigateTo });
      return;
    }
    if (aliasTarget === "therapist-view") {
      createTherapistView(context.user || currentUser, { onNavigate: navigateTo });
      return;
    }
    createAdminView(currentUser, { onNavigate: navigateTo });
    return;
  }

  mainContainer.innerHTML = "";
  createHomeView(currentUser, { onNavigate: navigateTo });
}

const initializeApp = async () => {
  await handleAuthRedirectIfPresent();

  const authed = await isAuthenticated();

  if (authed) {
    await renderRoleHome();
  } else {
    showLanding();
  }
};

initializeApp();
