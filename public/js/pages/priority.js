import { store, collectSingleBin } from '../data/api.js';
import { calculatePriorityScore } from '../algorithms/minHeap.js';
import { showToast } from '../components/toast.js';

export function renderPriority(container) {
  const pq = store.priorityQueue;
  const sortedItems = pq.toSortedArray();
  const heapArray = pq.toHeapArray();
  const topBin = pq.peek();
  const availableToAdd = store.bins.filter((b) => !pq.has(b.id));

  container.innerHTML = `
    <div class="grid-3" style="margin-bottom:20px;">
      <div class="card">
        <div class="card-title" style="margin-bottom:8px;"><i data-lucide="zap" style="width:17px;height:17px;color:var(--danger);"></i> Highest Priority (Peek)</div>
        ${
          topBin
            ? `
          <div style="font-size:20px;font-weight:800;" class="mono">${topBin.id}</div>
          <div style="font-size:13px;font-weight:600;color:var(--text-secondary);">${topBin.location}</div>
          <div style="display:flex;gap:8px;margin-top:8px;">
            <span class="badge badge-red">Score: ${topBin.priorityScore}</span>
            <span class="badge badge-orange">Fill: ${topBin.fill_percentage}%</span>
            <span class="badge badge-slate">Wait: ${topBin.waiting_time}m</span>
          </div>
        `
            : '<p style="color:var(--text-muted);">Priority Queue is empty.</p>'
        }
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:8px;"><i data-lucide="calculator" style="width:17px;height:17px;color:var(--purple);"></i> Priority Score Formula</div>
        <div style="font-size:12.5px;color:var(--text-secondary);line-height:1.6;">
          <div><strong>Score</strong> = (Fill% × 0.55) + OverflowRisk (2–25) + (Wait / 240 × 20)</div>
          <div style="margin-top:6px;color:var(--text-muted);">Backed by Binary Heap • <span class="mono">enqueue: O(log n)</span>, <span class="mono">dequeue: O(log n)</span></div>
        </div>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:8px;"><i data-lucide="settings-2" style="width:17px;height:17px;color:var(--primary);"></i> Queue Operations</div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;gap:8px;min-width:0;">
            <select id="pq-add-select" class="select" style="flex:1;min-width:0;text-overflow:ellipsis;">
              ${
                availableToAdd.length === 0
                  ? '<option value="">All bins already in queue</option>'
                  : availableToAdd
                      .map((b) => `<option value="${b.id}">${b.id} (${b.fill_percentage}% - ${b.location})</option>`)
                      .join('')
              }
            </select>
            <button id="pq-add-btn" class="btn btn-secondary btn-sm" style="flex-shrink:0;" ${availableToAdd.length === 0 ? 'disabled' : ''}>Enqueue</button>
          </div>
          <div style="display:flex;gap:8px;">
            <button id="pq-dequeue-btn" class="btn btn-primary btn-sm" style="flex:1;" ${pq.isEmpty() ? 'disabled' : ''}>
              <i data-lucide="truck" style="width:14px;height:14px;"></i> Collect & Dequeue Top Bin
            </button>
            <button id="pq-sync-btn" class="btn btn-outline btn-sm" title="Enqueue all bins">Sync All</button>
          </div>
        </div>
      </div>
    </div>

    <div class="card" style="margin-bottom:20px;">
      <div class="card-header">
        <div>
          <div class="card-title"><i data-lucide="git-fork" style="width:17px;height:17px;color:var(--secondary);"></i> Binary Heap Internal Array Visualization (Size: ${heapArray.length})</div>
          <div class="card-subtitle">Root at index [0] always holds the maximum priority bin; children of i are at 2i+1 and 2i+2</div>
        </div>
      </div>
      <div class="queue-strip">
        ${
          heapArray.length === 0
            ? '<div style="color:var(--text-muted);padding:12px;">Heap is empty.</div>'
            : heapArray
                .map(
                  (item, idx) => `
              <div class="queue-node ${idx === 0 ? 'front' : ''}">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                  <span class="mono" style="font-size:11px;color:var(--text-muted);">idx[${idx}]</span>
                  <span class="badge ${item.priorityLevel === 'Critical' ? 'badge-red' : item.priorityLevel === 'High' ? 'badge-orange' : 'badge-blue'}">${item.priorityScore}</span>
                </div>
                <div class="mono" style="font-weight:700;">${item.id}</div>
                <div style="font-size:11.5px;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${item.location}</div>
                <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">Fill: ${item.fill_percentage}% • Wait: ${item.waiting_time}m</div>
              </div>
            `
                )
                .join('')
        }
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <div class="card-title"><i data-lucide="list-ordered" style="width:17px;height:17px;color:var(--primary);"></i> Current Collection Priority Order</div>
          <div class="card-subtitle">Exact dispatch order produced by repeated Extract-Max operations</div>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Rank</th>
              <th>Bin ID</th>
              <th>Location</th>
              <th>Fill %</th>
              <th>Overflow Risk</th>
              <th>Waiting Time</th>
              <th>Priority Score</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${
              sortedItems.length === 0
                ? '<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--text-muted);">No bins in priority queue.</td></tr>'
                : sortedItems
                    .map((item, i) => {
                      const b = item.breakdown || calculatePriorityScore(item).breakdown;
                      const badgeCls =
                        item.priorityLevel === 'Critical'
                          ? 'badge-red'
                          : item.priorityLevel === 'High'
                          ? 'badge-orange'
                          : 'badge-blue';
                      return `
                        <tr>
                          <td><strong>#${i + 1}</strong></td>
                          <td class="mono" style="font-weight:700;">${item.id}</td>
                          <td>${item.location}</td>
                          <td class="mono">${item.fill_percentage}% (+${b.fillComponent})</td>
                          <td class="mono">+${b.overflowRisk}</td>
                          <td class="mono">${item.waiting_time}m (+${b.waitComponent})</td>
                          <td><strong class="mono" style="font-size:14px;">${item.priorityScore}</strong></td>
                          <td><span class="badge ${badgeCls}">${item.priorityLevel}</span></td>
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

  document.getElementById('pq-add-btn')?.addEventListener('click', () => {
    const binId = document.getElementById('pq-add-select')?.value;
    const bin = store.bins.find((b) => b.id === binId);
    if (bin && pq.enqueue(bin)) {
      showToast(`Enqueued ${bin.id} into Priority Queue (Score: ${calculatePriorityScore(bin).score}).`, 'success');
      renderPriority(container);
    }
  });

  document.getElementById('pq-dequeue-btn')?.addEventListener('click', async () => {
    const top = pq.dequeue();
    if (!top) return;
    await collectSingleBin(top.id, 'VEH-01', 2.1);
    renderPriority(container);
  });

  document.getElementById('pq-sync-btn')?.addEventListener('click', () => {
    let added = 0;
    for (const b of store.bins) {
      if (pq.enqueue(b)) added++;
    }
    showToast(`Synced Priority Queue (${added} bins added).`, 'info');
    renderPriority(container);
  });

  if (window.lucide) window.lucide.createIcons({ nodes: [container] });
}
