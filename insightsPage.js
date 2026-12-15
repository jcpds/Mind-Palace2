import Chart from 'chart.js/auto';

const MOOD_OPTIONS = [
    { level: 1, label: 'Very Bad', emoji: '😢', color: '#ff4757' },
    { level: 2, label: 'Bad', emoji: '😟', color: '#ff6348' },
    { level: 3, label: 'Indifferent', emoji: '😐', color: '#ffa502' },
    { level: 4, label: 'Good', emoji: '🙂', color: '#a4de6c' },
    { level: 5, label: 'Very Good', emoji: '😊', color: '#26a65b' }
];

let mainChartInstance = null;
let distributionChartInstance = null;

const fetchMoodData = async (userId) => {
    try {
        // Forcing the exact ID we used in Postman
        const response = await fetch(`http://localhost:3000/api/moods/${userId}`);
        
        if (!response.ok) throw new Error('Failed to connect to Brain');
        
        return await response.json();
    } catch (error) {
        console.warn("Backend offline, falling back to local cache", error);
        const storageKey = userId ? `moodData:${userId}` : 'moodData:guest';
        return JSON.parse(localStorage.getItem(storageKey)) || {};
    }
};

export const createInsightsView = async (userId) => {
    const contentContainer = document.getElementById("app-main"); 
    
    if (!contentContainer) {
        console.error("Error: #app-main container not found!");
        return; 
    }
    
    // Show loading state while waiting for the server
    contentContainer.innerHTML = '<div style="text-align:center; padding:50px; font-size:1.2rem; color:var(--text-muted);">Retrieving memories from the Vault... 🧠</div>';

    // FETCH DATA FROM NODE.JS
    const rawData = await fetchMoodData(userId);
    const processedData = processMoodHistory(rawData);

    // Clear loading text
    contentContainer.replaceChildren(); 

    const insightsSection = document.createElement("section");
    insightsSection.classList.add("insights-section");

    // Header
    const header = document.createElement("div");
    header.classList.add("insights-header");
    header.innerHTML = `
        <h2 class="insights-title">Mood Trends</h2>
        <p class="insights-subtitle">Visualizing your emotional wellbeing over time.</p>
    `;
    insightsSection.appendChild(header);

    // Main Graph
    const mainGraphCard = document.createElement("div");
    mainGraphCard.classList.add("insight-card", "main-graph-card");
    mainGraphCard.innerHTML = `<h3>Recent Mood History</h3><div class="canvas-container"><canvas id="mainBarChart"></canvas></div>`;
    insightsSection.appendChild(mainGraphCard);

    // Bottom Row
    const bottomRow = document.createElement("div");
    bottomRow.classList.add("insights-bottom-row");

    // Stats Card
    const statsCard = document.createElement("div");
    statsCard.classList.add("insight-card", "stats-card");
    const statsList = document.createElement("ul");
    statsList.classList.add("stats-list");

    MOOD_OPTIONS.slice().reverse().forEach(option => {
        const count = Object.values(rawData).filter(entry => entry.level === option.level).length;
        if (count > 0) {
            const li = document.createElement("li");
            li.innerHTML = `<span class="dot" style="background:${option.color}"></span> ${option.emoji} ${option.label} <span class="count">${count}x</span>`;
            statsList.appendChild(li);
        }
    });
    
    if (Object.keys(rawData).length === 0) {
        statsList.innerHTML = `<li style="justify-content:center;color:#999;">No logs yet.</li>`;
    }
    
    statsCard.innerHTML = `<h3>Mood Breakdown</h3>`;
    statsCard.appendChild(statsList);

    // Pie Chart
    const pieCard = document.createElement("div");
    pieCard.classList.add("insight-card", "pie-card");
    pieCard.innerHTML = `<h3>Emotional Balance</h3><div class="canvas-container"><canvas id="distributionChart"></canvas></div>`;

    bottomRow.appendChild(statsCard);
    bottomRow.appendChild(pieCard);
    insightsSection.appendChild(bottomRow);

    contentContainer.appendChild(insightsSection);

    setTimeout(() => renderCharts(processedData), 0);
};

const processMoodHistory = (rawData) => {
    const dates = [];
    const values = [];
    const colors = [];
    
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateString = d.toISOString().split('T')[0];
        dates.push(dateString); 

        const entry = rawData[dateString];
        if (entry) {
            values.push(entry.level);
            const moodOption = MOOD_OPTIONS.find(m => m.level === entry.level);
            colors.push(moodOption ? moodOption.color : '#ccc');
        } else {
            values.push(0); 
            colors.push('#eee');
        }
    }

    const distribution = [0, 0, 0, 0, 0]; 
    Object.values(rawData).forEach(entry => {
        if (entry.level >= 1 && entry.level <= 5) {
            distribution[entry.level - 1]++;
        }
    });

    return { dates, values, colors, distribution };
};

const renderCharts = (data) => {
    const ctxMain = document.getElementById('mainBarChart');
    const ctxPie = document.getElementById('distributionChart');

    if (mainChartInstance) mainChartInstance.destroy();
    if (distributionChartInstance) distributionChartInstance.destroy();

    mainChartInstance = new Chart(ctxMain, {
        type: 'bar',
        data: {
            labels: data.dates.map(date => date.slice(5)), 
            datasets: [{
                label: 'Mood Level',
                data: data.values,
                backgroundColor: data.colors, 
                borderRadius: 8, 
                barThickness: 30, 
                hoverBackgroundColor: '#333'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true, max: 5 }, x: { grid: { display: false } } }
        }
    });

    distributionChartInstance = new Chart(ctxPie, {
        type: 'doughnut',
        data: {
            labels: MOOD_OPTIONS.map(m => `${m.emoji} ${m.label}`),
            datasets: [{
                data: data.distribution,
                backgroundColor: MOOD_OPTIONS.map(m => m.color),
                borderWidth: 0,
                hoverOffset: 10
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'right' } },
            layout: { padding: 20 }
        }
    });
};