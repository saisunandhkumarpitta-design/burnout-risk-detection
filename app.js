document.addEventListener('DOMContentLoaded', () => {
    initTrendChart();
    initHeatmap();
    animateScore();
    initViewSwitch();
    initThemeSwitch();
    initSettingsModal();
    initRegistrationModal();
    initSimulator();
    initOverrideControls();
    initSimulationMode();
    initEnhancedBehavior();
    initLiveStream();
    
    // Load saved user
    const savedEmail = localStorage.getItem('userEmail');
    if (savedEmail) {
        updateProfileUI(savedEmail);
    }
    
    // Initial fetch
    fetchLiveRiskScore();
    fetchAIInsights();
    fetchLiveMetrics();
    fetchAnalytics();
    
    // Poll for real data every 5 seconds
    setInterval(() => {
        fetchLiveRiskScore();
        fetchAIInsights();
        fetchLiveMetrics();
        fetchAnalytics();
    }, 5000);
});

async function fetchLiveRiskScore() {
    try {
        const response = await fetch('http://127.0.0.1:3001/api/risk-score');
        const data = await response.json();
        const scoreElement = document.getElementById('riskScoreValue');
        const labelElement = document.getElementById('riskScoreLabel');
        
        // Update UI with live data
        scoreElement.textContent = data.score;
        updateScoreStyles(data.score, scoreElement, labelElement);
        
        // Update dynamic description
        const desc = document.getElementById('riskTrendDesc');
        if (desc) {
            if (data.score > 70) desc.textContent = "High risk detected. Consider a break.";
            else if (data.score > 30) desc.textContent = "Moderate activity. Monitor switching.";
            else desc.textContent = "Signals are healthy. Keep it up!";
        }
    } catch (e) {
        // Silent fail if server isn't running
    }
}

let isAnalyzing = true;

async function fetchAIInsights() {
    if (isAnalyzing) return; // Wait for initial analysis pattern
    try {
        const response = await fetch('http://127.0.0.1:3001/api/insights');
        const insights = await response.json();
        
        const container = document.getElementById('alertsContainer');
        if (!container) return;
        
        container.innerHTML = '';
        
        insights.forEach(insight => {
            const item = document.createElement('div');
            item.className = `alert-item ${insight.type}`;
            item.innerHTML = `
                <h4>${insight.title}</h4>
                <p>${insight.message}</p>
            `;
            container.appendChild(item);
        });
    } catch (e) {
        console.error('Failed to fetch AI insights:', e);
    }
}

let isFirstLoad = true;

