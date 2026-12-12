import { CustomField } from '../types/workspace';

export interface DiffLine {
  type: 'same' | 'removed' | 'added';
  text: string;
}

export interface FieldDiff {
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
  const oldMap = new Map<string, CustomField>();
  const newMap = new Map<string, CustomField>();
  for (const f of oldFields || []) oldMap.set(f.label.trim().toLowerCase(), f);
  for (const f of newFields || []) newMap.set(f.label.trim().toLowerCase(), f);

  const keys = new Set<string>([...oldMap.keys(), ...newMap.keys()]);
  const diffs: FieldDiff[] = [];

  for (const k of keys) {
    const o = oldMap.get(k);
    const n = newMap.get(k);
    if (o && !n) {
      diffs.push({ label: o.label, status: 'removed', oldValue: o.value });
    } else if (!o && n) {
      diffs.push({ label: n.label, status: 'added', newValue: n.value });
    } else if (o && n) {
      if (o.value !== n.value) {
        diffs.push({ label: n.label, status: 'changed', oldValue: o.value, newValue: n.value });
      } else {
        diffs.push({ label: n.label, status: 'same', oldValue: o.value, newValue: n.value });
      }
    }
  }
  return diffs;
}
