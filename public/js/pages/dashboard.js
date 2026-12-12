import { store, downloadCollectionReportCSV } from '../data/api.js';

let charts = [];

function destroyCharts() {
  charts.forEach((c) => c.destroy());
  charts = [];
}

export function renderDashboard(container, navigate) {
  destroyCharts();

  const totalPoints = store.bins.length + store.depots.length;
  const totalBins = store.bins.length;
  const fullBins = store.bins.filter((b) => b.fill_percentage >= 81).length;
  const totalVehicles = store.vehicles.length;
  const completedCollections = store.history.length;
  const pendingCollections = store.bins.filter((b) => b.fill_percentage >= 70).length;

  container.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:20px;">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <span class="badge badge-green"><span class="pulse-dot" style="width:7px;height:7px;"></span> Telemetry Live</span>
        <span class="badge badge-blue">Simulated Smart City Grid (${store.roads.length} Road Edges)</span>
        <span class="badge badge-purple">Min-Heap & Dijkstra Active</span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-primary btn-sm" id="qa-optimize">
          <i data-lucide="route" style="width:15px;height:15px;"></i> Optimize Route
        </button>
        <button class="btn btn-secondary btn-sm" id="qa-priority">
          <i data-lucide="list-ordered" style="width:15px;height:15px;"></i> Priority Queue
        </button>
        <button class="btn btn-outline btn-sm" id="qa-bins">
          <i data-lucide="plus" style="width:15px;height:15px;"></i> Manage Bins
        </button>
        <button class="btn btn-outline btn-sm" id="qa-report">
          <i data-lucide="file-spreadsheet" style="width:15px;height:15px;"></i> Export CSV
        </button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Collection Points</span>
          <div class="kpi-icon sky"><i data-lucide="map-pin" style="width:18px;height:18px;"></i></div>
        </div>
        <div class="kpi-value">${totalPoints}</div>
        <span style="font-size:11.5px;color:var(--text-muted);">${store.depots.length} Depot + ${totalBins} Bins</span>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Garbage Bins</span>
          <div class="kpi-icon mint"><i data-lucide="trash-2" style="width:18px;height:18px;"></i></div>
        </div>
        <div class="kpi-value">${totalBins}</div>
        <span style="font-size:11.5px;color:var(--primary-dark);">IoT Fill Sensors Active</span>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Full Bins (81–100%)</span>
          <div class="kpi-icon red"><i data-lucide="alert-octagon" style="width:18px;height:18px;"></i></div>
        </div>
        <div class="kpi-value" style="color:var(--danger);">${fullBins}</div>
        <span style="font-size:11.5px;color:var(--danger);">Immediate Dispatch Needed</span>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Collection Vehicles</span>
          <div class="kpi-icon purple"><i data-lucide="truck" style="width:18px;height:18px;"></i></div>
        </div>
        <div class="kpi-value">${totalVehicles}</div>
        <span style="font-size:11.5px;color:var(--text-muted);">${store.vehicles.filter((v) => v.status === 'Available').length} Available Now</span>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Completed Collections</span>
          <div class="kpi-icon mint"><i data-lucide="check-circle-2" style="width:18px;height:18px;"></i></div>
        </div>
        <div class="kpi-value">${completedCollections}</div>
        <span style="font-size:11.5px;color:var(--primary-dark);">Logged in SQLite</span>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Pending Collections</span>
          <div class="kpi-icon orange"><i data-lucide="clock" style="width:18px;height:18px;"></i></div>
        </div>
        <div class="kpi-value" style="color:var(--accent-dark);">${pendingCollections}</div>
        <span style="font-size:11.5px;color:var(--text-muted);">Bins ≥ 70% Fill Level</span>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title"><i data-lucide="pie-chart" style="width:17px;height:17px;color:var(--primary);"></i> Waste Collection Overview</div>
            <div class="card-subtitle">Current bin fill distribution by severity</div>
          </div>
          <span class="badge badge-green">Live</span>
        </div>
        <div class="chart-box"><canvas id="dash-overview-chart"></canvas></div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title"><i data-lucide="trending-up" style="width:17px;height:17px;color:var(--secondary);"></i> Daily Waste Generation (Liters)</div>
            <div class="card-subtitle">7-day smart city waste volume trend</div>
          </div>
          <span class="badge badge-blue">Weekly Trend</span>
        </div>
        <div class="chart-box"><canvas id="dash-daily-chart"></canvas></div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title"><i data-lucide="truck" style="width:17px;height:17px;color:var(--purple);"></i> Vehicle Status Overview</div>
            <div class="card-subtitle">Active fleet & current route assignments</div>
          </div>
          <button class="btn btn-outline btn-sm" id="dash-view-vehicles">Manage Fleet</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px;">
          ${store.vehicles
            .map((v) => {
              const badgeCls =
                v.status === 'Available'
                  ? 'badge-green'
                  : v.status === 'En Route'
                  ? 'badge-blue'
                  : 'badge-orange';
              return `
                <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border:1px solid var(--border);border-radius:12px;background:var(--bg-page);">
                  <div>
                    <div style="font-weight:700;font-size:13.5px;">${v.id} <span class="mono" style="color:var(--text-muted);font-weight:500;">(${v.vehicle_number})</span></div>
                    <div style="font-size:12px;color:var(--text-secondary);">Driver: ${v.driver_name} • Cap: ${v.capacity} L</div>
                    <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">Route: ${v.assigned_route}</div>
                  </div>
                  <span class="badge ${badgeCls}">${v.status}</span>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title"><i data-lucide="activity" style="width:17px;height:17px;color:var(--accent);"></i> Recent Collection Activities</div>
            <div class="card-subtitle">Latest completed pickups across city zones</div>
          </div>
          <button class="btn btn-outline btn-sm" id="dash-view-history">View All</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${store.history
            .slice(0, 5)
            .map(
              (h) => `
              <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-bottom:1px solid var(--border-light);">
                <div>
                  <div style="font-weight:600;font-size:13px;"><span class="mono">${h.bin_id}</span> — ${h.location}</div>
                  <div style="font-size:11.5px;color:var(--text-muted);">${h.waste_type} • ${h.volume_collected} L • Vehicle ${h.vehicle_id}</div>
                </div>
                <div style="text-align:right;">
                  <span class="badge badge-green">${h.status}</span>
                  <div style="font-size:11px;color:var(--text-muted);margin-top:3px;">${h.collected_at}</div>
                </div>
              </div>
            `
            )
            .join('')}
        </div>
      </div>
    </div>
  `;

  // Wire quick actions
  document.getElementById('qa-optimize')?.addEventListener('click', () => navigate('routes'));
  document.getElementById('qa-priority')?.addEventListener('click', () => navigate('priority'));
  document.getElementById('qa-bins')?.addEventListener('click', () => navigate('bins'));
  document.getElementById('qa-report')?.addEventListener('click', downloadCollectionReportCSV);
  document.getElementById('dash-view-vehicles')?.addEventListener('click', () => navigate('vehicles'));
  document.getElementById('dash-view-history')?.addEventListener('click', () => navigate('history'));

  // Charts
  const lowCount = store.bins.filter((b) => b.fill_percentage <= 50).length;
  const medCount = store.bins.filter((b) => b.fill_percentage > 50 && b.fill_percentage <= 80).length;
  const highCount = store.bins.filter((b) => b.fill_percentage >= 81).length;

  const ctx1 = document.getElementById('dash-overview-chart');
  if (ctx1 && window.Chart) {
    charts.push(
      new window.Chart(ctx1, {
        type: 'doughnut',
        data: {
          labels: ['Normal (0–50%)', 'Moderate (51–80%)', 'Critical Full (81–100%)'],
          datasets: [
            {
              data: [lowCount, medCount, highCount],
              backgroundColor: ['#22C55E', '#FB923C', '#EF4444'],
              borderWidth: 0,
              hoverOffset: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '66%',
          plugins: {
            legend: { position: 'bottom', labels: { usePointStyle: true, padding: 16 } },
          },
        },
      })
    );
  }

  const ctx2 = document.getElementById('dash-daily-chart');
  if (ctx2 && window.Chart) {
    charts.push(
      new window.Chart(ctx2, {
        type: 'line',
        data: {
          labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
          datasets: [
            {
              label: 'Waste Generated (L)',
              data: [6200, 6850, 6400, 7300, 7900, 8450, 7600],
              borderColor: '#38BDF8',
              backgroundColor: 'rgba(56, 189, 248, 0.16)',
              fill: true,
              tension: 0.38,
              pointBackgroundColor: '#0284C7',
              pointRadius: 4,
            },
            {
              label: 'Waste Collected (L)',
              data: [6000, 6700, 6350, 7100, 7650, 8200, 7500],
              borderColor: '#22C55E',
              backgroundColor: 'rgba(34, 197, 94, 0.1)',
              fill: true,
              tension: 0.38,
              pointBackgroundColor: '#16A34A',
              pointRadius: 4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom', labels: { usePointStyle: true } } },
          scales: {
            y: { beginAtZero: true, grid: { color: '#F1F5F9' } },
            x: { grid: { display: false } },
          },
        },
      })
    );
  }

  if (window.lucide) window.lucide.createIcons({ nodes: [container] });
}
