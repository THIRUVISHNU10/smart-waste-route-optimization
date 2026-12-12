import { WeightedGraph } from '../algorithms/graph.js';
import { WastePriorityQueue, calculatePriorityScore } from '../algorithms/minHeap.js';
import { CollectionQueue } from '../algorithms/queue.js';
import { showToast } from '../components/toast.js';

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

async function apiFetch(url, options = {}) {
  setLoading(true);
  try {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  } finally {
    setLoading(false);
  }
}

export function rebuildDataStructures() {
  store.graph = WeightedGraph.fromCityData(store.depots, store.bins, store.roads);

  // Sync Priority Queue with bins >= 50% or keep existing queue synced
  store.priorityQueue.clear();
  for (const bin of store.bins) {
    if (bin.fill_percentage >= 50) {
      store.priorityQueue.enqueue(bin);
    }
  }

  // Seed request queue once if empty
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
