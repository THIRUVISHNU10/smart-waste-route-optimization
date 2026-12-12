import { store } from '../data/api.js';

let analyticsCharts = [];

function clearCharts() {
  analyticsCharts.forEach((c) => c.destroy());
  analyticsCharts = [];
}

export function renderAnalytics(container) {
  clearCharts();

  // Compute live waste type distribution from bins + history
  const typeCounts = { Organic: 0, Recyclable: 0, General: 0, 'E-Waste': 0, Hazardous: 0 };
  for (const b of store.bins) {
    typeCounts[b.waste_type] = (typeCounts[b.waste_type] || 0) + 1;
  }

  // Compute vehicle performance from history
  const vehicleVol = {};
  for (const v of store.vehicles) vehicleVol[v.id] = 0;
  for (const h of store.history) {
    vehicleVol[h.vehicle_id] = (vehicleVol[h.vehicle_id] || 0) + h.volume_collected;
  }

  const optDist = store.lastRouteResult ? store.lastRouteResult.optimizedRoute.totalDistance : 14.8;
  const origDist = store.lastRouteResult ? store.lastRouteResult.originalRoute.totalDistance : 21.4;

  container.innerHTML = `
    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title"><i data-lucide="calendar" style="width:17px;height:17px;color:var(--primary);"></i> Daily Waste Collection (Liters)</div>
            <div class="card-subtitle">Hourly/day-of-week pickup volume</div>
          </div>
        </div>
        <div class="chart-box"><canvas id="an-daily"></canvas></div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title"><i data-lucide="calendar-range" style="width:17px;height:17px;color:var(--secondary);"></i> Weekly Waste Collection (Tons)</div>
            <div class="card-subtitle">Last 6 weeks collection volume</div>
          </div>
        </div>
        <div class="chart-box"><canvas id="an-weekly"></canvas></div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title"><i data-lucide="bar-chart-3" style="width:17px;height:17px;color:var(--purple);"></i> Monthly Waste Collection (Tons)</div>
            <div class="card-subtitle">6-month smart city waste trend</div>
          </div>
        </div>
        <div class="chart-box"><canvas id="an-monthly"></canvas></div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title"><i data-lucide="pie-chart" style="width:17px;height:17px;color:var(--accent);"></i> Waste Type Distribution</div>
            <div class="card-subtitle">Live breakdown across ${store.bins.length} monitored bins</div>
          </div>
        </div>
        <div class="chart-box"><canvas id="an-types"></canvas></div>
      </div>
    </div>

    <div class="grid-3">
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title"><i data-lucide="truck" style="width:17px;height:17px;color:var(--primary);"></i> Vehicle Performance</div>
            <div class="card-subtitle">Total volume collected (L) per truck</div>
          </div>
        </div>
        <div class="chart-box"><canvas id="an-vehicles"></canvas></div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title"><i data-lucide="gauge" style="width:17px;height:17px;color:var(--secondary);"></i> Collection Efficiency (%)</div>
            <div class="card-subtitle">On-time pickup rate before overflow</div>
          </div>
        </div>
        <div class="chart-box"><canvas id="an-efficiency"></canvas></div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title"><i data-lucide="route" style="width:17px;height:17px;color:var(--purple);"></i> Route Distance Comparison</div>
            <div class="card-subtitle">Original vs Dijkstra + 2-Opt (km)</div>
          </div>
        </div>
        <div class="chart-box"><canvas id="an-route-cmp"></canvas></div>
      </div>
    </div>
  `;

  const C = window.Chart;
  if (!C) return;

  analyticsCharts.push(
    new C(document.getElementById('an-daily'), {
      type: 'bar',
      data: {
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        datasets: [{ label: 'Collected (L)', data: [5800, 6400, 6100, 7200, 7800, 8100, 7400], backgroundColor: '#22C55E', borderRadius: 6 }],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } },
    })
  );

  analyticsCharts.push(
    new C(document.getElementById('an-weekly'), {
      type: 'line',
      data: {
        labels: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4', 'Wk 5', 'Wk 6'],
        datasets: [{ label: 'Tons', data: [42.5, 45.1, 43.8, 48.2, 51.0, 49.4], borderColor: '#38BDF8', backgroundColor: 'rgba(56,189,248,0.18)', fill: true, tension: 0.35 }],
      },
      options: { responsive: true, maintainAspectRatio: false },
    })
  );

  analyticsCharts.push(
    new C(document.getElementById('an-monthly'), {
      type: 'bar',
      data: {
        labels: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
        datasets: [{ label: 'Tons', data: [172, 185, 179, 194, 208, 214], backgroundColor: '#A78BFA', borderRadius: 6 }],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } },
    })
  );

  analyticsCharts.push(
    new C(document.getElementById('an-types'), {
      type: 'doughnut',
      data: {
        labels: Object.keys(typeCounts),
        datasets: [{ data: Object.values(typeCounts), backgroundColor: ['#22C55E', '#38BDF8', '#FB923C', '#A78BFA', '#EF4444'], borderWidth: 0 }],
      },
      options: { responsive: true, maintainAspectRatio: false, cutout: '60%', plugins: { legend: { position: 'bottom' } } },
    })
  );

  analyticsCharts.push(
    new C(document.getElementById('an-vehicles'), {
      type: 'bar',
      data: {
        labels: Object.keys(vehicleVol),
        datasets: [{ label: 'Volume (L)', data: Object.values(vehicleVol), backgroundColor: ['#22C55E', '#38BDF8', '#FB923C'], borderRadius: 6 }],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } },
    })
  );

  analyticsCharts.push(
    new C(document.getElementById('an-efficiency'), {
      type: 'line',
      data: {
        labels: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4', 'Wk 5', 'Wk 6'],
        datasets: [{ label: 'Efficiency %', data: [84, 87, 89, 91, 94, 96], borderColor: '#22C55E', backgroundColor: 'rgba(34,197,94,0.14)', fill: true, tension: 0.35 }],
      },
      options: { responsive: true, maintainAspectRatio: false, scales: { y: { min: 70, max: 100 } } },
    })
  );

  analyticsCharts.push(
    new C(document.getElementById('an-route-cmp'), {
      type: 'bar',
      data: {
        labels: ['Original Route', 'Optimized (Dijkstra)'],
        datasets: [{ label: 'Distance (km)', data: [origDist, optDist], backgroundColor: ['#FB923C', '#22C55E'], borderRadius: 8 }],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } },
    })
  );

  if (window.lucide) window.lucide.createIcons({ nodes: [container] });
}
