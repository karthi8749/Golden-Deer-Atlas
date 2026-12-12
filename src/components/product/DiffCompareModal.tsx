import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, X } from 'lucide-react';
import { EntryRevision, ResearchEntry } from '../../types/workspace';
import { computeFieldDiffs, computeLineDiff } from '../../utils/diff';
import { formatDateTime } from '../../utils/format';

export const DiffCompareModal: React.FC<{
  open: boolean;
  entry?: ResearchEntry | null;
  compareEntries?: [ResearchEntry, ResearchEntry] | null;
  onClose: () => void;
}> = ({ open, entry, compareEntries, onClose }) => {
  const revisions: EntryRevision[] = useMemo(() => {
    if (compareEntries) {
      return [
        {
          id: compareEntries[0].id,
          savedAt: compareEntries[0].updatedAt,
          title: compareEntries[0].title,
          content: compareEntries[0].content,
          decisionRationale: compareEntries[0].decisionRationale,
          customFields: compareEntries[0].customFields,
          changeSummary: 'Entry A',
        },
        {
          id: compareEntries[1].id,
          savedAt: compareEntries[1].updatedAt,
          title: compareEntries[1].title,
          content: compareEntries[1].content,
          decisionRationale: compareEntries[1].decisionRationale,
          customFields: compareEntries[1].customFields,
          changeSummary: 'Entry B',
        },
      ];
    }
    if (!entry) return [];
    const list = [...(entry.revisions || [])];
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

  React.useEffect(() => {
    if (open) {
      setLeftIdx(0);
      setRightIdx(Math.max(0, revisions.length - 1));
    }
  }, [open, entry?.id, revisions.length]);

  if (!open) return null;

  const safeLeftIdx = Math.min(leftIdx, Math.max(0, revisions.length - 1));
  const safeRightIdx = Math.min(rightIdx, Math.max(0, revisions.length - 1));
  const left = revisions[safeLeftIdx];
  const right = revisions[safeRightIdx];

  const lineDiffs = left && right ? computeLineDiff(left.content, right.content) : [];
  const fieldDiffs = left && right ? computeFieldDiffs(left.customFields, right.customFields) : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[1px]">
      <div
        className="w-full max-w-4xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--gd-border)' }}
        >
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4" style={{ color: 'var(--gd-gold-strong)' }} />
            <h3 className="text-sm sm:text-base font-semibold">
              Compare Old vs New Research {entry ? `— ${entry.title}` : ''}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg cursor-pointer" style={{ color: 'var(--gd-muted)' }}>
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
                Edit this research entry and click <strong>Save Snapshot</strong> whenever you discover new facts or price updates — then come back here to compare Old vs New side-by-side.
              </p>
            </div>
          ) : (
            <>
              {/* Selectors */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Earlier / Left Version</span>
                  <select
                    value={safeLeftIdx}
                    onChange={(e) => setLeftIdx(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    {revisions.map((r, i) => (
                      <option key={r.id} value={i}>
                        #{i + 1} · {formatDateTime(r.savedAt)} — {r.changeSummary || r.title}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Newer / Right Version</span>
                  <select
                    value={safeRightIdx}
                    onChange={(e) => setRightIdx(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    {revisions.map((r, i) => (
                      <option key={r.id} value={i}>
                        #{i + 1} · {formatDateTime(r.savedAt)} — {r.changeSummary || r.title}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Side-by-side summary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div
                  className="rounded-xl p-3.5 border space-y-1.5"
                  style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
                >
                  <div className="font-semibold">Earlier: {left.title}</div>
                  <div style={{ color: 'var(--gd-muted)' }}>{formatDateTime(left.savedAt)}</div>
                  {left.changeSummary && (
                    <div className="pt-1">
                      <strong>Note:</strong> {left.changeSummary}
                    </div>
                  )}
                  {left.decisionRationale && (
                    <div className="pt-1">
                      <strong>Decision Reason:</strong> {left.decisionRationale}
                    </div>
                  )}
                </div>

                <div
                  className="rounded-xl p-3.5 border space-y-1.5"
                  style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-gold)' }}
                >
                  <div className="font-semibold">Updated: {right.title}</div>
                  <div style={{ color: 'var(--gd-muted)' }}>{formatDateTime(right.savedAt)}</div>
                  {right.changeSummary && (
                    <div className="pt-1">
                      <strong>What changed:</strong> {right.changeSummary}
                    </div>
                  )}
                  {right.decisionRationale && (
                    <div className="pt-1">
                      <strong>Decision Reason:</strong> {right.decisionRationale}
                    </div>
                  )}
                </div>
              </div>

              {/* Custom Field Diffs */}
              {fieldDiffs.length > 0 && (
                <div className="space-y-2">
                  <div className="font-semibold">Custom Field Changes</div>
                  <div
                    className="rounded-xl border divide-y overflow-hidden"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    {fieldDiffs.map((fd) => (
                      <div key={fd.label} className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium">{fd.label}</span>
                        <div className="flex flex-wrap items-center gap-2 font-mono">
                          {fd.status === 'same' && <span>{fd.newValue}</span>}
                          {fd.status === 'removed' && (
                            <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-600 line-through">
                              {fd.oldValue}
                            </span>
                          )}
                          {fd.status === 'added' && (
                            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600">
                              + {fd.newValue}
                            </span>
                          )}
                          {fd.status === 'changed' && (
                            <>
                              <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-600 line-through">
                                {fd.oldValue}
                              </span>
                              <span>→</span>
                              <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600">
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
                <div
                  className="rounded-xl border p-3 font-mono text-xs space-y-1 overflow-x-auto"
                  style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
                >
                  {lineDiffs.map((line, i) => (
                    <div
                      key={i}
                      className={`px-2 py-1 rounded whitespace-pre-wrap ${
                        line.type === 'removed'
                          ? 'bg-rose-500/15 text-rose-600'
                          : line.type === 'added'
                            ? 'bg-emerald-500/15 text-emerald-600'
                            : ''
                      }`}
                    >
                      <span className="inline-block w-4 select-none opacity-70">
                        {line.type === 'removed' ? '-' : line.type === 'added' ? '+' : ' '}
                      </span>
                      {line.text || ' '}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
