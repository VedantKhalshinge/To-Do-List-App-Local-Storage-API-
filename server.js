/**
 * To-Do List App - Backend Server
 * 
 * Author: Vedant Khalshinge
 * Copyright (c) 2026 Vedant Khalshinge. All Rights Reserved.
 * Unauthorized copying, modification, or distribution of this file is strictly prohibited.
 */

const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 4000;
const DATA_FILE = path.join(__dirname, 'data', 'tasks.json');

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Ensure data directory and file exist
if (!fs.existsSync(path.dirname(DATA_FILE))) {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
}
if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([]));
}

// Helper to read tasks
const readTasks = () => {
    try {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error('Error reading tasks:', error);
        return [];
    }
};

// Helper to write tasks
const writeTasks = (tasks) => {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(tasks, null, 2));
    } catch (error) {
        console.error('Error writing tasks:', error);
    }
};

// GET /tasks -> Load all tasks
app.get('/tasks', (req, res) => {
    const tasks = readTasks();
    res.json(tasks);
});

// POST /tasks -> Save new task
app.post('/tasks', (req, res) => {
    const newTask = req.body;
    if (!newTask || !newTask.id) {
        return res.status(400).json({ error: 'Invalid task object' });
    }

    const tasks = readTasks();
    
    // Conflict resolution: Last edit wins (if ID somehow exists)
    const existingIndex = tasks.findIndex(t => t.id === newTask.id);
    if (existingIndex > -1) {
        if (newTask.updatedAt > tasks[existingIndex].updatedAt) {
            tasks[existingIndex] = newTask;
        }
    } else {
        tasks.push(newTask);
    }

    writeTasks(tasks);
    res.status(201).json(newTask);
});

// PUT /tasks/:id -> Update task
app.put('/tasks/:id', (req, res) => {
    const id = req.params.id;
    const updatedTask = req.body;

    if (!updatedTask || updatedTask.id !== id) {
        return res.status(400).json({ error: 'Invalid task object or ID mismatch' });
    }

    const tasks = readTasks();
    const existingIndex = tasks.findIndex(t => t.id === id);

    if (existingIndex > -1) {
        // Conflict resolution: Last edit wins
        if (updatedTask.updatedAt > tasks[existingIndex].updatedAt) {
            tasks[existingIndex] = updatedTask;
            writeTasks(tasks);
            res.json(tasks[existingIndex]);
        } else {
            // Server has newer version
            res.json(tasks[existingIndex]);
        }
    } else {
        // If updating a non-existent task, maybe it was created offline and we missed the POST
        tasks.push(updatedTask);
        writeTasks(tasks);
        res.status(201).json(updatedTask);
    }
});

// DELETE /tasks/:id -> Delete task
app.delete('/tasks/:id', (req, res) => {
    const id = req.params.id;
    const tasks = readTasks();
    
    const existingIndex = tasks.findIndex(t => t.id === id);
    if (existingIndex > -1) {
        // If we want hard delete:
        // tasks.splice(existingIndex, 1);
        
        // For sync purposes, if client sends DELETE, we can hard delete on server
        // BUT what if another client was offline? A hard delete means the server loses the record.
        // Let's implement soft delete for proper sync conflict resolution.
        tasks[existingIndex].deleted = true;
        tasks[existingIndex].updatedAt = new Date().toISOString();
        writeTasks(tasks);
        res.json({ message: 'Task deleted', task: tasks[existingIndex] });
    } else {
        res.status(404).json({ error: 'Task not found' });
    }
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