async function fetchLiveMetrics() {
    if (localStorage.getItem('simulationMode') === 'true') {
        const syncDot = document.getElementById('syncIndicator');
        if (syncDot) {
            syncDot.classList.add('syncing');
            setTimeout(() => syncDot.classList.remove('syncing'), 1000);
        }
        applySimulationState(true);
        return;
    }
    
    if (localStorage.getItem('overrideMode') === 'true') {
        const saved = JSON.parse(localStorage.getItem('overrideValues'));
        if (saved) applyManualValuesToUI(saved);
        return;
    }
    
    const syncDot = document.getElementById('syncIndicator');
    if (syncDot) syncDot.classList.add('syncing');
    
    try {
        const response = await fetch('http://127.0.0.1:3001/api/metrics');
        if (!response.ok) throw new Error('Server unreachable');
        
        const data = await response.json();
        if (syncDot) {
            syncDot.classList.remove('syncing');
            syncDot.style.background = 'var(--success)';
        }

        const metrics = [
            { id: 'valContextSwitches', val: data.context_switches.toFixed(1), sub: 'subContextSwitches', danger: data.context_switches > 10, label: data.context_switches > 10 ? '↑ High switching' : 'Stable workload' },
            { id: 'valFocusTime', val: data.focus_time.toFixed(1), sub: 'subFocusTime', success: data.focus_time > 4, label: data.focus_time > 4 ? 'Optimal focus' : 'Interrupted' },
            { id: 'valLatency', val: data.latency.toFixed(1), sub: 'subLatency', warning: true, label: 'Live telemetry' },
            { id: 'valMeetingLoad', val: data.meeting_load.toString(), sub: 'subMeetingLoad', danger: data.meeting_load > 40, label: data.meeting_load > 40 ? 'Meeting Overload' : 'Balanced' }
        ];

        metrics.forEach(m => {
            const el = document.getElementById(m.id);
            const sub = document.getElementById(m.sub);
            
            if (el && el.textContent !== m.val) {
                el.textContent = m.val;
                if (!isFirstLoad) {
                    el.classList.remove('flash-update');
                    void el.offsetWidth;
                    el.classList.add('flash-update');
                }
            }
            
            if (sub) {
                sub.textContent = m.label;
                sub.style.color = m.danger ? 'var(--danger)' : m.success ? 'var(--success)' : 'var(--text-muted)';
            }
        });
        
        isFirstLoad = false;
            
    } catch (e) {
        if (syncDot) {
            syncDot.classList.remove('syncing');
            syncDot.style.background = 'var(--danger)';
        }
        console.error('Metrics fetch error:', e);
        // Show re-connecting state in subtitles
        ['subContextSwitches', 'subFocusTime', 'subLatency', 'subMeetingLoad'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.textContent = 'Updating...';
        });
    }
}

