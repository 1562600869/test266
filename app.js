const API_BASE = '/api';
let exercises = [];
let plans = [];
let records = [];
let weights = [];
let trainingSets = [];

document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    loadAllData();
    document.getElementById('weightDate').valueAsDate = new Date();
    document.getElementById('planStartDate').valueAsDate = new Date();
});

function initTabs() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tabId = btn.dataset.tab;
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(tabId).classList.add('active');
            
            if (tabId === 'progress') {
                updatePRList();
            }
        });
    });
}

async function api(url, options = {}) {
    const response = await fetch(`${API_BASE}${url}`, {
        headers: { 'Content-Type': 'application/json' },
        ...options
    });
    return response.json();
}

async function loadAllData() {
    exercises = await api('/exercises');
    plans = await api('/plans');
    records = await api('/records');
    weights = await api('/weights');
    const todayPlan = await api('/plans/today');
    
    renderExercises();
    renderPlans();
    renderRecords();
    updateStats();
    populateExerciseSelects();
    drawWeightChart();
    renderTodayPlan(todayPlan);
}

function populateExerciseSelects() {
    const selects = ['trainingExercise', 'progressExercise'];
    selects.forEach(selectId => {
        const select = document.getElementById(selectId);
        if (!select) return;
        const firstOption = select.options[0];
        select.innerHTML = '';
        if (firstOption) select.appendChild(firstOption);
        exercises.forEach(ex => {
            const option = document.createElement('option');
            option.value = ex.id;
            option.textContent = ex.name;
            select.appendChild(option);
        });
    });
}

function filterExercises() {
    const muscle = document.getElementById('muscleFilter').value;
    renderExercises(muscle);
}

function renderExercises(filterMuscle = '') {
    const container = document.getElementById('exercisesList');
    let filtered = exercises;
    if (filterMuscle) {
        filtered = exercises.filter(e => e.muscleGroup === filterMuscle);
    }
    
    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">🏋️</div>
                <p>暂无动作数据</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = filtered.map(ex => `
        <div class="exercise-card">
            <h4>${ex.name}${ex.isCustom ? '<span class="custom-badge">自定义</span>' : ''}</h4>
            <div class="exercise-meta">
                <span>${ex.muscleGroup}</span>
                <span>${ex.type}</span>
            </div>
            ${ex.videoUrl ? `<a href="${ex.videoUrl}" target="_blank">📺 查看教学视频</a>` : ''}
            ${ex.isCustom ? `
                <div class="actions" style="margin-top: 10px;">
                    <button class="btn btn-danger btn-small" onclick="deleteExercise(${ex.id})">删除</button>
                </div>
            ` : ''}
        </div>
    `).join('');
}

function showAddExerciseModal() {
    document.getElementById('exerciseModal').classList.add('show');
}

async function saveExercise(e) {
    e.preventDefault();
    const data = {
        name: document.getElementById('exerciseName').value,
        muscleGroup: document.getElementById('exerciseMuscle').value,
        type: document.getElementById('exerciseType').value,
        videoUrl: document.getElementById('exerciseVideo').value
    };
    
    await api('/exercises', {
        method: 'POST',
        body: JSON.stringify(data)
    });
    
    closeModal('exerciseModal');
    await loadAllData();
}

async function deleteExercise(id) {
    if (confirm('确定删除此动作？')) {
        await api(`/exercises/${id}`, { method: 'DELETE' });
        await loadAllData();
    }
}

function showAddPlanModal() {
    document.getElementById('planModal').classList.add('show');
}

function generatePlanDays() {
    const weeks = parseInt(document.getElementById('planWeeks').value);
    const days = parseInt(document.getElementById('planDays').value);
    const container = document.getElementById('planDaysContainer');
    
    let html = '';
    for (let w = 1; w <= weeks; w++) {
        for (let d = 1; d <= days; d++) {
            html += `
                <div class="day-plan" data-week="${w}" data-day="${d}">
                    <h4>第${w}周 - 第${d}天</h4>
                    <div id="plan-exercises-${w}-${d}"></div>
                    <button type="button" class="btn btn-secondary btn-small" onclick="addPlanExercise(${w}, ${d})">+ 添加动作</button>
                </div>
            `;
        }
    }
    container.innerHTML = html;
}

