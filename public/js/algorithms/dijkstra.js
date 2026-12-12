import { MinHeap } from './minHeap.js';

/**
 * Dijkstra's Shortest Path Algorithm using a Binary Min-Heap Priority Queue.
 *
 * Time Complexity: O((V + E) log V)
 * Space Complexity: O(V + E)
 */
export function dijkstra(graph, startId, endId = null) {
  const distances = new Map();
  const previous = new Map();
  const visited = new Set();
  const visitedOrder = [];
  const steps = [];

  for (const vertex of graph.getAllVertices()) {
    distances.set(vertex.id, Infinity);
    previous.set(vertex.id, null);
  }

  if (!distances.has(startId)) {
    return { distance: Infinity, path: [], distances, previous, visitedOrder, steps };
  }

  distances.set(startId, 0);
  const pq = new MinHeap((a, b) => a.dist - b.dist);
  pq.push({ id: startId, dist: 0 });

  steps.push({
    current: startId,
    visited: [],
    distances: Object.fromEntries(distances),
    heap: pq.toArray(),
    relaxedEdge: null,
    message: `Initialized source ${startId} with distance 0. All other vertices set to ∞.`,
  });

  while (!pq.isEmpty()) {
    const { id: current, dist: currentDist } = pq.pop();

    if (visited.has(current)) continue;
    visited.add(current);
    visitedOrder.push(current);

    steps.push({
      current,
      visited: [...visited],
      distances: Object.fromEntries(distances),
      heap: pq.toArray(),
      relaxedEdge: null,
      message: `Dequeued ${current} (shortest known distance: ${currentDist.toFixed(2)} km).`,
    });

    if (endId && current === endId) {
      steps.push({
        current,
        visited: [...visited],
        distances: Object.fromEntries(distances),
        heap: pq.toArray(),
        relaxedEdge: null,
        message: `Reached target ${endId}! Shortest distance = ${currentDist.toFixed(2)} km.`,
      });
      break;
    }

    const neighbors = graph.getNeighbors(current);
    for (const edge of neighbors) {
      if (visited.has(edge.to)) continue;
      const alt = +(currentDist + edge.weight).toFixed(4);
      if (alt < distances.get(edge.to)) {
        distances.set(edge.to, alt);
        previous.set(edge.to, { node: current, roadName: edge.roadName, weight: edge.weight });
        pq.push({ id: edge.to, dist: alt });

        steps.push({
          current,
          visited: [...visited],
          distances: Object.fromEntries(distances),
          heap: pq.toArray(),
          relaxedEdge: { from: current, to: edge.to, weight: edge.weight },
          message: `Relaxed edge ${current} → ${edge.to} (${edge.roadName}): updated dist[${edge.to}] = ${alt.toFixed(2)} km.`,
        });
      }
    }
  }

  const path = [];
  if (endId) {
    let curr = endId;
    while (curr) {
      path.unshift(curr);
      const prev = previous.get(curr);
      curr = prev ? prev.node : null;
    }
    if (path[0] !== startId) {
      return { distance: Infinity, path: [], distances, previous, visitedOrder, steps };
    }
  }

  return {
    distance: endId ? +(distances.get(endId) ?? Infinity).toFixed(2) : 0,
    path,
    distances,
    previous,
    visitedOrder,
    steps,
  };
}

/**
 * Reconstructs path between two nodes from a precomputed Dijkstra `previous` map.
 */
function reconstructPath(previous, startId, endId) {
  const path = [];
  const edges = [];
  let curr = endId;
  while (curr) {
    path.unshift(curr);
    const prev = previous.get(curr);
    if (prev) {
      edges.unshift({ from: prev.node, to: curr, roadName: prev.roadName, weight: prev.weight });
      curr = prev.node;
    } else {
      curr = null;
    }
  }
  if (path[0] !== startId) return { path: [], edges: [] };
  return { path, edges };
}

/**
 * Multi-Stop Route Optimization using Dijkstra's Algorithm + Nearest-Neighbor + 2-Opt Heuristic.
 *
 * 1. Runs Dijkstra from the depot and every selected bin to build an exact shortest-path distance matrix.
 * 2. Evaluates the Original (unoptimized) visiting order.
 * 3. Computes an Optimized visiting order using Nearest Neighbor followed by 2-Opt local search.
 * 4. Reconstructs full road-network paths for both routes and computes distance saved & % improvement.
 */
