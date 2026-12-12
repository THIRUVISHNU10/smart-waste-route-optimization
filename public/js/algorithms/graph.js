/**
 * Weighted Graph implemented using an Adjacency List (Map).
 * Vertices represent waste collection bins and the central depot.
 * Edges represent road segments with distance weights (in km).
 *
 * Space Complexity: O(V + E)
 */
export class WeightedGraph {
  constructor() {
    this.adjacencyList = new Map();
    this.vertices = new Map();
  }

  addVertex(id, metadata = {}) {
    if (!this.adjacencyList.has(id)) {
      this.adjacencyList.set(id, []);
    }
    this.vertices.set(id, { id, ...metadata });
  }

  addEdge(from, to, weight, roadName = 'City Road', bidirectional = true) {
    if (!this.adjacencyList.has(from)) this.addVertex(from);
    if (!this.adjacencyList.has(to)) this.addVertex(to);

    this.adjacencyList.get(from).push({ to, weight: Number(weight), roadName });
    if (bidirectional) {
      this.adjacencyList.get(to).push({ to: from, weight: Number(weight), roadName });
    }
  }

  getNeighbors(id) {
    return this.adjacencyList.get(id) || [];
  }

  getVertex(id) {
    return this.vertices.get(id) || null;
  }

  getAllVertices() {
    return Array.from(this.vertices.values());
  }

  getEdgeCount() {
    let total = 0;
    for (const list of this.adjacencyList.values()) {
      total += list.length;
    }
    return total / 2;
  }

  /**
   * Returns a plain object representation of the adjacency list for display
   */
  toAdjacencyListEntries() {
    const entries = [];
    for (const [vertex, edges] of this.adjacencyList.entries()) {
      entries.push({ vertex, meta: this.vertices.get(vertex), edges });
    }
    return entries;
  }

  /**
   * Build graph from application state (depots, bins, roads)
   */
  static fromCityData(depots, bins, roads) {
    const graph = new WeightedGraph();
    for (const d of depots) {
      graph.addVertex(d.id, { ...d, type: 'depot', label: d.name });
    }
    for (const b of bins) {
      graph.addVertex(b.id, { ...b, type: 'bin', label: b.location });
    }
    for (const r of roads) {
      if (graph.adjacencyList.has(r.from_node) && graph.adjacencyList.has(r.to_node)) {
        graph.addEdge(r.from_node, r.to_node, r.distance_km, r.road_name, true);
      }
    }
    return graph;
  }
}
