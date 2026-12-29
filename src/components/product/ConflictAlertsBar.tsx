import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  RotateCcw,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ResearchEntry } from '../../types/workspace';
import {
  detectProductConflicts,
  getProductStaleSummary,
} from '../../utils/researchIntel';
import { DiffCompareModal } from './DiffCompareModal';

export const ConflictAlertsBar: React.FC<{
  productId: string;
  compact?: boolean;
}> = ({ productId, compact = false }) => {
  const {
    data,
    dismissConflict,
    resetDismissedConflicts,
    resolveConflictKeepNew,
    markEntryVerified,
    markResourceVerified,
    markCanvasNodeVerified,
  } = useWorkspace();

  const [expanded, setExpanded] = useState(false);
  const [comparePair, setComparePair] = useState<[ResearchEntry, ResearchEntry] | null>(null);

  const conflicts = useMemo(
    () => detectProductConflicts(data.entries, productId, data.dismissedConflictKeys),
    [data.dismissedConflictKeys, data.entries, productId],
  );

  const staleSummary = useMemo(
    () => getProductStaleSummary(data, productId),
    [data, productId],
  );

  const dismissedCount = (data.dismissedConflictKeys || []).length;

  if (conflicts.length === 0 && staleSummary.total === 0) {
    if (compact || dismissedCount === 0) return null;
    return (
      <div className="flex items-center justify-end text-[11px]" style={{ color: 'var(--gd-muted)' }}>
        <button
          type="button"
          onClick={resetDismissedConflicts}
          className="inline-flex items-center gap-1 hover:underline cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          Restore {dismissedCount} muted conflict{dismissedCount === 1 ? '' : 's'}
        </button>
      </div>
    );
  }

  return (
    <>
      <div
        className="rounded-2xl border overflow-hidden text-xs"
        style={{
          backgroundColor: 'var(--gd-card)',
          borderColor: conflicts.length > 0 ? 'rgba(225,29,72,0.45)' : 'rgba(217,119,6,0.45)',
        }}
      >
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="w-full px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 cursor-pointer text-left"
          style={{
            backgroundColor:
              conflicts.length > 0 ? 'rgba(225,29,72,0.08)' : 'rgba(217,119,6,0.08)',
          }}
        >
          <div className="flex flex-wrap items-center gap-2.5">
            {conflicts.length > 0 && (
              <span
                className="inline-flex items-center gap-1.5 font-semibold"
                style={{ color: 'var(--gd-danger)' }}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                {conflicts.length} Conflict{conflicts.length === 1 ? '' : 's'} Detected
              </span>
            )}
            {staleSummary.total > 0 && (
              <span
                className="inline-flex items-center gap-1.5 font-semibold"
                style={{ color: '#D97706' }}
              >
                <Clock className="w-3.5 h-3.5" />
                {staleSummary.total} Stale Assumption{staleSummary.total === 1 ? '' : 's'}
              </span>
            )}
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium" style={{ color: 'var(--gd-muted)' }}>
            {expanded ? 'Hide details' : 'Review & resolve'}
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </span>
        </button>

        {expanded && (
          <div className="p-3.5 space-y-3 border-t" style={{ borderColor: 'var(--gd-border)' }}>
            {conflicts.length > 0 && (
              <div className="space-y-2">
                <div className="font-semibold text-[11px] uppercase tracking-wider" style={{ color: 'var(--gd-danger)' }}>
                  Conflicting Research Notes
                </div>
                {conflicts.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border p-3 space-y-2"
                    style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-bg)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold">
                        {c.label}:{' '}
                        <span style={{ color: 'var(--gd-muted)' }}>{c.valueA}</span>
                        {' → '}
                        <span style={{ color: 'var(--gd-danger)' }}>{c.valueB}</span>
                        <span
                          className="ml-2 px-1.5 py-0.5 rounded-full text-[10px] font-semibold"
                          style={{
                            backgroundColor: 'rgba(225,29,72,0.12)',
                            color: 'var(--gd-danger)',
                          }}
                        >
                          {c.pctDiff > 0 ? `+${c.pctDiff}%` : `${c.pctDiff}%`}
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]" style={{ color: 'var(--gd-muted)' }}>
                      <div className="truncate">
                        Older: <strong style={{ color: 'var(--gd-text)' }}>{c.entryA.title}</strong> ({c.valueA})
                      </div>
                      <div className="truncate">
                        Newer: <strong style={{ color: 'var(--gd-text)' }}>{c.entryB.title}</strong> ({c.valueB})
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setComparePair([c.entryA, c.entryB])}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-medium cursor-pointer"
                        style={{ borderColor: 'var(--gd-border)' }}
                      >
                        <ArrowLeftRight className="w-3 h-3" /> Compare Diff
                      </button>
                      <button
                        type="button"
                        onClick={() => resolveConflictKeepNew(c.entryA.id, c.entryB.id, c.label)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold cursor-pointer"
                        style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                      >
                        Keep New &amp; Archive Old
                      </button>
                      <button
                        type="button"
                        onClick={() => dismissConflict(c.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer"
                        style={{ borderColor: 'var(--gd-border)', color: 'var(--gd-muted)' }}
                      >
                        Keep Both with Context
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {staleSummary.total > 0 && (
              <div className="space-y-2">
                <div className="font-semibold text-[11px] uppercase tracking-wider" style={{ color: '#D97706' }}>
                  Needs Re-Verification
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {staleSummary.staleEntries.map(({ entry, info }) => (
                    <div
                      key={entry.id}
                      className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2"
                      style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-bg)' }}
                    >
                      <div className="min-w-0">
                        <div className="font-medium truncate">Note: {entry.title}</div>
                        <div className="text-[11px]" style={{ color: '#D97706' }}>
                          {info.label}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => markEntryVerified(entry.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-medium shrink-0 cursor-pointer"
                        style={{ borderColor: 'var(--gd-border)', color: 'var(--gd-success)' }}
                      >
                        <CheckCircle2 className="w-3 h-3" /> Verify
                      </button>
                    </div>
                  ))}
                  {staleSummary.staleResources.map(({ resource, info }) => (
                    <div
                      key={resource.id}
                      className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2"
                      style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-bg)' }}
                    >
                      <div className="min-w-0">
                        <div className="font-medium truncate">Source: {resource.title}</div>
                        <div className="text-[11px]" style={{ color: '#D97706' }}>
                          {info.label}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => markResourceVerified(resource.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-medium shrink-0 cursor-pointer"
                        style={{ borderColor: 'var(--gd-border)', color: 'var(--gd-success)' }}
                      >
                        <CheckCircle2 className="w-3 h-3" /> Verify
                      </button>
                    </div>
                  ))}
                  {staleSummary.staleNodes.map(({ node, info }) => (
                    <div
                      key={node.id}
                      className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2"
                      style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-bg)' }}
                    >
                      <div className="min-w-0">
                        <div className="font-medium truncate">Canvas Card: {node.title}</div>
                        <div className="text-[11px]" style={{ color: '#D97706' }}>
                          {info.label}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => markCanvasNodeVerified(node.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-medium shrink-0 cursor-pointer"
                        style={{ borderColor: 'var(--gd-border)', color: 'var(--gd-success)' }}
                      >
                        <CheckCircle2 className="w-3 h-3" /> Verify
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {dismissedCount > 0 && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={resetDismissedConflicts}
                  className="inline-flex items-center gap-1 text-[11px] hover:underline cursor-pointer"
                  style={{ color: 'var(--gd-muted)' }}
                >
                  <RotateCcw className="w-3 h-3" />
                  Restore {dismissedCount} muted conflict{dismissedCount === 1 ? '' : 's'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <DiffCompareModal
        open={Boolean(comparePair)}
        compareEntries={comparePair}
        onClose={() => setComparePair(null)}
      />
    </>
  );
};
