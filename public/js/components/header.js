import {
  store,
  markNotificationsRead,
  resetDemoData,
  downloadCollectionReportCSV,
} from '../data/api.js';

const PAGE_TITLES = {
  dashboard: { title: 'Smart City Waste Dashboard', sub: 'Real-time bin telemetry, fleet readiness & collection KPIs' },
  bins: { title: 'Waste Bin Management', sub: 'Monitor fill levels, waste types & manual sensor overrides' },
  routes: { title: 'Graph Route Optimization', sub: "Dijkstra's Shortest Path + Min-Heap Priority Queue + 2-Opt" },
  priority: { title: 'Priority-Based Waste Collection', sub: 'Binary Max-Priority Queue ordered by fill, overflow risk & wait time' },
  dsa: { title: 'DSA Algorithm Visualization', sub: 'Interactive step-by-step execution of Graph, Dijkstra, MinHeap, Sorting & Queue' },
  map: { title: 'Interactive City Map', sub: 'Simulated Smart City OpenStreetMap network with bins, depot & trucks' },
  vehicles: { title: 'Collection Vehicle Fleet', sub: 'Manage trucks, drivers, capacities & route assignments' },
  analytics: { title: 'Waste & Route Analytics', sub: 'Collection trends, waste distribution & optimization efficiency' },
  history: { title: 'Collection History & Reports', sub: 'Audit log of completed collections with CSV export' },
};

export function renderHeader(currentPage, onSearchChange, onAfterAction) {
  const topbar = document.getElementById('topbar');
  if (!topbar) return;

  const meta = PAGE_TITLES[currentPage] || PAGE_TITLES.dashboard;
  const unreadCount = store.notifications.filter((n) => !n.is_read).length;

  topbar.innerHTML = `
    <div class="topbar-left">
      <button id="menu-toggle-btn" class="menu-toggle-btn" aria-label="Toggle navigation">
        <i data-lucide="menu" style="width:20px;height:20px;"></i>
      </button>
      <div class="page-heading">
        <h2>${meta.title}</h2>
        <p>${meta.sub}</p>
      </div>
    </div>

    <div class="topbar-right">
      <div class="search-box">
        <i data-lucide="search" style="width:15px;height:15px;"></i>
        <input id="global-search-input" type="text" placeholder="Search bins, zones, vehicles..." value="${store.globalSearch}" />
      </div>

      <button id="btn-download-report" class="btn btn-outline btn-sm" title="Download Collection Report CSV">
        <i data-lucide="download" style="width:15px;height:15px;"></i>
        <span class="hide-sm">Report</span>
      </button>

      <button id="btn-reset-demo" class="btn btn-outline btn-sm" title="Reset Demo Data">
        <i data-lucide="rotate-ccw" style="width:15px;height:15px;"></i>
        <span class="hide-sm">Reset Demo</span>
      </button>

      <div class="notif-wrapper">
        <button id="notif-bell-btn" class="icon-btn" aria-label="Notifications">
          <i data-lucide="bell" style="width:18px;height:18px;"></i>
          ${unreadCount > 0 ? '<span class="notif-dot"></span>' : ''}
        </button>

        <div id="notif-panel" class="notif-panel">
          <div style="padding:12px 16px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:13.5px;">Notifications (${unreadCount} new)</strong>
            <button id="mark-read-btn" class="btn btn-outline btn-sm">Mark all read</button>
          </div>
          <div class="notif-list">
            ${
              store.notifications.length === 0
                ? '<div style="padding:20px;text-align:center;color:var(--text-muted);">No notifications</div>'
                : store.notifications
                    .map(
                      (n) => `
                  <div class="notif-item ${n.is_read ? '' : 'unread'}">
                    <span class="badge ${n.type === 'critical' ? 'badge-red' : n.type === 'warning' ? 'badge-orange' : 'badge-green'}" style="height:fit-content;">
                      ${n.type}
                    </span>
                    <div style="flex:1;">
                      <div style="font-weight:700;font-size:12.5px;">${n.title}</div>
                      <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">${n.message}</div>
                      <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">${n.created_at}</div>
                    </div>
                  </div>
                `
                    )
                    .join('')
            }
          </div>
        </div>
      </div>
    </div>
  `;

  document.getElementById('menu-toggle-btn')?.addEventListener('click', () => {
    document.getElementById('sidebar')?.classList.toggle('open');
    document.getElementById('sidebar-overlay')?.classList.toggle('open');
  });

  document.getElementById('sidebar-overlay')?.addEventListener('click', () => {
    document.getElementById('sidebar')?.classList.remove('open');
    document.getElementById('sidebar-overlay')?.classList.remove('open');
  });

  document.getElementById('global-search-input')?.addEventListener('input', (e) => {
    store.globalSearch = e.target.value;
    if (onSearchChange) onSearchChange(store.globalSearch);
  });

  document.getElementById('btn-download-report')?.addEventListener('click', downloadCollectionReportCSV);

  document.getElementById('btn-reset-demo')?.addEventListener('click', async () => {
    await resetDemoData();
    onAfterAction();
  });

  const notifBtn = document.getElementById('notif-bell-btn');
  const notifPanel = document.getElementById('notif-panel');
  notifBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    notifPanel?.classList.toggle('open');
  });

  document.addEventListener(
    'click',
    (e) => {
      if (notifPanel && !notifPanel.contains(e.target) && e.target !== notifBtn) {
        notifPanel.classList.remove('open');
      }
    },
    { once: true }
  );

  document.getElementById('mark-read-btn')?.addEventListener('click', async () => {
    await markNotificationsRead();
    onAfterAction();
  });

  if (window.lucide) window.lucide.createIcons({ nodes: [topbar] });
}