export function optimizeCollectionRoute(graph, depotId, selectedBinIds, returnToDepot = true) {
  if (!depotId || !selectedBinIds || selectedBinIds.length === 0) {
    return null;
  }

  const stops = [depotId, ...selectedBinIds];
  const dijkstraCache = new Map();

  for (const source of stops) {
    dijkstraCache.set(source, dijkstra(graph, source));
  }

  const getDist = (a, b) => {
    const res = dijkstraCache.get(a);
    return res ? res.distances.get(b) ?? Infinity : Infinity;
  };

  // Helper to evaluate a sequence of bin stops (starting at depotId)
  const evaluateSequence = (binOrder) => {
    const fullStops = returnToDepot ? [depotId, ...binOrder, depotId] : [depotId, ...binOrder];
    let totalDistance = 0;
    const fullPathNodes = [];
    const segments = [];

    for (let i = 0; i < fullStops.length - 1; i++) {
      const from = fullStops[i];
      const to = fullStops[i + 1];
      const dRes = dijkstraCache.get(from);
      const dist = dRes.distances.get(to) ?? Infinity;
      if (!Number.isFinite(dist)) continue;

      totalDistance += dist;
      const { path, edges } = reconstructPath(dRes.previous, from, to);

      if (fullPathNodes.length === 0) {
        fullPathNodes.push(...path);
      } else {
        fullPathNodes.push(...path.slice(1));
      }

      segments.push({
        from,
        to,
        distance: +dist.toFixed(2),
        path,
        edges,
      });
    }

    // Estimated travel time: 28 km/h average city speed + 4 mins service time per bin
    const drivingMinutes = (totalDistance / 28) * 60;
    const serviceMinutes = binOrder.length * 4;
    const estimatedTimeMinutes = Math.round(drivingMinutes + serviceMinutes);

    return {
      stopOrder: fullStops,
      binSequence: binOrder,
      totalDistance: +totalDistance.toFixed(2),
      estimatedTimeMinutes,
      fullPathNodes,
      segments,
    };
  };

  // 1. Original (unoptimized) route: visits bins in the order provided (or sorted by ID)
  const originalOrder = [...selectedBinIds];
  const originalRoute = evaluateSequence(originalOrder);

  // 2. Nearest Neighbor heuristic from depot
  const unvisited = new Set(selectedBinIds);
  const nnOrder = [];
  let current = depotId;

  while (unvisited.size > 0) {
    let nearest = null;
    let minD = Infinity;
    for (const candidate of unvisited) {
      const d = getDist(current, candidate);
      if (d < minD) {
        minD = d;
        nearest = candidate;
      }
    }
    if (!nearest) break;
    nnOrder.push(nearest);
    unvisited.delete(nearest);
    current = nearest;
  }

  // 3. 2-Opt Local Search Improvement over nnOrder
  let bestOrder = [...nnOrder];
  const calcTourCost = (order) => {
    let cost = getDist(depotId, order[0]);
    for (let i = 0; i < order.length - 1; i++) {
      cost += getDist(order[i], order[i + 1]);
    }
    if (returnToDepot) cost += getDist(order[order.length - 1], depotId);
    return cost;
  };

  let bestCost = calcTourCost(bestOrder);
  let improved = true;
  while (improved && bestOrder.length >= 3) {
    improved = false;
    for (let i = 0; i < bestOrder.length - 1; i++) {
      for (let j = i + 1; j < bestOrder.length; j++) {
        const candidate = [
          ...bestOrder.slice(0, i),
          ...bestOrder.slice(i, j + 1).reverse(),
          ...bestOrder.slice(j + 1),
        ];
        const cost = calcTourCost(candidate);
        if (cost + 0.001 < bestCost) {
          bestOrder = candidate;
          bestCost = cost;
          improved = true;
        }
      }
    }
  }

  const optimizedRoute = evaluateSequence(bestOrder);

  const distanceSaved = Math.max(0, +(originalRoute.totalDistance - optimizedRoute.totalDistance).toFixed(2));
  const percentageImprovement =
    originalRoute.totalDistance > 0
      ? +((distanceSaved / originalRoute.totalDistance) * 100).toFixed(1)
      : 0;

  return {
    depotId,
    originalRoute,
    optimizedRoute,
    distanceSaved,
    percentageImprovement,
  };
}
