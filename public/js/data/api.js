import { WeightedGraph } from '../algorithms/graph.js';
import { WastePriorityQueue, calculatePriorityScore } from '../algorithms/minHeap.js';
import { CollectionQueue } from '../algorithms/queue.js';
import { showToast } from '../components/toast.js';
import { getInitialSeedData } from './seedData.js';

const LS_KEY = 'smart_waste_static_db_v1';
let useLocalFallback = false;

export const store = {
  depots: [],
  bins: [],
  roads: [],
  vehicles: [],
  history: [],
  notifications: [],
  graph: new WeightedGraph(),
  priorityQueue: new WastePriorityQueue(),
  requestQueue: new CollectionQueue(),
  lastRouteResult: null,
  globalSearch: '',
  currentPage: 'dashboard',
};

function setLoading(active) {
  const bar = document.getElementById('loading-bar');
  if (!bar) return;
  if (active) {
    bar.style.width = '65%';
  } else {
    bar.style.width = '100%';
    setTimeout(() => {
      bar.style.width = '0%';
    }, 240);
  }
}

function nowTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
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

function loadLocalDb() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore parse error and re-seed
  }
  const seed = getInitialSeedData();
  saveLocalDb(seed);
  return seed;
}

function saveLocalDb(dbState) {
  localStorage.setItem(LS_KEY, JSON.stringify(dbState));
}