async function simulateEvent(type) {
    if (type === 'clear') {
        if (!confirm('Are you sure you want to delete all behavioral history?')) return;
        try {
            await fetch('http://127.0.0.1:3001/api/clear-events', { method: 'POST' });
            fetchLiveRiskScore();
            fetchAIInsights();
            return;
        } catch (e) { console.error(e); return; }
    }

    const payload = {
        type: type,
        target: type === 'task_switch' ? `Jira-${Math.floor(Math.random()*1000)}` : 
                type === 'meeting' ? 'Zoom / Google Meet' : 'Internal',
        timestamp: type === 'late_night' ? 
            new Date(new Date().setHours(23, 0, 0, 0)).toISOString().slice(0, 19).replace('T', ' ') : 
            new Date().toISOString().slice(0, 19).replace('T', ' ')
    };

    try {
        console.log('Sending event:', payload);
        const response = await fetch('http://127.0.0.1:3001/api/log-event', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        
        if (response.ok) {
            console.log('Simulated event logged:', type);
            fetchLiveRiskScore(); 
            fetchAIInsights();
        }
    } catch (e) {
        console.error('Simulation error:', e);
    }
}

function initSimulator() {
    const btnMeetings = document.getElementById('btnInjectMeetings');
    const btnClear = document.getElementById('btnClearHistory');
    
    if (btnMeetings) btnMeetings.addEventListener('click', () => simulateEvent('meeting'));
    if (btnClear) btnClear.addEventListener('click', () => simulateEvent('clear'));
}

function updateScoreStyles(score, scoreElement, labelElement) {
    if (score < 30) {
        scoreElement.className = 'score-value score-low';
        labelElement.textContent = 'LOW RISK';
        labelElement.style.color = 'var(--success)';
    } else if (score < 70) {
        scoreElement.className = 'score-value score-med';
        labelElement.textContent = 'MODERATE RISK';
        labelElement.style.color = 'var(--warning)';
    } else {
        scoreElement.className = 'score-value score-high';
        labelElement.textContent = 'CRITICAL RISK';
        labelElement.style.color = 'var(--danger)';
    }
}

function initViewSwitch() {
    const btnInd = document.getElementById('btnIndividual');
    const btnTeam = document.getElementById('btnTeam');
    const userBadge = document.querySelector('.user-badge');
    const riskTitle = document.querySelector('.risk-card .card-title');

    btnInd.addEventListener('click', () => {
        document.body.classList.remove('team-mode');
        btnInd.classList.add('active');
        btnTeam.classList.remove('active');
        
        const email = localStorage.getItem('userEmail') || 'Sarah Jenkins';
        const role = localStorage.getItem('userEmail') ? 'User' : 'Senior Software Engineer';
        
        userBadge.innerHTML = `<div class="avatar"></div><div><div style="font-weight: 600; font-size: 0.9rem;">${email}</div><div style="font-size: 0.75rem; color: var(--text-muted);">${role}</div></div>`;
        riskTitle.innerHTML = `Burnout Risk Index <span class="info-icon">ⓘ</span>`;
    });

    btnTeam.addEventListener('click', () => {
        document.body.classList.add('team-mode');
        btnTeam.classList.add('active');
        btnInd.classList.remove('active');
        userBadge.innerHTML = `<div class="avatar" style="background: var(--accent-secondary)"></div><div><div style="font-weight: 600; font-size: 0.9rem;">Core Engineering</div><div style="font-size: 0.75rem; color: var(--text-muted);">Managerial Overview</div></div>`;
        riskTitle.innerHTML = `Team Health Pulse <span class="info-icon">ⓘ</span>`;
    });
}

function updateProfileUI(email) {
    const userBadge = document.querySelector('.user-badge');
    if(userBadge && !document.body.classList.contains('team-mode')) {
        userBadge.innerHTML = `<div class="avatar"></div><div><div style="font-weight: 600; font-size: 0.9rem; overflow: hidden; text-overflow: ellipsis; max-width: 150px;" title="${email}">${email}</div><div style="font-size: 0.75rem; color: var(--text-muted);">User</div></div>`;
    }
}

let trendChartInstance = null;

function initTrendChart() {
    const ctx = document.getElementById('trendChart').getContext('2d');
    const labels = Array.from({length: 30}, (_, i) => i + 1);
    const initialData = new Array(30).fill(15);

    const gradient = ctx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, 'rgba(56, 189, 248, 0.4)');
    gradient.addColorStop(1, 'rgba(56, 189, 248, 0)');

    trendChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Burnout Risk',
                data: initialData,
                borderColor: '#38bdf8',
                borderWidth: 3,
                fill: true,
                backgroundColor: gradient,
                tension: 0.4,
                pointRadius: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { display: false },
                y: { min: 0, max: 100, ticks: { display: false }, grid: { display: false } }
            }
        }
    });
}

function updateTrendChart(newData) {
    if (trendChartInstance) {
        trendChartInstance.data.datasets[0].data = newData;
        trendChartInstance.update('none');
    }
}

async function fetchAnalytics() {
    try {
        const response = await fetch('http://127.0.0.1:3001/api/analytics');
        const data = await response.json();
        if (data.trend && data.trend.length > 0) updateTrendChart(data.trend);
        if (data.heatmap && data.heatmap.length > 0) renderHeatmap(data.heatmap);
    } catch (e) { console.error(e); }
}

function renderHeatmap(matrix) {
    const container = document.getElementById('heatmapContainer');
    if (!container) return;
    container.innerHTML = '';

    matrix.forEach(row => {
        const rowEl = document.createElement('div');
        rowEl.className = 'heatmap-grid';
        row.forEach(val => {
            const cell = document.createElement('div');
            cell.className = 'heatmap-cell';
            // Scale color based on intensity
            const intensity = Math.min(val / 5, 1); 
            cell.style.background = `rgba(56, 189, 248, ${0.1 + intensity * 0.9})`;
            if (val > 0) cell.style.boxShadow = `0 0 5px rgba(56, 189, 248, ${intensity})`;
            rowEl.appendChild(cell);
        });
        container.appendChild(rowEl);
    });
}

