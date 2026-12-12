import React, { useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Circle,
  Compass,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { Product } from '../../types/workspace';
import { AssetPreview } from '../common/AssetPreview';
import { ConfirmModal } from '../common/ConfirmModal';
import { ProductFormModal } from './ProductFormModal';

const OPTIONAL_STAGE_IDEAS = [
  'Product Quality & Specifications',
  'Market Demand & Target Countries',
  'Supplier Shortlisting & Quotes',
  'Export Pricing & Margin Check',
  'Buyer Outreach & Samples',
];

export const ProductOverview: React.FC<{ product: Product }> = ({ product }) => {
  const {
    data,
    updateProduct,
    deleteProduct,
    addStage,
    toggleStage,
    deleteStage,
    navigate,
    notify,
  } = useWorkspace();

  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pendingQuestions, setPendingQuestions] = useState(product.pendingQuestions || '');
  const [nextPlannedAction, setNextPlannedAction] = useState(product.nextPlannedAction || '');
  const [newStageTitle, setNewStageTitle] = useState('');

  React.useEffect(() => {
    setPendingQuestions(product.pendingQuestions || '');
    setNextPlannedAction(product.nextPlannedAction || '');
  }, [product.id, product.pendingQuestions, product.nextPlannedAction]);

  const stages = data.stages
    .filter((s) => s.productId === product.id)
    .sort((a, b) => a.order - b.order);
  const completedStages = stages.filter((s) => s.completed).length;
  const coverAsset = product.coverAssetId
    ? data.assets.find((a) => a.id === product.coverAssetId)
    : undefined;

  const saveResumeNotes = () => {
    updateProduct(product.id, {
      pendingQuestions: pendingQuestions.trim(),
      nextPlannedAction: nextPlannedAction.trim(),
    });
    notify('Saved "Where I stopped" & next step.', 'success');
  };

  const handleAddStage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStageTitle.trim()) return;
    addStage(product.id, newStageTitle.trim());
    setNewStageTitle('');
  };

  return (
    <div className="space-y-5">
      {/* Product Header Card */}
      <div
        className="rounded-2xl p-5 border flex flex-col sm:flex-row gap-5"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        {coverAsset && (
          <div className="w-full sm:w-44 h-36 rounded-xl overflow-hidden shrink-0 border" style={{ borderColor: 'var(--gd-border)' }}>
            <AssetPreview asset={coverAsset} className="w-full h-full object-cover" />
          </div>
        )}

        <div className="flex-1 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold">{product.name}</h2>
                <span
                  className="px-2.5 py-0.5 rounded-full text-xs font-medium"
                  style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
                >
                  {product.status || 'Exploring'}
                </span>
              </div>
              {product.description && (
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--gd-muted)' }}>
                  {product.description}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl border cursor-pointer"
                style={{ borderColor: 'var(--gd-border)' }}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  updateProduct(product.id, { archived: !product.archived });
                  notify(product.archived ? 'Product restored.' : 'Product archived.', 'info');
                }}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl border cursor-pointer"
                style={{ borderColor: 'var(--gd-border)' }}
              >
                <Archive className="w-3.5 h-3.5" />
                <span>{product.archived ? 'Unarchive' : 'Archive'}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="p-1.5 rounded-xl border cursor-pointer hover:text-red-500"
                style={{ borderColor: 'var(--gd-border)' }}
                title="Delete product"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs" style={{ color: 'var(--gd-muted)' }}>
            {product.researchStartDate && (
              <span>
                <strong>Started:</strong> {product.researchStartDate}
              </span>
            )}
            {product.targetCountries.length > 0 && (
              <span>
                <strong>Target Countries:</strong> {product.targetCountries.join(', ')}
              </span>
            )}
            {product.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {product.tags.map((t) => (
                  <span
                    key={t}
                    className="px-2 py-0.5 rounded-md border text-[11px]"
                    style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
                  >
                    #{t}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Where I Stopped / Continue Memory */}
        <div
          className="rounded-2xl p-5 border space-y-3 text-xs"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4" style={{ color: 'var(--gd-gold-strong)' }} />
            <h3 className="text-sm font-semibold">Where I Stopped &amp; Next Action</h3>
          </div>
          <p style={{ color: 'var(--gd-muted)' }}>
            Shown on your Dashboard&apos;s Continue Research card so you never forget where you left off.
          </p>

          <label className="space-y-1 block">
            <span style={{ color: 'var(--gd-muted)' }}>Pending Questions</span>
            <textarea
              rows={2}
              placeholder="e.g. Confirm SGS lab cost and minimum order quantity..."
              value={pendingQuestions}
              onChange={(e) => setPendingQuestions(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
          </label>

          <label className="space-y-1 block">
            <span style={{ color: 'var(--gd-muted)' }}>Next Planned Action</span>
            <textarea
              rows={2}
              placeholder="e.g. Call Pollachi Mill B tomorrow morning..."
              value={nextPlannedAction}
              onChange={(e) => setNextPlannedAction(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
          </label>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={saveResumeNotes}
              className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
              style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
            >
              Save Memory Note
            </button>
          </div>
        </div>

        {/* User-Defined Research Stages (Drives REAL Progress!) */}
        <div
          className="rounded-2xl p-5 border space-y-3 text-xs"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">Your Research Stages</h3>
              <p style={{ color: 'var(--gd-muted)' }}>
                Progress is calculated strictly from stages you define ({completedStages}/{stages.length}).
              </p>
            </div>
            {stages.length > 0 && (
              <span className="text-sm font-semibold" style={{ color: 'var(--gd-gold-strong)' }}>
                {Math.round((completedStages / stages.length) * 100)}%
              </span>
            )}
          </div>

          {stages.length > 0 && (
            <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--gd-subtle)' }}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.round((completedStages / stages.length) * 100)}%`,
                  backgroundColor: '#C89B3C',
                }}
              />
            </div>
          )}

          <div className="space-y-1.5">
            {stages.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl border"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
              >
                <button
                  type="button"
                  onClick={() => toggleStage(s.id)}
                  className="flex items-center gap-2 text-left flex-1 cursor-pointer"
                >
                  {s.completed ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--gd-success)' }} />
                  ) : (
                    <Circle className="w-4 h-4 shrink-0" style={{ color: 'var(--gd-muted)' }} />
                  )}
                  <span className={s.completed ? 'line-through opacity-70' : 'font-medium'}>{s.title}</span>
                </button>
                <button
                  type="button"
                  onClick={() => deleteStage(s.id)}
                  className="p-1 opacity-60 hover:text-red-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddStage} className="flex gap-2">
            <input
              type="text"
              placeholder="Add custom stage..."
              value={newStageTitle}
              onChange={(e) => setNewStageTitle(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-xl font-semibold cursor-pointer flex items-center gap-1"
              style={{ backgroundColor: 'var(--gd-navy)', color: '#FFFFFF' }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </form>

          {/* Optional Stage Ideas */}
          {OPTIONAL_STAGE_IDEAS.some((idea) => !stages.some((s) => s.title === idea)) && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              <span style={{ color: 'var(--gd-muted)' }}>Optional ideas:</span>
              {OPTIONAL_STAGE_IDEAS.filter((idea) => !stages.some((s) => s.title === idea)).map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => addStage(product.id, idea)}
                  className="px-2 py-0.5 rounded-full border cursor-pointer hover:opacity-80"
                  style={{ borderColor: 'var(--gd-border)' }}
                >
                  + {idea}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <ProductFormModal open={editOpen} editingProduct={product} onClose={() => setEditOpen(false)} />
      <ConfirmModal
        open={confirmDelete}
        title={`Delete "${product.name}"?`}
        message="This permanently removes the product and all categories, notes, canvas boards, links, suppliers, and files inside it."
        confirmLabel="Delete Product"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await deleteProduct(product.id);
          setConfirmDelete(false);
          navigate({ section: 'products' });
          notify(`Deleted "${product.name}".`, 'info');
        }}
      />
    </div>
  );
};
