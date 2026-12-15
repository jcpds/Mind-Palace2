import { createAuth0Client } from "@auth0/auth0-spa-js";
import { buildMockUser } from "./sampleData.js";

const AUTH0_DOMAIN = typeof __AUTH0_DOMAIN__ !== "undefined" ? __AUTH0_DOMAIN__ : "";
const AUTH0_CLIENT_ID = typeof __AUTH0_CLIENT_ID__ !== "undefined" ? __AUTH0_CLIENT_ID__ : "";
const AUTH0_BASE_URL = typeof __AUTH0_BASE_URL__ !== "undefined" ? __AUTH0_BASE_URL__ : window.location.origin;
const CALLBACK_PATH = "/callback";

const LS_ROLE_KEY = "mindtrack_role";
const LS_MOCK_AUTH_KEY = "mindtrack_mock_authed";
const LS_MOCK_USER_KEY = "mindtrack_mock_user";
const LS_DEV_PASSTHROUGH_KEY = "mindtrack_dev_passthrough";
const LS_PENDING_ROLE_KEY = "mindtrack_pending_role";

const joinUrl = (base, path) => {
  const b = (base || "").replace(/\/+$/, "");
  const p = (path || "").startsWith("/") ? path : `/${path}`;
  return `${b}${p}`;
};

let auth0Client = null;

const getStoredRole = () => {
  try {
    return localStorage.getItem(LS_ROLE_KEY) || null;
  } catch {
    return null;
  }
};

const setStoredRole = (role) => {
  try {
    if (!role) localStorage.removeItem(LS_ROLE_KEY);
    else localStorage.setItem(LS_ROLE_KEY, role);
  } catch {
    // ignore
  }
};

export const getUserRole = () => getStoredRole();


const getPendingRole = () => {
  try {
    return localStorage.getItem(LS_PENDING_ROLE_KEY) || null;
  } catch {
    return null;
  }
};

const setPendingRole = (role) => {
  try {
    if (!role) localStorage.removeItem(LS_PENDING_ROLE_KEY);
    else localStorage.setItem(LS_PENDING_ROLE_KEY, role);
  } catch {
    // ignore
  }
};

export const persistResolvedRole = (role) => {
  setStoredRole(role || null);
  setPendingRole(null);
};

export const getRequestedRole = () => getPendingRole();


const setDeveloperPassthrough = (enabled) => {
  try {
    localStorage.setItem(LS_DEV_PASSTHROUGH_KEY, enabled ? "true" : "false");
  } catch {
    // ignore
  }
};

export const getDeveloperPassthrough = () => {
  try {
    return localStorage.getItem(LS_DEV_PASSTHROUGH_KEY) === "true";
  } catch {
    return false;
  }
};

const isMockAuthed = () => {
  try {
    return localStorage.getItem(LS_MOCK_AUTH_KEY) === "true";
  } catch {
    return false;
  }
};

const setMockSession = ({ role }) => {
  const mockUser = buildMockUser(role || "client");

  try {
    localStorage.setItem(LS_MOCK_AUTH_KEY, "true");
    localStorage.setItem(LS_MOCK_USER_KEY, JSON.stringify(mockUser));
    setStoredRole(role || "client");
  } catch {
    // ignore
  }
};

const clearMockSession = () => {
  try {
    localStorage.removeItem(LS_MOCK_AUTH_KEY);
    localStorage.removeItem(LS_MOCK_USER_KEY);
  } catch {
    // ignore
  }
};

export const initAuth = async () => {
  if (auth0Client) return auth0Client;
  if (!AUTH0_DOMAIN || !AUTH0_CLIENT_ID) {
    console.warn("Auth0 not configured (missing domain/client_id). Falling back to logged-out state.");
    return null;
  }

  auth0Client = await createAuth0Client({
    domain: AUTH0_DOMAIN,
    clientId: AUTH0_CLIENT_ID,
    authorizationParams: {
      redirect_uri: joinUrl(AUTH0_BASE_URL, CALLBACK_PATH),
    },
    cacheLocation: "localstorage",
    useRefreshTokens: true,
  });

  return auth0Client;
};

export const handleAuthRedirectIfPresent = async () => {
  const client = await initAuth();
  if (!client) return;

  const query = window.location.search;
  const hasAuthParams = query.includes("code=") && query.includes("state=");
  if (!hasAuthParams) return;

  const result = await client.handleRedirectCallback();
  const roleFromAppState = result?.appState?.role;
  const passthroughFlag = !!result?.appState?.developerPassthrough;
  if (roleFromAppState) setPendingRole(roleFromAppState);
  setDeveloperPassthrough(passthroughFlag);
  window.history.replaceState({}, document.title, "/");
};

export const isAuthenticated = async () => {
  if (isMockAuthed()) return true;
  const client = await initAuth();
  if (!client) return false;
  return client.isAuthenticated();
};

export const getUserProfile = async () => {
  if (isMockAuthed()) {
    try {
      const raw = localStorage.getItem(LS_MOCK_USER_KEY);
      const mock = raw ? JSON.parse(raw) : null;
      if (!mock) return null;
      const role = getStoredRole() || getPendingRole() || "client";
      return { ...mock, app_metadata: { ...(mock.app_metadata || {}), role } };
    } catch {
      return null;
    }
  }

  const client = await initAuth();
  if (!client) return null;
  const user = await client.getUser();
  if (!user) return null;
  const role = getStoredRole() || "client";
  return { ...user, app_metadata: { ...(user.app_metadata || {}), role } };
};

export const login = async (role, options = {}) => {
  const selectedRole = role || "client";
  const developerPassthrough = !!options.developerPassthrough;

  setDeveloperPassthrough(developerPassthrough);
  setPendingRole(selectedRole);

  if (developerPassthrough) {
    setMockSession({ role: selectedRole });
    window.location.assign(joinUrl(AUTH0_BASE_URL, "/"));
    return;
  }

  clearMockSession();

  const client = await initAuth();
  if (!client) return;
  await client.loginWithRedirect({
    ...options,
    appState: {
      ...(options.appState || {}),
      role: selectedRole,
      developerPassthrough,
    },
  });
};

export const logout = async () => {
  const wasMock = isMockAuthed();

  clearMockSession();
  setStoredRole(null);
  setPendingRole(null);
  setDeveloperPassthrough(false);

  if (wasMock) {
    window.location.assign(AUTH0_BASE_URL);
    return;
  }

  const client = await initAuth();
  if (!client) {
    window.location.assign(AUTH0_BASE_URL);
    return;
  }
  await client.logout({
    logoutParams: {
      returnTo: AUTH0_BASE_URL,
    },
  });
};

export const getAccessToken = async () => {
  if (isMockAuthed()) return "mock-developer-token";

  const client = await initAuth();
  if (!client) return null;

  try {
    return await client.getTokenSilently();
  } catch (error) {
    console.error("Error getting access token", error);
    return null;
  }
};
