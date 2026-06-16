const http = require('http');
const { spawn } = require('child_process');

const server = spawn('node', ['server.js']);

server.stdout.on('data', (data) => {
    const output = data.toString();
    console.log('Server Output:', output);
    if (output.includes('Server is running')) {
        console.log('Testing GET /api/tasks');
        http.get('http://localhost:4000/api/tasks', (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => {
                console.log('GET Response:', body);
                
                console.log('Testing POST /api/tasks/sync');
                const postData = JSON.stringify([{
                    id: '1', text: 'Test Task', completed: false, priority: 'high', 
                    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), deleted: false
                }]);
                
                const req = http.request('http://localhost:4000/api/tasks/sync', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Content-Length': Buffer.byteLength(postData)
                    }
                }, (postRes) => {
                    let postBody = '';
                    postRes.on('data', chunk => postBody += chunk);
                    postRes.on('end', () => {
                        console.log('POST Response:', postBody);
                        server.kill();
                        process.exit(0);
                    });
                });
                
                req.on('error', (e) => {
                    console.error('POST Error:', e);
                    server.kill();
                    process.exit(1);
                });
                
                req.write(postData);
                req.end();
            });
        }).on('error', (e) => {
            console.error('GET Error:', e);
            server.kill();
            process.exit(1);
        });
    }
});

server.stderr.on('data', (data) => {
    console.error('Server Error:', data.toString());
});
