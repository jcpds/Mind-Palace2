import { createMoodCalendar } from "./moodCalendar.js";
import { createLogMoodModal } from "./logMood.js";
import { getAccessToken } from "./auth.js";

// Helper to translate numbers back to emojis for the Journal
const MOOD_EMOJIS = { 1: '😢', 2: '😟', 3: '😐', 4: '🙂', 5: '😊' };

const createJournalSection = (userId) => {
    const sec = document.createElement("section");
    sec.classList.add("activity-section");
    sec.id = "journal-section";
    
    // Draw the initial "Loading" shell instantly
    sec.innerHTML = `<h2>Journal</h2><p class="no-activity">Retrieving your reflections from the Vault... 🧠</p>`;

    //Fetch the data in the background
    const fetchAndRenderJournal = async () => {
        try {
            const token = await getAccessToken(); // 1
            
            
            const response = await fetch(`http://localhost:3000/api/moods/${userId}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            if (!response.ok) throw new Error("Brain disconnected");
            
            const data = await response.json();

            // Filter out days with no notes, and sort from newest to oldest
            const entries = Object.keys(data)
                .map(date => ({ date, ...data[date] }))
                .filter(entry => entry.notes && entry.notes.trim() !== "")
                .sort((a, b) => new Date(b.date) - new Date(a.date));

            // If they haven't written anything yet
            if (entries.length === 0) {
                sec.innerHTML = `<h2>Journal</h2><p class="no-activity">No journal entries yet. Log a mood with notes to see them here!</p>`;
                return;
            }

            // Draw the actual Journal Feed
            sec.innerHTML = `<h2>Journal</h2>`;
            const list = document.createElement("div");
            list.style.display = "flex";
            list.style.flexDirection = "column";
            list.style.gap = "1rem";
            list.style.marginTop = "1rem";

            entries.forEach(entry => {
                // Reusing your action-card CSS class for clean styling
                const card = document.createElement("div");
                card.classList.add("action-card"); 
                card.style.textAlign = "left";
                card.style.padding = "1.5rem";
                card.style.cursor = "default"; // Override the button hover feel

                const header = document.createElement("div");
                header.style.display = "flex";
                header.style.justifyContent = "space-between";
                header.style.marginBottom = "0.8rem";
                header.style.fontWeight = "bold";
                header.style.borderBottom = "1px solid #eee";
                header.style.paddingBottom = "0.5rem";

                const dateSpan = document.createElement("span");
                dateSpan.textContent = entry.date;

                const moodSpan = document.createElement("span");
                moodSpan.textContent = MOOD_EMOJIS[entry.level] || '📝';

                header.appendChild(dateSpan);
                header.appendChild(moodSpan);

                const body = document.createElement("p");
                body.textContent = entry.notes;
                body.style.margin = "0";
                body.style.lineHeight = "1.6";
                body.style.whiteSpace = "pre-wrap"; // Respects paragraphs and line breaks!

                card.appendChild(header);
                card.appendChild(body);
                list.appendChild(card);
            });

            sec.appendChild(list);

        } catch (error) {
            console.warn("Journal fetch error", error);
            sec.innerHTML = `<h2>Journal</h2><p class="no-activity">Could not load journal entries. Is the server running?</p>`;
        }
    };

    // Trigger the background fetch
    fetchAndRenderJournal();
    
    return sec;
};

export const createHomeView = (user, options = {}) => {
    const { onNavigate } = options;
    const userId = user?.sub || user?.email; // Unify the ID
    
    const contentContainer = document.getElementById("app-main");

    const main = document.createElement("main");
    main.classList.add("home-main");

    const welcomeSection = document.createElement("section");
    welcomeSection.classList.add("welcome-section");
    welcomeSection.id = "home-section";
    const welcomeTitle = document.createElement("h1");
    welcomeTitle.textContent = "Your Mental Health Dashboard";
    const welcomeSubtitle = document.createElement("p");
    welcomeSubtitle.textContent = "Track, analyze, and improve your mental wellbeing";
    welcomeSection.appendChild(welcomeTitle);
    welcomeSection.appendChild(welcomeSubtitle);

    const moodCalendarSection = createMoodCalendar(user);
    moodCalendarSection.id = "calendar-section";
    
    const actionsSection = document.createElement("section");
    actionsSection.classList.add("actions-section");
    const actionTitle = document.createElement("h2");
    actionTitle.textContent = "Quick Actions";
    actionsSection.appendChild(actionTitle);

    const actionsGrid = document.createElement("div");
    actionsGrid.classList.add("actions-grid");

    const createCard = (icon, title, desc, btnText, clickHandler) => {
        const card = document.createElement("div");
        card.classList.add("action-card");
        card.innerHTML = `
            <div class="action-icon">${icon}</div>
            <h3>${title}</h3>
            <p>${desc}</p>
        `;
        const btn = document.createElement("button");
        btn.classList.add("btn-action");
        btn.textContent = btnText;
        btn.addEventListener("click", clickHandler);
        card.appendChild(btn);
        return card;
    };

    actionsGrid.appendChild(createCard("😊", "Log Your Mood", "Record how you're feeling right now", "Log Mood", () => {
        const modal = createLogMoodModal((date, moodLevel) => {
            if (moodCalendarSection.refreshCalendar) moodCalendarSection.refreshCalendar();
            
            // Re-render the home view to update the journal feed instantly!
            if (onNavigate) onNavigate("home"); 
        }, {}, userId);
        document.body.appendChild(modal);
    }));

    actionsGrid.appendChild(createCard("📊", "View Insights", "Analyze your mental health trends", "View Insights", () => {
        if (onNavigate) onNavigate("insights");
    }));

    actionsGrid.appendChild(createCard("📝", "My Journal", "Write and reflect on your thoughts", "Open Journal", () => {
        if (onNavigate) onNavigate("journal");
    }));

    actionsGrid.appendChild(createCard("⚙️", "Settings", "Manage your account", "Settings", () => {
        if (onNavigate) onNavigate("settings");
    }));

    actionsSection.appendChild(actionsGrid);

    const createPlaceholderSection = (id, title) => {
        const sec = document.createElement("section");
        sec.classList.add("activity-section");
        sec.id = id;
        sec.innerHTML = `<h2>${title}</h2><p class="no-activity">Feature coming soon!</p>`;
        return sec;
    };

    main.appendChild(welcomeSection);
    main.appendChild(moodCalendarSection);
    main.appendChild(actionsSection);
    
    main.appendChild(createJournalSection(userId));
    
    main.appendChild(createPlaceholderSection("settings-section", "Settings"));

    contentContainer.appendChild(main);
};