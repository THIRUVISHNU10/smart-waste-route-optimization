/**
 * Generic Binary Min-Heap implementation.
 * Supports custom comparator functions so it can power both:
 *  - Dijkstra's Shortest Path (min distance)
 *  - Waste Priority Queue (max priority via inverted comparator)
 *
 * Time Complexity:
 *  - push (insert): O(log n)
 *  - pop (extract): O(log n)
 *  - peek: O(1)
 * Space Complexity: O(n)
 */
export class MinHeap {
  constructor(comparator = (a, b) => a - b) {
    this.heap = [];
    this.compare = comparator;
  }

  size() {
    return this.heap.length;
  }

  isEmpty() {
    return this.heap.length === 0;
  }

  peek() {
    return this.heap.length > 0 ? this.heap[0] : null;
  }

  toArray() {
    return [...this.heap];
  }

  push(value) {
    this.heap.push(value);
    this._bubbleUp(this.heap.length - 1);
  }

  pop() {
    if (this.heap.length === 0) return null;
    const top = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this._sinkDown(0);
    }
    return top;
  }

  _bubbleUp(index) {
    while (index > 0) {
      const parentIdx = Math.floor((index - 1) / 2);
      if (this.compare(this.heap[index], this.heap[parentIdx]) < 0) {
        [this.heap[index], this.heap[parentIdx]] = [this.heap[parentIdx], this.heap[index]];
        index = parentIdx;
      } else {
        break;
      }
    }
  }

  _sinkDown(index) {
    const length = this.heap.length;
    while (true) {
      const left = 2 * index + 1;
      const right = 2 * index + 2;
      let smallest = index;

      if (left < length && this.compare(this.heap[left], this.heap[smallest]) < 0) {
        smallest = left;
      }
      if (right < length && this.compare(this.heap[right], this.heap[smallest]) < 0) {
        smallest = right;
      }

      if (smallest !== index) {
        [this.heap[index], this.heap[smallest]] = [this.heap[smallest], this.heap[index]];
        index = smallest;
      } else {
        break;
      }
    }
  }

  /**
   * Trace-enabled insert for DSA Visualizer
   */
  pushWithTrace(value) {
    const steps = [];
    this.heap.push(value);
    let index = this.heap.length - 1;
    steps.push({
      heap: [...this.heap],
      active: [index],
      message: `Inserted ${value} at index ${index}.`,
    });

    while (index > 0) {
      const parentIdx = Math.floor((index - 1) / 2);
      if (this.compare(this.heap[index], this.heap[parentIdx]) < 0) {
        steps.push({
          heap: [...this.heap],
          active: [index, parentIdx],
          message: `${this.heap[index]} < parent ${this.heap[parentIdx]} -> Swap indices ${index} & ${parentIdx}.`,
        });
        [this.heap[index], this.heap[parentIdx]] = [this.heap[parentIdx], this.heap[index]];
        index = parentIdx;
      } else {
        steps.push({
          heap: [...this.heap],
          active: [index, parentIdx],
          message: `Heap property satisfied (${this.heap[parentIdx]} <= ${this.heap[index]}).`,
        });
        break;
      }
    }
    return steps;
  }

  /**
   * Trace-enabled extract-min for DSA Visualizer
   */
  popWithTrace() {
    if (this.heap.length === 0) return { value: null, steps: [] };
    const steps = [];
    const top = this.heap[0];
    const last = this.heap.pop();

    if (this.heap.length === 0) {
      steps.push({ heap: [], active: [], message: `Extracted root ${top}. Heap is now empty.` });
      return { value: top, steps };
    }

    this.heap[0] = last;
    steps.push({
      heap: [...this.heap],
      active: [0],
      message: `Extracted min ${top}. Moved last element ${last} to root (index 0).`,
    });

    let index = 0;
    const length = this.heap.length;
    while (true) {
      const left = 2 * index + 1;
      const right = 2 * index + 2;
      let smallest = index;

      if (left < length && this.compare(this.heap[left], this.heap[smallest]) < 0) smallest = left;
      if (right < length && this.compare(this.heap[right], this.heap[smallest]) < 0) smallest = right;

      if (smallest !== index) {
        steps.push({
          heap: [...this.heap],
          active: [index, smallest],
          message: `Sinking down: ${this.heap[index]} > child ${this.heap[smallest]} -> Swap.`,
        });
        [this.heap[index], this.heap[smallest]] = [this.heap[smallest], this.heap[index]];
        index = smallest;
      } else {
        steps.push({
          heap: [...this.heap],
          active: [index],
          message: `Heap property restored at index ${index}.`,
        });
        break;
      }
    }
    return { value: top, steps };
  }
}

/**
 * Calculates a deterministic priority score (0 - 100+) for a waste bin based on:
 *  - Fill Percentage (55% weight)
 *  - Overflow Risk (25% weight: exponential boost above 75%)
 *  - Waiting Time in minutes (20% weight, capped at 240 mins)
 */
export function calculatePriorityScore(bin) {
  const fill = Number(bin.fill_percentage || 0);
  const wait = Math.min(240, Number(bin.waiting_time || 0));

  const fillComponent = fill * 0.55;
  let overflowRisk = 0;
  if (fill >= 90) overflowRisk = 25;
  else if (fill >= 80) overflowRisk = 20;
  else if (fill >= 65) overflowRisk = 12;
  else if (fill >= 50) overflowRisk = 6;
  else overflowRisk = 2;

  const waitComponent = (wait / 240) * 20;
  const total = +(fillComponent + overflowRisk + waitComponent).toFixed(1);

  let level = 'Low';
  if (total >= 75 || fill >= 85) level = 'Critical';
  else if (total >= 55 || fill >= 70) level = 'High';
  else if (total >= 35 || fill >= 50) level = 'Medium';

  return {
    score: total,
    level,
    breakdown: {
      fillComponent: +fillComponent.toFixed(1),
      overflowRisk,
      waitComponent: +waitComponent.toFixed(1),
    },
  };
}

/**
 * Priority Queue for Smart Waste Collection (Max-Priority Queue backed by MinHeap).
 * Higher priorityScore is dequeued first.
 */
export class WastePriorityQueue {
  constructor() {
    this._heap = new MinHeap((a, b) => {
      if (b.priorityScore !== a.priorityScore) {
        return b.priorityScore - a.priorityScore;
      }
      return b.fill_percentage - a.fill_percentage;
    });
    this._ids = new Set();
  }

  enqueue(bin) {
    if (this._ids.has(bin.id)) return false;
    const { score, level, breakdown } = calculatePriorityScore(bin);
    this._heap.push({
      ...bin,
      priorityScore: score,
      priorityLevel: level,
      breakdown,
    });
    this._ids.add(bin.id);
    return true;
  }

  dequeue() {
    const item = this._heap.pop();
    if (item) this._ids.delete(item.id);
    return item;
  }

  peek() {
    return this._heap.peek();
  }

  has(binId) {
    return this._ids.has(binId);
  }

  size() {
    return this._heap.size();
  }

  isEmpty() {
    return this._heap.isEmpty();
  }

  /**
   * Returns heap array in binary-heap order (for tree/heap visualization)
   */
  toHeapArray() {
    return this._heap.toArray();
  }

  /**
   * Returns items sorted by priority (highest first) without mutating the queue
   */
  toSortedArray() {
    return [...this._heap.toArray()].sort((a, b) => b.priorityScore - a.priorityScore);
  }

  clear() {
    this._heap = new MinHeap(this._heap.compare);
    this._ids.clear();
  }
}
