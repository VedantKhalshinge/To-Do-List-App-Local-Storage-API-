const http = require('http');

const API_URL = 'http://localhost:4000/tasks';

function request(url, options, body = null) {
    return new Promise((resolve, reject) => {
        const req = http.request(url, options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode, data: JSON.parse(data || '{}') });
                } catch(e) {
                    resolve({ status: res.statusCode, data });
                }
            });
        });
        
        req.on('error', reject);
        
        if (body) {
            req.write(JSON.stringify(body));
        }
        req.end();
    });
}

async function runTests() {
    console.log('--- Starting Full API Test ---');
    try {
        // 1. GET /tasks
        console.log('1. Testing GET /tasks');
        let res = await request(API_URL, { method: 'GET' });
        console.log(`Status: ${res.status}. Data length: ${Array.isArray(res.data) ? res.data.length : 'unknown'}`);
        if (res.status !== 200 || !Array.isArray(res.data)) throw new Error('GET /tasks failed');

        // 2. POST /tasks
        console.log('\n2. Testing POST /tasks');
        const taskId = 'test-' + Date.now();
        const newTask = {
            id: taskId,
            text: 'Automated Test Task',
            completed: false,
            priority: 'medium',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            deleted: false
        };
        res = await request(API_URL, { 
            method: 'POST', 
            headers: { 'Content-Type': 'application/json' } 
        }, newTask);
        console.log(`Status: ${res.status}. Task ID: ${res.data.id}`);
        if (res.status !== 201 || res.data.id !== taskId) throw new Error('POST /tasks failed');

        // 3. PUT /tasks/:id
        console.log('\n3. Testing PUT /tasks/:id');
        const updatedTask = { ...newTask, completed: true, updatedAt: new Date().toISOString() };
        res = await request(`${API_URL}/${taskId}`, { 
            method: 'PUT', 
            headers: { 'Content-Type': 'application/json' } 
        }, updatedTask);
        console.log(`Status: ${res.status}. Task completed: ${res.data.completed}`);
        if (res.status !== 200 || res.data.completed !== true) throw new Error('PUT /tasks/:id failed');

        // 4. DELETE /tasks/:id
        console.log('\n4. Testing DELETE /tasks/:id');
        res = await request(`${API_URL}/${taskId}`, { method: 'DELETE' });
        console.log(`Status: ${res.status}. Deleted state: ${res.data.task ? res.data.task.deleted : 'unknown'}`);
        if (res.status !== 200 || res.data.task.deleted !== true) throw new Error('DELETE /tasks/:id failed');

        console.log('\n--- All API Tests Passed Successfully! ---');
    } catch (e) {
        console.error('\nTest Failed:', e.message);
        process.exit(1);
    }
}

runTests();
