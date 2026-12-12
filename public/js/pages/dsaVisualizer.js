import { store } from '../data/api.js';
import { dijkstra } from '../algorithms/dijkstra.js';
import { MinHeap } from '../algorithms/minHeap.js';
import { generateSortSteps, SORT_COMPLEXITY } from '../algorithms/sorting.js';
import { showToast } from '../components/toast.js';

let activeTab = 'dijkstra';
let animTimer = null;

function stopAnimation() {
  if (animTimer) {
    clearInterval(animTimer);
    animTimer = null;
  }
}

export function renderDSAVisualizer(container) {
  stopAnimation();

  container.innerHTML = `
    <div class="dsa-tabs">
      <button class="dsa-tab ${activeTab === 'dijkstra' ? 'active' : ''}" data-tab="dijkstra">1. Dijkstra's Shortest Path</button>
      <button class="dsa-tab ${activeTab === 'graph' ? 'active' : ''}" data-tab="graph">2. Graph (Adjacency List)</button>
      <button class="dsa-tab ${activeTab === 'minheap' ? 'active' : ''}" data-tab="minheap">3. Min Heap / Priority Queue</button>
      <button class="dsa-tab ${activeTab === 'sorting' ? 'active' : ''}" data-tab="sorting">4. Sorting Algorithms</button>
      <button class="dsa-tab ${activeTab === 'queue' ? 'active' : ''}" data-tab="queue">5. FIFO Collection Queue</button>
    </div>

    <div id="dsa-panel-host"></div>
  `;

  container.querySelectorAll('.dsa-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.getAttribute('data-tab');
      renderDSAVisualizer(container);
    });
  });

  const host = document.getElementById('dsa-panel-host');
  if (activeTab === 'dijkstra') renderDijkstraTab(host);
  else if (activeTab === 'graph') renderGraphTab(host);
  else if (activeTab === 'minheap') renderMinHeapTab(host);
  else if (activeTab === 'sorting') renderSortingTab(host);
  else if (activeTab === 'queue') renderQueueTab(host);

  if (window.lucide) window.lucide.createIcons({ nodes: [container] });
}