function initHeatmap() {
    const container = document.getElementById('heatmapContainer');
    if (!container) return;
    container.innerHTML = '';
    // Create skeleton grid
    for (let d = 0; d < 7; d++) {
        const row = document.createElement('div');
        row.className = 'heatmap-grid';
        for (let h = 0; h < 24; h++) {
            const cell = document.createElement('div');
            cell.className = 'heatmap-cell';
            row.appendChild(cell);
        }
        container.appendChild(row);
    }
}

function animateScore() {
    const scoreElement = document.getElementById('riskScoreValue');
    const labelElement = document.getElementById('riskScoreLabel');
    const targetScore = 68;
    let currentScore = 0;

    const interval = setInterval(() => {
        if (currentScore >= targetScore) {
            clearInterval(interval);
            return;
        }
        currentScore++;
        scoreElement.textContent = currentScore;
        
        // Dynamic coloring
        if (currentScore < 30) {
            scoreElement.className = 'score-value score-low';
            labelElement.textContent = 'LOW RISK';
            labelElement.className = 'score-label score-low';
        } else if (currentScore < 70) {
            scoreElement.className = 'score-value score-med';
            labelElement.textContent = 'MODERATE RISK';
            labelElement.style.color = 'var(--warning)';
        } else {
            scoreElement.className = 'score-value score-high';
            labelElement.textContent = 'CRITICAL RISK';
            labelElement.style.color = 'var(--danger)';
        }
    }, 20);
}

function initThemeSwitch() {
    const themeBtn = document.getElementById('btnThemeToggle');
    if (!themeBtn) return;
    
    const currentTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', currentTheme);
    updateThemeBtnText(currentTheme, themeBtn);
    
    themeBtn.addEventListener('click', () => {
        let theme = document.documentElement.getAttribute('data-theme');
        theme = theme === 'light' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('theme', theme);
        updateThemeBtnText(theme, themeBtn);
    });
}

function updateThemeBtnText(theme, btn) {
    if (theme === 'dark') {
        btn.textContent = '☀️ Light';
    } else {
        btn.textContent = '🌙 Dark';
    }
}

function initSettingsModal() {
    const btnSettings = document.getElementById('btnSettings');
    const settingsModal = document.getElementById('settingsModal');
    const closeSettings = document.getElementById('closeSettings');
    const settingsForm = document.getElementById('settingsForm');

    if (!btnSettings || !settingsModal) return;

    btnSettings.addEventListener('click', () => {
        settingsModal.style.display = 'flex';
    });

    closeSettings.addEventListener('click', () => {
        settingsModal.style.display = 'none';
    });

    // Close when clicking outside the modal content
    settingsModal.addEventListener('click', (e) => {
        if (e.target === settingsModal) {
            settingsModal.style.display = 'none';
        }
    });

    settingsForm.addEventListener('submit', (e) => {
        e.preventDefault();
        // Mock save functionality
        const newEmail = document.getElementById('emailSetting').value;
        const newPassword = document.getElementById('passwordSetting').value;
        
        console.log('Settings Saved:', newEmail);
        alert('Settings saved successfully!');
        localStorage.setItem('userEmail', newEmail);
        updateProfileUI(newEmail);
        
        settingsModal.style.display = 'none';
        
        // Optional: clear password field after save
        document.getElementById('passwordSetting').value = '';
    });
}

