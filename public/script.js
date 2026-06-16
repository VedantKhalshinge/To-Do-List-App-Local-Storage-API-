/**
 * To-Do List App - Frontend Logic & Sync Engine
 * 
 * Author: Vedant Khalshinge
 * Copyright (c) 2026 Vedant Khalshinge. All Rights Reserved.
 * Unauthorized copying, modification, or distribution of this file is strictly prohibited.
 */

const LOCAL_STORAGE_KEY = 'todo_tasks';
const API_BASE = '/tasks';

let tasks = [];
let undoStack = [];
let isOnline = navigator.onLine;
let syncInterval;

// DOM
const form = document.getElementById('taskForm');
const taskInput = document.getElementById('taskInput');
const dueDateInput = document.getElementById('taskDueDate');
const priorityInput = document.getElementById('taskPriority');
const taskList = document.getElementById('taskList');
const searchInput = document.getElementById('searchInput');
const filterSelect = document.getElementById('filterSelect');
const sortSelect = document.getElementById('sortSelect');
const syncStatusDot = document.getElementById('syncStatusDot');
const syncStatusText = document.getElementById('syncStatusText');
const toastContainer = document.getElementById('toastContainer');
const emptyState = document.getElementById('emptyState');

function init() {
    loadLocal();
    render();
    setupEvents();
    syncLoop();
}

function loadLocal() {
    const data = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (data) {
        tasks = JSON.parse(data);
    }
}

function saveLocal() {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tasks));
}

function getTimestamp() {
    return new Date().toISOString();
}

function generateId() {
    return Date.now().toString() + Math.random().toString(36).substr(2, 9);
}

// Actions
function addTask(text, dueDate, priority) {
    const newTask = {
        id: generateId(),
        text,
        completed: false,
        dueDate,
        priority,
        createdAt: getTimestamp(),
        updatedAt: getTimestamp(),
        deleted: false,
        syncStatus: 'pending_create' // Local flag
    };
    pushUndo({ type: 'ADD', task: { ...newTask } });
    tasks.push(newTask);
    saveLocal();
    render();
    triggerImmediateSync();
}

function toggleTask(id) {
    const t = tasks.find(x => x.id === id);
    if (t) {
        pushUndo({ type: 'UPDATE', task: { ...t } });
        t.completed = !t.completed;
        t.updatedAt = getTimestamp();
        t.syncStatus = t.syncStatus === 'pending_create' ? 'pending_create' : 'pending_update';
        saveLocal();
        render();
        triggerImmediateSync();
    }
}

function editTask(id, newText) {
    if (!newText.trim()) return;
    const t = tasks.find(x => x.id === id);
    if (t && t.text !== newText) {
        pushUndo({ type: 'UPDATE', task: { ...t } });
        t.text = newText.trim();
        t.updatedAt = getTimestamp();
        t.syncStatus = t.syncStatus === 'pending_create' ? 'pending_create' : 'pending_update';
        saveLocal();
        render();
        triggerImmediateSync();
    }
}

function deleteTask(id) {
    const t = tasks.find(x => x.id === id);
    if (t) {
        pushUndo({ type: 'DELETE', task: { ...t } });
        t.deleted = true;
        t.updatedAt = getTimestamp();
        t.syncStatus = t.syncStatus === 'pending_create' ? 'pending_delete' : 'pending_update';
        saveLocal();
        render();
        triggerImmediateSync();
        showToast('Task deleted', () => undo());
    }
}

// Undo
function pushUndo(action) {
    undoStack.push(action);
    if (undoStack.length > 10) undoStack.shift();
}

function undo() {
    const last = undoStack.pop();
    if (!last) return;
    
    let t = tasks.find(x => x.id === last.task.id);
    if (last.type === 'ADD') {
        if (t) {
            t.deleted = true;
            t.updatedAt = getTimestamp();
            t.syncStatus = 'pending_update';
        }
    } else {
        if (t) {
            Object.assign(t, last.task);
            t.updatedAt = getTimestamp();
            t.syncStatus = 'pending_update';
        } else {
            tasks.push({ ...last.task, updatedAt: getTimestamp(), syncStatus: 'pending_update' });
        }
    }
    saveLocal();
    render();
    triggerImmediateSync();
}

