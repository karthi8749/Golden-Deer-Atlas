import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, X } from 'lucide-react';
import { CustomField, EntryRevision, ResearchEntry } from '../../types/workspace';
import { computeLineDiff } from '../../utils/diff';
import { formatDateTime } from '../../utils/format';

interface CompareVersion extends EntryRevision {
  tags?: string[];
}

interface SafeFieldDiff {
  key: string;
  label: string;
  oldLabel?: string;
  status: 'same' | 'added' | 'removed' | 'changed';
  oldValue?: string;
  newValue?: string;
}

interface TagDiffItem {
  tag: string;
  status: 'same' | 'added' | 'removed';
}

function computeSafeFieldDiffs(oldFields: CustomField[], newFields: CustomField[]): SafeFieldDiff[] {
  const olds = oldFields || [];
  const news = newFields || [];
  const diffs: SafeFieldDiff[] = [];

  const matchedOldIndices = new Set<number>();
  const matchedNewIndices = new Set<number>();

  // First pass: match fields that share the same persistent ID (same-entry revisions)
  const newById = new Map<string, number>();
  news.forEach((f, idx) => {
    if (f.id) newById.set(f.id, idx);
  });

  olds.forEach((o, oi) => {
    if (!o.id) return;
    const ni = newById.get(o.id);
    if (ni === undefined) return;
    const n = news[ni];
    matchedOldIndices.add(oi);
    matchedNewIndices.add(ni);

    const oLabel = o.label.trim();
    const nLabel = n.label.trim();
    const labelChanged = oLabel !== nLabel;
    const valueChanged = o.value !== n.value;

    diffs.push({
      key: `id:${o.id}:${oi}`,
      label: nLabel || oLabel || '(Unnamed field)',
      oldLabel: labelChanged ? oLabel || '(Unnamed field)' : undefined,
      status: labelChanged || valueChanged ? 'changed' : 'same',
      oldValue: o.value,
      newValue: n.value,
    });
  });

  // Second pass: match remaining fields by normalized label + occurrence index (handles duplicates & empty labels)
  const buildOccKeys = (fields: CustomField[], skip: Set<number>) => {
    const counts = new Map<string, number>();
    const map = new Map<string, CustomField>();
    fields.forEach((f, idx) => {
      if (skip.has(idx)) return;
      const base = f.label.trim().toLowerCase();
      const occ = counts.get(base) || 0;
      counts.set(base, occ + 1);
      map.set(`${base}#${occ}`, f);
    });
    return map;
  };

  const oldOccMap = buildOccKeys(olds, matchedOldIndices);
  const newOccMap = buildOccKeys(news, matchedNewIndices);
  const allKeys = new Set<string>([...oldOccMap.keys(), ...newOccMap.keys()]);

  let seq = 0;
  for (const k of allKeys) {
    const o = oldOccMap.get(k);
    const n = newOccMap.get(k);
    seq++;
    if (o && !n) {
      diffs.push({
        key: `occ:${k}:${seq}`,
        label: o.label.trim() || '(Unnamed field)',
        status: 'removed',
        oldValue: o.value,
      });
    } else if (!o && n) {
      diffs.push({
        key: `occ:${k}:${seq}`,
        label: n.label.trim() || '(Unnamed field)',
        status: 'added',
        newValue: n.value,
      });
    } else if (o && n) {
      diffs.push({
        key: `occ:${k}:${seq}`,
        label: n.label.trim() || o.label.trim() || '(Unnamed field)',
        status: o.value !== n.value ? 'changed' : 'same',
        oldValue: o.value,
        newValue: n.value,
      });
    }
  }

  return diffs;
}

function computeTagDiffs(leftTags: string[], rightTags: string[]): TagDiffItem[] {
  const leftMap = new Map<string, string>();
  const rightMap = new Map<string, string>();
  for (const t of leftTags) {
    const clean = t.trim();
    if (clean) leftMap.set(clean.toLowerCase(), clean);
  }
  for (const t of rightTags) {
    const clean = t.trim();
    if (clean) rightMap.set(clean.toLowerCase(), clean);
  }
  const all = new Set<string>([...leftMap.keys(), ...rightMap.keys()]);
  const out: TagDiffItem[] = [];
  for (const key of all) {
    const l = leftMap.get(key);
    const r = rightMap.get(key);
    if (l && r) out.push({ tag: r, status: 'same' });
    else if (l && !r) out.push({ tag: l, status: 'removed' });
    else if (!l && r) out.push({ tag: r, status: 'added' });
  }
  return out;
}

