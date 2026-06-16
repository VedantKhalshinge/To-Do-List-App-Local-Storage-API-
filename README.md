# Minimalist To-Do List App

**Author:** Vedant Khalshinge  
**Copyright:** © 2026 Vedant Khalshinge. All Rights Reserved.

## Overview
A handcrafted, full-stack To-Do list application featuring a minimalist design, robust offline capabilities, and a differential synchronization engine. 

## Features
- **Frontend**: Vanilla JS, HTML, CSS (No frameworks)
- **Backend**: Node.js, Express, `fs` module
- **Sync Engine**: Implements 'Last Edit Wins' conflict resolution using differential REST endpoints.
- **Offline First**: Instantly updates UI via `localStorage` and quietly syncs with the backend when the network returns.
- **Tools**: Includes sorting, filtering, priority badges, and inline task editing.

## Setup
1. `npm install`
2. `node server.js`
3. Navigate to `http://localhost:4000`

---
*Notice: This project is proprietary. Unauthorized copying, distribution, or modification is strictly prohibited.*
