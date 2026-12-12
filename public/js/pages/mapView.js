import { store } from '../data/api.js';

let fullMap = null;
let showRoads = true;
let showTrucks = true;
let priorityFilter = 'All';

export function renderMapView(container) {
  const result = store.lastRouteResult;

  container.innerHTML = `
    <div class="card" style="padding:16px;">
      <div class="toolbar" style="margin-bottom:12px;">
        <div class="toolbar-group">
          <select id="map-priority-filter" class="select">
            <option value="All" ${priorityFilter === 'All' ? 'selected' : ''}>Show All Bins (${store.bins.length})</option>
            <option value="Critical" ${priorityFilter === 'Critical' ? 'selected' : ''}>Critical / Full (81–100%)</option>
            <option value="Moderate" ${priorityFilter === 'Moderate' ? 'selected' : ''}>Moderate (51–80%)</option>
            <option value="Normal" ${priorityFilter === 'Normal' ? 'selected' : ''}>Normal (0–50%)</option>
          </select>
          <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;cursor:pointer;">
            <input type="checkbox" id="map-toggle-roads" ${showRoads ? 'checked' : ''} /> Simulated Road Graph
          </label>
          <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;cursor:pointer;">
            <input type="checkbox" id="map-toggle-trucks" ${showTrucks ? 'checked' : ''} /> Garbage Trucks (${store.vehicles.length})
          </label>
        </div>

        <div class="map-legend">
          <span class="legend-item"><span class="legend-dot" style="background:#0284C7;"></span> Depot</span>
          <span class="legend-item"><span class="legend-dot" style="background:#7C3AED;"></span> Truck</span>
          <span class="legend-item"><span class="legend-dot" style="background:#22C55E;"></span> 0–50%</span>
          <span class="legend-item"><span class="legend-dot" style="background:#FB923C;"></span> 51–80%</span>
          <span class="legend-item"><span class="legend-dot" style="background:#EF4444;"></span> 81–100%</span>
          ${result ? '<span class="legend-item"><span style="width:16px;height:3px;background:#16A34A;display:inline-block;"></span> Active Optimized Route</span>' : ''}
        </div>
      </div>

      <div id="city-full-map" class="map-container map-container-lg"></div>
    </div>
  `;

  document.getElementById('map-priority-filter')?.addEventListener('change', (e) => {
    priorityFilter = e.target.value;
    renderMapView(container);
  });
  document.getElementById('map-toggle-roads')?.addEventListener('change', (e) => {
    showRoads = e.target.checked;
    renderMapView(container);
  });
  document.getElementById('map-toggle-trucks')?.addEventListener('change', (e) => {
    showTrucks = e.target.checked;
    renderMapView(container);
  });

  initFullMap(result);
}

function initFullMap(result) {
  const mapEl = document.getElementById('city-full-map');
  if (!mapEl || !window.L) return;

  if (fullMap) {
    fullMap.remove();
    fullMap = null;
  }

  const center = store.depots[0] ? [store.depots[0].lat, store.depots[0].lng] : [12.9716, 77.5946];
  fullMap = window.L.map(mapEl).setView(center, 13);

  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(fullMap);

  const layer = window.L.layerGroup().addTo(fullMap);

  if (showRoads) {
    for (const r of store.roads) {
      const u = store.graph.getVertex(r.from_node);
      const v = store.graph.getVertex(r.to_node);
      if (u && v) {
        window.L.polyline(
          [
            [u.lat, u.lng],
            [v.lat, v.lng],
          ],
          { color: '#94A3B8', weight: 2, opacity: 0.55 }
        )
          .bindPopup(`${r.road_name} (${r.distance_km} km)`)
          .addTo(layer);
      }
    }
  }

  if (result) {
    const optCoords = result.optimizedRoute.fullPathNodes
      .map((id) => store.graph.getVertex(id))
      .filter(Boolean)
      .map((v) => [v.lat, v.lng]);
    if (optCoords.length > 1) {
      window.L.polyline(optCoords, { color: '#16A34A', weight: 5, opacity: 0.9 }).addTo(layer);
    }
  }

  for (const d of store.depots) {
    window.L.circleMarker([d.lat, d.lng], {
      radius: 12,
      fillColor: '#0284C7',
      color: '#fff',
      weight: 3,
      fillOpacity: 1,
    })
      .bindPopup(`<strong>${d.id}</strong><br/>${d.name}<br/>${d.address}`)
      .addTo(layer);
  }

  const optSeq = result ? result.optimizedRoute.binSequence : [];
  for (const b of store.bins) {
    if (priorityFilter === 'Critical' && b.fill_percentage < 81) continue;
    if (priorityFilter === 'Moderate' && (b.fill_percentage < 51 || b.fill_percentage > 80)) continue;
    if (priorityFilter === 'Normal' && b.fill_percentage > 50) continue;

    const color = b.fill_percentage >= 81 ? '#EF4444' : b.fill_percentage >= 51 ? '#FB923C' : '#22C55E';
    const seqIdx = optSeq.indexOf(b.id);
    window.L.circleMarker([b.lat, b.lng], {
      radius: 9,
      fillColor: color,
      color: seqIdx >= 0 ? '#1E293B' : '#fff',
      weight: seqIdx >= 0 ? 3 : 2,
      fillOpacity: 0.95,
    })
      .bindPopup(
        `<strong>${b.id}</strong> — ${b.location}<br/>Fill: <strong>${b.fill_percentage}%</strong> (${b.waste_type})<br/>Priority Score: ${b.score}${
          seqIdx >= 0 ? `<br/>Route Stop #${seqIdx + 1}` : ''
        }`
      )
      .addTo(layer);
  }

  if (showTrucks) {
    for (const v of store.vehicles) {
      const truckIcon = window.L.divIcon({
        className: 'truck-div-icon',
        html: `<div style="background:#7C3AED;color:#fff;padding:4px 8px;border-radius:999px;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.25);white-space:nowrap;">🚛 ${v.id}</div>`,
        iconSize: [70, 26],
        iconAnchor: [35, 13],
      });
      window.L.marker([v.lat, v.lng], { icon: truckIcon })
        .bindPopup(`<strong>${v.id}</strong> (${v.vehicle_number})<br/>Driver: ${v.driver_name}<br/>Status: ${v.status}<br/>Route: ${v.assigned_route}`)
        .addTo(layer);
    }
  }
}
