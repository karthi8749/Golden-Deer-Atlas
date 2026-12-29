import React, { useMemo, useState } from 'react';
import {
  Check,
  Link2,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { CustomField, Product } from '../../types/workspace';
import { hasActiveAiKey, loadLocalAiConfig } from '../../utils/aiConfig';
import { createId } from '../../utils/id';
import {
  ClippingExtractionResult,
  extractResearchClippingLocal,
  extractResearchClippingWithAI,
  SuggestedEdgeDraft,
} from '../../utils/researchIntel';

export const ResearchAssistantModal: React.FC<{
  open: boolean;
  product: Product;
  categoryId?: string;
  onClose: () => void;
  onDropped?: () => void;
}> = ({ open, product, categoryId, onClose, onDropped }) => {
  const { data, dropResearchClippingToCanvas, navigate, notify } = useWorkspace();
  const aiConfig = useMemo(() => loadLocalAiConfig(), [open]);
  const aiReady = hasActiveAiKey(aiConfig);

  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [sourceDate, setSourceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [rawText, setRawText] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<ClippingExtractionResult | null>(null);

  const existingNodes = useMemo(
    () => data.canvasNodes.filter((n) => n.productId === product.id),
    [data.canvasNodes, product.id],
  );

  if (!open) return null;

  const resetAndClose = () => {
    setResult(null);
    onClose();
  };

  const handleAnalyzeLocal = () => {
    if (!rawText.trim()) {
      notify('Paste article text, supplier quote, or notes first.', 'error');
      return;
    }
    const extracted = extractResearchClippingLocal(
      rawText,
      url,
      title,
      existingNodes,
      sourceDate || undefined,
    );
    setResult(extracted);
  };

  const handleAnalyzeAI = async () => {
    if (!rawText.trim()) {
      notify('Paste article text, supplier quote, or notes first.', 'error');
      return;
    }
    setAnalyzing(true);
    try {
      const extracted = await extractResearchClippingWithAI(
        rawText,
        url,
        title,
        existingNodes,
        aiConfig,
        sourceDate || undefined,
      );
      setResult(extracted);
      notify(`Extracted using ${aiConfig.provider === 'openai' ? 'OpenAI' : 'Gemini'}.`, 'success');
    } catch (err) {
      notify(
        `${err instanceof Error ? err.message : 'AI extraction failed'} — fell back to offline extractor.`,
        'error',
      );
      setResult(
        extractResearchClippingLocal(rawText, url, title, existingNodes, sourceDate || undefined),
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAddField = () => {
    if (!result) return;
    setResult({
      ...result,
      customFields: [
        ...result.customFields,
        { id: createId('fld'), label: '', value: '', type: 'text' },
      ],
    });
  };

  const handleUpdateField = (id: string, patch: Partial<CustomField>) => {
    if (!result) return;
    setResult({
      ...result,
      customFields: result.customFields.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    });
  };

  const handleDrop = () => {
    if (!result) return;
    const selectedCards = result.cards.filter((c) => c.selected && (c.title.trim() || c.body.trim()));
    const selectedEdges = result.suggestedEdges.filter((e) => e.selected);
    dropResearchClippingToCanvas({
      productId: product.id,
      categoryId,
      url: url.trim(),
      title: result.title.trim() || title.trim() || 'Research Clipping',
      summary: result.summary.trim(),
      sourceDate: result.sourceDate || sourceDate || new Date().toISOString().slice(0, 10),
      tags: result.tags,
      customFields: result.customFields.filter((f) => f.label.trim() && f.value.trim()),
      cards: selectedCards.map((c) => ({
        type: c.type,
        title: c.title.trim(),
        body: c.body.trim(),
        claimKey: c.claimKey,
      })),
      edges: selectedEdges.map((e) => ({
        targetNodeId: e.targetNodeId,
        label: e.label,
      })),
    });
    setUrl('');
    setTitle('');
    setRawText('');
    setResult(null);
    onDropped?.();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Auto-Research Assistant & Web Clipper"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-[1px]"
      onClick={resetAndClose}
    >
      <div
        className="w-full max-w-3xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        style={{ backgroundColor: 'var(--gd-bg)', borderColor: 'var(--gd-border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between gap-2"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--gd-gold-strong)' }} />
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">
                Auto-Research Assistant — {product.name}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--gd-muted)' }}>
                Paste web clipping, PDF snippet, or supplier chat → summarize &amp; drop linked cards to Canvas
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-lg cursor-pointer"
            aria-label="Close assistant"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
          {/* Input Section */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1 sm:col-span-2 block">
              <span className="font-medium" style={{ color: 'var(--gd-muted)' }}>
                Source URL (optional)
              </span>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://dgft.gov.in/... or supplier page"
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-medium" style={{ color: 'var(--gd-muted)' }}>
                Source Date
              </span>
              <input
                type="date"
                value={sourceDate}
                onChange={(e) => setSourceDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
          </div>

          <label className="space-y-1 block">
            <span className="font-medium" style={{ color: 'var(--gd-muted)' }}>
              Title Hint (optional)
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Rotterdam 40ft Freight Quote — March 2026"
              className="w-full px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
          </label>

          <label className="space-y-1 block">
            <span className="font-medium" style={{ color: 'var(--gd-muted)' }}>
              Clipped Content / Quote / Article Text *
            </span>
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste text here... e.g., Freight rate Tuticorin to Rotterdam 40ft HC is $2,400 as of March 2026. MOQ 22 MT. HS Code 53050040. Import duty 0%. Need to confirm EC wash cost?"
              className="w-full px-3 py-2.5 rounded-xl border bg-transparent resize-y"
              style={{ borderColor: 'var(--gd-border)' }}
            />
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAnalyzeLocal}
              disabled={analyzing}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold cursor-pointer"
              style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Extract Offline (Free)</span>
            </button>

            {aiReady ? (
              <button
                type="button"
                onClick={handleAnalyzeAI}
                disabled={analyzing}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border font-semibold cursor-pointer"
                style={{ borderColor: 'var(--gd-gold)', color: 'var(--gd-gold-strong)' }}
              >
                {analyzing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>AI Summarize ({aiConfig.provider === 'openai' ? 'OpenAI' : 'Gemini'})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  resetAndClose();
                  navigate({ section: 'settings' });
                }}
                className="text-[11px] underline cursor-pointer px-2"
                style={{ color: 'var(--gd-muted)' }}
              >
                Optional: Add OpenAI / Gemini key in Settings for AI summaries
              </button>
            )}
          </div>

          {/* Preview & Edit Extracted Results */}
          {result && (
            <div
              className="rounded-2xl border p-4 space-y-4"
              style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-sm flex items-center gap-2">
                  <span>Extracted Preview</span>
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase"
                    style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
                  >
                    {result.engine}
                  </span>
                </div>
                <span className="text-[11px]" style={{ color: 'var(--gd-muted)' }}>
                  Source date: {result.sourceDate}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Source Card Title</span>
                  <input
                    type="text"
                    value={result.title}
                    onChange={(e) => setResult({ ...result, title: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>
                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Tags (comma separated)</span>
                  <input
                    type="text"
                    value={result.tags.join(', ')}
                    onChange={(e) =>
                      setResult({
                        ...result,
                        tags: e.target.value
                          .split(',')
                          .map((t) => t.trim())
                          .filter(Boolean),
                      })
                    }
                    className="w-full px-3 py-1.5 rounded-lg border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>
              </div>

              <label className="space-y-1 block">
                <span style={{ color: 'var(--gd-muted)' }}>Summary</span>
                <textarea
                  rows={2}
                  value={result.summary}
                  onChange={(e) => setResult({ ...result, summary: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>

              {/* Extracted Numbers / Custom Fields */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Extracted Numbers &amp; Claims</span>
                  <button
                    type="button"
                    onClick={handleAddField}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border cursor-pointer text-[11px]"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    <Plus className="w-3 h-3" /> Add Field
                  </button>
                </div>
                {result.customFields.length === 0 ? (
                  <p className="text-[11px]" style={{ color: 'var(--gd-muted)' }}>
                    No numeric claims detected — you can add fields manually.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {result.customFields.map((f) => (
                      <div key={f.id} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={f.label}
                          placeholder="Label (e.g. Freight Rate)"
                          onChange={(e) => handleUpdateField(f.id, { label: e.target.value })}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border bg-transparent"
                          style={{ borderColor: 'var(--gd-border)' }}
                        />
                        <input
                          type="text"
                          value={f.value}
                          placeholder="Value (e.g. $2,400)"
                          onChange={(e) => handleUpdateField(f.id, { value: e.target.value })}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border bg-transparent"
                          style={{ borderColor: 'var(--gd-border)' }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setResult({
                              ...result,
                              customFields: result.customFields.filter((x) => x.id !== f.id),
                            })
                          }
                          className="p-1.5 rounded-lg cursor-pointer"
                          style={{ color: 'var(--gd-danger)' }}
                          aria-label="Remove field"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Cards to Drop */}
              <div className="space-y-2">
                <div className="font-semibold">Canvas Cards to Create ({result.cards.filter((c) => c.selected).length})</div>
                <div className="space-y-2">
                  {result.cards.map((card) => (
                    <div
                      key={card.id}
                      className="rounded-xl border p-2.5 flex items-start gap-2.5"
                      style={{
                        borderColor: card.selected ? 'var(--gd-gold)' : 'var(--gd-border)',
                        backgroundColor: 'var(--gd-bg)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setResult({
                            ...result,
                            cards: result.cards.map((c) =>
                              c.id === card.id ? { ...c, selected: !c.selected } : c,
                            ),
                          })
                        }
                        className="mt-0.5 w-4 h-4 rounded border inline-flex items-center justify-center shrink-0 cursor-pointer"
                        style={{
                          backgroundColor: card.selected ? '#C89B3C' : 'transparent',
                          borderColor: card.selected ? '#C89B3C' : 'var(--gd-border)',
                          color: '#0F1D36',
                        }}
                        aria-label="Toggle card"
                      >
                        {card.selected && <Check className="w-3 h-3" />}
                      </button>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <select
                            value={card.type}
                            onChange={(e) =>
                              setResult({
                                ...result,
                                cards: result.cards.map((c) =>
                                  c.id === card.id
                                    ? { ...c, type: e.target.value as typeof card.type }
                                    : c,
                                ),
                              })
                            }
                            className="px-2 py-0.5 rounded-md border text-[11px] bg-transparent"
                            style={{ borderColor: 'var(--gd-border)' }}
                          >
                            <option value="finding">Finding</option>
                            <option value="question">Question</option>
                            <option value="decision">Decision</option>
                            <option value="box">Note</option>
                          </select>
                          <input
                            type="text"
                            value={card.title}
                            onChange={(e) =>
                              setResult({
                                ...result,
                                cards: result.cards.map((c) =>
                                  c.id === card.id ? { ...c, title: e.target.value } : c,
                                ),
                              })
                            }
                            className="flex-1 font-medium px-2 py-0.5 rounded-md border bg-transparent"
                            style={{ borderColor: 'var(--gd-border)' }}
                          />
                        </div>
                        <textarea
                          rows={2}
                          value={card.body}
                          onChange={(e) =>
                            setResult({
                              ...result,
                              cards: result.cards.map((c) =>
                                c.id === card.id ? { ...c, body: e.target.value } : c,
                              ),
                            })
                          }
                          className="w-full px-2 py-1 rounded-md border bg-transparent text-[11px]"
                          style={{ borderColor: 'var(--gd-border)' }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Suggested Connections */}
              {result.suggestedEdges.length > 0 && (
                <div className="space-y-2">
                  <div className="font-semibold flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5" style={{ color: 'var(--gd-gold-strong)' }} />
                    <span>Auto-Suggested Connections to Existing Canvas Cards</span>
                  </div>
                  <div className="space-y-1.5">
                    {result.suggestedEdges.map((edge) => (
                      <div
                        key={edge.id}
                        className="rounded-xl border p-2 flex flex-wrap items-center gap-2"
                        style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-bg)' }}
                      >
                        <input
                          type="checkbox"
                          checked={edge.selected}
                          onChange={() =>
                            setResult({
                              ...result,
                              suggestedEdges: result.suggestedEdges.map((x) =>
                                x.id === edge.id ? { ...x, selected: !x.selected } : x,
                              ),
                            })
                          }
                        />
                        <select
                          value={edge.label}
                          onChange={(e) =>
                            setResult({
                              ...result,
                              suggestedEdges: result.suggestedEdges.map((x) =>
                                x.id === edge.id
                                  ? { ...x, label: e.target.value as SuggestedEdgeDraft['label'] }
                                  : x,
                              ),
                            })
                          }
                          className="px-2 py-0.5 rounded-md border text-[11px] bg-transparent font-medium"
                          style={{
                            borderColor: edge.label === 'contradicts' ? 'var(--gd-danger)' : 'var(--gd-border)',
                            color: edge.label === 'contradicts' ? 'var(--gd-danger)' : undefined,
                          }}
                        >
                          <option value="supports">supports</option>
                          <option value="contradicts">contradicts</option>
                          <option value="updates">updates</option>
                          <option value="depends on">depends on</option>
                          <option value="related">related</option>
                        </select>
                        <span className="font-medium truncate">→ {edge.targetTitle}</span>
                        <span className="text-[11px] ml-auto" style={{ color: 'var(--gd-muted)' }}>
                          {edge.reason}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3 border-t flex items-center justify-end gap-2"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <button
            type="button"
            onClick={resetAndClose}
            className="px-4 py-2 rounded-xl border text-xs font-medium cursor-pointer"
            style={{ borderColor: 'var(--gd-border)' }}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!result}
            onClick={handleDrop}
            className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-40"
            style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
          >
            Drop Source + Linked Cards to Canvas
          </button>
        </div>
      </div>
    </div>
  );
};
