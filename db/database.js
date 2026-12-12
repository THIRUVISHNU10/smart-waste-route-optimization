const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'smart_waste.db');
const db = new DatabaseSync(dbPath);

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS depots (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      address TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bins (
      id TEXT PRIMARY KEY,
      location TEXT NOT NULL,
      zone TEXT NOT NULL,
      waste_type TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      fill_percentage INTEGER NOT NULL,
      waiting_time INTEGER NOT NULL DEFAULT 0,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      last_collected TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS roads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_node TEXT NOT NULL,
      to_node TEXT NOT NULL,
      distance_km REAL NOT NULL,
      road_name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vehicles (
      id TEXT PRIMARY KEY,
      vehicle_number TEXT NOT NULL,
      driver_name TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      status TEXT NOT NULL,
      assigned_route TEXT DEFAULT 'Unassigned',
      lat REAL NOT NULL,
      lng REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collection_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bin_id TEXT NOT NULL,
      location TEXT NOT NULL,
      waste_type TEXT NOT NULL,
      volume_collected INTEGER NOT NULL,
      vehicle_id TEXT NOT NULL,
      distance_km REAL DEFAULT 0,
      collected_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Completed'
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);
}

function seedDemoData() {
  db.exec(`
    DELETE FROM depots;
    DELETE FROM bins;
    DELETE FROM roads;
    DELETE FROM vehicles;
    DELETE FROM collection_history;
    DELETE FROM notifications;
  `);

  // 1 Central Collection Depot
  const insertDepot = db.prepare(
    'INSERT INTO depots (id, name, address, lat, lng) VALUES (?, ?, ?, ?, ?)'
  );
  insertDepot.run(
    'DEPOT-01',
    'Central Smart Waste Depot',
    'MG Road Civic Hub, Sector 1',
    12.9756,
    77.6066
  );

  // 15 Realistic Waste Collection Bins across city zones
  const bins = [
    ['BIN-101', 'Cubbon Park East Gate', 'Central', 'Organic', 1200, 92, 185, 12.9764, 77.5952, '2026-12-11 08:30'],
    ['BIN-102', 'Brigade Road Plaza', 'Commercial', 'Recyclable', 1000, 86, 150, 12.9718, 77.6075, '2026-12-11 10:15'],
    ['BIN-103', 'Indiranagar 100ft Rd', 'Residential', 'General', 1500, 74, 95, 12.9784, 77.6408, '2026-12-11 14:20'],
    ['BIN-104', 'Ulsoor Lake Promenade', 'Recreation', 'Organic', 1000, 42, 40, 12.9817, 77.6205, '2026-12-12 06:00'],
    ['BIN-105', 'Shivajinagar Market', 'Market', 'Organic', 2000, 95, 220, 12.9857, 77.6057, '2026-12-11 07:00'],
    ['BIN-106', 'Richmond Circle Hub', 'Commercial', 'General', 1200, 63, 75, 12.9662, 77.5993, '2026-12-11 16:45'],
    ['BIN-107', 'Koramangala 4th Block', 'Residential', 'Recyclable', 1500, 88, 165, 12.9352, 77.6245, '2026-12-11 09:10'],
    ['BIN-108', 'Lalbagh Main Entrance', 'Recreation', 'Organic', 1200, 35, 30, 12.9507, 77.5848, '2026-12-12 07:15'],
    ['BIN-109', 'Jayanagar Shopping Complex', 'Market', 'General', 1800, 81, 130, 12.9299, 77.5838, '2026-12-11 11:30'],
    ['BIN-110', 'Domlur Tech Park', 'IT Corridor', 'E-Waste', 800, 58, 85, 12.9609, 77.6387, '2026-12-11 15:00'],
    ['BIN-111', 'Halasuru Metro Station', 'Transit', 'Recyclable', 1000, 47, 50, 12.9767, 77.6269, '2026-12-12 05:45'],
    ['BIN-112', 'Majestic Bus Terminal', 'Transit', 'General', 2000, 91, 200, 12.9767, 77.5713, '2026-12-11 07:45'],
    ['BIN-113', 'Sadashivanagar Medical Hub', 'Healthcare', 'Hazardous', 600, 77, 140, 12.9982, 77.5802, '2026-12-11 12:00'],
    ['BIN-114', 'Vasanth Nagar Square', 'Residential', 'Recyclable', 1200, 28, 25, 12.9896, 77.5906, '2026-12-12 08:00'],
    ['BIN-115', 'Wilson Garden Cross', 'Residential', 'General', 1200, 68, 110, 12.9482, 77.5968, '2026-12-11 13:30'],
  ];

  const insertBin = db.prepare(
    `INSERT INTO bins (id, location, zone, waste_type, capacity, fill_percentage, waiting_time, lat, lng, last_collected)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const b of bins) {
    insertBin.run(...b);
  }

  // Simulated weighted road network connecting Depot & all 15 Bins
  // Multiple paths exist so Dijkstra's algorithm finds true shortest paths
  const roads = [
    ['DEPOT-01', 'BIN-101', 1.3, 'MG Road West'],
    ['DEPOT-01', 'BIN-102', 0.6, 'Brigade Link Rd'],
    ['DEPOT-01', 'BIN-104', 1.7, 'Kensington Rd'],
    ['DEPOT-01', 'BIN-105', 1.2, 'Cubbon Rd'],
    ['DEPOT-01', 'BIN-106', 1.4, 'Residency Rd'],
    ['DEPOT-01', 'BIN-111', 2.2, 'MG Road East'],
    ['BIN-101', 'BIN-105', 1.6, 'Raj Bhavan Rd'],
    ['BIN-101', 'BIN-106', 1.3, 'Kasturba Rd'],
    ['BIN-101', 'BIN-112', 2.7, 'Seshadri Rd'],
    ['BIN-101', 'BIN-114', 1.7, 'Palace Rd'],
    ['BIN-102', 'BIN-106', 1.1, 'Rhenius St'],
    ['BIN-102', 'BIN-110', 3.6, 'Victoria Rd'],
    ['BIN-102', 'BIN-111', 2.1, 'Trinity Circle Rd'],
    ['BIN-103', 'BIN-104', 2.3, 'CMH Rd'],
    ['BIN-103', 'BIN-110', 2.0, '100 Feet Rd'],
    ['BIN-103', 'BIN-111', 1.6, 'Swami Vivekananda Rd'],
    ['BIN-104', 'BIN-105', 1.8, 'St Johns Rd'],
    ['BIN-104', 'BIN-111', 0.9, 'Ulsoor Lake Rd'],
    ['BIN-105', 'BIN-114', 1.8, 'Queens Rd'],
    ['BIN-105', 'BIN-112', 3.9, 'KG Rd'],
    ['BIN-106', 'BIN-108', 2.4, 'Lalbagh Rd'],
    ['BIN-106', 'BIN-115', 2.1, 'Langford Rd'],
    ['BIN-107', 'BIN-110', 3.3, 'Inner Ring Rd'],
    ['BIN-107', 'BIN-115', 3.4, 'Hosur Main Rd'],
    ['BIN-107', 'BIN-109', 4.5, 'Outer 80ft Rd'],
    ['BIN-108', 'BIN-109', 2.4, 'RV Rd'],
    ['BIN-108', 'BIN-112', 3.3, 'JC Rd'],
    ['BIN-108', 'BIN-115', 1.4, 'Siddaiah Rd'],
    ['BIN-109', 'BIN-115', 2.6, 'Bannerghatta Link'],
    ['BIN-110', 'BIN-111', 2.2, 'Old Airport Rd'],
    ['BIN-112', 'BIN-113', 2.6, 'Sankey Rd'],
    ['BIN-112', 'BIN-114', 2.5, 'Race Course Rd'],
    ['BIN-113', 'BIN-114', 1.5, 'Mekhri Circle Rd'],
  ];

  const insertRoad = db.prepare(
    'INSERT INTO roads (from_node, to_node, distance_km, road_name) VALUES (?, ?, ?, ?)'
  );
  for (const r of roads) {
    insertRoad.run(...r);
  }

  // 3 Collection Vehicles
  const vehicles = [
    ['VEH-01', 'KA-01-SW-4012', 'Ramesh Kumar', 5000, 'En Route', 'Central Priority Loop', 12.9790, 77.6010],
    ['VEH-02', 'KA-01-SW-4088', 'Priya Nair', 4500, 'Available', 'Unassigned', 12.9756, 77.6066],
    ['VEH-03', 'KA-01-SW-4105', 'Arjun Mehta', 6000, 'Maintenance', 'Scheduled Bay 2', 12.9520, 77.5910],
  ];

  const insertVehicle = db.prepare(
    `INSERT INTO vehicles (id, vehicle_number, driver_name, capacity, status, assigned_route, lat, lng)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const v of vehicles) {
    insertVehicle.run(...v);
  }

  // Realistic Collection History (last 7 days)
  const history = [
    ['BIN-104', 'Ulsoor Lake Promenade', 'Organic', 920, 'VEH-01', 3.4, '2026-12-12 06:00', 'Completed'],
    ['BIN-111', 'Halasuru Metro Station', 'Recyclable', 850, 'VEH-02', 2.2, '2026-12-12 05:45', 'Completed'],
    ['BIN-108', 'Lalbagh Main Entrance', 'Organic', 1050, 'VEH-01', 4.1, '2026-12-12 07:15', 'Completed'],
    ['BIN-114', 'Vasanth Nagar Square', 'Recyclable', 980, 'VEH-02', 3.0, '2026-12-12 08:00', 'Completed'],
    ['BIN-103', 'Indiranagar 100ft Rd', 'General', 1320, 'VEH-01', 5.2, '2026-12-11 14:20', 'Completed'],
    ['BIN-110', 'Domlur Tech Park', 'E-Waste', 640, 'VEH-02', 4.8, '2026-12-11 15:00', 'Completed'],
    ['BIN-106', 'Richmond Circle Hub', 'General', 1100, 'VEH-01', 2.8, '2026-12-11 16:45', 'Completed'],
    ['BIN-115', 'Wilson Garden Cross', 'General', 960, 'VEH-03', 3.9, '2026-12-11 13:30', 'Completed'],
    ['BIN-109', 'Jayanagar Shopping Complex', 'General', 1620, 'VEH-01', 6.1, '2026-12-10 11:30', 'Completed'],
    ['BIN-105', 'Shivajinagar Market', 'Organic', 1850, 'VEH-02', 2.4, '2026-12-10 07:00', 'Completed'],
  ];

  const insertHistory = db.prepare(
    `INSERT INTO collection_history (bin_id, location, waste_type, volume_collected, vehicle_id, distance_km, collected_at, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const h of history) {
    insertHistory.run(...h);
  }

  // Initial Notifications
  const notifications = [
    ['Critical Fill Alert', 'BIN-105 (Shivajinagar Market) reached 95% capacity. Immediate dispatch recommended.', 'critical', 0, '10 mins ago'],
    ['Overflow Warning', 'BIN-101 (Cubbon Park East Gate) is at 92% fill level.', 'warning', 0, '25 mins ago'],
    ['High Priority Bin', 'BIN-112 (Majestic Bus Terminal) reached 91% fill level.', 'warning', 0, '42 mins ago'],
    ['Route Completed', 'VEH-02 completed morning recyclable collection at Vasanth Nagar Square.', 'success', 1, '2 hours ago'],
  ];

  const insertNotif = db.prepare(
    'INSERT INTO notifications (title, message, type, is_read, created_at) VALUES (?, ?, ?, ?, ?)'
  );
  for (const n of notifications) {
    insertNotif.run(...n);
  }
}

function initializeDatabase() {
  initSchema();
  const count = db.prepare('SELECT COUNT(*) as cnt FROM bins').get().cnt;
  if (count === 0) {
    seedDemoData();
  }
}

module.exports = {
  db,
  initializeDatabase,
  seedDemoData,
};
