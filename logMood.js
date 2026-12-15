// Mood levels
const MOOD_OPTIONS = [
    { level: 1, label: 'Very Bad', emoji: '😢', color: '#ff4757' },
    { level: 2, label: 'Bad', emoji: '😟', color: '#ff6348' },
    { level: 3, label: 'Indifferent', emoji: '😐', color: '#ffa502' },
    { level: 4, label: 'Good', emoji: '🙂', color: '#a4de6c' },
    { level: 5, label: 'Very Good', emoji: '😊', color: '#26a65b' }
];

//Create Log Mood Modal
export const createLogMoodModal = (onSave, data = {}, userId = null) => {
    const modal = document.createElement('div');
    modal.classList.add('mood-modal-overlay');

    const modalContent = document.createElement('div');
    modalContent.classList.add('mood-modal-content');

    const isEditMode = data.level > 0;

    // Close button
    const closeBtn = document.createElement('button');
    closeBtn.classList.add('mood-modal-close');
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', () => modal.remove());

    // Title
    const title = document.createElement('h2');
    title.textContent = isEditMode ? 'Edit Your Mood' : 'Log Your Mood';

    // Date picker section
    const dateSection = document.createElement('div');
    dateSection.classList.add('mood-date-section');

    const dateLabel = document.createElement('label');
    dateLabel.textContent = 'Date:';
    dateLabel.classList.add('mood-label');

    const datePicker = document.createElement('input');
    datePicker.type = 'date';
    datePicker.classList.add('mood-date-input');
    
    datePicker.value = data.date || new Date().toISOString().split('T')[0];
    datePicker.disabled = isEditMode; 
    if (!isEditMode) {
        datePicker.max = new Date().toISOString().split('T')[0]; 
    }

    dateSection.appendChild(dateLabel);
    dateSection.appendChild(datePicker);

    // Mood selection section
    const moodSection = document.createElement('div');
    moodSection.classList.add('mood-selection-section');

    const moodLabel = document.createElement('label');
    moodLabel.textContent = 'How are you feeling?';
    moodLabel.classList.add('mood-label');
    moodSection.appendChild(moodLabel);

    const moodGrid = document.createElement('div');
    moodGrid.classList.add('mood-grid');

    let selectedMood = isEditMode ? data.level : null;

    MOOD_OPTIONS.forEach(mood => {
        const moodButton = document.createElement('button');
        moodButton.classList.add('mood-option');
        moodButton.setAttribute('data-level', mood.level);

        const moodEmoji = document.createElement('div');
        moodEmoji.classList.add('mood-emoji');
        moodEmoji.textContent = mood.emoji;

        const moodText = document.createElement('div');
        moodText.classList.add('mood-option-text');
        moodText.textContent = mood.label;

        moodButton.appendChild(moodEmoji);
        moodButton.appendChild(moodText);

        if (isEditMode && mood.level === data.level) {
            moodButton.classList.add('selected');
        }

        moodButton.addEventListener('click', () => {
            document.querySelectorAll('.mood-option').forEach(btn => btn.classList.remove('selected'));
            moodButton.classList.add('selected');
            selectedMood = mood.level;
        });

        moodGrid.appendChild(moodButton);
    });

    moodSection.appendChild(moodGrid);

    // Notes section
    const notesSection = document.createElement('div');
    notesSection.classList.add('mood-notes-section');

    const notesLabel = document.createElement('label');
    notesLabel.textContent = 'Notes (Optional):';
    notesLabel.classList.add('mood-label');

    const notesTextarea = document.createElement('textarea');
    notesTextarea.classList.add('mood-notes-textarea');
    notesTextarea.placeholder = 'What happened today? How are you feeling?';
    notesTextarea.rows = 4;
    
    notesTextarea.maxLength = 1000; 
    
    if (isEditMode) notesTextarea.value = data.notes;

    notesSection.appendChild(notesLabel);
    notesSection.appendChild(notesTextarea);

    // Buttons section
    const buttonsSection = document.createElement('div');
    buttonsSection.classList.add('mood-buttons-section');

    const cancelBtn = document.createElement('button');
    cancelBtn.classList.add('mood-btn-cancel');
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('click', () => modal.remove());

    const saveBtn = document.createElement('button');
    saveBtn.classList.add('mood-btn-save');
    saveBtn.textContent = 'Save Mood';
    
    // Sending data to the Node.js Brain ---
    saveBtn.addEventListener('click', async () => {
        if (selectedMood === null) {
            alert('Please select a mood');
            return;
        }

        const selectedDate = datePicker.value;

        // Using the exact unified identity passed down from the app
        const payload = {
            userId: userId, 
            date: selectedDate,
            moodLevel: selectedMood,
            notes: notesTextarea.value
        };

        try {
            // Visual feedback for the user
            saveBtn.textContent = 'Saving to Vault...';
            saveBtn.disabled = true;

            const response = await fetch('http://localhost:3000/api/journal', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!response.ok) throw new Error("Server rejected the entry.");

            // Tell the calendar to refresh.
            if (onSave) onSave(selectedDate, selectedMood);
            modal.remove();

        } catch (error) {
            console.error("Brain connection failed:", error);
            alert("Failed to connect to the Vault. Is your Node.js server running?");
            saveBtn.textContent = 'Save Mood';
            saveBtn.disabled = false;
        }
    });

    buttonsSection.appendChild(cancelBtn);
    buttonsSection.appendChild(saveBtn);

    modalContent.appendChild(closeBtn);
    modalContent.appendChild(title);
    modalContent.appendChild(dateSection);
    modalContent.appendChild(moodSection);
    modalContent.appendChild(notesSection);
    modalContent.appendChild(buttonsSection);
    modal.appendChild(modalContent);

    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });

    return modal;
};