function handleLocalApi(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(options.body) : {};
  const dbState = loadLocalDb();

  if (method === 'GET' && url === '/api/state') {
    return dbState;
  }

  if (method === 'POST' && url === '/api/bins') {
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
    if (!id || !location) throw new Error('Bin ID and Location are required.');
    if (dbState.bins.some((b) => b.id === id)) throw new Error(`Bin ${id} already exists.`);

    const fill = Math.max(0, Math.min(100, Number(fill_percentage)));
    dbState.bins.push({
      id,
      location,
      zone,
      waste_type,
      capacity: Math.max(100, Number(capacity)),
      fill_percentage: fill,
      waiting_time: Math.max(0, Number(waiting_time)),
      lat: Number(lat),
      lng: Number(lng),
      last_collected: nowTimestamp(),
    });

    const allNodes = [...dbState.depots, ...dbState.bins.filter((b) => b.id !== id)];
    allNodes.sort((a, b) => haversineKm(Number(lat), Number(lng), a.lat, a.lng) - haversineKm(Number(lat), Number(lng), b.lat, b.lng));
    for (const n of allNodes.slice(0, 2)) {
      const dist = Math.max(0.4, haversineKm(Number(lat), Number(lng), n.lat, n.lng));
      dbState.roads.push({ id: dbState.roads.length + 1, from_node: id, to_node: n.id, distance_km: dist, road_name: `${location} Connector` });
    }
    if (fill >= 81) {
      dbState.notifications.unshift({ id: Date.now(), title: 'High Fill Bin Added', message: `${id} (${location}) added at ${fill}% fill.`, type: 'warning', is_read: 0, created_at: 'Just now' });
    }
    saveLocalDb(dbState);
    return { ok: true, id };
  }

  if (method === 'POST' && /^\/api\/bins\/[^/]+\/collect$/.test(url)) {
    const id = decodeURIComponent(url.split('/')[3]);
    const bin = dbState.bins.find((b) => b.id === id);
    if (!bin) throw new Error('Bin not found.');
    const vehicle_id = body.vehicle_id || 'VEH-01';
    const distance_km = Number(body.distance_km || 1.8);
    const volume = Math.round((bin.capacity * bin.fill_percentage) / 100);
    const ts = nowTimestamp();
    bin.fill_percentage = 0;
    bin.waiting_time = 0;
    bin.last_collected = ts;
    dbState.history.unshift({ id: (dbState.history[0]?.id || 0) + 1, bin_id: id, location: bin.location, waste_type: bin.waste_type, volume_collected: volume, vehicle_id, distance_km, collected_at: ts, status: 'Completed' });
    dbState.notifications.unshift({ id: Date.now(), title: 'Bin Collected', message: `${id} (${bin.location}) emptied (${volume} L) by ${vehicle_id}.`, type: 'success', is_read: 0, created_at: 'Just now' });
    saveLocalDb(dbState);
    return { ok: true, volume };
  }

  if (method === 'PUT' && url.startsWith('/api/bins/')) {
    const id = decodeURIComponent(url.slice('/api/bins/'.length));
    const bin = dbState.bins.find((b) => b.id === id);
    if (!bin) throw new Error('Bin not found.');
    Object.assign(bin, {
      location: body.location ?? bin.location,
      zone: body.zone ?? bin.zone,
      waste_type: body.waste_type ?? bin.waste_type,
      capacity: Number(body.capacity ?? bin.capacity),
      fill_percentage: Math.max(0, Math.min(100, Number(body.fill_percentage ?? bin.fill_percentage))),
      waiting_time: Math.max(0, Number(body.waiting_time ?? bin.waiting_time)),
      lat: Number(body.lat ?? bin.lat),
      lng: Number(body.lng ?? bin.lng),
    });
    saveLocalDb(dbState);
    return { ok: true };
  }

  if (method === 'DELETE' && url.startsWith('/api/bins/')) {
    const id = decodeURIComponent(url.slice('/api/bins/'.length));
    dbState.bins = dbState.bins.filter((b) => b.id !== id);
    dbState.roads = dbState.roads.filter((r) => r.from_node !== id && r.to_node !== id);
    saveLocalDb(dbState);
    return { ok: true };
  }

  if (method === 'POST' && url === '/api/vehicles') {
    const { id, vehicle_number, driver_name, capacity = 5000, status = 'Available', assigned_route = 'Unassigned', lat = 12.9756, lng = 77.6066 } = body;
    if (!id || !vehicle_number || !driver_name) throw new Error('Vehicle ID, Number, and Driver Name are required.');
    if (dbState.vehicles.some((v) => v.id === id)) throw new Error(`Vehicle ${id} already exists.`);
    dbState.vehicles.push({ id, vehicle_number, driver_name, capacity: Number(capacity), status, assigned_route, lat: Number(lat), lng: Number(lng) });
    saveLocalDb(dbState);
    return { ok: true };
  }

  if (method === 'PUT' && url.startsWith('/api/vehicles/')) {
    const id = decodeURIComponent(url.slice('/api/vehicles/'.length));
    const v = dbState.vehicles.find((x) => x.id === id);
    if (!v) throw new Error('Vehicle not found.');
    Object.assign(v, {
      vehicle_number: body.vehicle_number ?? v.vehicle_number,
      driver_name: body.driver_name ?? v.driver_name,
      capacity: Number(body.capacity ?? v.capacity),
      status: body.status ?? v.status,
      assigned_route: body.assigned_route ?? v.assigned_route,
    });
    saveLocalDb(dbState);
    return { ok: true };
  }

  if (method === 'DELETE' && url.startsWith('/api/vehicles/')) {
    const id = decodeURIComponent(url.slice('/api/vehicles/'.length));
    dbState.vehicles = dbState.vehicles.filter((v) => v.id !== id);
    saveLocalDb(dbState);
    return { ok: true };
  }

  if (method === 'POST' && url === '/api/routes/complete') {
    const { bin_ids = [], vehicle_id = 'VEH-01', total_distance = 0 } = body;
    const ts = nowTimestamp();
    const perStopDist = bin_ids.length > 0 ? +(total_distance / bin_ids.length).toFixed(2) : 0;
    for (const binId of bin_ids) {
      const bin = dbState.bins.find((b) => b.id === binId);
      if (bin) {
        const vol = Math.round((bin.capacity * bin.fill_percentage) / 100);
        bin.fill_percentage = 0;
        bin.waiting_time = 0;
        bin.last_collected = ts;
        dbState.history.unshift({ id: (dbState.history[0]?.id || 0) + 1, bin_id: binId, location: bin.location, waste_type: bin.waste_type, volume_collected: vol, vehicle_id, distance_km: perStopDist, collected_at: ts, status: 'Completed' });
      }
    }
    dbState.notifications.unshift({ id: Date.now(), title: 'Optimized Route Completed', message: `${vehicle_id} collected ${bin_ids.length} bins over ${Number(total_distance).toFixed(2)} km.`, type: 'success', is_read: 0, created_at: 'Just now' });
    saveLocalDb(dbState);
    return { ok: true, collected: bin_ids.length };
  }

  if (method === 'POST' && url === '/api/notifications/read') {
    dbState.notifications.forEach((n) => { n.is_read = 1; });
    saveLocalDb(dbState);
    return { ok: true };
  }

  if (method === 'POST' && url === '/api/reset') {
    const seed = getInitialSeedData();
    saveLocalDb(seed);
    return { ok: true };
  }

  throw new Error('Endpoint not supported in static mode');
}