function addPlanExercise(week, day) {
    const container = document.getElementById(`plan-exercises-${week}-${day}`);
    const div = document.createElement('div');
    div.className = 'exercise-row';
    div.innerHTML = `
        <select class="plan-exercise-select">
            <option value="">选择动作</option>
            ${exercises.map(e => `<option value="${e.id}">${e.name}</option>`).join('')}
        </select>
        <input type="number" placeholder="组数" min="1" value="3" class="plan-sets">
        <input type="number" placeholder="次数" min="1" value="10" class="plan-reps">
        <input type="number" placeholder="建议重量(kg)" min="0" step="0.5" class="plan-weight">
        <button type="button" class="remove-btn" onclick="this.parentElement.remove()">-</button>
    `;
    container.appendChild(div);
}

async function savePlan(e) {
    e.preventDefault();
    const name = document.getElementById('planName').value;
    const startDate = document.getElementById('planStartDate').value;
    const weeks = parseInt(document.getElementById('planWeeks').value);
    const daysPerWeek = parseInt(document.getElementById('planDays').value);
    
    const daysData = [];
    document.querySelectorAll('.day-plan').forEach(dayEl => {
        const week = parseInt(dayEl.dataset.week);
        const day = parseInt(dayEl.dataset.day);
        const planExercises = [];
        
        dayEl.querySelectorAll('.exercise-row').forEach(row => {
            const exId = row.querySelector('.plan-exercise-select').value;
            const ex = exercises.find(e => e.id == exId);
            if (exId) {
                planExercises.push({
                    exerciseId: exId,
                    exerciseName: ex ? ex.name : '',
                    sets: parseInt(row.querySelector('.plan-sets').value),
                    reps: parseInt(row.querySelector('.plan-reps').value),
                    suggestedWeight: parseFloat(row.querySelector('.plan-weight').value) || 0
                });
            }
        });
        
        if (planExercises.length > 0) {
            daysData.push({ week, day, exercises: planExercises });
        }
    });
    
    const planData = {
        name,
        startDate,
        weeks,
        daysPerWeek,
        days: daysData,
        createdAt: new Date().toISOString()
    };
    
    await api('/plans', {
        method: 'POST',
        body: JSON.stringify(planData)
    });
    
    closeModal('planModal');
    await loadAllData();
}

function renderTodayPlan(todayPlan) {
    const container = document.getElementById('todayPlanContent');
    
    if (!todayPlan || todayPlan.length === 0) {
        container.innerHTML = '<p style="color: #999;">今日暂无训练计划</p>';
        return;
    }
    
    container.innerHTML = todayPlan.map(plan => `
        <div class="plan-card">
            <div class="plan-header">
                <h4>${plan.planName}</h4>
                <span style="color: #666;">第${plan.dayIndex + 1}天</span>
            </div>
            <div class="plan-exercises">
                ${plan.exercises.map(ex => `
                    <div class="exercise-item">
                        <strong>${ex.exerciseName}</strong>
                        <span>${ex.sets}组 × ${ex.reps}次</span>
                        ${ex.suggestedWeight > 0 ? `<span>建议: ${ex.suggestedWeight}kg</span>` : ''}
                    </div>
                `).join('')}
            </div>
            <button class="btn btn-primary btn-small" onclick="startPlanTraining(${plan.planId})" style="margin-top: 10px;">
                开始训练
            </button>
        </div>
    `).join('');
}