function initRegistrationModal() {
    const btnSignUp = document.getElementById('btnSignUp');
    const registrationModal = document.getElementById('registrationModal');
    const closeRegistration = document.getElementById('closeRegistration');
    const registrationForm = document.getElementById('registrationForm');

    if (!btnSignUp || !registrationModal) return;

    btnSignUp.addEventListener('click', () => {
        registrationModal.style.display = 'flex';
    });

    closeRegistration.addEventListener('click', () => {
        registrationModal.style.display = 'none';
    });

    registrationModal.addEventListener('click', (e) => {
        if (e.target === registrationModal) {
            registrationModal.style.display = 'none';
        }
    });

    registrationForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        console.log('Registration form submitted');
        
        const email = document.getElementById('regEmail').value;
        const pass = document.getElementById('regPassword').value;
        const confirmPass = document.getElementById('regConfirmPassword').value;
        
        console.log('Form data:', { email });
        
        if (pass !== confirmPass) {
            alert('Passwords do not match!');
            return;
        }

        try {
            console.log('Attempting fetch to http://127.0.0.1:3001/api/register');
            const response = await fetch('http://127.0.0.1:3001/api/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password: pass })
            });

            const data = await response.json();
            console.log('Server response:', data);

            if (response.ok) {
                console.log('User Registered successfully:', email);
                alert('Registration successful!');
                localStorage.setItem('userEmail', email);
                updateProfileUI(email);
                
                registrationModal.style.display = 'none';
                registrationForm.reset();
            } else {
                alert(`Registration failed: ${data.error || data.detail || 'Unknown error'}`);
            }
        } catch (error) {
            console.error('Registration Fetch Error:', error);
            alert(`Could not connect to the backend server.\n\nError: ${error.message}\n\nMake sure "npm run dev" is running in your terminal!`);
        }
    });
}

function initOverrideControls() {
    const chk = document.getElementById('chkOverrideMode');
    const container = document.getElementById('overrideInputsContainer');
    const btnApply = document.getElementById('btnApplyOverride');
    
    if (!chk || !container || !btnApply) return;

    // Load state
    const isOverridden = localStorage.getItem('overrideMode') === 'true';
    chk.checked = isOverridden;
    applyOverrideState(isOverridden);

    chk.addEventListener('change', (e) => {
        const active = e.target.checked;
        localStorage.setItem('overrideMode', active);
        applyOverrideState(active);
        if (!active) fetchLiveMetrics(); 
    });

    btnApply.addEventListener('click', () => {
        const values = {
            cs: parseFloat(document.getElementById('overCS').value) || 0,
            ft: parseFloat(document.getElementById('overFT').value) || 0,
            lat: parseFloat(document.getElementById('overLAT').value) || 0,
            ml: parseFloat(document.getElementById('overML').value) || 0
        };
        localStorage.setItem('overrideValues', JSON.stringify(values));
        applyManualValuesToUI(values);
    });
}

function applyOverrideState(active) {
    const container = document.getElementById('overrideInputsContainer');
    const btnApply = document.getElementById('btnApplyOverride');
    const badge = document.getElementById('overrideBadge');
    
    if (active) {
        if (container) {
            container.style.opacity = '1';
            container.style.pointerEvents = 'all';
        }
        if (btnApply) btnApply.style.display = 'block';
        if (badge) badge.style.display = 'inline-block';
        
        const saved = JSON.parse(localStorage.getItem('overrideValues'));
        if (saved) {
            if (document.getElementById('overCS')) document.getElementById('overCS').value = saved.cs;
            if (document.getElementById('overFT')) document.getElementById('overFT').value = saved.ft;
            if (document.getElementById('overLAT')) document.getElementById('overLAT').value = saved.lat;
            if (document.getElementById('overML')) document.getElementById('overML').value = saved.ml;
            applyManualValuesToUI(saved);
        }
    } else {
        if (container) {
            container.style.opacity = '0.5';
            container.style.pointerEvents = 'none';
        }
        if (btnApply) btnApply.style.display = 'none';
        if (badge) badge.style.display = 'none';
    }
}

function applyManualValuesToUI(data) {
    const elCS = document.getElementById('valContextSwitches');
    const elFT = document.getElementById('valFocusTime');
    const elLAT = document.getElementById('valLatency');
    const elML = document.getElementById('valMeetingLoad');
    
    if (elCS) elCS.textContent = data.cs.toFixed(1);
    if (elFT) elFT.textContent = data.ft.toFixed(1);
    if (elLAT) elLAT.textContent = data.lat.toFixed(1);
    if (elML) elML.textContent = data.ml.toString();
}

