import { store, refreshState } from './data/api.js';
import { renderSidebar } from './components/sidebar.js';
import { renderHeader } from './components/header.js';
import { initModalEvents } from './components/modal.js';
import { showToast } from './components/toast.js';

import { renderDashboard } from './pages/dashboard.js';
import { renderBins } from './pages/bins.js';
import { renderRoutes } from './pages/routes.js';
import { renderPriority } from './pages/priority.js';
import { renderVehicles } from './pages/vehicles.js';
import { renderAnalytics } from './pages/analytics.js';
import { renderDSAVisualizer } from './pages/dsaVisualizer.js';
import { renderMapView } from './pages/mapView.js';
import { renderHistory } from './pages/history.js';

function renderCurrentPage() {
  const container = document.getElementById('main-content');
  if (!container) return;

  renderSidebar(store.currentPage, navigate);
  renderHeader(
    store.currentPage,
    () => renderPageContentOnly(),
    () => renderCurrentPage()
  );

  renderPageContentOnly();
}

function renderPageContentOnly() {
  const container = document.getElementById('main-content');
  if (!container) return;

  switch (store.currentPage) {
    case 'dashboard':
      renderDashboard(container, navigate);
      break;
    case 'bins':
      renderBins(container);
      break;
    case 'routes':
      renderRoutes(container);
      break;
    case 'priority':
      renderPriority(container);
      break;
    case 'vehicles':
      renderVehicles(container);
      break;
    case 'analytics':
      renderAnalytics(container);
      break;
    case 'dsa':
      renderDSAVisualizer(container);
      break;
    case 'map':
      renderMapView(container);
      break;
    case 'history':
      renderHistory(container);
      break;
    default:
      renderDashboard(container, navigate);
  }
}

export function navigate(page) {
  store.currentPage = page;
  renderCurrentPage();
}

async function bootstrap() {
  initModalEvents();
  try {
    await refreshState();
    const params = new URLSearchParams(window.location.search);
    const pageParam = params.get('page');
    if (pageParam) {
      store.currentPage = pageParam;
    }
    renderCurrentPage();
    if (params.get('autorun') === '1') {
      if (store.currentPage === 'routes') {
        document.getElementById('calc-route-btn')?.click();
      } else if (store.currentPage === 'dsa') {
        const stepBtn = document.getElementById('dj-step');
        if (stepBtn) {
          for (let i = 0; i < 40; i++) stepBtn.click();
        }
      }
    }
  } catch (err) {
    console.error('Failed to initialize application:', err);
    showToast('Failed to connect to backend server.', 'error');
  }
}

document.addEventListener('DOMContentLoaded', bootstrap);
