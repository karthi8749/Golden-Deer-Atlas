import { CustomField } from '../types/workspace';

export interface DiffLine {
  type: 'same' | 'removed' | 'added';
  text: string;
}

export interface FieldDiff {
  id?: string;
  label: string;
  status: 'same' | 'added' | 'removed' | 'changed';
  oldValue?: string;
  newValue?: string;
}

export function computeLineDiff(oldText: string, newText: string): DiffLine[] {
  const a = (oldText || '').split(/\r?\n/);
  const b = (newText || '').split(/\r?\n/);
  const m = a.length;
  const n = b.length;

  // LCS matrix for clean readable line diffs
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({ type: 'same', text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ type: 'removed', text: a[i] });
      i++;
    } else {
      out.push({ type: 'added', text: b[j] });
      j++;
    }
  }
  while (i < m) {
    out.push({ type: 'removed', text: a[i++] });
  }
  while (j < n) {
    out.push({ type: 'added', text: b[j++] });
  }
  return out;
}

export function computeFieldDiffs(oldFields: CustomField[], newFields: CustomField[]): FieldDiff[] {
  const oldList = oldFields || [];
  const newList = newFields || [];
  const matchedOld = new Set<number>();
  const matchedNew = new Set<number>();
  const diffs: FieldDiff[] = [];

  const normLabel = (raw?: string) => (raw || '').trim().toLowerCase();
  const displayLabel = (raw?: string) => (raw || '').trim() || '(Untitled field)';

  // Pass 1: exact field id + normalized label matches so deleted duplicate-label fields stay accurate
  const newById = new Map<string, number>();
  newList.forEach((f, idx) => {
    if (f.id) newById.set(f.id, idx);
  });
  oldList.forEach((o, oi) => {
    if (!o.id) return;
    const ni = newById.get(o.id);
    if (ni === undefined || matchedNew.has(ni)) return;
    const n = newList[ni];
    if (normLabel(o.label) !== normLabel(n.label)) return;
    matchedOld.add(oi);
    matchedNew.add(ni);
    diffs.push({
      id: `id_${o.id}`,
      label: displayLabel(n.label || o.label),
      status: o.value !== n.value ? 'changed' : 'same',
      oldValue: o.value,
      newValue: n.value,
    });
  });

  // Pass 2: pair remaining fields by normalized label + occurrence order (no Map overwrite collisions)
  const newBuckets = new Map<string, number[]>();
  newList.forEach((n, ni) => {
    if (matchedNew.has(ni)) return;
    const k = normLabel(n.label);
    const bucket = newBuckets.get(k);
    if (bucket) bucket.push(ni);
    else newBuckets.set(k, [ni]);
  });

  oldList.forEach((o, oi) => {
    if (matchedOld.has(oi)) return;
    const k = normLabel(o.label);
    const bucket = newBuckets.get(k);
    const ni = bucket && bucket.length > 0 ? bucket.shift() : undefined;
    if (ni !== undefined) {
      matchedOld.add(oi);
      matchedNew.add(ni);
      const n = newList[ni];
      diffs.push({
        id: `pair_${oi}_${ni}`,
        label: displayLabel(n.label || o.label),
        status: o.value !== n.value ? 'changed' : 'same',
        oldValue: o.value,
        newValue: n.value,
      });
    } else {
      matchedOld.add(oi);
      diffs.push({
        id: `old_${oi}`,
        label: displayLabel(o.label),
        status: 'removed',
        oldValue: o.value,
      });
    }
  });

  newList.forEach((n, ni) => {
    if (matchedNew.has(ni)) return;
    diffs.push({
      id: `new_${ni}`,
      label: displayLabel(n.label),
      status: 'added',
      newValue: n.value,
    });
  });

  return diffs;
}
