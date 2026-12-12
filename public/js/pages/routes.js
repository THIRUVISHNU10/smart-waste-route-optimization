import { store, completeOptimizedRoute, updateVehicle } from '../data/api.js';
import { optimizeCollectionRoute } from '../algorithms/dijkstra.js';
import { showToast } from '../components/toast.js';

let routeMap = null;
let routeLayerGroup = null;
let selectedBinIds = new Set();

function ensureDefaultSelection() {
  if (selectedBinIds.size === 0) {
    // Pre-select high-fill bins (>= 75%) for immediate demonstration
    store.bins
      .filter((b) => b.fill_percentage >= 75)
      .slice(0, 6)
      .forEach((b) => selectedBinIds.add(b.id));
  }
}

export function renderRoutes(container) {
  ensureDefaultSelection();

  const depot = store.depots[0];
  const result = store.lastRouteResult;

  container.innerHTML = `
    <div style="margin-bottom:16px;padding:12px 16px;border-radius:12px;background:var(--secondary-light);border:1px solid #BAE6FD;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
      <div style="display:flex;align-items:center;gap:10px;font-size:12.5px;color:var(--secondary-dark);font-weight:600;">
        <i data-lucide="info" style="width:17px;height:17px;flex-shrink:0;"></i>
        <span><strong>Simulated Road Network:</strong> Distances & edges are modeled in an Adjacency List Graph (${store.graph.getAllVertices().length} vertices, ${store.roads.length} weighted edges) — computed client-side with Dijkstra's Algorithm + Min-Heap + 2-Opt, distinct from external live-traffic APIs.</span>
      </div>
      <span class="badge badge-purple">O((V + E) log V)</span>
    </div>

    <div class="grid-split-route">
      <!-- Left Control Panel -->
      <div class="card">
        <div class="card-header" style="margin-bottom:12px;">
          <div>
            <div class="card-title"><i data-lucide="sliders-horizontal" style="width:17px;height:17px;color:var(--primary);"></i> Route Configuration</div>
            <div class="card-subtitle">Select depot & target waste bins</div>
          </div>
        </div>

        <div class="form-field" style="margin-bottom:14px;">
          <label>Starting Collection Depot</label>
          <select id="route-depot-select" class="select">
            ${store.depots
              .map((d) => `<option value="${d.id}">${d.id} — ${d.name}</option>`)
              .join('')}
          </select>
        </div>

        <div class="form-field" style="margin-bottom:14px;">
          <label>Assign Vehicle (Optional for Dispatch)</label>
          <select id="route-vehicle-select" class="select">
            ${store.vehicles
              .map((v) => `<option value="${v.id}">${v.id} (${v.driver_name}) — ${v.status}</option>`)
              .join('')}
          </select>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <label style="font-size:12px;font-weight:700;color:var(--text-secondary);">Select Collection Bins (${selectedBinIds.size})</label>
          <div style="display:flex;gap:6px;">
            <button id="preset-full" class="btn btn-outline btn-sm">Full (≥80%)</button>
            <button id="preset-top5" class="btn btn-outline btn-sm">Top 5</button>
            <button id="preset-clear" class="btn btn-outline btn-sm">Clear</button>
          </div>
        </div>

        <div style="max-height:280px;overflow-y:auto;border:1px solid var(--border);border-radius:10px;padding:8px;display:flex;flex-direction:column;gap:6px;margin-bottom:14px;background:var(--bg-page);">
          ${store.bins
            .map((b) => {
              const checked = selectedBinIds.has(b.id) ? 'checked' : '';
              const badgeCls = b.fill_percentage >= 81 ? 'badge-red' : b.fill_percentage >= 51 ? 'badge-orange' : 'badge-green';
              return `
                <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:8px;background:#fff;border:1px solid var(--border-light);cursor:pointer;">
                  <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                    <input type="checkbox" class="route-bin-cb" value="${b.id}" ${checked} />
                    <span class="mono" style="font-weight:700;font-size:12px;">${b.id}</span>
                    <span style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${b.location}</span>
                  </div>
                  <span class="badge ${badgeCls}">${b.fill_percentage}%</span>
                </label>
              `;
            })
            .join('')}
        </div>

        <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:600;margin-bottom:14px;cursor:pointer;">
          <input type="checkbox" id="route-return-depot" checked />
          Return to Depot after final bin
        </label>

        <button id="calc-route-btn" class="btn btn-primary" style="width:100%;padding:11px;">
          <i data-lucide="zap" style="width:16px;height:16px;"></i> Calculate Shortest Optimized Route
        </button>

        ${
          result
            ? `
          <button id="complete-route-btn" class="btn btn-secondary" style="width:100%;padding:10px;margin-top:10px;">
            <i data-lucide="check-circle-2" style="width:16px;height:16px;"></i> Dispatch & Complete Collection
          </button>
        `
            : ''
        }
      </div>

      <!-- Right Results & Map -->
      <div style="display:flex;flex-direction:column;gap:20px;">
        ${
          result
            ? `
          <div class="card">
            <div class="card-header" style="margin-bottom:12px;">
              <div>
                <div class="card-title"><i data-lucide="bar-chart-2" style="width:17px;height:17px;color:var(--primary);"></i> Route Optimization Results</div>
                <div class="card-subtitle">Original visiting order vs Dijkstra + Nearest-Neighbor + 2-Opt</div>
              </div>
              <span class="badge badge-green">-${result.percentageImprovement}% Distance</span>
            </div>

            <div class="route-compare-grid">
              <div class="metric-tile">
                <div class="label">Optimized Distance</div>
                <div class="value" style="color:var(--primary-dark);">${result.optimizedRoute.totalDistance} km</div>
                <div style="font-size:11px;color:var(--text-muted);">Original: ${result.originalRoute.totalDistance} km</div>
              </div>
              <div class="metric-tile">
                <div class="label">Est. Travel Time</div>
                <div class="value" style="color:var(--secondary-dark);">${result.optimizedRoute.estimatedTimeMinutes} min</div>
                <div style="font-size:11px;color:var(--text-muted);">Original: ${result.originalRoute.estimatedTimeMinutes} min</div>
              </div>
              <div class="metric-tile">
                <div class="label">Distance Saved</div>
                <div class="value" style="color:var(--accent-dark);">${result.distanceSaved} km</div>
                <div style="font-size:11px;color:var(--text-muted);">Fuel & CO₂ reduced</div>
              </div>
              <div class="metric-tile">
                <div class="label">Improvement</div>
                <div class="value" style="color:var(--purple-dark);">${result.percentageImprovement}%</div>
                <div style="font-size:11px;color:var(--text-muted);">${result.optimizedRoute.binSequence.length} bins served</div>
              </div>
            </div>

            <div style="margin-bottom:12px;">
              <div style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-bottom:6px;">Optimized Collection Sequence:</div>
              <div class="sequence-list">
                ${result.optimizedRoute.stopOrder
                  .map((id, idx) => {
                    const isDepot = id === result.depotId;
                    return `
                      <span class="seq-chip ${isDepot ? 'depot' : ''}">
                        <span class="step-num" style="${isDepot ? 'background:var(--secondary-dark);' : ''}">${isDepot ? 'D' : idx}</span>
                        <span class="mono">${id}</span>
                      </span>
                      ${idx < result.optimizedRoute.stopOrder.length - 1 ? '<span style="color:var(--text-muted);">→</span>' : ''}
                    `;
                  })
                  .join('')}
              </div>
            </div>

            <div style="font-size:12px;color:var(--text-secondary);background:var(--bg-page);padding:10px 12px;border-radius:10px;border:1px solid var(--border);">
              <strong>Full Road-Graph Traversal:</strong>
              <span class="mono">${result.optimizedRoute.fullPathNodes.join(' → ')}</span>
            </div>
          </div>
        `
            : `
          <div class="card" style="text-align:center;padding:28px;">
            <i data-lucide="route" style="width:34px;height:34px;color:var(--primary);margin-bottom:8px;"></i>
            <h3 style="font-size:16px;font-weight:700;">Ready to Optimize</h3>
            <p style="color:var(--text-muted);font-size:13px;margin-top:4px;">Select at least 1 waste bin on the left and click <strong>Calculate Shortest Optimized Route</strong>.</p>
          </div>
        `
        }

        <div class="card">
          <div class="card-header" style="margin-bottom:10px;">
            <div class="card-title"><i data-lucide="map" style="width:17px;height:17px;color:var(--secondary);"></i> Visual Route Map (Leaflet + OpenStreetMap)</div>
          </div>
          <div id="route-leaflet-map" class="map-container"></div>
          <div class="map-legend" style="margin-top:12px;">
            <span class="legend-item"><span class="legend-dot" style="background:#0284C7;"></span> Depot</span>
            <span class="legend-item"><span class="legend-dot" style="background:#22C55E;"></span> Bin 0–50%</span>
            <span class="legend-item"><span class="legend-dot" style="background:#FB923C;"></span> Bin 51–80%</span>
            <span class="legend-item"><span class="legend-dot" style="background:#EF4444;"></span> Bin 81–100%</span>
            <span class="legend-item"><span style="width:18px;height:3px;background:#22C55E;display:inline-block;"></span> Optimized Route</span>
            <span class="legend-item"><span style="width:18px;height:3px;border-top:3px dashed #FB923C;display:inline-block;"></span> Original Route</span>
          </div>
        </div>
      </div>
    </div>
  `;

  // Wire checkboxes & presets
  container.querySelectorAll('.route-bin-cb').forEach((cb) => {
    cb.addEventListener('change', () => {
      if (cb.checked) selectedBinIds.add(cb.value);
      else selectedBinIds.delete(cb.value);
    });
  });

  document.getElementById('preset-full')?.addEventListener('click', () => {
    selectedBinIds = new Set(store.bins.filter((b) => b.fill_percentage >= 80).map((b) => b.id));
    renderRoutes(container);
  });

  document.getElementById('preset-top5')?.addEventListener('click', () => {
    selectedBinIds = new Set(
      [...store.bins].sort((a, b) => b.score - a.score).slice(0, 5).map((b) => b.id)
    );
    renderRoutes(container);
  });

  document.getElementById('preset-clear')?.addEventListener('click', () => {
    selectedBinIds.clear();
    store.lastRouteResult = null;
    renderRoutes(container);
  });

  document.getElementById('calc-route-btn')?.addEventListener('click', () => {
    if (selectedBinIds.size === 0) {
      showToast('Please select at least one collection bin.', 'warning');
      return;
    }
    const depotId = document.getElementById('route-depot-select')?.value || depot?.id;
    const returnToDepot = document.getElementById('route-return-depot')?.checked ?? true;
    const res = optimizeCollectionRoute(store.graph, depotId, [...selectedBinIds], returnToDepot);
    store.lastRouteResult = res;
    showToast(
      `Optimized! Saved ${res.distanceSaved} km (${res.percentageImprovement}% improvement).`,
      'success'
    );
    renderRoutes(container);
  });

  document.getElementById('complete-route-btn')?.addEventListener('click', async () => {
    if (!store.lastRouteResult) return;
    const vehicleId = document.getElementById('route-vehicle-select')?.value || 'VEH-01';
    const seq = store.lastRouteResult.optimizedRoute.binSequence;
    const dist = store.lastRouteResult.optimizedRoute.totalDistance;
    await updateVehicle(vehicleId, {
      status: 'En Route',
      assigned_route: `${seq.slice(0, 3).join('→')} (${dist} km)`,
    });
    await completeOptimizedRoute(seq, vehicleId, dist);
    renderRoutes(container);
  });

  initRouteMap(result);
  if (window.lucide) window.lucide.createIcons({ nodes: [container] });
}