function initSimulationMode() {
    const chk = document.getElementById('chkSimulationMode');
    if (!chk) return;

    const isActive = localStorage.getItem('simulationMode') === 'true';
    chk.checked = isActive;
    if (isActive) applySimulationState(true);

    chk.addEventListener('change', (e) => {
        const active = e.target.checked;
        localStorage.setItem('simulationMode', active);
        
        if (active) {
            resetToCalculating();
            setTimeout(() => {
                applySimulationState(true);
            }, 2000);
        } else {
            applySimulationState(false);
            fetchLiveMetrics();
        }
    });
}

function applySimulationState(active) {
    const badge = document.getElementById('simulationBadge');
    const syncDot = document.getElementById('syncIndicator');
    
    if (active) {
        if (badge) badge.style.display = 'inline-block';
        if (syncDot) syncDot.style.background = 'var(--danger)';
        
        localStorage.setItem('overrideMode', 'false');
        const overChk = document.getElementById('chkOverrideMode');
        if (overChk) overChk.checked = false;
        applyOverrideState(false);

        const extremeData = { cs: 24.0, ft: 24.0, lat: 60.0, ml: 100 };
        applyManualValuesToUI(extremeData);
        
        const scoreEl = document.getElementById('riskScoreValue');
        const labelEl = document.getElementById('riskScoreLabel');
        if (scoreEl) {
            scoreEl.textContent = '100';
            scoreEl.className = 'score-value score-high';
        }
        if (labelEl) {
            labelEl.textContent = 'CRITICAL RISK';
            labelEl.style.color = 'var(--danger)';
        }

        // Subtitles
        document.getElementById('subContextSwitches').textContent = 'MAXIMUM ACTIVITY';
        document.getElementById('subFocusTime').textContent = '24H STRESS DETECTED';
        document.getElementById('subLatency').textContent = 'SYSTEM OVERLOAD';
        document.getElementById('subMeetingLoad').textContent = '100% UTILIZATION';

    } else {
        if (badge) badge.style.display = 'none';
        if (syncDot) syncDot.style.background = 'var(--success)';
    }
}

function resetToCalculating() {
    ['valContextSwitches', 'valFocusTime', 'valLatency', 'valMeetingLoad'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = '0.0';
    });
    ['subContextSwitches', 'subFocusTime', 'subLatency', 'subMeetingLoad'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = 'Updating...';
    });
}

let sessionTaskSwitches = 0;

function initEnhancedBehavior() {
    // 1. Predictive Alerts Transition
    const alertHeader = document.getElementById('alertText') || document.querySelector('.alert-card h4');
    const alertBody = document.querySelector('.alert-card p');
    
    if (alertHeader) {
        alertHeader.textContent = "Analyzing Data...";
        setTimeout(() => {
            alertHeader.textContent = "Pattern detected: 3 late-night work sessions this week";
            if (alertBody) alertBody.textContent = "Consider a recovery block tomorrow morning.";
            // Release the flag to allow real AI insights to take over eventually
            setTimeout(() => { isAnalyzing = false; }, 3000); 
        }, 2000);
    }

    // 2. Task Switch Counter Logic
    const taskSwitchBtn = document.getElementById('taskSwitchBtn') || document.getElementById('btnInjectTaskSwitch');
    if (taskSwitchBtn) {
        taskSwitchBtn.addEventListener('click', () => {
            sessionTaskSwitches++;
            const now = new Date().toLocaleTimeString();
            console.log(`[LOG] Task switch simulated at ${now}. Session total: ${sessionTaskSwitches}`);
            
            const taskCounter = document.getElementById('taskCounter');
            if (taskCounter) {
                taskCounter.textContent = `Task switches today: ${sessionTaskSwitches}`;
            }
        });
    }

    // 3. Late Night Work & Activity Log Logic
    const lateNightBtn = document.getElementById('lateNightBtn') || document.getElementById('btnInjectLateNight');
    if (lateNightBtn) {
        lateNightBtn.addEventListener('click', () => {
            const now = new Date().toLocaleTimeString();
            console.log(`⚠️ Late night work logged – past 10 PM`);
            
            const logContainer = document.getElementById('activityLog');
            if (logContainer) {
                const entry = document.createElement('div');
                entry.style.padding = '8px 12px';
                entry.style.marginBottom = '6px';
                entry.style.background = 'rgba(239, 68, 68, 0.1)';
                entry.style.borderLeft = '3px solid var(--danger)';
                entry.style.borderRadius = '4px';
                entry.style.fontSize = '0.75rem';
                entry.style.color = 'var(--text-primary)';
                entry.textContent = `[${now}] Late night work detected`;
                logContainer.prepend(entry);
            }
        });
    }

    // 4. Clear Log Behavior
    const clearLogBtn = document.getElementById('clearLogBtn');
    if (clearLogBtn) {
        clearLogBtn.addEventListener('click', () => {
            const activityLog = document.getElementById('activityLog');
            if (activityLog) activityLog.innerHTML = '';
        });
    }
}

