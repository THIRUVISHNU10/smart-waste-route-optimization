import { store, downloadCollectionReportCSV } from '../data/api.js';

export function renderHistory(container) {
  const query = (store.globalSearch || '').trim().toLowerCase();
  const rows = store.history.filter((h) => {
    if (!query) return true;
    return (
      h.bin_id.toLowerCase().includes(query) ||
      h.location.toLowerCase().includes(query) ||
      h.vehicle_id.toLowerCase().includes(query) ||
      h.waste_type.toLowerCase().includes(query)
    );
  });

  const totalVolume = rows.reduce((s, r) => s + Number(r.volume_collected || 0), 0);
  const totalDistance = rows.reduce((s, r) => s + Number(r.distance_km || 0), 0);

  container.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <div>
          <div class="card-title"><i data-lucide="history" style="width:18px;height:18px;color:var(--primary);"></i> Waste Collection History</div>
          <div class="card-subtitle">${rows.length} completed pickups • ${totalVolume.toLocaleString()} L collected • ${totalDistance.toFixed(1)} km logged</div>
        </div>
        <button id="hist-download-csv" class="btn btn-primary">
          <i data-lucide="download" style="width:16px;height:16px;"></i> Download Collection Report (CSV)
        </button>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Log #</th>
              <th>Bin ID</th>
              <th>Location</th>
              <th>Waste Type</th>
              <th>Volume Collected</th>
              <th>Vehicle</th>
              <th>Distance</th>
              <th>Timestamp</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${
              rows.length === 0
                ? '<tr><td colspan="9" style="text-align:center;padding:24px;color:var(--text-muted);">No collection logs match your search.</td></tr>'
                : rows
                    .map(
                      (h) => `
                  <tr>
                    <td class="mono">#${h.id}</td>
                    <td class="mono" style="font-weight:700;">${h.bin_id}</td>
                    <td style="font-weight:600;">${h.location}</td>
                    <td><span class="badge badge-slate">${h.waste_type}</span></td>
                    <td class="mono">${h.volume_collected} L</td>
                    <td class="mono">${h.vehicle_id}</td>
                    <td class="mono">${Number(h.distance_km).toFixed(1)} km</td>
                    <td class="mono" style="font-size:12px;">${h.collected_at}</td>
                    <td><span class="badge badge-green">${h.status}</span></td>
                  </tr>
                `
                    )
                    .join('')
            }
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('hist-download-csv')?.addEventListener('click', downloadCollectionReportCSV);
  if (window.lucide) window.lucide.createIcons({ nodes: [container] });
}
