/**
 * FIFO Queue Data Structure for Waste Collection Requests.
 *
 * Time Complexity:
 *  - enqueue: O(1)
 *  - dequeue: O(1) amortized (head-pointer array)
 *  - peek: O(1)
 * Space Complexity: O(n)
 */
export class CollectionQueue {
  constructor() {
    this._items = [];
    this._head = 0;
  }

  enqueue(request) {
    this._items.push({
      ...request,
      enqueuedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    });
  }

  dequeue() {
    if (this.isEmpty()) return null;
    const item = this._items[this._head];
    this._head++;
    // Compact internal buffer when half consumed
    if (this._head > 16 && this._head * 2 >= this._items.length) {
      this._items = this._items.slice(this._head);
      this._head = 0;
    }
    return item;
  }

  peek() {
    return this.isEmpty() ? null : this._items[this._head];
  }

  size() {
    return this._items.length - this._head;
  }

  isEmpty() {
    return this.size() === 0;
  }

  toArray() {
    return this._items.slice(this._head);
  }

  clear() {
    this._items = [];
    this._head = 0;
  }
}