function renderPlans() {
    const container = document.getElementById('plansList');
    
    if (plans.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📋</div>
                <p>暂无训练计划，点击上方按钮创建</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = plans.map(plan => `
        <div class="plan-card">
            <div class="plan-header">
                <h3>${plan.name}</h3>
                <div class="actions">
                    <button class="btn btn-primary btn-small" onclick="startPlanTraining(${plan.id})">开始训练</button>
                    <button class="btn btn-danger btn-small" onclick="deletePlan(${plan.id})">删除</button>
                </div>
            </div>
            <div class="plan-meta">
                <span>📅 ${plan.weeks}周循环</span>
                <span>🏋️ 每周${plan.daysPerWeek}天</span>
            </div>
            <div class="plan-days">
                ${(plan.days || []).map(d => `
                    <div class="plan-day">
                        <h4>第${d.week}周 - 第${d.day}天</h4>
                        <div class="plan-exercises">
                            ${d.exercises.map(e => `<span class="plan-exercise">${e.exerciseName} ${e.sets}×${e.reps}</span>`).join('')}
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>
    `).join('');
}

function startPlanTraining(planId) {
    const plan = plans.find(p => p.id === planId);
    if (!plan) return;
    startQuickTraining();
}

async function deletePlan(id) {
    if (confirm('确定删除此计划？')) {
        await api(`/plans/${id}`, { method: 'DELETE' });
        await loadAllData();
    }
}

function startQuickTraining() {
    trainingSets = [];
    document.getElementById('trainingSetsContainer').innerHTML = '';
    document.getElementById('trainingExercise').value = '';
    document.getElementById('trainingModal').classList.add('show');
}

function addTrainingSet() {
    const exId = document.getElementById('trainingExercise').value;
    if (!exId) {
        alert('请先选择动作');
        return;
    }
    
    const ex = exercises.find(e => e.id == exId);
    const setNum = trainingSets.length + 1;
    trainingSets.push({ exerciseId: exId, exerciseName: ex.name });
    
    const container = document.getElementById('trainingSetsContainer');
    const div = document.createElement('div');
    div.className = 'training-set';
    div.dataset.index = setNum - 1;
    div.innerHTML = `
        <span class="set-number">第${setNum}组</span>
        <input type="number" placeholder="重量(kg)" step="0.5" min="0" class="set-weight">
        <input type="number" placeholder="次数" min="1" class="set-reps">
        <button type="button" class="remove-btn" onclick="removeTrainingSet(${setNum - 1})">-</button>
    `;
    container.appendChild(div);
}

function removeTrainingSet(index) {
    trainingSets.splice(index, 1);
    document.querySelectorAll('.training-set').forEach((el, i) => {
        el.dataset.index = i;
        el.querySelector('.set-number').textContent = `第${i + 1}组`;
        el.querySelector('.remove-btn').onclick = () => removeTrainingSet(i);
    });
}

async function saveTrainingRecord() {
    const sets = [];
    document.querySelectorAll('.training-set').forEach((el, index) => {
        const weight = parseFloat(el.querySelector('.set-weight').value) || 0;
        const reps = parseInt(el.querySelector('.set-reps').value) || 0;
        if (weight > 0 || reps > 0) {
            sets.push({
                ...trainingSets[index],
                weight,
                reps,
                completed: true
            });
        }
    });
    
    if (sets.length === 0) {
        alert('请至少填写一组数据');
        return;
    }
    
    await api('/records', {
        method: 'POST',
        body: JSON.stringify({ sets, createdAt: new Date().toISOString() })
    });
    
    closeModal('trainingModal');
    await loadAllData();
}

function renderRecords() {
    const container = document.getElementById('recordsList');
    
    if (records.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📝</div>
                <p>暂无训练记录，开始你的第一次训练吧！</p>
            </div>
        `;
        return;
    }
    
    const sortedRecords = [...records].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    container.innerHTML = sortedRecords.map(record => {
        const date = new Date(record.createdAt);
        const dateStr = date.toLocaleDateString('zh-CN');
        const timeStr = date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
        
        return `
            <div class="record-card">
                <div class="record-header">
                    <h3>📅 ${dateStr} ${timeStr}</h3>
                </div>
                <div class="record-sets">
                    ${record.sets.map(s => `
                        <div class="set-item">
                            <span>${s.exerciseName}${s.is_pr ? ' 🏆 PR' : ''}</span>
                            <span>${s.weight}kg</span>
                            <span>${s.reps}次</span>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }).join('');
}

async function updateStats() {
    const stats = await api('/stats');
    document.getElementById('weeklyFrequency').textContent = stats.weeklyFrequency;
    document.getElementById('monthlyVolume').textContent = stats.monthlyVolume;
    document.getElementById('streak').textContent = stats.streak;
}

function recordWeight() {
    document.getElementById('weightModal').classList.add('show');
}

async function saveWeight(e) {
    e.preventDefault();
    const data = {
        date: document.getElementById('weightDate').value,
        value: parseFloat(document.getElementById('weightValue').value)
    };
    
    await api('/weights', {
        method: 'POST',
        body: JSON.stringify(data)
    });
    
    closeModal('weightModal');
    await loadAllData();
}

function drawWeightChart() {
    const canvas = document.getElementById('weightChart');
    if (!canvas || weights.length === 0) return;
    
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    const padding = 50;
    
    ctx.clearRect(0, 0, width, height);
    
    const sortedWeights = [...weights].sort((a, b) => new Date(a.date) - new Date(b.date));
    const weightValues = sortedWeights.map(w => w.value);
    const minWeight = Math.min(...weightValues) - 2;
    const maxWeight = Math.max(...weightValues) + 2;
    
    const chartWidth = width - padding * 2;
    const chartHeight = height - padding * 2;
    
    ctx.strokeStyle = '#e0e0e0';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 5; i++) {
        const y = padding + (chartHeight / 5) * i;
        ctx.beginPath();
        ctx.moveTo(padding, y);
        ctx.lineTo(width - padding, y);
        ctx.stroke();
        
        const value = maxWeight - ((maxWeight - minWeight) / 5) * i;
        ctx.fillStyle = '#666';
        ctx.font = '12px Arial';
        ctx.fillText(value.toFixed(1) + 'kg', 10, y + 4);
    }
    
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#667eea');
    gradient.addColorStop(1, '#764ba2');
    
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 3;
    ctx.beginPath();
    
    sortedWeights.forEach((w, i) => {
        const x = padding + (chartWidth / (sortedWeights.length - 1 || 1)) * i;
        const y = padding + chartHeight - ((w.value - minWeight) / (maxWeight - minWeight)) * chartHeight;
        
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.stroke();
    
    ctx.fillStyle = '#667eea';
    sortedWeights.forEach((w, i) => {
        const x = padding + (chartWidth / (sortedWeights.length - 1 || 1)) * i;
        const y = padding + chartHeight - ((w.value - minWeight) / (maxWeight - minWeight)) * chartHeight;
        
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
    });
}

function updateProgressChart() {
    const exId = document.getElementById('progressExercise').value;
    if (!exId) return;
    
    const ex = exercises.find(e => e.id == exId);
    const exRecords = [];
    
    records.forEach(r => {
        r.sets.forEach(s => {
            if (s.exerciseId == exId && s.weight > 0) {
                exRecords.push({
                    date: new Date(r.createdAt),
                    weight: s.weight
                });
            }
        });
    });
    
    if (exRecords.length === 0) {
        alert('该动作暂无训练记录');
        return;
    }
    
    exRecords.sort((a, b) => a.date - b.date);
    
    const canvas = document.getElementById('progressChart');
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    const padding = 50;
    
    ctx.clearRect(0, 0, width, height);
    
    const weightValues = exRecords.map(r => r.weight);
    const minWeight = Math.min(...weightValues) - 5;
    const maxWeight = Math.max(...weightValues) + 5;
    
    const chartWidth = width - padding * 2;
    const chartHeight = height - padding * 2;
    
    ctx.strokeStyle = '#e0e0e0';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 5; i++) {
        const y = padding + (chartHeight / 5) * i;
        ctx.beginPath();
        ctx.moveTo(padding, y);
        ctx.lineTo(width - padding, y);
        ctx.stroke();
        
        const value = maxWeight - ((maxWeight - minWeight) / 5) * i;
        ctx.fillStyle = '#666';
        ctx.font = '12px Arial';
        ctx.fillText(value.toFixed(1) + 'kg', 10, y + 4);
    }
    
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#11998e');
    gradient.addColorStop(1, '#38ef7d');
    
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 3;
    ctx.beginPath();
    
    exRecords.forEach((rec, i) => {
        const x = padding + (chartWidth / (exRecords.length - 1 || 1)) * i;
        const y = padding + chartHeight - ((rec.weight - minWeight) / (maxWeight - minWeight)) * chartHeight;
        
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.stroke();
    
    ctx.fillStyle = '#11998e';
    exRecords.forEach((rec, i) => {
        const x = padding + (chartWidth / (exRecords.length - 1 || 1)) * i;
        const y = padding + chartHeight - ((rec.weight - minWeight) / (maxWeight - minWeight)) * chartHeight;
        
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
    });
}

function updatePRList() {
    const prMap = {};
    
    records.forEach(r => {
        r.sets.forEach(s => {
            if (s.weight > 0) {
                if (!prMap[s.exerciseName] || s.weight > prMap[s.exerciseName]) {
                    prMap[s.exerciseName] = s.weight;
                }
            }
        });
    });
    
    const container = document.getElementById('prRecords');
    const prs = Object.entries(prMap).sort((a, b) => b[1] - a[1]);
    
    if (prs.length === 0) {
        container.innerHTML = '<p style="color: #999;">暂无个人记录，继续加油！</p>';
        return;
    }
    
    container.innerHTML = prs.map(([name, weight]) => `
        <div class="pr-item">
            <span class="pr-exercise">🏆 ${name}</span>
            <span class="pr-weight">${weight} kg</span>
        </div>
    `).join('');
}

async function generateReport() {
    const result = await api('/report');
    document.getElementById('reportContent').textContent = result.report;
    document.getElementById('reportModal').classList.add('show');
}

function copyReport() {
    const content = document.getElementById('reportContent').textContent;
    navigator.clipboard.writeText(content).then(() => {
        alert('报告已复制到剪贴板！');
    });
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('show');
}

document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.classList.remove('show');
        }
    });
});
