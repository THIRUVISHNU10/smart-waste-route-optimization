const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');
const { db, initializeDatabase, seedDemoData } = require('./db/database');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

initializeDatabase();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
      if (body.length > 1e6) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return +(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 1.25).toFixed(2);
}

function nowTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function handleApi(req, res, pathname) {
  const method = req.method;

  // GET full application state
  if (method === 'GET' && pathname === '/api/state') {
    const depots = db.prepare('SELECT * FROM depots').all();
    const bins = db.prepare('SELECT * FROM bins ORDER BY id ASC').all();
    const roads = db.prepare('SELECT * FROM roads').all();
    const vehicles = db.prepare('SELECT * FROM vehicles ORDER BY id ASC').all();
    const history = db.prepare('SELECT * FROM collection_history ORDER BY id DESC').all();
    const notifications = db.prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 20').all();
    return sendJson(res, 200, { depots, bins, roads, vehicles, history, notifications });
  }

  // POST /api/bins — Add new bin & connect to nearest 2 nodes in road graph
  if (method === 'POST' && pathname === '/api/bins') {
    const body = await parseBody(req);
    const {
      id,
      location,
      zone = 'Central',
      waste_type = 'General',
      capacity = 1000,
      fill_percentage = 0,
      waiting_time = 0,
      lat = 12.9716,
      lng = 77.5946,
    } = body;

    if (!id || !location) {
      return sendJson(res, 400, { error: 'Bin ID and Location are required.' });
    }

    const existing = db.prepare('SELECT id FROM bins WHERE id = ?').get(id);
    if (existing) {
      return sendJson(res, 409, { error: `Bin ${id} already exists.` });
    }

    const fill = Math.max(0, Math.min(100, Number(fill_percentage)));
    const cap = Math.max(100, Number(capacity));
    const wait = Math.max(0, Number(waiting_time));

    db.prepare(
      `INSERT INTO bins (id, location, zone, waste_type, capacity, fill_percentage, waiting_time, lat, lng, last_collected)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, location, zone, waste_type, cap, fill, wait, Number(lat), Number(lng), nowTimestamp());

    // Connect new bin to nearest 2 existing nodes in the road graph
    const allNodes = [
      ...db.prepare('SELECT id, lat, lng FROM depots').all(),
      ...db.prepare('SELECT id, lat, lng FROM bins WHERE id != ?').all(id),
    ];
    allNodes.sort(
      (a, b) =>
        haversineKm(Number(lat), Number(lng), a.lat, a.lng) -
        haversineKm(Number(lat), Number(lng), b.lat, b.lng)
    );
    const insertRoad = db.prepare(
      'INSERT INTO roads (from_node, to_node, distance_km, road_name) VALUES (?, ?, ?, ?)'
    );
    for (const neighbor of allNodes.slice(0, 2)) {
      const dist = Math.max(0.4, haversineKm(Number(lat), Number(lng), neighbor.lat, neighbor.lng));
      insertRoad.run(id, neighbor.id, dist, `${location} Connector`);
    }

    if (fill >= 81) {
      db.prepare(
        'INSERT INTO notifications (title, message, type, is_read, created_at) VALUES (?, ?, ?, 0, ?)'
      ).run('High Fill Bin Added', `${id} (${location}) added at ${fill}% fill.`, 'warning', 'Just now');
    }

    return sendJson(res, 201, { ok: true, id });
  }

  // PUT /api/bins/:id — Update bin
  if (method === 'PUT' && pathname.startsWith('/api/bins/')) {
    const id = decodeURIComponent(pathname.slice('/api/bins/'.length));
    const existing = db.prepare('SELECT * FROM bins WHERE id = ?').get(id);
    if (!existing) return sendJson(res, 404, { error: 'Bin not found.' });

    const body = await parseBody(req);
    const location = body.location ?? existing.location;
    const zone = body.zone ?? existing.zone;
    const waste_type = body.waste_type ?? existing.waste_type;
    const capacity = Number(body.capacity ?? existing.capacity);
    const fill_percentage = Math.max(0, Math.min(100, Number(body.fill_percentage ?? existing.fill_percentage)));
    const waiting_time = Math.max(0, Number(body.waiting_time ?? existing.waiting_time));
    const lat = Number(body.lat ?? existing.lat);
    const lng = Number(body.lng ?? existing.lng);

    db.prepare(
      `UPDATE bins SET location = ?, zone = ?, waste_type = ?, capacity = ?, fill_percentage = ?, waiting_time = ?, lat = ?, lng = ?
       WHERE id = ?`
    ).run(location, zone, waste_type, capacity, fill_percentage, waiting_time, lat, lng, id);

    if (fill_percentage >= 85 && existing.fill_percentage < 85) {
      db.prepare(
        'INSERT INTO notifications (title, message, type, is_read, created_at) VALUES (?, ?, ?, 0, ?)'
      ).run('Overflow Alert', `${id} (${location}) reached ${fill_percentage}% capacity.`, 'critical', 'Just now');
    }

    return sendJson(res, 200, { ok: true });
  }

  // POST /api/bins/:id/collect — Collect a bin
  if (method === 'POST' && pathname.match(/^\/api\/bins\/[^/]+\/collect$/)) {
    const id = decodeURIComponent(pathname.split('/')[3]);
    const bin = db.prepare('SELECT * FROM bins WHERE id = ?').get(id);
    if (!bin) return sendJson(res, 404, { error: 'Bin not found.' });

    const body = await parseBody(req);
    const vehicle_id = body.vehicle_id || 'VEH-01';
    const distance_km = Number(body.distance_km || 1.8);
    const volume = Math.round((bin.capacity * bin.fill_percentage) / 100);
    const ts = nowTimestamp();

    db.prepare(
      'UPDATE bins SET fill_percentage = 0, waiting_time = 0, last_collected = ? WHERE id = ?'
    ).run(ts, id);

    db.prepare(
      `INSERT INTO collection_history (bin_id, location, waste_type, volume_collected, vehicle_id, distance_km, collected_at, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Completed')`
    ).run(id, bin.location, bin.waste_type, volume, vehicle_id, distance_km, ts);

    db.prepare(
      'INSERT INTO notifications (title, message, type, is_read, created_at) VALUES (?, ?, ?, 0, ?)'
    ).run('Bin Collected', `${id} (${bin.location}) emptied (${volume} L) by ${vehicle_id}.`, 'success', 'Just now');

    return sendJson(res, 200, { ok: true, volume });
  }

  // DELETE /api/bins/:id
  if (method === 'DELETE' && pathname.startsWith('/api/bins/')) {
    const id = decodeURIComponent(pathname.slice('/api/bins/'.length));
    db.prepare('DELETE FROM roads WHERE from_node = ? OR to_node = ?').run(id, id);
    const info = db.prepare('DELETE FROM bins WHERE id = ?').run(id);
    if (info.changes === 0) return sendJson(res, 404, { error: 'Bin not found.' });
    return sendJson(res, 200, { ok: true });
  }

  // POST /api/vehicles
  if (method === 'POST' && pathname === '/api/vehicles') {
    const body = await parseBody(req);
    const {
      id,
      vehicle_number,
      driver_name,
      capacity = 5000,
      status = 'Available',
      assigned_route = 'Unassigned',
      lat = 12.9756,
      lng = 77.6066,
    } = body;

    if (!id || !vehicle_number || !driver_name) {
      return sendJson(res, 400, { error: 'Vehicle ID, Number, and Driver Name are required.' });
    }
    const existing = db.prepare('SELECT id FROM vehicles WHERE id = ?').get(id);
    if (existing) return sendJson(res, 409, { error: `Vehicle ${id} already exists.` });

    db.prepare(
      `INSERT INTO vehicles (id, vehicle_number, driver_name, capacity, status, assigned_route, lat, lng)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, vehicle_number, driver_name, Number(capacity), status, assigned_route, Number(lat), Number(lng));

    return sendJson(res, 201, { ok: true });
  }

  // PUT /api/vehicles/:id
  if (method === 'PUT' && pathname.startsWith('/api/vehicles/')) {
    const id = decodeURIComponent(pathname.slice('/api/vehicles/'.length));
    const existing = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(id);
    if (!existing) return sendJson(res, 404, { error: 'Vehicle not found.' });

    const body = await parseBody(req);
    db.prepare(
      `UPDATE vehicles SET vehicle_number = ?, driver_name = ?, capacity = ?, status = ?, assigned_route = ?, lat = ?, lng = ?
       WHERE id = ?`
    ).run(
      body.vehicle_number ?? existing.vehicle_number,
      body.driver_name ?? existing.driver_name,
      Number(body.capacity ?? existing.capacity),
      body.status ?? existing.status,
      body.assigned_route ?? existing.assigned_route,
      Number(body.lat ?? existing.lat),
      Number(body.lng ?? existing.lng),
      id
    );
    return sendJson(res, 200, { ok: true });
  }

  // DELETE /api/vehicles/:id
  if (method === 'DELETE' && pathname.startsWith('/api/vehicles/')) {
    const id = decodeURIComponent(pathname.slice('/api/vehicles/'.length));
    const info = db.prepare('DELETE FROM vehicles WHERE id = ?').run(id);
    if (info.changes === 0) return sendJson(res, 404, { error: 'Vehicle not found.' });
    return sendJson(res, 200, { ok: true });
  }

  // POST /api/routes/complete — Complete a multi-stop optimized route
  if (method === 'POST' && pathname === '/api/routes/complete') {
    const body = await parseBody(req);
    const { bin_ids = [], vehicle_id = 'VEH-01', total_distance = 0 } = body;
    const ts = nowTimestamp();
    const perStopDist = bin_ids.length > 0 ? +(total_distance / bin_ids.length).toFixed(2) : 0;

    for (const binId of bin_ids) {
      const bin = db.prepare('SELECT * FROM bins WHERE id = ?').get(binId);
      if (bin) {
        const vol = Math.round((bin.capacity * bin.fill_percentage) / 100);
        db.prepare('UPDATE bins SET fill_percentage = 0, waiting_time = 0, last_collected = ? WHERE id = ?').run(ts, binId);
        db.prepare(
          `INSERT INTO collection_history (bin_id, location, waste_type, volume_collected, vehicle_id, distance_km, collected_at, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'Completed')`
        ).run(binId, bin.location, bin.waste_type, vol, vehicle_id, perStopDist, ts);
      }
    }

    db.prepare(
      'INSERT INTO notifications (title, message, type, is_read, created_at) VALUES (?, ?, ?, 0, ?)'
    ).run(
      'Optimized Route Completed',
      `${vehicle_id} collected ${bin_ids.length} bins over ${Number(total_distance).toFixed(2)} km.`,
      'success',
      'Just now'
    );

    return sendJson(res, 200, { ok: true, collected: bin_ids.length });
  }

  // POST /api/notifications/read
  if (method === 'POST' && pathname === '/api/notifications/read') {
    db.prepare('UPDATE notifications SET is_read = 1').run();
    return sendJson(res, 200, { ok: true });
  }

  // POST /api/reset
  if (method === 'POST' && pathname === '/api/reset') {
    seedDemoData();
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 404, { error: 'API endpoint not found.' });
}

function serveStatic(res, pathname) {
  let reqPath = pathname === '/' ? '/index.html' : pathname;
  const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(PUBLIC_DIR, safePath);

  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(fullPath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not Found');
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url, `http://${req.headers.host}`);
    const pathname = urlObj.pathname;

    if (pathname.startsWith('/api/')) {
      return await handleApi(req, res, pathname);
    }
    return serveStatic(res, pathname);
  } catch (err) {
    console.error('Server error:', err);
    return sendJson(res, 500, { error: err.message || 'Internal server error' });
  }
});

server.listen(PORT, () => {
  console.log(`Smart Waste Collection Route Optimization System running at http://localhost:${PORT}`);
});
