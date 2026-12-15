import { createLogMoodModal } from "./logMood.js";
import { getAccessToken } from "./auth.js";

const MOOD_LEVELS = {
    0: { label: 'No Data', color: '#ebedf0', value: 0 },      
    1: { label: 'Very Bad', color: '#ff4757', value: 1 },     
    2: { label: 'Bad', color: '#ff6348', value: 2 },          
    3: { label: 'Indifferent', color: '#ffa502', value: 3 },  
    4: { label: 'Good', color: '#a4de6c', value: 4 },         
    5: { label: 'Very Good', color: '#26a65b', value: 5 }     
};

const getMonthName = (month) => ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][month];
const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
const getStartingDayOfWeek = (year, month) => new Date(year, month, 1).getDay();
const toLocalDateKey = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};
const isFutureDate = (date) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return new Date(date.getFullYear(), date.getMonth(), date.getDate()) > today;
};

// -: Fetch from the Brain ---
const fetchFullMoodData = async (userId) => {
    try {
        const token = await getAccessToken();
        const idToUse = userId || 'test-user-123';
        
        const response = await fetch(`http://localhost:3000/api/moods/${idToUse}`, {
            headers: {
                'Authorization': `Bearer ${token}`, 
                'Content-Type': 'application/json'
            }
        });
        if (!response.ok) throw new Error('Failed to fetch from Brain');
        return await response.json();
    } catch (error) {
        console.warn("Backend offline, returning empty calendar", error);
        return {};
    }
};

export const createMonthlyCal = (year, month, fullMoodData, onSave, onNavigate, userId) => {
    const container = document.createElement('div');
    container.classList.add('monthly-calendar-container');

    const header = document.createElement('div');
    header.classList.add('calendar-header');

    const prevBtn = document.createElement('button');
    prevBtn.classList.add('calendar-nav-btn');
    prevBtn.textContent = '←';
    prevBtn.addEventListener('click', () => { if (onNavigate) onNavigate(-1); });

    const monthTitle = document.createElement('h3');
    monthTitle.classList.add('calendar-title');
    monthTitle.textContent = `${getMonthName(month)} ${year}`;

    const nextBtn = document.createElement('button');
    nextBtn.classList.add('calendar-nav-btn');
    nextBtn.textContent = '→';
    nextBtn.addEventListener('click', () => { if (onNavigate) onNavigate(1); });

    header.appendChild(prevBtn);
    header.appendChild(monthTitle);
    header.appendChild(nextBtn);

    const daysHeader = document.createElement('div');
    daysHeader.classList.add('days-header');
    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach(day => {
        const dayLabel = document.createElement('div');
        dayLabel.classList.add('day-label');
        dayLabel.textContent = day;
        daysHeader.appendChild(dayLabel);
    });

    const grid = document.createElement('div');
    grid.classList.add('calendar-grid-monthly');

    const daysInMonth = getDaysInMonth(year, month);
    const startingDay = getStartingDayOfWeek(year, month);

    for (let i = 0; i < startingDay; i++) {
        const emptyCell = document.createElement('div');
        emptyCell.classList.add('calendar-cell', 'empty');
        grid.appendChild(emptyCell);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(year, month, day);
        const dateStr = toLocalDateKey(date);
        
        // Pull exact data from the fetched vault object
        const entry = fullMoodData[dateStr];
        const moodLevel = entry ? entry.level : 0;
        
        const mood = MOOD_LEVELS[moodLevel];
        const isFuture = isFutureDate(date);
        const isToday = dateStr === toLocalDateKey(new Date());

        const cell = document.createElement('div');
        cell.classList.add('calendar-cell');
        cell.style.backgroundColor = mood.color;
        cell.setAttribute('data-date', dateStr);
        cell.setAttribute('data-mood', mood.label);
        cell.textContent = day;
        
        if (isFuture) cell.classList.add('calendar-cell-future');
        if (isToday) cell.classList.add('calendar-cell-today');

        const tooltip = document.createElement('div');
        tooltip.classList.add('mood-tooltip');
        tooltip.textContent = isFuture ? `${dateStr}: Future date` : `${dateStr}: ${mood.label}`;
        cell.appendChild(tooltip);

        if (!isFuture) {
            cell.addEventListener('click', () => {
                const modalData = entry ? { date: dateStr, ...entry } : { date: dateStr };
                const modal = createLogMoodModal(onSave, modalData, userId);
                document.body.appendChild(modal);
            });
        }
        grid.appendChild(cell);
    }

    container.appendChild(header);
    container.appendChild(daysHeader);
    container.appendChild(grid);
    return container;
};