/* ---------------- 1. DIJKSTRA VISUALIZER ---------------- */
function renderDijkstraTab(host) {
  const vertices = store.graph.getAllVertices();
  let sourceId = store.depots[0]?.id || vertices[0]?.id;
  let targetId = store.bins[6]?.id || vertices[vertices.length - 1]?.id;
  let trace = dijkstra(store.graph, sourceId, targetId);
  let stepIdx = 0;

  // Normalize lat/lng to SVG viewBox (760 x 340)
  const lats = vertices.map((v) => v.lat);
  const lngs = vertices.map((v) => v.lng);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  const toXY = (v) => {
    const x = 45 + ((v.lng - minLng) / (maxLng - minLng || 1)) * 670;
    const y = 300 - ((v.lat - minLat) / (maxLat - minLat || 1)) * 260;
    return { x, y };
  };

  host.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <div class="card-title"><i data-lucide="git-commit-horizontal" style="width:18px;height:18px;color:var(--purple);"></i> Dijkstra's Shortest Path Step-by-Step</div>
          <div class="card-subtitle">Visualizing Min-Heap Priority Queue relaxation on the city road graph</div>
        </div>
        <div class="complexity-bar">
          <span>Time: O((V + E) log V)</span> • <span>Space: O(V + E)</span>
        </div>
      </div>

      <div class="toolbar">
        <div class="toolbar-group">
          <label style="font-size:12px;font-weight:700;">Source:</label>
          <select id="dj-src" class="select">
            ${vertices.map((v) => `<option value="${v.id}" ${v.id === sourceId ? 'selected' : ''}>${v.id}</option>`).join('')}
          </select>
          <label style="font-size:12px;font-weight:700;">Target:</label>
          <select id="dj-dst" class="select">
            ${vertices.map((v) => `<option value="${v.id}" ${v.id === targetId ? 'selected' : ''}>${v.id}</option>`).join('')}
          </select>
        </div>
        <div class="toolbar-group">
          <button id="dj-start" class="btn btn-primary btn-sm"><i data-lucide="play" style="width:14px;height:14px;"></i> Start</button>
          <button id="dj-pause" class="btn btn-accent btn-sm"><i data-lucide="pause" style="width:14px;height:14px;"></i> Pause</button>
          <button id="dj-step" class="btn btn-outline btn-sm">Step +1</button>
          <button id="dj-reset" class="btn btn-outline btn-sm"><i data-lucide="rotate-ccw" style="width:14px;height:14px;"></i> Reset</button>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:0;">
        <div class="dsa-stage" style="padding:10px;">
          <svg id="dj-svg" viewBox="0 0 760 340" style="width:100%;height:330px;background:#fff;border-radius:10px;border:1px solid var(--border);"></svg>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div id="dj-state-box" style="padding:12px 14px;border-radius:10px;background:var(--secondary-light);color:var(--secondary-dark);font-weight:600;font-size:13px;"></div>
          <div id="dj-final-box" style="padding:12px 14px;border-radius:10px;background:var(--primary-light);color:var(--primary-dark);font-weight:600;font-size:13px;"></div>
          <div style="max-height:195px;overflow-y:auto;border:1px solid var(--border);border-radius:10px;padding:10px;background:#fff;">
            <div style="font-size:12px;font-weight:700;margin-bottom:6px;color:var(--text-muted);">DISTANCE TABLE (km)</div>
            <div id="dj-dist-grid" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;font-size:12px;" class="mono"></div>
          </div>
        </div>
      </div>
    </div>
  `;

  const drawFrame = () => {
    const step = trace.steps[Math.min(stepIdx, trace.steps.length - 1)];
    const isFinished = stepIdx >= trace.steps.length - 1;
    const svg = document.getElementById('dj-svg');
    if (!svg || !step) return;

    const visitedSet = new Set(step.visited);
    const pathEdges = new Set();
    if (isFinished && trace.path.length > 1) {
      for (let i = 0; i < trace.path.length - 1; i++) {
        pathEdges.add(`${trace.path[i]}-${trace.path[i + 1]}`);
        pathEdges.add(`${trace.path[i + 1]}-${trace.path[i]}`);
      }
    }

    let html = '';
    for (const r of store.roads) {
      const u = store.graph.getVertex(r.from_node);
      const v = store.graph.getVertex(r.to_node);
      if (!u || !v) continue;
      const p1 = toXY(u);
      const p2 = toXY(v);
      const isRelaxing =
        step.relaxedEdge &&
        ((step.relaxedEdge.from === r.from_node && step.relaxedEdge.to === r.to_node) ||
          (step.relaxedEdge.to === r.from_node && step.relaxedEdge.from === r.to_node));
      const isFinalPath = pathEdges.has(`${r.from_node}-${r.to_node}`);
      const stroke = isFinalPath ? '#16A34A' : isRelaxing ? '#FB923C' : '#CBD5E1';
      const width = isFinalPath ? 4 : isRelaxing ? 3.5 : 1.8;
      html += `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${stroke}" stroke-width="${width}" />`;
    }

    for (const v of vertices) {
      const { x, y } = toXY(v);
      const isCurr = step.current === v.id;
      const isVis = visitedSet.has(v.id);
      const inFinal = isFinished && trace.path.includes(v.id);
      const fill = inFinal ? '#22C55E' : isCurr ? '#FB923C' : isVis ? '#38BDF8' : '#FFFFFF';
      const textCol = inFinal || isCurr || isVis ? '#FFFFFF' : '#1E293B';
      const stroke = inFinal ? '#16A34A' : isCurr ? '#EA580C' : '#64748B';
      const shortLbl = v.id.replace('DEPOT-', 'D').replace('BIN-', '');
      html += `
        <g>
          <circle cx="${x}" cy="${y}" r="16" fill="${fill}" stroke="${stroke}" stroke-width="2.5" />
          <text x="${x}" y="${y + 4}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${textCol}" font-family="JetBrains Mono, monospace">${shortLbl}</text>
        </g>
      `;
    }
    svg.innerHTML = html;

    document.getElementById('dj-state-box').textContent = `Step ${stepIdx + 1}/${trace.steps.length}: ${step.message}`;
    document.getElementById('dj-final-box').innerHTML = isFinished
      ? `<strong>Final Shortest Path:</strong> <span class="mono">${trace.path.join(' → ')}</span> (${trace.distance} km)`
      : `<strong>Priority Queue (Min-Heap) Size:</strong> ${step.heap.length} • Visited: ${step.visited.length}/${vertices.length}`;

    const distGrid = document.getElementById('dj-dist-grid');
    distGrid.innerHTML = Object.entries(step.distances)
      .map(([id, d]) => {
        const val = d === Infinity ? '∞' : Number(d).toFixed(1);
        return `<div style="padding:4px 6px;border-radius:6px;background:${visitedSet.has(id) ? '#DCFCE7' : '#F8FAFC'};">${id}: <strong>${val}</strong></div>`;
      })
      .join('');
  };

  const resetTrace = () => {
    stopAnimation();
    sourceId = document.getElementById('dj-src').value;
    targetId = document.getElementById('dj-dst').value;
    trace = dijkstra(store.graph, sourceId, targetId);
    stepIdx = 0;
    drawFrame();
  };

  document.getElementById('dj-src')?.addEventListener('change', resetTrace);
  document.getElementById('dj-dst')?.addEventListener('change', resetTrace);
  document.getElementById('dj-reset')?.addEventListener('click', resetTrace);
  document.getElementById('dj-pause')?.addEventListener('click', stopAnimation);
  document.getElementById('dj-step')?.addEventListener('click', () => {
    if (stepIdx < trace.steps.length - 1) {
      stepIdx++;
      drawFrame();
    }
  });
  document.getElementById('dj-start')?.addEventListener('click', () => {
    stopAnimation();
    if (stepIdx >= trace.steps.length - 1) stepIdx = 0;
    animTimer = setInterval(() => {
      if (stepIdx < trace.steps.length - 1) {
        stepIdx++;
        drawFrame();
      } else {
        stopAnimation();
      }
    }, 520);
  });

  drawFrame();
}