function initRouteMap(result) {
  const mapEl = document.getElementById('route-leaflet-map');
  if (!mapEl || !window.L) return;

  if (routeMap) {
    routeMap.remove();
    routeMap = null;
  }

  const center = store.depots[0] ? [store.depots[0].lat, store.depots[0].lng] : [12.9716, 77.5946];
  routeMap = window.L.map(mapEl).setView(center, 13);

  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(routeMap);

  routeLayerGroup = window.L.layerGroup().addTo(routeMap);

  // Draw simulated road network lightly
  for (const r of store.roads) {
    const u = store.graph.getVertex(r.from_node);
    const v = store.graph.getVertex(r.to_node);
    if (u && v) {
      window.L.polyline(
        [
          [u.lat, u.lng],
          [v.lat, v.lng],
        ],
        { color: '#CBD5E1', weight: 2, opacity: 0.7 }
      ).addTo(routeLayerGroup);
    }
  }

  // Draw Original Route (dashed orange) & Optimized Route (solid mint green)
  if (result) {
    const origCoords = result.originalRoute.fullPathNodes
      .map((id) => store.graph.getVertex(id))
      .filter(Boolean)
      .map((v) => [v.lat, v.lng]);

    if (origCoords.length > 1) {
      window.L.polyline(origCoords, {
        color: '#FB923C',
        weight: 4,
        dashArray: '8, 8',
        opacity: 0.85,
      })
        .bindPopup(`Original Route: ${result.originalRoute.totalDistance} km`)
        .addTo(routeLayerGroup);
    }

    const optCoords = result.optimizedRoute.fullPathNodes
      .map((id) => store.graph.getVertex(id))
      .filter(Boolean)
      .map((v) => [v.lat, v.lng]);

    if (optCoords.length > 1) {
      window.L.polyline(optCoords, {
        color: '#16A34A',
        weight: 5,
        opacity: 0.95,
      })
        .bindPopup(`Optimized Route: ${result.optimizedRoute.totalDistance} km`)
        .addTo(routeLayerGroup);
    }
  }

  // Depot Marker
  for (const d of store.depots) {
    window.L.circleMarker([d.lat, d.lng], {
      radius: 11,
      fillColor: '#0284C7',
      color: '#FFFFFF',
      weight: 3,
      fillOpacity: 1,
    })
      .bindPopup(`<strong>${d.id}</strong><br/>${d.name}`)
      .addTo(routeLayerGroup);
  }

  // Bin Markers
  const optSeq = result ? result.optimizedRoute.binSequence : [];
  for (const b of store.bins) {
    const color = b.fill_percentage >= 81 ? '#EF4444' : b.fill_percentage >= 51 ? '#FB923C' : '#22C55E';
    const stopIndex = optSeq.indexOf(b.id);
    const marker = window.L.circleMarker([b.lat, b.lng], {
      radius: stopIndex >= 0 ? 10 : 7,
      fillColor: color,
      color: stopIndex >= 0 ? '#1E293B' : '#FFFFFF',
      weight: stopIndex >= 0 ? 3 : 2,
      fillOpacity: 0.95,
    }).bindPopup(
      `<strong>${b.id}</strong> (${b.location})<br/>Fill: ${b.fill_percentage}% • ${b.waste_type}${
        stopIndex >= 0 ? `<br/><strong>Stop #${stopIndex + 1}</strong>` : ''
      }`
    );
    marker.addTo(routeLayerGroup);
  }
}
