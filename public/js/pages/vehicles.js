import { store, createVehicle, updateVehicle, deleteVehicle } from '../data/api.js';
import { openModal, closeModal } from '../components/modal.js';
import { showToast } from '../components/toast.js';

export function renderVehicles(container) {
  const query = (store.globalSearch || '').trim().toLowerCase();
  const vehicles = store.vehicles.filter((v) => {
    if (!query) return true;
    return (
      v.id.toLowerCase().includes(query) ||
      v.vehicle_number.toLowerCase().includes(query) ||
      v.driver_name.toLowerCase().includes(query) ||
      v.status.toLowerCase().includes(query)
    );
  });

  container.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <div>
          <div class="card-title"><i data-lucide="truck" style="width:18px;height:18px;color:var(--primary);"></i> Fleet & Driver Management</div>
          <div class="card-subtitle">Assign collection vehicles to optimized routes and update live operational status</div>
        </div>
        <button id="add-vehicle-btn" class="btn btn-primary">
          <i data-lucide="plus" style="width:16px;height:16px;"></i> Add Vehicle
        </button>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Vehicle ID</th>
              <th>Vehicle Number</th>
              <th>Driver Name</th>
              <th>Capacity</th>
              <th>Current Status</th>
              <th>Assigned Route</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${vehicles
              .map((v) => {
                return `
                  <tr>
                    <td class="mono" style="font-weight:700;">${v.id}</td>
                    <td class="mono">${v.vehicle_number}</td>
                    <td style="font-weight:600;">${v.driver_name}</td>
                    <td class="mono">${v.capacity} L</td>
                    <td>
                      <select class="select veh-status-select" data-id="${v.id}" style="padding:5px 8px;font-size:12px;">
                        ${['Available', 'En Route', 'Returning', 'Maintenance']
                          .map((s) => `<option value="${s}" ${v.status === s ? 'selected' : ''}>${s}</option>`)
                          .join('')}
                      </select>
                    </td>
                    <td>
                      <span class="badge ${v.assigned_route === 'Unassigned' ? 'badge-slate' : 'badge-blue'}">${v.assigned_route}</span>
                    </td>
                    <td>
                      <div style="display:flex;gap:6px;">
                        <button class="btn btn-outline btn-sm veh-assign-btn" data-id="${v.id}" title="Assign Route">
                          <i data-lucide="route" style="width:14px;height:14px;color:var(--secondary-dark);"></i> Assign
                        </button>
                        <button class="btn btn-outline btn-sm veh-edit-btn" data-id="${v.id}" title="Edit Vehicle">
                          <i data-lucide="pencil" style="width:14px;height:14px;"></i>
                        </button>
                        <button class="btn btn-danger-outline btn-sm veh-del-btn" data-id="${v.id}" title="Remove Vehicle">
                          <i data-lucide="trash-2" style="width:14px;height:14px;"></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  container.querySelectorAll('.veh-status-select').forEach((sel) => {
    sel.addEventListener('change', async () => {
      await updateVehicle(sel.getAttribute('data-id'), { status: sel.value });
      renderVehicles(container);
    });
  });

  container.querySelectorAll('.veh-del-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      if (confirm(`Remove vehicle ${id} from fleet?`)) {
        await deleteVehicle(id);
        renderVehicles(container);
      }
    });
  });

  document.getElementById('add-vehicle-btn')?.addEventListener('click', () => {
    openVehicleModal(null, () => renderVehicles(container));
  });

  container.querySelectorAll('.veh-edit-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = store.vehicles.find((x) => x.id === btn.getAttribute('data-id'));
      if (v) openVehicleModal(v, () => renderVehicles(container));
    });
  });

  container.querySelectorAll('.veh-assign-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = store.vehicles.find((x) => x.id === btn.getAttribute('data-id'));
      if (v) openAssignRouteModal(v, () => renderVehicles(container));
    });
  });

  if (window.lucide) window.lucide.createIcons({ nodes: [container] });
}

function openVehicleModal(vehicle, onSaved) {
  const isEdit = Boolean(vehicle);
  const nextNum = String(store.vehicles.length + 1).padStart(2, '0');
  openModal({
    title: isEdit ? `Edit Vehicle (${vehicle.id})` : 'Add Collection Vehicle',
    bodyHtml: `
      <form id="veh-modal-form" class="form-grid">
        <div class="form-field">
          <label>Vehicle ID *</label>
          <input class="input mono" name="id" value="${isEdit ? vehicle.id : `VEH-${nextNum}`}" ${isEdit ? 'readonly' : 'required'} />
        </div>
        <div class="form-field">
          <label>Vehicle Number *</label>
          <input class="input mono" name="vehicle_number" value="${isEdit ? vehicle.vehicle_number : ''}" placeholder="KA-01-SW-4200" required />
        </div>
        <div class="form-field">
          <label>Driver Name *</label>
          <input class="input" name="driver_name" value="${isEdit ? vehicle.driver_name : ''}" placeholder="Driver full name" required />
        </div>
        <div class="form-field">
          <label>Capacity (Liters)</label>
          <input class="input" type="number" min="1000" max="20000" name="capacity" value="${isEdit ? vehicle.capacity : 5000}" required />
        </div>
        <div class="form-field">
          <label>Status</label>
          <select class="select" name="status">
            ${['Available', 'En Route', 'Returning', 'Maintenance']
              .map((s) => `<option value="${s}" ${isEdit && vehicle.status === s ? 'selected' : ''}>${s}</option>`)
              .join('')}
          </select>
        </div>
        <div class="form-field">
          <label>Assigned Route</label>
          <input class="input" name="assigned_route" value="${isEdit ? vehicle.assigned_route : 'Unassigned'}" />
        </div>
        <div id="veh-form-error" class="form-field full form-error"></div>
      </form>
    `,
    footerHtml: `
      <button class="btn btn-outline" id="veh-cancel-btn">Cancel</button>
      <button class="btn btn-primary" id="veh-save-btn">${isEdit ? 'Save Changes' : 'Add Vehicle'}</button>
    `,
  });

  document.getElementById('veh-cancel-btn')?.addEventListener('click', closeModal);
  document.getElementById('veh-save-btn')?.addEventListener('click', async () => {
    const fd = new FormData(document.getElementById('veh-modal-form'));
    const payload = Object.fromEntries(fd.entries());
    const errEl = document.getElementById('veh-form-error');
    if (!payload.id.trim() || !payload.vehicle_number.trim() || !payload.driver_name.trim()) {
      errEl.textContent = 'Vehicle ID, Vehicle Number, and Driver Name are required.';
      return;
    }
    try {
      if (isEdit) await updateVehicle(vehicle.id, payload);
      else await createVehicle(payload);
      closeModal();
      onSaved();
    } catch (e) {
      errEl.textContent = e.message;
      showToast(e.message, 'error');
    }
  });
}

function openAssignRouteModal(vehicle, onSaved) {
  const optSeq = store.lastRouteResult
    ? `${store.lastRouteResult.optimizedRoute.binSequence.slice(0, 4).join('→')} (${store.lastRouteResult.optimizedRoute.totalDistance} km)`
    : null;

  const presets = [
    ...(optSeq ? [`Latest Optimized: ${optSeq}`] : []),
    'Central Priority Loop (BIN-105→BIN-101→BIN-112)',
    'East Zone Recyclables (BIN-102→BIN-103→BIN-111)',
    'South Zone Express (BIN-107→BIN-109→BIN-115)',
    'Unassigned',
  ];

  openModal({
    title: `Assign Route to ${vehicle.id}`,
    bodyHtml: `
      <div class="form-field" style="margin-bottom:12px;">
        <label>Select Preset or Optimized Route</label>
        <select id="assign-route-select" class="select">
          ${presets.map((p) => `<option value="${p}">${p}</option>`).join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Or Enter Custom Route Label</label>
        <input id="assign-route-custom" class="input" placeholder="Optional custom route name" />
      </div>
    `,
    footerHtml: `
      <button class="btn btn-outline" id="assign-cancel">Cancel</button>
      <button class="btn btn-primary" id="assign-save">Assign Route</button>
    `,
  });

  document.getElementById('assign-cancel')?.addEventListener('click', closeModal);
  document.getElementById('assign-save')?.addEventListener('click', async () => {
    const custom = document.getElementById('assign-route-custom')?.value.trim();
    const selected = document.getElementById('assign-route-select')?.value;
    const routeName = custom || selected;
    const status = routeName === 'Unassigned' ? 'Available' : 'En Route';
    await updateVehicle(vehicle.id, { assigned_route: routeName, status });
    closeModal();
    onSaved();
  });
}