export const DiffCompareModal: React.FC<{
  open: boolean;
  entry?: ResearchEntry | null;
  compareEntries?: [ResearchEntry, ResearchEntry] | null;
  onClose: () => void;
}> = ({ open, entry, compareEntries, onClose }) => {
  const isPairwise = Boolean(compareEntries);

  const revisions: CompareVersion[] = useMemo(() => {
    if (compareEntries) {
      return [
        {
          id: compareEntries[0].id,
          savedAt: compareEntries[0].updatedAt,
          title: compareEntries[0].title,
          content: compareEntries[0].content,
          decisionRationale: compareEntries[0].decisionRationale,
          customFields: compareEntries[0].customFields,
          tags: compareEntries[0].tags || [],
          changeSummary: compareEntries[0].title || 'Entry A',
        },
        {
          id: compareEntries[1].id,
          savedAt: compareEntries[1].updatedAt,
          title: compareEntries[1].title,
          content: compareEntries[1].content,
          decisionRationale: compareEntries[1].decisionRationale,
          customFields: compareEntries[1].customFields,
          tags: compareEntries[1].tags || [],
          changeSummary: compareEntries[1].title || 'Entry B',
        },
      ];
    }
    if (!entry) return [];
    const list: CompareVersion[] = [...(entry.revisions || [])];
    // Ensure current live state is included if different from last snapshot
    const last = list[list.length - 1];
    const differsFromLast =
      !last ||
      last.content !== entry.content ||
      last.title !== entry.title ||
      (last.decisionRationale || '') !== (entry.decisionRationale || '') ||
      JSON.stringify(last.customFields) !== JSON.stringify(entry.customFields);

    if (differsFromLast) {
      list.push({
        id: 'current_live',
        savedAt: entry.updatedAt,
        title: entry.title,
        content: entry.content,
        decisionRationale: entry.decisionRationale,
        customFields: entry.customFields,
        changeSummary: 'Current live version',
      });
    }
    return list;
  }, [entry, compareEntries]);

  const [leftIdx, setLeftIdx] = useState(0);
  const [rightIdx, setRightIdx] = useState(() => Math.max(0, revisions.length - 1));

  useEffect(() => {
    if (open) {
      setLeftIdx(0);
      setRightIdx(Math.max(0, revisions.length - 1));
    }
  }, [open, entry?.id, compareEntries, revisions.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  const safeLeftIdx = Math.min(leftIdx, Math.max(0, revisions.length - 1));
  const safeRightIdx = Math.min(rightIdx, Math.max(0, revisions.length - 1));
  const left = revisions[safeLeftIdx];
  const right = revisions[safeRightIdx];

  const lineDiffs = useMemo(
    () => (left && right ? computeLineDiff(left.content, right.content) : []),
    [left, right],
  );
  const fieldDiffs = useMemo(
    () => (left && right ? computeSafeFieldDiffs(left.customFields, right.customFields) : []),
    [left, right],
  );
  const tagDiffs = useMemo(
    () =>
      left && right && left.tags !== undefined && right.tags !== undefined
        ? computeTagDiffs(left.tags, right.tags)
        : [],
    [left, right],
  );

  if (!open) return null;

  const titleChanged = Boolean(left && right && left.title !== right.title);
  const leftRationale = left?.decisionRationale?.trim() || '';
  const rightRationale = right?.decisionRationale?.trim() || '';
  const rationaleChanged = Boolean(left && right && leftRationale !== rightRationale);
  const hasAnyContentText = Boolean(left?.content.trim() || right?.content.trim());

  const removedStyle = {
    backgroundColor: 'rgba(225, 29, 72, 0.14)',
    color: 'var(--gd-danger)',
  };
  const addedStyle = {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    color: 'var(--gd-success)',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="diff-compare-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--gd-border)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <ArrowLeftRight className="w-4 h-4 shrink-0" style={{ color: 'var(--gd-gold-strong)' }} />
            <h3 id="diff-compare-modal-title" className="text-sm sm:text-base font-semibold truncate">
              {compareEntries
                ? `Compare Entries — ${compareEntries[0].title || 'Entry A'} vs ${compareEntries[1].title || 'Entry B'}`
                : `Compare Old vs New Research${entry ? ` — ${entry.title}` : ''}`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg cursor-pointer shrink-0"
            style={{ color: 'var(--gd-muted)' }}
            aria-label="Close comparison"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
          {revisions.length < 2 ? (
            <div
              className="rounded-xl p-6 text-center border space-y-2"
              style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
            >
              <div className="font-semibold text-sm">Only 1 version recorded so far</div>
              <p style={{ color: 'var(--gd-muted)' }}>
                Edit this research entry and save a snapshot whenever you discover new facts or price updates — then come back here to compare Old vs New side-by-side.
              </p>
            </div>
          ) : (
            <>
              {/* Selectors */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 block min-w-0">
                  <span style={{ color: 'var(--gd-muted)' }}>
                    {isPairwise ? 'Entry A (Left)' : 'Earlier / Left Version'}
                  </span>
                  <select
                    value={safeLeftIdx}
                    onChange={(e) => setLeftIdx(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    {revisions.map((r, i) => (
                      <option key={`${r.id}-${i}`} value={i}>
                        {isPairwise
                          ? `${i === 0 ? 'Entry A' : 'Entry B'}: ${r.title || 'Untitled'} · ${formatDateTime(r.savedAt)}`
                          : `#${i + 1} · ${formatDateTime(r.savedAt)} — ${r.changeSummary || r.title}`}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 block min-w-0">
                  <span style={{ color: 'var(--gd-muted)' }}>
                    {isPairwise ? 'Entry B (Right)' : 'Newer / Right Version'}
                  </span>
                  <select
                    value={safeRightIdx}
                    onChange={(e) => setRightIdx(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    {revisions.map((r, i) => (
                      <option key={`${r.id}-${i}`} value={i}>
                        {isPairwise
                          ? `${i === 0 ? 'Entry A' : 'Entry B'}: ${r.title || 'Untitled'} · ${formatDateTime(r.savedAt)}`
                          : `#${i + 1} · ${formatDateTime(r.savedAt)} — ${r.changeSummary || r.title}`}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Side-by-side summary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div
                  className="rounded-xl p-3.5 border space-y-1.5 min-w-0"
                  style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
                >
                  <div className="font-semibold break-words">
                    {isPairwise ? 'Entry A' : 'Earlier'}: {left.title || 'Untitled'}
                  </div>
                  <div style={{ color: 'var(--gd-muted)' }}>{formatDateTime(left.savedAt)}</div>
                  {!isPairwise && left.changeSummary && (
                    <div className="pt-1 break-words">
                      <strong>Note:</strong> {left.changeSummary}
                    </div>
                  )}
                  {left.decisionRationale && (
                    <div className="pt-1 break-words">
                      <strong>Decision Reason:</strong> {left.decisionRationale}
                    </div>
                  )}
                </div>

                <div
                  className="rounded-xl p-3.5 border space-y-1.5 min-w-0"
                  style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-gold)' }}
                >
                  <div className="font-semibold break-words">
                    {isPairwise ? 'Entry B' : 'Updated'}: {right.title || 'Untitled'}
                  </div>
                  <div style={{ color: 'var(--gd-muted)' }}>{formatDateTime(right.savedAt)}</div>
                  {!isPairwise && right.changeSummary && (
                    <div className="pt-1 break-words">
                      <strong>What changed:</strong> {right.changeSummary}
                    </div>
                  )}
                  {right.decisionRationale && (
                    <div className="pt-1 break-words">
                      <strong>Decision Reason:</strong> {right.decisionRationale}
                    </div>
                  )}
                </div>
              </div>

              {/* Title & Decision Rationale Changes */}
              {(titleChanged || rationaleChanged) && (
                <div className="space-y-2">
                  <div className="font-semibold">Title &amp; Decision Reason Changes</div>
                  <div
                    className="rounded-xl border divide-y overflow-hidden"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    {titleChanged && (
                      <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium">Title</span>
                        <div className="flex flex-wrap items-center gap-2 font-mono min-w-0">
                          <span className="px-2 py-0.5 rounded line-through break-words" style={removedStyle}>
                            {left.title || '(Empty)'}
                          </span>
                          <span>→</span>
                          <span className="px-2 py-0.5 rounded break-words" style={addedStyle}>
                            {right.title || '(Empty)'}
                          </span>
                        </div>
                      </div>
                    )}
                    {rationaleChanged && (
                      <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium">Decision Reason</span>
                        <div className="flex flex-wrap items-center gap-2 font-mono min-w-0">
                          {leftRationale && (
                            <span
                              className="px-2 py-0.5 rounded line-through break-words"
                              style={removedStyle}
                            >
                              {leftRationale}
                            </span>
                          )}
                          {leftRationale && rightRationale && <span>→</span>}
                          {rightRationale && (
                            <span className="px-2 py-0.5 rounded break-words" style={addedStyle}>
                              {leftRationale ? rightRationale : `+ ${rightRationale}`}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Tags Diff (when comparing entries) */}
              {tagDiffs.length > 0 && (
                <div className="space-y-2">
                  <div className="font-semibold">Tags Comparison</div>
                  <div
                    className="rounded-xl border p-3 flex flex-wrap gap-1.5"
                    style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
                  >
                    {tagDiffs.map((td) => (
                      <span
                        key={td.tag.toLowerCase()}
                        className={`px-2 py-0.5 rounded-md font-medium ${
                          td.status === 'removed' ? 'line-through' : ''
                        }`}
                        style={
                          td.status === 'removed'
                            ? removedStyle
                            : td.status === 'added'
                              ? addedStyle
                              : {
                                  backgroundColor: 'var(--gd-card)',
                                  border: '1px solid var(--gd-border)',
                                }
                        }
                      >
                        {td.status === 'added' ? `+ ${td.tag}` : td.status === 'removed' ? `- ${td.tag}` : td.tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Custom Field Diffs */}
              {fieldDiffs.length > 0 && (
                <div className="space-y-2">
                  <div className="font-semibold">Custom Field Changes</div>
                  <div
                    className="rounded-xl border divide-y overflow-hidden"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    {fieldDiffs.map((fd) => (
                      <div
                        key={fd.key}
                        className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 min-w-0"
                      >
                        <span className="font-medium break-words min-w-0">
                          {fd.oldLabel ? (
                            <>
                              <span className="line-through opacity-75 mr-1.5">{fd.oldLabel}</span>
                              <span>→ {fd.label}</span>
                            </>
                          ) : (
                            fd.label
                          )}
                        </span>
                        <div className="flex flex-wrap items-center gap-2 font-mono min-w-0">
                          {fd.status === 'same' && <span className="break-words">{fd.newValue}</span>}
                          {fd.status === 'removed' && (
                            <span className="px-2 py-0.5 rounded line-through break-words" style={removedStyle}>
                              {fd.oldValue}
                            </span>
                          )}
                          {fd.status === 'added' && (
                            <span className="px-2 py-0.5 rounded break-words" style={addedStyle}>
                              + {fd.newValue}
                            </span>
                          )}
                          {fd.status === 'changed' && (
                            <>
                              <span className="px-2 py-0.5 rounded line-through break-words" style={removedStyle}>
                                {fd.oldValue}
                              </span>
                              <span>→</span>
                              <span className="px-2 py-0.5 rounded break-words" style={addedStyle}>
                                {fd.newValue}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Content Line Diff */}
              <div className="space-y-2">
                <div className="font-semibold">Notes &amp; Findings Diff</div>
                {!hasAnyContentText ? (
                  <div
                    className="rounded-xl border p-3 text-xs"
                    style={{
                      backgroundColor: 'var(--gd-subtle)',
                      borderColor: 'var(--gd-border)',
                      color: 'var(--gd-muted)',
                    }}
                  >
                    No text content recorded in either version.
                  </div>
                ) : (
                  <div
                    className="rounded-xl border p-3 font-mono text-xs space-y-1 overflow-x-auto"
                    style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
                  >
                    {lineDiffs.map((line, i) => (
                      <div
                        key={i}
                        className="px-2 py-1 rounded whitespace-pre-wrap break-words"
                        style={
                          line.type === 'removed'
                            ? removedStyle
                            : line.type === 'added'
                              ? addedStyle
                              : undefined
                        }
                      >
                        <span className="inline-block w-4 select-none opacity-70">
                          {line.type === 'removed' ? '-' : line.type === 'added' ? '+' : ' '}
                        </span>
                        {line.text || ' '}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