// Render
function render() {
    taskList.innerHTML = '';
    const q = searchInput.value.toLowerCase();
    const filter = filterSelect.value;
    const sort = sortSelect.value;
    
    let active = tasks.filter(t => !t.deleted);
    
    // Search
    if (q) active = active.filter(t => t.text.toLowerCase().includes(q));
    
    // Filter
    if (filter === 'active') active = active.filter(t => !t.completed);
    if (filter === 'completed') active = active.filter(t => t.completed);
    if (filter === 'high-priority') active = active.filter(t => t.priority === 'high');
    
    if (active.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    } else {
        emptyState.classList.add('hidden');
    }
    
    // Sort
    active.sort((a, b) => {
        if (sort === 'created') return new Date(b.createdAt) - new Date(a.createdAt);
        if (sort === 'updated') return new Date(b.updatedAt) - new Date(a.updatedAt);
        if (sort === 'due') {
            if (!a.dueDate) return 1;
            if (!b.dueDate) return -1;
            return new Date(a.dueDate) - new Date(b.dueDate);
        }
        if (sort === 'priority') {
            const p = { high: 3, medium: 2, low: 1 };
            return p[b.priority] - p[a.priority];
        }
        return 0;
    });

    active.forEach(t => {
        const li = document.createElement('li');
        li.className = `task-card ${t.completed ? 'completed' : ''}`;
        
        const dueStr = t.dueDate ? new Date(t.dueDate).toLocaleDateString() : 'No due date';
        const updatedStr = new Date(t.updatedAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        
        li.innerHTML = `
            <input type="checkbox" class="task-checkbox" ${t.completed ? 'checked' : ''} onchange="toggleTask('${t.id}')">
            <div class="task-content">
                <div class="task-title" id="title-${t.id}">${escapeHtml(t.text)}</div>
                <div class="task-meta">
                    <span class="priority-badge">
                        <span class="priority-dot dot-${t.priority}"></span>
                        ${t.priority.charAt(0).toUpperCase() + t.priority.slice(1)}
                    </span>
                    <span>Due: ${dueStr}</span>
                    <span>Updated: ${updatedStr}</span>
                </div>
            </div>
            <div class="task-actions">
                <button class="btn-icon" onclick="startEdit('${t.id}')">Edit</button>
                <button class="btn-icon delete" onclick="deleteTask('${t.id}')">Delete</button>
            </div>
        `;
        taskList.appendChild(li);
    });
}

function escapeHtml(str) {
    return str.replace(/[&<>'"]/g, tag => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[tag] || tag));
}

window.startEdit = function(id) {
    const t = tasks.find(x => x.id === id);
    if (!t) return;
    const titleEl = document.getElementById(`title-${id}`);
    titleEl.innerHTML = `<input type="text" class="task-edit-input" id="edit-${id}" value="${escapeHtml(t.text)}">`;
    const inputEl = document.getElementById(`edit-${id}`);
    inputEl.focus();
    
    const save = () => {
        editTask(id, inputEl.value);
        render(); // Re-render to clear edit input
    };
    inputEl.addEventListener('blur', save);
    inputEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            inputEl.removeEventListener('blur', save);
            save();
        }
    });
};

function showToast(msg, onUndo) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = `<span>${msg}</span> ${onUndo ? '<button>Undo</button>' : ''}`;
    if (onUndo) {
        t.querySelector('button').onclick = () => { onUndo(); t.remove(); };
    }
    toastContainer.appendChild(t);
    setTimeout(() => {
        if (t.parentElement) {
            t.style.opacity = '0';
            setTimeout(() => t.remove(), 200);
        }
    }, 4000);
}

function setStatus(status) {
    syncStatusDot.className = `status-dot ${status}`;
    if (status === 'online') syncStatusText.textContent = 'Synced';
    if (status === 'syncing') syncStatusText.textContent = 'Syncing...';
    if (status === 'offline') syncStatusText.textContent = 'Offline';
}

// Differential Sync Engine
let syncLock = false;

async function performSync() {
    if (!navigator.onLine) {
        setStatus('offline');
        return;
    }
    if (syncLock) return;
    syncLock = true;
    setStatus('syncing');

    try {
        // 1. Fetch server state
        const res = await fetch(API_BASE);
        if (!res.ok) throw new Error('Fetch failed');
        const serverTasks = await res.json();
        const serverMap = new Map(serverTasks.map(x => [x.id, x]));

        let changesMade = false;

        // 2. Push local pending changes via individual REST calls
        for (let t of tasks) {
            if (t.syncStatus) {
                const sTask = serverMap.get(t.id);
                if (t.syncStatus === 'pending_create' || (!sTask && t.syncStatus !== 'pending_delete')) {
                    await fetch(API_BASE, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(t)
                    });
                } else if (t.syncStatus === 'pending_update' || t.syncStatus === 'pending_delete') {
                    if (t.deleted) {
                        await fetch(`${API_BASE}/${t.id}`, { method: 'DELETE' });
                    } else {
                        await fetch(`${API_BASE}/${t.id}`, {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(t)
                        });
                    }
                }
                t.syncStatus = null; 
                changesMade = true;
            }
        }

        // 3. Re-fetch or merge server changes down
        const updatedRes = await fetch(API_BASE);
        const latestServerTasks = await updatedRes.json();
        
        const localMap = new Map(tasks.map(x => [x.id, x]));
        for (let st of latestServerTasks) {
            const lt = localMap.get(st.id);
            if (!lt || st.updatedAt > lt.updatedAt) {
                if (lt) {
                    Object.assign(lt, st);
                } else {
                    tasks.push(st);
                }
                changesMade = true;
            }
        }

        if (changesMade) {
            saveLocal();
            render();
        }
        setStatus('online');
    } catch (e) {
        console.error('Sync failed', e);
        setStatus('offline');
    } finally {
        syncLock = false;
    }
}

function triggerImmediateSync() {
    performSync();
}

function syncLoop() {
    setInterval(performSync, 10000);
}

function setupEvents() {
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = taskInput.value.trim();
        if (text) {
            addTask(text, dueDateInput.value, priorityInput.value);
            taskInput.value = '';
            dueDateInput.value = '';
        }
    });

    searchInput.addEventListener('input', render);
    filterSelect.addEventListener('change', render);
    sortSelect.addEventListener('change', render);

    window.addEventListener('online', () => performSync());
    window.addEventListener('offline', () => setStatus('offline'));
}

window.toggleTask = toggleTask;
window.deleteTask = deleteTask;

init();
