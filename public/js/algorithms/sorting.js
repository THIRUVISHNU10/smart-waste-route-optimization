/**
 * Step-by-step Sorting Algorithms for Bin Priority / Fill Level visualization.
 * Each function returns { steps, comparisons, swaps, complexity }
 */

export const SORT_COMPLEXITY = {
  bubble: { name: 'Bubble Sort', best: 'O(n)', avg: 'O(n²)', worst: 'O(n²)', space: 'O(1)' },
  selection: { name: 'Selection Sort', best: 'O(n²)', avg: 'O(n²)', worst: 'O(n²)', space: 'O(1)' },
  insertion: { name: 'Insertion Sort', best: 'O(n)', avg: 'O(n²)', worst: 'O(n²)', space: 'O(1)' },
  merge: { name: 'Merge Sort', best: 'O(n log n)', avg: 'O(n log n)', worst: 'O(n log n)', space: 'O(n)' },
  quick: { name: 'Quick Sort', best: 'O(n log n)', avg: 'O(n log n)', worst: 'O(n²)', space: 'O(log n)' },
};

export function generateSortSteps(items, algorithm = 'quick', descending = true) {
  const arr = items.map((x) => ({ ...x }));
  const steps = [];
  let comparisons = 0;
  let swaps = 0;
  const sortedSet = new Set();

  const shouldSwap = (a, b) => (descending ? a.value < b.value : a.value > b.value);

  const pushStep = (comparing = [], swapping = [], message = '') => {
    steps.push({
      array: arr.map((x) => ({ ...x })),
      comparing,
      swapping,
      sorted: [...sortedSet],
      comparisons,
      swaps,
      message,
    });
  };

  if (algorithm === 'bubble') {
    for (let i = 0; i < arr.length; i++) {
      for (let j = 0; j < arr.length - i - 1; j++) {
        comparisons++;
        pushStep([j, j + 1], [], `Comparing ${arr[j].label} (${arr[j].value}) and ${arr[j + 1].label} (${arr[j + 1].value}).`);
        if (shouldSwap(arr[j], arr[j + 1])) {
          swaps++;
          [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
          pushStep([], [j, j + 1], `Swapped ${arr[j].label} and ${arr[j + 1].label}.`);
        }
      }
      sortedSet.add(arr.length - 1 - i);
    }
  } else if (algorithm === 'selection') {
    for (let i = 0; i < arr.length; i++) {
      let targetIdx = i;
      for (let j = i + 1; j < arr.length; j++) {
        comparisons++;
        pushStep([targetIdx, j], [], `Scanning for ${descending ? 'max' : 'min'} from index ${i}: checking ${arr[j].label}.`);
        if (shouldSwap(arr[targetIdx], arr[j])) {
          targetIdx = j;
        }
      }
      if (targetIdx !== i) {
        swaps++;
        [arr[i], arr[targetIdx]] = [arr[targetIdx], arr[i]];
        pushStep([], [i, targetIdx], `Placed ${arr[i].label} (${arr[i].value}) at position ${i}.`);
      }
      sortedSet.add(i);
    }
  } else if (algorithm === 'insertion') {
    sortedSet.add(0);
    for (let i = 1; i < arr.length; i++) {
      let j = i;
      while (j > 0) {
        comparisons++;
        pushStep([j - 1, j], [], `Comparing ${arr[j].label} (${arr[j].value}) with ${arr[j - 1].label} (${arr[j - 1].value}).`);
        if (shouldSwap(arr[j - 1], arr[j])) {
          swaps++;
          [arr[j - 1], arr[j]] = [arr[j], arr[j - 1]];
          pushStep([], [j - 1, j], `Shifted ${arr[j - 1].label} left.`);
          j--;
        } else {
          break;
        }
      }
      sortedSet.add(i);
    }
  } else if (algorithm === 'merge') {
    const mergeSort = (l, r) => {
      if (l >= r) return;
      const mid = Math.floor((l + r) / 2);
      mergeSort(l, mid);
      mergeSort(mid + 1, r);

      const left = arr.slice(l, mid + 1);
      const right = arr.slice(mid + 1, r + 1);
      let i = 0, j = 0, k = l;
      while (i < left.length && j < right.length) {
        comparisons++;
        pushStep([l + i, mid + 1 + j], [], `Merging subarrays [${l}..${mid}] and [${mid + 1}..${r}].`);
        if (!shouldSwap(left[i], right[j])) {
          arr[k++] = left[i++];
        } else {
          arr[k++] = right[j++];
        }
        swaps++;
        pushStep([], [k - 1], `Placed ${arr[k - 1].label} (${arr[k - 1].value}) at index ${k - 1}.`);
      }
      while (i < left.length) {
        arr[k++] = left[i++];
        pushStep([], [k - 1], `Copied remaining ${arr[k - 1].label} to index ${k - 1}.`);
      }
      while (j < right.length) {
        arr[k++] = right[j++];
        pushStep([], [k - 1], `Copied remaining ${arr[k - 1].label} to index ${k - 1}.`);
      }
    };
    mergeSort(0, arr.length - 1);
    for (let i = 0; i < arr.length; i++) sortedSet.add(i);
  } else {
    // Quick Sort
    const quickSort = (low, high) => {
      if (low < high) {
        const pivot = arr[high];
        let i = low - 1;
        for (let j = low; j < high; j++) {
          comparisons++;
          pushStep([j, high], [], `Pivot ${pivot.label} (${pivot.value}): comparing ${arr[j].label} (${arr[j].value}).`);
          if (!shouldSwap(arr[j], pivot)) {
            i++;
            if (i !== j) {
              swaps++;
              [arr[i], arr[j]] = [arr[j], arr[i]];
              pushStep([], [i, j], `Swapped ${arr[i].label} and ${arr[j].label}.`);
            }
          }
        }
        swaps++;
        [arr[i + 1], arr[high]] = [arr[high], arr[i + 1]];
        const pi = i + 1;
        sortedSet.add(pi);
        pushStep([], [pi], `Pivot ${arr[pi].label} settled at final index ${pi}.`);
        quickSort(low, pi - 1);
        quickSort(pi + 1, high);
      } else if (low === high) {
        sortedSet.add(low);
      }
    };
    quickSort(0, arr.length - 1);
  }

  for (let i = 0; i < arr.length; i++) sortedSet.add(i);
  pushStep([], [], `${SORT_COMPLEXITY[algorithm].name} completed in ${comparisons} comparisons and ${swaps} swaps.`);

  return {
    steps,
    comparisons,
    swaps,
    complexity: SORT_COMPLEXITY[algorithm],
  };
}
