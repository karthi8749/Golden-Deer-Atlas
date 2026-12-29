import React from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  GitBranch,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { CitationTrail, StalenessResult } from '../../utils/researchIntel';

export const CitationTrailPanel: React.FC<{
  trail: CitationTrail;
  staleness: StalenessResult;
  onFocusNode: (nodeId: string) => void;
  onClose: () => void;
}> = ({ trail, staleness, onFocusNode, onClose }) => {
  const { updateCanvasNode, markCanvasNodeVerified } = useWorkspace();

  return (
    <div
      className="w-full sm:w-80 rounded-2xl border shadow-xl overflow-hidden flex flex-col max-h-[70vh] text-xs"
      style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
    >
      <div
        className="px-3.5 py-2.5 border-b flex items-center justify-between gap-2"
        style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
      >
        <div className="flex items-center gap-1.5 min-w-0 font-semibold">
          <GitBranch className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--gd-gold-strong)' }} />
          <span className="truncate">Citation Trail &amp; Impact</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg cursor-pointer"
          aria-label="Close citation trail"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-3.5 overflow-y-auto space-y-4">
        {/* Selected card header & freshness */}
        <div className="space-y-2">
          <div className="font-semibold text-sm truncate">{trail.node.title}</div>
          <div
            className="rounded-xl border p-2.5 space-y-2"
            style={{
              borderColor: staleness.isStale ? 'rgba(217,119,6,0.5)' : 'var(--gd-border)',
              backgroundColor: staleness.isStale ? 'rgba(217,119,6,0.08)' : 'var(--gd-bg)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1 font-medium text-[11px]"
                style={{ color: staleness.isStale ? '#D97706' : 'var(--gd-success)' }}
              >
                {staleness.isStale ? <Clock className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                {staleness.label}
              </span>
              <button
                type="button"
                onClick={() => markCanvasNodeVerified(trail.node.id)}
                className="px-2 py-0.5 rounded-lg border text-[10px] font-semibold cursor-pointer"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
              >
                Mark Verified
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[10px]">
              <label className="space-y-0.5 block">
                <span style={{ color: 'var(--gd-muted)' }}>Source Date</span>
                <input
                  type="date"
                  value={(trail.node.sourceDate || trail.node.updatedAt || '').slice(0, 10)}
                  onChange={(e) => updateCanvasNode(trail.node.id, { sourceDate: e.target.value })}
                  className="w-full px-1.5 py-1 rounded border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>
              <label className="space-y-0.5 block">
                <span style={{ color: 'var(--gd-muted)' }}>Stale After (days)</span>
                <input
                  type="number"
                  min={1}
                  placeholder={String(staleness.thresholdDays)}
                  value={trail.node.staleAfterDays ?? ''}
                  onChange={(e) =>
                    updateCanvasNode(trail.node.id, {
                      staleAfterDays: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                  className="w-full px-1.5 py-1 rounded border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>
            </div>
          </div>
        </div>

        {/* Upstream Sources */}
        <div className="space-y-1.5">
          <div className="font-semibold text-[11px] flex items-center gap-1" style={{ color: 'var(--gd-muted)' }}>
            <ArrowUpLeft className="w-3 h-3" /> Sources ({trail.sources.length})
          </div>
          {trail.sources.length === 0 ? (
            <div className="text-[11px]" style={{ color: 'var(--gd-muted)' }}>
              No linked source yet. Connect a link card or use Clip &amp; Drop.
            </div>
          ) : (
            <div className="space-y-1">
              {trail.sources.map((s) => (
                <div
                  key={`${s.kind}-${s.id}`}
                  className="rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2"
                  style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-bg)' }}
                >
                  <button
                    type="button"
                    disabled={s.kind !== 'node'}
                    onClick={() => s.kind === 'node' && onFocusNode(s.id)}
                    className={`min-w-0 text-left flex-1 ${s.kind === 'node' ? 'cursor-pointer hover:underline' : ''}`}
                  >
                    <div className="font-medium truncate">{s.title}</div>
                    <div className="text-[10px]" style={{ color: 'var(--gd-muted)' }}>
                      {s.edgeLabel ? `${s.edgeLabel} · ` : ''}
                      {s.subtitle || s.kind}
                    </div>
                  </button>
                  {s.url && /^https?:\/\//i.test(s.url) && (
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1 rounded shrink-0"
                      style={{ color: 'var(--gd-link)' }}
                      title="Open source URL"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Backlinks */}
        <div className="space-y-1.5">
          <div className="font-semibold text-[11px]" style={{ color: 'var(--gd-muted)' }}>
            Backlinks ({trail.backlinks.length})
          </div>
          {trail.backlinks.length === 0 ? (
            <div className="text-[11px]" style={{ color: 'var(--gd-muted)' }}>
              No cards reference this card yet.
            </div>
          ) : (
            <div className="space-y-1">
              {trail.backlinks.map((b) => (
                <button
                  key={`${b.kind}-${b.id}`}
                  type="button"
                  disabled={b.kind !== 'node'}
                  onClick={() => b.kind === 'node' && onFocusNode(b.id)}
                  className="w-full text-left rounded-lg border px-2.5 py-1.5 cursor-pointer hover:opacity-85"
                  style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-bg)' }}
                >
                  <div className="font-medium truncate">{b.title}</div>
                  <div className="text-[10px]" style={{ color: 'var(--gd-muted)' }}>
                    {b.edgeLabel ? `${b.edgeLabel} · ` : ''}
                    {b.subtitle || b.kind}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Downstream Impact */}
        <div className="space-y-1.5">
          <div className="font-semibold text-[11px] flex items-center gap-1" style={{ color: 'var(--gd-gold-strong)' }}>
            <ArrowDownRight className="w-3 h-3" /> Downstream Impact ({trail.downstreamNodes.length})
          </div>
          {trail.downstreamNodes.length === 0 ? (
            <div className="text-[11px]" style={{ color: 'var(--gd-muted)' }}>
              Changing this card won&apos;t cascade to other linked cards.
            </div>
          ) : (
            <div className="space-y-1.5">
              <div
                className="text-[10px] rounded-lg px-2 py-1.5 flex items-start gap-1.5"
                style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
              >
                <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                <span>
                  Highlighted on canvas — if this claim changes, re-check these{' '}
                  {trail.downstreamNodes.length} card{trail.downstreamNodes.length === 1 ? '' : 's'}.
                </span>
              </div>
              {trail.downstreamNodes.map((dn) => (
                <button
                  key={dn.id}
                  type="button"
                  onClick={() => onFocusNode(dn.id)}
                  className="w-full text-left rounded-lg border px-2.5 py-1.5 cursor-pointer hover:opacity-85"
                  style={{ borderColor: 'var(--gd-gold)', backgroundColor: 'var(--gd-bg)' }}
                >
                  <div className="font-medium truncate">{dn.title}</div>
                  <div className="text-[10px]" style={{ color: 'var(--gd-muted)' }}>
                    {dn.type} — click to jump
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