export const createYearlyCal = (year, fullMoodData, onSave, onNavigate, userId) => {
    const container = document.createElement('div');
    container.classList.add('yearly-calendar-container');

    const header = document.createElement('div');
    header.classList.add('calendar-header');

    const prevBtn = document.createElement('button');
    prevBtn.classList.add('calendar-nav-btn');
    prevBtn.textContent = '←';
    prevBtn.addEventListener('click', () => { if (onNavigate) onNavigate(-1); });

    const yearTitle = document.createElement('h3');
    yearTitle.classList.add('calendar-title');
    yearTitle.textContent = `Mood Tracker ${year}`;

    const nextBtn = document.createElement('button');
    nextBtn.classList.add('calendar-nav-btn');
    nextBtn.textContent = '→';
    nextBtn.addEventListener('click', () => { if (onNavigate) onNavigate(1); });

    header.appendChild(prevBtn);
    header.appendChild(yearTitle);
    header.appendChild(nextBtn);

    const grid = document.createElement('div');
    grid.classList.add('calendar-grid-yearly');

    const startDate = new Date(year, 0, 1);
    const endDate = new Date(year, 11, 31);
    let currentDate = new Date(startDate);
    currentDate.setDate(currentDate.getDate() - currentDate.getDay());

    let weekCount = 0;
    while (currentDate <= endDate && weekCount < 52) {
        const week = document.createElement('div');
        week.classList.add('week-column');

        for (let day = 0; day < 7; day++) {
            const dateStr = toLocalDateKey(currentDate);
            
            const entry = fullMoodData[dateStr];
            const moodLevel = entry ? entry.level : 0;
            
            const mood = MOOD_LEVELS[moodLevel];
            const isFuture = isFutureDate(currentDate);
            const isToday = dateStr === toLocalDateKey(new Date());

            const cell = document.createElement('div');
            cell.classList.add('calendar-cell-small');
            cell.style.backgroundColor = mood.color;
            cell.setAttribute('data-date', dateStr);
            cell.setAttribute('data-mood', mood.label);
            
            if (isFuture) cell.classList.add('calendar-cell-future');
            if (isToday) cell.classList.add('calendar-cell-today');

            const tooltip = document.createElement('div');
            tooltip.classList.add('mood-tooltip');
            tooltip.textContent = isFuture ? `${dateStr}: Future date` : `${dateStr}: ${mood.label}`;
            cell.appendChild(tooltip);

            if (!isFuture) {
                cell.addEventListener('click', () => {
                    const modalData = entry ? { date: dateStr, ...entry } : { date: dateStr };
                    const modal = createLogMoodModal(onSave, modalData, userId);
                    document.body.appendChild(modal);
                });
            }

            week.appendChild(cell);
            currentDate.setDate(currentDate.getDate() + 1);
        }
        grid.appendChild(week);
        weekCount++;
    }

    const legend = document.createElement('div');
    legend.classList.add('calendar-legend');
    legend.innerHTML = '<p>Mood Scale:</p>';
    const legendItems = document.createElement('div');
    legendItems.classList.add('legend-items');

    Object.values(MOOD_LEVELS).forEach(mood => {
        if(mood.value === 0) return; // Skip "No Data" in legend
        const item = document.createElement('div');
        item.classList.add('legend-item');
        item.innerHTML = `<div class="legend-color" style="background-color: ${mood.color}"></div><span>${mood.label}</span>`;
        legendItems.appendChild(item);
    });

    legend.appendChild(legendItems);
    container.appendChild(header);
    container.appendChild(grid);
    container.appendChild(legend);
    return container;
};

export const createMoodCalendar = (user) => {
    const section = document.createElement('section');
    section.classList.add('mood-calendar-section');

    const title = document.createElement('h2');
    title.textContent = 'Mood Calendar';
    section.appendChild(title);

    const toggleContainer = document.createElement('div');
    toggleContainer.classList.add('view-toggle');

    const monthlyBtn = document.createElement('button');
    monthlyBtn.classList.add('toggle-btn', 'active');
    monthlyBtn.textContent = 'Monthly View';

    const yearlyBtn = document.createElement('button');
    yearlyBtn.classList.add('toggle-btn');
    yearlyBtn.textContent = 'Yearly View';

    const todayBtn = document.createElement('button');
    todayBtn.classList.add('toggle-btn', 'today-btn');
    todayBtn.textContent = 'Today';

    toggleContainer.append(monthlyBtn, yearlyBtn, todayBtn);
    section.appendChild(toggleContainer);

    const calendarContainer = document.createElement('div');
    calendarContainer.classList.add('calendar-view-container');

    const userId = user?.sub || user?.email || null;
    const today = new Date();
    let viewYear = today.getFullYear();
    let viewMonth = today.getMonth();
    let currentView = 'monthly';

    // --- NEW: Async Refresh function ---
    const refreshCalendar = async () => {
        calendarContainer.innerHTML = '<div style="text-align:center; padding:40px; color:var(--text-muted);">Syncing with Vault... 🧠</div>';
        
        const fullData = await fetchFullMoodData(userId);
        calendarContainer.innerHTML = ''; // Clear loading message

        if (currentView === 'monthly') {
            const monthlyCalendar = createMonthlyCal(viewYear, viewMonth, fullData, refreshCalendar, (delta) => {
                const next = new Date(viewYear, viewMonth + delta, 1);
                viewYear = next.getFullYear();
                viewMonth = next.getMonth();
                refreshCalendar();
            }, userId);
            calendarContainer.appendChild(monthlyCalendar);
        } else {
            const yearlyCalendar = createYearlyCal(viewYear, fullData, refreshCalendar, (delta) => {
                viewYear += delta;
                refreshCalendar();
            }, userId);
            calendarContainer.appendChild(yearlyCalendar);
        }
    };

    // Load initial data
    refreshCalendar();

    monthlyBtn.addEventListener('click', () => {
        if (currentView !== 'monthly') {
            currentView = 'monthly';
            refreshCalendar();
            monthlyBtn.classList.add('active');
            yearlyBtn.classList.remove('active');
        }
    });

    yearlyBtn.addEventListener('click', () => {
        if (currentView !== 'yearly') {
            currentView = 'yearly';
            refreshCalendar();
            monthlyBtn.classList.remove('active');
            yearlyBtn.classList.add('active');
        }
    });

    todayBtn.addEventListener('click', () => {
        const now = new Date();
        viewYear = now.getFullYear();
        viewMonth = now.getMonth();
        refreshCalendar();
    });

    section.refreshCalendar = refreshCalendar;
    section.appendChild(calendarContainer);

    return section;
};