async function apiFetch(url, options = {}) {
  setLoading(true);
  try {
    if (useLocalFallback) {
      return handleLocalApi(url, options);
    }
    try {
      const apiPath = url.startsWith('/') ? `.${url}` : url;
      const res = await fetch(apiPath, {
        headers: { 'Content-Type': 'application/json' },
        ...options,
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Static host detected');
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data;
    } catch (err) {
      if (err.message === 'Static host detected' || err.name === 'TypeError' || err.message.includes('Failed to fetch')) {
        useLocalFallback = true;
        return handleLocalApi(url, options);
      }
      throw err;
    }
  } finally {
    setLoading(false);
  }
}

export function rebuildDataStructures() {
  store.graph = WeightedGraph.fromCityData(store.depots, store.bins, store.roads);

  store.priorityQueue.clear();
  for (const bin of store.bins) {
    if (bin.fill_percentage >= 50) {
      store.priorityQueue.enqueue(bin);
    }
  }

  if (store.requestQueue.isEmpty()) {
    const highBins = store.bins
      .filter((b) => b.fill_percentage >= 75)
      .slice(0, 4);
    for (const b of highBins) {
      store.requestQueue.enqueue({
        reqId: `REQ-${b.id.split('-')[1]}`,
        binId: b.id,
        location: b.location,
        fill: b.fill_percentage,
        wasteType: b.waste_type,
      });
    }
  }
}

export async function refreshState() {
  const data = await apiFetch('/api/state');
  store.depots = data.depots || [];
  store.bins = (data.bins || []).map((b) => ({
    ...b,
    ...calculatePriorityScore(b),
  }));
  store.roads = data.roads || [];
  store.vehicles = data.vehicles || [];
  store.history = data.history || [];
  store.notifications = data.notifications || [];
  rebuildDataStructures();
  return store;
}

export async function createBin(payload) {
  await apiFetch('/api/bins', { method: 'POST', body: JSON.stringify(payload) });
  await refreshState();
  showToast(`Bin ${payload.id} added and connected to road graph.`, 'success');
}

export async function updateBin(id, payload) {
  await apiFetch(`/api/bins/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  await refreshState();
  showToast(`Bin ${id} updated.`, 'success');
}

export async function deleteBin(id) {
  await apiFetch(`/api/bins/${encodeURIComponent(id)}`, { method: 'DELETE' });
  await refreshState();
  showToast(`Bin ${id} removed.`, 'info');
}

export async function collectSingleBin(id, vehicleId = 'VEH-01', distanceKm = 1.8) {
  const res = await apiFetch(`/api/bins/${encodeURIComponent(id)}/collect`, {
    method: 'POST',
    body: JSON.stringify({ vehicle_id: vehicleId, distance_km: distanceKm }),
  });
  await refreshState();
  showToast(`Collected ${id} (${res.volume} L) via ${vehicleId}.`, 'success');
}

export async function createVehicle(payload) {
  await apiFetch('/api/vehicles', { method: 'POST', body: JSON.stringify(payload) });
  await refreshState();
  showToast(`Vehicle ${payload.id} added to fleet.`, 'success');
}

export async function updateVehicle(id, payload) {
  await apiFetch(`/api/vehicles/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  await refreshState();
  showToast(`Vehicle ${id} updated.`, 'success');
}

export async function deleteVehicle(id) {
  await apiFetch(`/api/vehicles/${encodeURIComponent(id)}`, { method: 'DELETE' });
  await refreshState();
  showToast(`Vehicle ${id} removed.`, 'info');
}

export async function completeOptimizedRoute(binIds, vehicleId, totalDistance) {
  await apiFetch('/api/routes/complete', {
    method: 'POST',
    body: JSON.stringify({ bin_ids: binIds, vehicle_id: vehicleId, total_distance: totalDistance }),
  });
  await refreshState();
  showToast(`Route completed! ${binIds.length} bins collected by ${vehicleId}.`, 'success');
}

export async function markNotificationsRead() {
  await apiFetch('/api/notifications/read', { method: 'POST' });
  await refreshState();
}

export async function resetDemoData() {
  await apiFetch('/api/reset', { method: 'POST' });
  store.lastRouteResult = null;
  store.requestQueue.clear();
  await refreshState();
  showToast('Demo data reset to initial 15 bins, 3 vehicles, and 1 depot.', 'info');
}

export function downloadCollectionReportCSV() {
  const headers = ['Log ID', 'Bin ID', 'Location', 'Waste Type', 'Volume Collected (L)', 'Vehicle ID', 'Distance (km)', 'Collected At', 'Status'];
  const rows = store.history.map((h) => [
    h.id,
    h.bin_id,
    `"${String(h.location).replace(/"/g, '""')}"`,
    h.waste_type,
    h.volume_collected,
    h.vehicle_id,
    h.distance_km,
    h.collected_at,
    h.status,
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `smart-waste-collection-report-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Collection report CSV downloaded.', 'success');
}
