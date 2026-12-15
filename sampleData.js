export const sampleClients = [
  {
    id: "client-ava",
    name: "Ava Martinez",
    email: "ava.martinez@example.com",
    role: "client",
    moodTrend: "Improving",
    lastCheckIn: "Today, 8:15 AM",
    adherence: "92%",
    riskLevel: "Low",
    journalPreview: "Feeling more centered after journaling and taking a long walk.",
    focusArea: "Stress management",
    appointments: "Tue 2:00 PM",
  },
  {
    id: "client-marcus",
    name: "Marcus Lee",
    email: "marcus.lee@example.com",
    role: "client",
    moodTrend: "Needs attention",
    lastCheckIn: "Yesterday, 9:40 PM",
    adherence: "68%",
    riskLevel: "Moderate",
    journalPreview: "Work felt overwhelming today and I struggled to unplug after hours.",
    focusArea: "Sleep routine",
    appointments: "Thu 11:30 AM",
  },
  {
    id: "client-nina",
    name: "Nina Patel",
    email: "nina.patel@example.com",
    role: "client",
    moodTrend: "Stable",
    lastCheckIn: "Today, 6:52 AM",
    adherence: "87%",
    riskLevel: "Low",
    journalPreview: "Meditation is helping me feel less reactive this week.",
    focusArea: "Anxiety support",
    appointments: "Fri 1:00 PM",
  },
];

export const sampleTherapists = [
  {
    id: "therapist-priya",
    name: "Priya Shah, LCSW",
    email: "priya.shah@example.com",
    role: "therapist",
    caseload: 18,
    nextSession: "Today, 3:30 PM",
    completionRate: "84%",
    specialty: "Trauma-informed care",
  },
  {
    id: "therapist-daniel",
    name: "Daniel Brooks, LMHC",
    email: "daniel.brooks@example.com",
    role: "therapist",
    caseload: 12,
    nextSession: "Tomorrow, 10:00 AM",
    completionRate: "91%",
    specialty: "Mood disorders",
  },
];

export const siteStats = {
  totalUsers: 142,
  activeClients: 96,
  activeTherapists: 14,
  adminUsers: 4,
  weeklyCheckIns: 512,
  avgMoodScore: "7.4 / 10",
  uptime: "99.98%",
  openFlags: 3,
};

export const buildMockUser = (role, overrides = {}) => {
  const baseProfiles = {
    client: {
      sub: "dev|mock-client",
      name: "John Smith",
      email: "john.smith@example.com",
      picture: "https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp&f=y",
      app_metadata: { role: "client" },
      user_metadata: {
        timezone: "America/New_York",
        assignedTherapist: "Priya Shah, LCSW",
        carePlan: "Weekly journaling and evening mindfulness check-ins",
      },
    },
    therapist: {
      sub: "dev|mock-therapist",
      name: "Taylor Morgan, LMHC",
      email: "taylor.morgan@example.com",
      picture: "https://www.gravatar.com/avatar/11111111111111111111111111111111?d=mp&f=y",
      app_metadata: { role: "therapist" },
      user_metadata: {
        timezone: "America/New_York",
        specialty: "Cognitive behavioral therapy",
        caseloadSize: 14,
      },
    },
    admin: {
      sub: "dev|mock-admin",
      name: "Jordan Ellis",
      email: "jordan.ellis@example.com",
      picture: "https://www.gravatar.com/avatar/22222222222222222222222222222222?d=mp&f=y",
      app_metadata: { role: "admin" },
      user_metadata: {
        timezone: "America/New_York",
        adminScope: "User management and analytics",
      },
    },
  };

  const selected = baseProfiles[role] || baseProfiles.client;
  return {
    ...selected,
    ...overrides,
    app_metadata: { ...(selected.app_metadata || {}), ...(overrides.app_metadata || {}), role },
    user_metadata: { ...(selected.user_metadata || {}), ...(overrides.user_metadata || {}) },
  };
};
