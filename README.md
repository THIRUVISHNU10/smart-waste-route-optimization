# Smart Waste Collection Route Optimization System

A modern, interactive Smart City web application demonstrating practical **Data Structures and Algorithms** (Weighted Graph with Adjacency List, Dijkstra's Shortest Path, Binary Min-Heap / Priority Queue, Sorting Algorithms, and FIFO Queue) for smart waste collection management.

## Tech Stack
- **Backend:** Node.js (`node:http` + built-in `node:sqlite` SQLite database — zero external npm dependencies required)
- **Frontend:** Modular ES6+ HTML, CSS, JavaScript
- **Maps:** Leaflet.js + OpenStreetMap
- **Charts:** Chart.js
- **Icons:** Lucide Icons

## Project Structure
```
├── package.json
├── server.js                     # REST API + SQLite persistence + static server
├── db/
│   └── database.js               # SQLite schema & demo data (15 bins, 3 vehicles, 1 depot, 33 roads)
└── public/
    ├── index.html                # Application shell
    ├── css/                      # variables.css, layout.css, components.css
    └── js/
        ├── app.js                # SPA router & bootstrap
        ├── algorithms/           # minHeap.js, graph.js, dijkstra.js, sorting.js, queue.js
        ├── components/           # sidebar.js, header.js, modal.js, toast.js
        ├── data/                 # api.js (state store, REST client, CSV export)
        └── pages/                # dashboard, bins, routes, priority, vehicles, analytics, dsaVisualizer, mapView, history
```

## How to Run Locally
1. Ensure **Node.js v22.5+** (tested on Node v26.13.1) is installed.
2. Open a terminal in the project root (`d:\data_structure`) and run:
   ```bash
   node server.js
   ```
3. Open your browser to:
   ```
   http://localhost:3000
   ```