/* ---------------- 2. GRAPH ADJACENCY LIST ---------------- */
function renderGraphTab(host) {
  const entries = store.graph.toAdjacencyListEntries();
  host.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <div class="card-title"><i data-lucide="network" style="width:18px;height:18px;color:var(--secondary);"></i> Weighted Graph — Adjacency List Representation</div>
          <div class="card-subtitle">${entries.length} Vertices • ${store.graph.getEdgeCount()} Undirected Weighted Edges</div>
        </div>
        <div class="complexity-bar">
          <span>Add Edge: O(1)</span> • <span>Neighbors Lookup: O(deg(V))</span> • <span>Space: O(V + E)</span>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:10px;">
        ${entries
          .map(
            (e) => `
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:10px 14px;border-radius:10px;background:var(--bg-page);border:1px solid var(--border);">
            <span class="badge ${e.meta?.type === 'depot' ? 'badge-blue' : 'badge-green'} mono" style="min-width:95px;justify-content:center;">${e.vertex}</span>
            <span style="color:var(--text-muted);font-weight:700;">→</span>
            <div style="display:flex;flex-wrap:wrap;gap:6px;flex:1;">
              ${e.edges
                .map(
                  (ed) =>
                    `<span class="seq-chip mono" style="font-size:11.5px;">${ed.to} <strong style="color:var(--primary-dark);">(${ed.weight} km)</strong></span>`
                )
                .join('')}
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    </div>
  `;
}

/* ---------------- 3. MIN HEAP VISUALIZER ---------------- */
function renderMinHeapTab(host) {
  const heap = new MinHeap((a, b) => a - b);
  [12, 24, 18, 45, 33, 29, 52].forEach((n) => heap.push(n));
  let steps = [{ heap: heap.toArray(), active: [], message: 'Initial Min-Heap ready. Insert a value or Extract Min.' }];
  let stepIdx = 0;

  host.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <div class="card-title"><i data-lucide="git-fork" style="width:18px;height:18px;color:var(--primary);"></i> Binary Min-Heap / Priority Queue</div>
          <div class="card-subtitle">Interactive heapify-up & heapify-down step-by-step animation</div>
        </div>
        <div class="complexity-bar">
          <span>Insert: O(log n)</span> • <span>Extract-Min: O(log n)</span> • <span>Peek: O(1)</span>
        </div>
      </div>

      <div class="toolbar">
        <div class="toolbar-group">
          <input id="mh-val" class="input mono" type="number" value="9" style="width:95px;" />
          <button id="mh-insert" class="btn btn-primary btn-sm">Insert</button>
          <button id="mh-extract" class="btn btn-accent btn-sm">Extract Min</button>
        </div>
        <div class="toolbar-group">
          <button id="mh-play" class="btn btn-secondary btn-sm">Start</button>
          <button id="mh-pause" class="btn btn-outline btn-sm">Pause</button>
          <button id="mh-reset" class="btn btn-outline btn-sm">Reset</button>
        </div>
      </div>

      <div id="mh-msg" style="padding:10px 14px;border-radius:10px;background:var(--primary-light);color:var(--primary-dark);font-weight:600;margin-bottom:14px;"></div>

      <div class="dsa-stage">
        <svg id="mh-svg" viewBox="0 0 700 260" style="width:100%;height:250px;background:#fff;border-radius:10px;border:1px solid var(--border);"></svg>
        <div id="mh-arr" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;"></div>
      </div>
    </div>
  `;

  const renderFrame = () => {
    const s = steps[Math.min(stepIdx, steps.length - 1)];
    document.getElementById('mh-msg').textContent = s.message;
    const svg = document.getElementById('mh-svg');
    const arr = s.heap;
    const coords = [];

    for (let i = 0; i < arr.length; i++) {
      const level = Math.floor(Math.log2(i + 1));
      const posInLevel = i - (2 ** level - 1);
      const totalInLevel = 2 ** level;
      const x = ((posInLevel + 0.5) / totalInLevel) * 660 + 20;
      const y = 38 + level * 70;
      coords.push({ x, y });
    }

    let html = '';
    for (let i = 0; i < arr.length; i++) {
      const left = 2 * i + 1;
      const right = 2 * i + 2;
      if (left < arr.length) {
        html += `<line x1="${coords[i].x}" y1="${coords[i].y}" x2="${coords[left].x}" y2="${coords[left].y}" stroke="#CBD5E1" stroke-width="2" />`;
      }
      if (right < arr.length) {
        html += `<line x1="${coords[i].x}" y1="${coords[i].y}" x2="${coords[right].x}" y2="${coords[right].y}" stroke="#CBD5E1" stroke-width="2" />`;
      }
    }

    for (let i = 0; i < arr.length; i++) {
      const isAct = s.active.includes(i);
      html += `
        <circle cx="${coords[i].x}" cy="${coords[i].y}" r="19" fill="${isAct ? '#FB923C' : '#38BDF8'}" stroke="#fff" stroke-width="2.5" />
        <text x="${coords[i].x}" y="${coords[i].y + 5}" text-anchor="middle" fill="#fff" font-size="13" font-weight="700" font-family="JetBrains Mono">${arr[i]}</text>
      `;
    }
    svg.innerHTML = html;

    document.getElementById('mh-arr').innerHTML = arr
      .map(
        (v, idx) =>
          `<span class="badge ${s.active.includes(idx) ? 'badge-orange' : 'badge-blue'} mono">[${idx}] ${v}</span>`
      )
      .join('');
  };

  const playSteps = () => {
    stopAnimation();
    animTimer = setInterval(() => {
      if (stepIdx < steps.length - 1) {
        stepIdx++;
        renderFrame();
      } else {
        stopAnimation();
      }
    }, 600);
  };

  document.getElementById('mh-insert')?.addEventListener('click', () => {
    const val = Number(document.getElementById('mh-val').value);
    if (Number.isNaN(val)) return;
    steps = heap.pushWithTrace(val);
    stepIdx = 0;
    renderFrame();
    playSteps();
  });

  document.getElementById('mh-extract')?.addEventListener('click', () => {
    if (heap.isEmpty()) {
      showToast('Heap is empty.', 'warning');
      return;
    }
    const res = heap.popWithTrace();
    steps = res.steps;
    stepIdx = 0;
    renderFrame();
    playSteps();
  });

  document.getElementById('mh-play')?.addEventListener('click', playSteps);
  document.getElementById('mh-pause')?.addEventListener('click', stopAnimation);
  document.getElementById('mh-reset')?.addEventListener('click', () => renderMinHeapTab(host));

  renderFrame();
}

/* ---------------- 4. SORTING VISUALIZER ---------------- */
function renderSortingTab(host) {
  let algo = 'quick';
  const getItems = () =>
    store.bins.slice(0, 12).map((b) => ({
      label: b.id.replace('BIN-', 'B'),
      value: b.fill_percentage,
    }));

  let sim = generateSortSteps(getItems(), algo, true);
  let stepIdx = 0;

  host.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <div class="card-title"><i data-lucide="bar-chart-2" style="width:18px;height:18px;color:var(--accent);"></i> Sorting Algorithms for Bin Priority (Fill %)</div>
          <div class="card-subtitle">Sorting 12 live city bins from highest fill level to lowest</div>
        </div>
        <div id="sort-comp-bar" class="complexity-bar"></div>
      </div>

      <div class="toolbar">
        <div class="toolbar-group">
          <select id="sort-algo" class="select">
            <option value="quick">Quick Sort</option>
            <option value="merge">Merge Sort</option>
            <option value="insertion">Insertion Sort</option>
            <option value="selection">Selection Sort</option>
            <option value="bubble">Bubble Sort</option>
          </select>
        </div>
        <div class="toolbar-group">
          <button id="sort-start" class="btn btn-primary btn-sm">Start</button>
          <button id="sort-pause" class="btn btn-accent btn-sm">Pause</button>
          <button id="sort-reset" class="btn btn-outline btn-sm">Reset</button>
        </div>
      </div>

      <div id="sort-status" style="padding:10px 14px;border-radius:10px;background:var(--bg-page);border:1px solid var(--border);font-weight:600;margin-bottom:14px;"></div>

      <div class="dsa-stage">
        <div id="sort-bars" class="sort-bars"></div>
      </div>
    </div>
  `;

  const renderFrame = () => {
    const s = sim.steps[Math.min(stepIdx, sim.steps.length - 1)];
    const c = SORT_COMPLEXITY[algo];
    document.getElementById('sort-comp-bar').innerHTML = `
      <span>Best: ${c.best}</span> • <span>Avg: ${c.avg}</span> • <span>Worst: ${c.worst}</span> • <span>Space: ${c.space}</span>
    `;
    document.getElementById('sort-status').textContent =
      `Step ${stepIdx + 1}/${sim.steps.length} | Comparisons: ${s.comparisons} | Swaps: ${s.swaps} — ${s.message}`;

    document.getElementById('sort-bars').innerHTML = s.array
      .map((item, idx) => {
        const cls = s.swapping.includes(idx)
          ? 'swapping'
          : s.comparing.includes(idx)
          ? 'comparing'
          : s.sorted.includes(idx)
          ? 'sorted'
          : '';
        const h = Math.max(24, Math.round((item.value / 100) * 195));
        return `
          <div class="sort-bar-wrap">
            <div class="sort-bar ${cls}" style="height:${h}px;">${item.value}%</div>
            <span class="mono" style="font-size:11px;color:var(--text-secondary);">${item.label}</span>
          </div>
        `;
      })
      .join('');
  };

  const resetSort = () => {
    stopAnimation();
    algo = document.getElementById('sort-algo').value;
    sim = generateSortSteps(getItems(), algo, true);
    stepIdx = 0;
    renderFrame();
  };

  document.getElementById('sort-algo')?.addEventListener('change', resetSort);
  document.getElementById('sort-reset')?.addEventListener('click', resetSort);
  document.getElementById('sort-pause')?.addEventListener('click', stopAnimation);
  document.getElementById('sort-start')?.addEventListener('click', () => {
    stopAnimation();
    if (stepIdx >= sim.steps.length - 1) stepIdx = 0;
    animTimer = setInterval(() => {
      if (stepIdx < sim.steps.length - 1) {
        stepIdx++;
        renderFrame();
      } else {
        stopAnimation();
      }
    }, 180);
  });

  renderFrame();
}

/* ---------------- 5. FIFO COLLECTION QUEUE ---------------- */
function renderQueueTab(host) {
  const q = store.requestQueue;
  let lastAction = 'Queue initialized. Enqueue new pickup requests or Dequeue the front request (FIFO).';

  const draw = () => {
    const items = q.toArray();
    host.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title"><i data-lucide="arrow-right-left" style="width:18px;height:18px;color:var(--secondary);"></i> FIFO Queue for Collection Requests</div>
            <div class="card-subtitle">First-In, First-Out request buffer for incoming citizen & sensor pickup tickets</div>
          </div>
          <div class="complexity-bar">
            <span>Enqueue: O(1)</span> • <span>Dequeue: O(1)</span> • <span>Peek: O(1)</span>
          </div>
        </div>

        <div class="toolbar">
          <div class="toolbar-group">
            <select id="fq-bin-sel" class="select">
              ${store.bins.map((b) => `<option value="${b.id}">${b.id} — ${b.location} (${b.fill_percentage}%)</option>`).join('')}
            </select>
            <button id="fq-enqueue" class="btn btn-primary btn-sm">Enqueue Request</button>
            <button id="fq-dequeue" class="btn btn-accent btn-sm" ${q.isEmpty() ? 'disabled' : ''}>Dequeue (Process Front)</button>
          </div>
          <button id="fq-reset" class="btn btn-outline btn-sm">Reset Queue</button>
        </div>

        <div style="padding:10px 14px;border-radius:10px;background:var(--secondary-light);color:var(--secondary-dark);font-weight:600;margin-bottom:14px;">
          ${lastAction} (Size: ${q.size()})
        </div>

        <div class="dsa-stage" style="min-height:160px;">
          <div class="queue-strip">
            ${
              items.length === 0
                ? '<div style="color:var(--text-muted);padding:16px;">Queue is empty.</div>'
                : items
                    .map(
                      (r, i) => `
                  <div class="queue-node ${i === 0 ? 'front' : ''}">
                    <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
                      <span class="badge ${i === 0 ? 'badge-green' : 'badge-slate'}">${i === 0 ? 'FRONT' : i === items.length - 1 ? 'REAR' : `#${i + 1}`}</span>
                      <span class="mono" style="font-size:11px;">${r.reqId}</span>
                    </div>
                    <div class="mono" style="font-weight:700;">${r.binId}</div>
                    <div style="font-size:12px;color:var(--text-secondary);">${r.location}</div>
                    <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">${r.wasteType} • ${r.fill}%</div>
                  </div>
                `
                    )
                    .join('')
            }
          </div>
        </div>
      </div>
    `;

    document.getElementById('fq-enqueue')?.addEventListener('click', () => {
      const binId = document.getElementById('fq-bin-sel').value;
      const b = store.bins.find((x) => x.id === binId);
      if (b) {
        const reqId = `REQ-${Math.floor(100 + Math.random() * 900)}`;
        q.enqueue({ reqId, binId: b.id, location: b.location, fill: b.fill_percentage, wasteType: b.waste_type });
        lastAction = `Enqueued ${reqId} for ${b.id} (${b.location}) at REAR.`;
        draw();
      }
    });

    document.getElementById('fq-dequeue')?.addEventListener('click', () => {
      const removed = q.dequeue();
      if (removed) {
        lastAction = `Dequeued ${removed.reqId} (${removed.binId}) from FRONT for dispatch.`;
        draw();
      }
    });

    document.getElementById('fq-reset')?.addEventListener('click', () => {
      q.clear();
      store.bins.filter((b) => b.fill_percentage >= 75).slice(0, 4).forEach((b) => {
        q.enqueue({ reqId: `REQ-${b.id.split('-')[1]}`, binId: b.id, location: b.location, fill: b.fill_percentage, wasteType: b.waste_type });
      });
      lastAction = 'Reset FIFO Queue with high-fill bin requests.';
      draw();
    });

    if (window.lucide) window.lucide.createIcons({ nodes: [host] });
  };

  draw();
}
