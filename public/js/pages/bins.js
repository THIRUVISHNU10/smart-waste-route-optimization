import { store, createBin, updateBin, deleteBin, collectSingleBin } from '../data/api.js';
import { openModal, closeModal } from '../components/modal.js';
import { showToast } from '../components/toast.js';

const filterState = {
  search: '',
  wasteType: 'All',
  fillRange: 'All',
  sortBy: 'fill-desc',
};

function getFillColorClass(fill) {
  if (fill <= 50) return 'green';
  if (fill <= 80) return 'orange';
  return 'red';
}

function getPriorityBadgeClass(level) {
  if (level === 'Critical') return 'badge-red';
  if (level === 'High') return 'badge-orange';
  if (level === 'Medium') return 'badge-blue';
  return 'badge-green';
}

export function renderBins(container) {
  const query = (filterState.search || store.globalSearch || '').trim().toLowerCase();

  let filtered = store.bins.filter((b) => {
    if (query) {
      const match =
        b.id.toLowerCase().includes(query) ||
        b.location.toLowerCase().includes(query) ||
        b.zone.toLowerCase().includes(query) ||
        b.waste_type.toLowerCase().includes(query);
      if (!match) return false;
    }
    if (filterState.wasteType !== 'All' && b.waste_type !== filterState.wasteType) return false;
    if (filterState.fillRange === '0-50' && b.fill_percentage > 50) return false;
    if (filterState.fillRange === '51-80' && (b.fill_percentage < 51 || b.fill_percentage > 80)) return false;
    if (filterState.fillRange === '81-100' && b.fill_percentage < 81) return false;
    return true;
  });

  filtered.sort((a, b) => {
    if (filterState.sortBy === 'fill-desc') return b.fill_percentage - a.fill_percentage;
    if (filterState.sortBy === 'fill-asc') return a.fill_percentage - b.fill_percentage;
    if (filterState.sortBy === 'priority') return b.score - a.score;
    return a.id.localeCompare(b.id);
  });

  container.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <div class="toolbar-group">
          <input id="bin-search" class="input" type="text" placeholder="Search Bin ID or location..." value="${filterState.search}" style="min-width:210px;" />
          <select id="bin-waste-filter" class="select">
            <option value="All" ${filterState.wasteType === 'All' ? 'selected' : ''}>All Waste Types</option>
            <option value="Organic" ${filterState.wasteType === 'Organic' ? 'selected' : ''}>Organic</option>
            <option value="Recyclable" ${filterState.wasteType === 'Recyclable' ? 'selected' : ''}>Recyclable</option>
            <option value="General" ${filterState.wasteType === 'General' ? 'selected' : ''}>General</option>
            <option value="E-Waste" ${filterState.wasteType === 'E-Waste' ? 'selected' : ''}>E-Waste</option>
            <option value="Hazardous" ${filterState.wasteType === 'Hazardous' ? 'selected' : ''}>Hazardous</option>
          </select>
          <select id="bin-fill-filter" class="select">
            <option value="All" ${filterState.fillRange === 'All' ? 'selected' : ''}>All Fill Levels</option>
            <option value="0-50" ${filterState.fillRange === '0-50' ? 'selected' : ''}>Green (0–50%)</option>
            <option value="51-80" ${filterState.fillRange === '51-80' ? 'selected' : ''}>Orange (51–80%)</option>
            <option value="81-100" ${filterState.fillRange === '81-100' ? 'selected' : ''}>Red (81–100%)</option>
          </select>
          <select id="bin-sort" class="select">
            <option value="fill-desc" ${filterState.sortBy === 'fill-desc' ? 'selected' : ''}>Sort: Fill (High → Low)</option>
            <option value="fill-asc" ${filterState.sortBy === 'fill-asc' ? 'selected' : ''}>Sort: Fill (Low → High)</option>
            <option value="priority" ${filterState.sortBy === 'priority' ? 'selected' : ''}>Sort: Priority Score</option>
            <option value="id" ${filterState.sortBy === 'id' ? 'selected' : ''}>Sort: Bin ID</option>
          </select>
        </div>

        <button id="add-bin-btn" class="btn btn-primary">
          <i data-lucide="plus" style="width:16px;height:16px;"></i> Add New Bin
        </button>
      </div>

      <div style="display:flex;gap:14px;margin-bottom:14px;flex-wrap:wrap;font-size:12px;font-weight:600;">
        <span class="badge badge-green">● 0–50% Normal</span>
        <span class="badge badge-orange">● 51–80% Moderate</span>
        <span class="badge badge-red">● 81–100% Critical / Full</span>
        <span style="color:var(--text-muted);margin-left:auto;">Showing ${filtered.length} of ${store.bins.length} bins</span>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Bin ID</th>
              <th>Location & Zone</th>
              <th>Waste Type</th>
              <th>Capacity</th>
              <th>Current Fill % (Manual Adjust)</th>
              <th>Priority Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${
              filtered.length === 0
                ? '<tr><td colspan="7" style="text-align:center;padding:28px;color:var(--text-muted);">No bins match your current filters.</td></tr>'
                : filtered
                    .map((b) => {
                      const color = getFillColorClass(b.fill_percentage);
                      return `
                        <tr>
                          <td class="mono" style="font-weight:700;">${b.id}</td>
                          <td>
                            <div style="font-weight:600;">${b.location}</div>
                            <div style="font-size:11.5px;color:var(--text-muted);">${b.zone} • Wait: ${b.waiting_time}m</div>
                          </td>
                          <td><span class="badge badge-slate">${b.waste_type}</span></td>
                          <td class="mono">${b.capacity} L</td>
                          <td>
                            <div class="fill-meter">
                              <div class="fill-track">
                                <div class="fill-bar fill-${color}" style="width:${b.fill_percentage}%"></div>
                              </div>
                              <span class="badge badge-${color}" style="min-width:50px;justify-content:center;">${b.fill_percentage}%</span>
                              <input type="range" min="0" max="100" value="${b.fill_percentage}" class="range-slider bin-fill-slider" data-id="${b.id}" title="Drag to manually update fill %" />
                            </div>
                          </td>
                          <td>
                            <span class="badge ${getPriorityBadgeClass(b.level)}">${b.level} (${b.score})</span>
                          </td>
                          <td>
                            <div style="display:flex;gap:6px;">
                              <button class="btn btn-outline btn-sm bin-collect-btn" data-id="${b.id}" title="Collect & Empty Bin">
                                <i data-lucide="check" style="width:14px;height:14px;color:var(--primary-dark);"></i>
                              </button>
                              <button class="btn btn-outline btn-sm bin-edit-btn" data-id="${b.id}" title="Edit Bin">
                                <i data-lucide="pencil" style="width:14px;height:14px;"></i>
                              </button>
                              <button class="btn btn-danger-outline btn-sm bin-del-btn" data-id="${b.id}" title="Delete Bin">
                                <i data-lucide="trash-2" style="width:14px;height:14px;"></i>
                              </button>
                            </div>
                          </td>
                        </tr>
                      `;
                    })
                    .join('')
            }
          </tbody>
        </table>
      </div>
    </div>
  `;

  // Filter & Search Listeners
  document.getElementById('bin-search')?.addEventListener('input', (e) => {
    filterState.search = e.target.value;
    renderBins(container);
  });
  document.getElementById('bin-waste-filter')?.addEventListener('change', (e) => {
    filterState.wasteType = e.target.value;
    renderBins(container);
  });
  document.getElementById('bin-fill-filter')?.addEventListener('change', (e) => {
    filterState.fillRange = e.target.value;
    renderBins(container);
  });
  document.getElementById('bin-sort')?.addEventListener('change', (e) => {
    filterState.sortBy = e.target.value;
    renderBins(container);
  });

  // Manual Fill Slider
  container.querySelectorAll('.bin-fill-slider').forEach((slider) => {
    slider.addEventListener('change', async (e) => {
      const id = slider.getAttribute('data-id');
      const val = Number(e.target.value);
      await updateBin(id, { fill_percentage: val });
      renderBins(container);
    });
  });

  // Collect single bin
  container.querySelectorAll('.bin-collect-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      await collectSingleBin(id);
      renderBins(container);
    });
  });

  // Delete bin
  container.querySelectorAll('.bin-del-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      if (confirm(`Delete bin ${id}? This will also remove its connected road edges.`)) {
        await deleteBin(id);
        renderBins(container);
      }
    });
  });

  // Add / Edit Modals
  document.getElementById('add-bin-btn')?.addEventListener('click', () => openBinFormModal(null, () => renderBins(container)));
  container.querySelectorAll('.bin-edit-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const bin = store.bins.find((x) => x.id === btn.getAttribute('data-id'));
      if (bin) openBinFormModal(bin, () => renderBins(container));
    });
  });

  if (window.lucide) window.lucide.createIcons({ nodes: [container] });
}

function openBinFormModal(bin, onSaved) {
  const isEdit = Boolean(bin);
  const nextIdNum = 101 + store.bins.length + Math.floor(Math.random() * 10);
  openModal({
    title: isEdit ? `Edit Waste Bin (${bin.id})` : 'Add New Waste Collection Bin',
    bodyHtml: `
      <form id="bin-modal-form" class="form-grid">
        <div class="form-field">
          <label>Bin ID *</label>
          <input class="input mono" name="id" value="${isEdit ? bin.id : `BIN-${nextIdNum}`}" ${isEdit ? 'readonly' : 'required'} />
        </div>
        <div class="form-field">
          <label>Zone *</label>
          <input class="input" name="zone" value="${isEdit ? bin.zone : 'Central'}" required />
        </div>
        <div class="form-field full">
          <label>Location Name *</label>
          <input class="input" name="location" value="${isEdit ? bin.location : ''}" placeholder="e.g., Koramangala 6th Block" required />
        </div>
        <div class="form-field">
          <label>Waste Type</label>
          <select class="select" name="waste_type">
            ${['Organic', 'Recyclable', 'General', 'E-Waste', 'Hazardous']
              .map((t) => `<option value="${t}" ${isEdit && bin.waste_type === t ? 'selected' : ''}>${t}</option>`)
              .join('')}
          </select>
        </div>
        <div class="form-field">
          <label>Capacity (Liters) *</label>
          <input class="input" type="number" min="100" max="10000" name="capacity" value="${isEdit ? bin.capacity : 1200}" required />
        </div>
        <div class="form-field">
          <label>Current Fill % (0–100) *</label>
          <input class="input" type="number" min="0" max="100" name="fill_percentage" value="${isEdit ? bin.fill_percentage : 55}" required />
        </div>
        <div class="form-field">
          <label>Waiting Time (mins)</label>
          <input class="input" type="number" min="0" max="1440" name="waiting_time" value="${isEdit ? bin.waiting_time : 45}" />
        </div>
        <div class="form-field">
          <label>Latitude</label>
          <input class="input mono" type="number" step="0.0001" name="lat" value="${isEdit ? bin.lat : 12.9716}" required />
        </div>
        <div class="form-field">
          <label>Longitude</label>
          <input class="input mono" type="number" step="0.0001" name="lng" value="${isEdit ? bin.lng : 77.5946}" required />
        </div>
        <div id="bin-form-error" class="form-field full form-error"></div>
      </form>
    `,
    footerHtml: `
      <button class="btn btn-outline" id="bin-cancel-btn">Cancel</button>
      <button class="btn btn-primary" id="bin-save-btn">${isEdit ? 'Save Changes' : 'Add Bin'}</button>
    `,
  });

  document.getElementById('bin-cancel-btn')?.addEventListener('click', closeModal);
  document.getElementById('bin-save-btn')?.addEventListener('click', async () => {
    const form = document.getElementById('bin-modal-form');
    const errEl = document.getElementById('bin-form-error');
    const fd = new FormData(form);
    const payload = Object.fromEntries(fd.entries());

    if (!payload.id.trim() || !payload.location.trim()) {
      errEl.textContent = 'Bin ID and Location are required.';
      return;
    }
    const fill = Number(payload.fill_percentage);
    if (Number.isNaN(fill) || fill < 0 || fill > 100) {
      errEl.textContent = 'Fill percentage must be between 0 and 100.';
      return;
    }

    try {
      if (isEdit) {
        await updateBin(bin.id, payload);
      } else {
        await createBin(payload);
      }
      closeModal();
      onSaved();
    } catch (e) {
      errEl.textContent = e.message;
      showToast(e.message, 'error');
    }
  });
}