let activeStreamTimeouts = [];

function initLiveStream() {
    const btnTask = document.getElementById('btnInjectTaskSwitch');
    const btnLate = document.getElementById('btnInjectLateNight');
    const btnStop = document.getElementById('btnStopStream');
    const btnClear = document.getElementById('btnClearStream');
    
    if (btnTask) {
        btnTask.addEventListener('click', () => {
            stopCurrentStream();
            startStream('task');
            simulateEvent('task_switch'); // Still log to DB
        });
    }
    
    if (btnLate) {
        btnLate.addEventListener('click', () => {
            stopCurrentStream();
            startStream('late');
            simulateEvent('late_night'); // Still log to DB
        });
    }
    
    if (btnStop) btnStop.addEventListener('click', stopCurrentStream);
    if (btnClear) btnClear.addEventListener('click', clearStream);
}

function startStream(type) {
    const indicator = document.getElementById('streamingIndicator');
    if (indicator) indicator.style.display = 'inline-block';
    
    let count = 0;
    const max = type === 'task' ? 6 : 5;
    const delay = type === 'task' ? 500 : 1000;
    
    const streamLogic = () => {
        if (count >= max) {
            stopCurrentStream();
            return;
        }
        
        const now = new Date().toLocaleTimeString();
        let message = "";
        
        if (type === 'task') {
            const tasks = ["Coding", "Emails", "Meeting", "Planning", "Debugging"];
            const task = tasks[Math.floor(Math.random() * tasks.length)];
            message = `[LIVE] Task switched → ${task} at ${now}`;
        } else {
            const score = Math.floor(Math.random() * 21) + 65;
            message = `[LIVE] ⚠️ Late session at ${now} — focus score ${score}%`;
        }
        
        addStreamEntry(message);
        count++;
        activeStreamTimeouts.push(setTimeout(streamLogic, delay));
    };
    
    streamLogic();
}

function addStreamEntry(text) {
    const consoleEl = document.getElementById('liveStreamConsole');
    if (!consoleEl) return;
    
    const entry = document.createElement('div');
    entry.className = 'stream-entry';
    entry.textContent = text;
    consoleEl.appendChild(entry);
    
    consoleEl.scrollTop = consoleEl.scrollHeight;
}

function stopCurrentStream() {
    activeStreamTimeouts.forEach(t => clearTimeout(t));
    activeStreamTimeouts = [];
    const indicator = document.getElementById('streamingIndicator');
    if (indicator) indicator.style.display = 'none';
}

function clearStream() {
    const consoleEl = document.getElementById('liveStreamConsole');
    if (consoleEl) consoleEl.innerHTML = '';
}
