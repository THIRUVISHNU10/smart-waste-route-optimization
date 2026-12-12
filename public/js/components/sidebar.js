import { store } from '../data/api.js';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'layout-dashboard', section: 'Operations' },
  { id: 'bins', label: 'Waste Bins', icon: 'trash-2', section: 'Operations' },
  { id: 'routes', label: 'Route Optimization', icon: 'route', section: 'Algorithms & Routing' },
  { id: 'priority', label: 'Priority Queue', icon: 'list-ordered', section: 'Algorithms & Routing' },
  { id: 'dsa', label: 'DSA Visualization', icon: 'cpu', section: 'Algorithms & Routing' },
  { id: 'map', label: 'Live City Map', icon: 'map-pinned', section: 'Fleet & Insights' },
  { id: 'vehicles', label: 'Vehicles', icon: 'truck', section: 'Fleet & Insights' },
  { id: 'analytics', label: 'Analytics', icon: 'bar-chart-3', section: 'Fleet & Insights' },
  { id: 'history', label: 'Collection History', icon: 'history', section: 'Fleet & Insights' },
];

export function renderSidebar(currentPage, onNavigate) {
  const sidebar = document.getElementById('sidebar');
  if (!sidebar) return;

  const fullBinsCount = store.bins.filter((b) => b.fill_percentage >= 81).length;
  const sections = [...new Set(NAV_ITEMS.map((i) => i.section))];

  let navHtml = '';
  for (const sec of sections) {
    navHtml += `<div class="nav-section-label">${sec}</div>`;
    for (const item of NAV_ITEMS.filter((i) => i.section === sec)) {
      const active = item.id === currentPage ? 'active' : '';
      const badge =
        item.id === 'bins' && fullBinsCount > 0
          ? `<span class="nav-badge">${fullBinsCount} Full</span>`
          : '';
      navHtml += `
        <button class="nav-item ${active}" data-page="${item.id}">
          <i data-lucide="${item.icon}" style="width:18px;height:18px;"></i>
          <span>${item.label}</span>
          ${badge}
        </button>
      `;
    }
  }

  sidebar.innerHTML = `
    <div class="sidebar-brand">
      <div class="brand-logo">
        <i data-lucide="recycle" style="width:22px;height:22px;"></i>
      </div>
      <div class="brand-text">
        <h1>EcoRoute AI</h1>
        <span>Smart Waste DSA</span>
      </div>
    </div>

    <nav class="sidebar-nav">${navHtml}</nav>

    <div class="sidebar-footer">
      <div class="system-status-pill">
        <span class="pulse-dot"></span>
        <span>${store.bins.length} Sensors Online</span>
      </div>
    </div>
  `;

  sidebar.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const page = btn.getAttribute('data-page');
      sidebar.classList.remove('open');
      document.getElementById('sidebar-overlay')?.classList.remove('open');
      onNavigate(page);
    });
  });

  if (window.lucide) window.lucide.createIcons({ nodes: [sidebar] });
}
