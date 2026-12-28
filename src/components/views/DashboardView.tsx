import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Compass,
  FileDown,
  FolderKanban,
  HelpCircle,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { Product, TimelineEvent } from '../../types/workspace';
import { formatRelativeTime } from '../../utils/format';
import { AssetPreview } from '../common/AssetPreview';
import { NotesPdfExportModal } from '../common/NotesPdfExportModal';
import { QuickCaptureTab } from '../layout/QuickCaptureModal';
import { ProductFormModal } from '../product/ProductFormModal';

export const DashboardView: React.FC<{
  onOpenQuickCapture?: (tab: QuickCaptureTab) => void;
  onOpenGuide?: () => void;
}> = ({ onOpenGuide }) => {
  const {
    data,
    openProduct,
    resumeResearch,
    loadDemoShowcase,
    updateSettings,
    navigate,
  } = useWorkspace();

  const [newProductOpen, setNewProductOpen] = useState(false);
  const [pdfProduct, setPdfProduct] = useState<Product | null>(null);

  useEffect(() => {
    if (!newProductOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNewProductOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [newProductOpen]);

  const activeProducts = data.products.filter((p) => !p.archived);
  const archivedCount = data.products.length - activeProducts.length;

  // Continue Research context
  const lastProduct =
    activeProducts.find((p) => p.id === data.resumeState.lastProductId) || activeProducts[0];
  const lastCategory = lastProduct
    ? data.categories.find(
        (c) => c.id === data.resumeState.lastCategoryId && c.productId === lastProduct.id,
      )
    : undefined;
  const lastEntry = lastProduct
    ? data.entries.find(
        (e) => e.id === data.resumeState.lastEntryId && e.productId === lastProduct.id,
      ) || data.entries.find((e) => e.productId === lastProduct.id)
    : undefined;

  const lastProductHasWork = lastProduct
    ? data.categories.some((c) => c.productId === lastProduct.id) ||
      data.entries.some((e) => e.productId === lastProduct.id) ||
      data.canvasNodes.some((n) => n.productId === lastProduct.id) ||
      Boolean(lastProduct.pendingQuestions || lastProduct.nextPlannedAction)
    : false;

  const isBlankWorkspace =
    data.products.length === 0 &&
    data.entries.length === 0 &&
    data.categories.length === 0 &&
    data.resources.length === 0 &&
    data.assets.length === 0 &&
    data.contacts.length === 0 &&
    data.exportKnowledge.length === 0 &&
    data.financialScenarios.length === 0 &&
    data.tasks.length === 0 &&
    data.canvasNodes.length === 0 &&
    !data.settings.demoBannerDismissed;

  const handleActivityClick = (ev: TimelineEvent) => {
    const prod = ev.productId ? data.products.find((p) => p.id === ev.productId) : undefined;
    const validCatId =
      prod &&
      ev.categoryId &&
      data.categories.some((c) => c.id === ev.categoryId && c.productId === prod.id)
        ? ev.categoryId
        : undefined;

    if (ev.entityType === 'entry' || ev.entityType === 'revision') {
      const entry = data.entries.find((e) => e.id === ev.entityId);
      if (entry?.productId && data.products.some((p) => p.id === entry.productId)) {
        const entryCatId =
          entry.categoryId &&
          data.categories.some((c) => c.id === entry.categoryId && c.productId === entry.productId)
            ? entry.categoryId
            : undefined;
        openProduct(entry.productId, entryCatId ? 'categories' : 'notes', entryCatId, entry.id);
        return;
      }
      if (entry) {
        navigate({ section: 'library' });
        return;
      }
      if (prod) {
        openProduct(prod.id, validCatId ? 'categories' : 'notes', validCatId);
        return;
      }
      navigate({ section: 'timeline' });
      return;
    }

    if (prod) {
      if (validCatId) {
        openProduct(prod.id, 'categories', validCatId);
        return;
      }
      if (ev.entityType === 'resource') {
        openProduct(prod.id, 'resources');
        return;
      }
      if (ev.entityType === 'asset') {
        openProduct(prod.id, 'media');
        return;
      }
      if (ev.entityType === 'financial') {
        openProduct(prod.id, 'financials');
        return;
      }
      if (ev.entityType === 'contact') {
        const contact = data.contacts.find((c) => c.id === ev.entityId);
        if (contact?.role === 'buyer') {
          openProduct(prod.id, 'buyers');
          return;
        }
        if (contact?.role === 'supplier') {
          openProduct(prod.id, 'suppliers');
          return;
        }
        navigate({ section: 'contacts' });
        return;
      }
      if (ev.entityType === 'task') {
        navigate({ section: 'tasks' });
        return;
      }
      openProduct(prod.id, 'categories');
      return;
    }

    switch (ev.entityType) {
      case 'contact':
        navigate({ section: 'contacts' });
        break;
      case 'knowledge':
        navigate({ section: 'export-knowledge' });
        break;
      case 'financial':
        navigate({ section: 'financials' });
        break;
      case 'task':
        navigate({ section: 'tasks' });
        break;
      case 'resource':
        navigate({ section: 'resources' });
        break;
      case 'asset':
        navigate({ section: 'visuals' });
        break;
      default:
        navigate({ section: 'timeline' });
        break;
    }
  };

  return (
    <div className="space-y-6">
      {/* Optional Clean Starter Banner */}
      {isBlankWorkspace && (
        <div
          className="rounded-2xl p-4 border flex flex-wrap items-center justify-between gap-3 text-xs"
          style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-gold)' }}
        >
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--gd-gold-strong)' }} />
            <div className="font-semibold text-sm">Golden Deer Atlas</div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenGuide && (
              <button
                type="button"
                onClick={onOpenGuide}
                className="flex items-center gap-1 px-3 py-2 min-h-[44px] rounded-xl border font-medium cursor-pointer"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Quick Guide</span>
              </button>
            )}
            <button
              type="button"
              onClick={loadDemoShowcase}
              className="px-3 py-2 min-h-[44px] rounded-xl font-semibold cursor-pointer"
              style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
            >
              Load Sample Demo
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ demoBannerDismissed: true })}
              className="px-3 py-2 min-h-[44px] rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--gd-border)' }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Continue Research Card */}
      {lastProduct && lastProductHasWork && (
        <div
          className="gd-card rounded-2xl p-4 sm:p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          style={{
            background:
              'linear-gradient(135deg, var(--gd-card) 0%, color-mix(in srgb, var(--gd-gold-soft) 55%, var(--gd-card)) 100%)',
            borderColor: 'color-mix(in srgb, var(--gd-gold) 65%, var(--gd-border))',
          }}
        >
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-semibold"
                style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
              >
                <Compass className="w-3.5 h-3.5" />
                Continue Research
              </span>
              <span style={{ color: 'var(--gd-muted)' }}>
                {formatRelativeTime(data.resumeState.lastVisitedAt || lastProduct.updatedAt)}
              </span>
            </div>

            <div className="text-sm sm:text-base font-semibold truncate">
              {lastProduct.name}
              {lastCategory ? ` → ${lastCategory.name}` : ''}
              {lastEntry ? ` → ${lastEntry.title}` : ''}
            </div>

            {(lastProduct.pendingQuestions || lastProduct.nextPlannedAction) && (
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs" style={{ color: 'var(--gd-muted)' }}>
                {lastProduct.pendingQuestions && (
                  <span>
                    <strong>Pending:</strong> {lastProduct.pendingQuestions}
                  </span>
                )}
                {lastProduct.nextPlannedAction && (
                  <span>
                    <strong>Next:</strong> {lastProduct.nextPlannedAction}
                  </span>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            data-tour="dash-resume"
            onClick={resumeResearch}
            className="flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-xs font-semibold shrink-0 cursor-pointer whitespace-nowrap transition-transform active:scale-[0.98]"
            style={{ backgroundColor: 'var(--gd-navy)', color: '#FFFFFF' }}
          >
            <span>Resume</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Clean Layout: My Products + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold tracking-tight">My Products</h2>
            <button
              type="button"
              data-tour="dash-add-product"
              onClick={() => setNewProductOpen(true)}
              className="flex items-center gap-1 px-3 py-2 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-transform active:scale-[0.98]"
              style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>
          </div>

          {activeProducts.length === 0 ? (
            <div
              className="rounded-2xl p-8 border border-dashed text-center space-y-2.5 text-xs"
              style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
            >
              <FolderKanban className="w-8 h-8 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
              <div className="text-sm font-semibold">
                {archivedCount > 0 ? 'No active products' : 'No products added yet'}
              </div>
              <p className="max-w-md mx-auto" style={{ color: 'var(--gd-muted)' }}>
                {archivedCount > 0
                  ? `You have ${archivedCount} archived product${archivedCount > 1 ? 's' : ''}. Open My Products to restore one or add a new product workspace.`
                  : 'Create your first export product workspace (e.g. Cocopeat, Spices, Charcoal) to organize categories, notes, suppliers, and cost sheets.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setNewProductOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-xl font-semibold cursor-pointer"
                  style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Product</span>
                </button>
                {archivedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => navigate({ section: 'products' })}
                    className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-xl border font-medium cursor-pointer"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    <span>View My Products</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {activeProducts.map((prod, idx) => {
                const prodCats = data.categories.filter((c) => c.productId === prod.id);
                const prodEntries = data.entries.filter((e) => e.productId === prod.id);
                const prodNodes = data.canvasNodes.filter((n) => n.productId === prod.id);
                const prodStages = data.stages.filter((s) => s.productId === prod.id);
                const doneStages = prodStages.filter((s) => s.completed).length;
                const cover = prod.coverAssetId
                  ? data.assets.find((a) => a.id === prod.coverAssetId)
                  : undefined;

                return (
                  <div key={prod.id} className="gd-card-item">
                    <article
                      role="button"
                      tabIndex={0}
                      data-tour={idx === 0 ? 'dash-product-card' : undefined}
                      onClick={() => openProduct(prod.id, 'categories')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openProduct(prod.id, 'categories');
                        }
                      }}
                      aria-label={`Open ${prod.name} workspace`}
                      className="gd-card h-full rounded-2xl border overflow-hidden cursor-pointer flex flex-col justify-between"
                      style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
                    >
                      {cover && (
                        <div className="gd-card-media border-b" style={{ borderColor: 'var(--gd-border)' }}>
                          <AssetPreview asset={cover} className="w-full aspect-video object-cover" />
                        </div>
                      )}

                      <div className="p-4 space-y-3 flex-1 flex flex-col justify-between min-w-0">
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-base font-semibold truncate">{prod.name}</h3>
                            <span
                              className="px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0"
                              style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
                            >
                              {prod.status || 'Exploring'}
                            </span>
                          </div>

                          {prod.description && (
                            <p className="text-xs line-clamp-2" style={{ color: 'var(--gd-muted)' }}>
                              {prod.description}
                            </p>
                          )}
                        </div>

                        <div className="space-y-2 pt-2">
                          {prodStages.length > 0 && (
                            <div className="space-y-1 text-xs">
                              <div className="flex justify-between" style={{ color: 'var(--gd-muted)' }}>
                                <span>Research Stages</span>
                                <span className="font-medium">
                                  {doneStages}/{prodStages.length}
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--gd-subtle)' }}>
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${Math.round((doneStages / prodStages.length) * 100)}%`,
                                    backgroundColor: '#C89B3C',
                                  }}
                                />
                              </div>
                            </div>
                          )}

                          <div
                            className="pt-2 border-t flex items-center justify-between gap-2 text-xs"
                            style={{ borderColor: 'var(--gd-border)' }}
                          >
                            <span className="truncate" style={{ color: 'var(--gd-muted)' }}>
                              {prodCats.length} categories · {prodEntries.length} notes · {prodNodes.length} canvas
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              {prodEntries.length > 0 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPdfProduct(prod);
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                                  style={{
                                    borderColor: 'var(--gd-border)',
                                    backgroundColor: 'var(--gd-surface)',
                                    color: 'var(--gd-text)',
                                  }}
                                  title={`Download ${prod.name} notes as PDF`}
                                  aria-label={`Download ${prod.name} notes as PDF`}
                                >
                                  <FileDown className="w-3 h-3" style={{ color: '#C89B3C' }} />
                                  <span>PDF</span>
                                </button>
                              )}
                              <span className="font-semibold" style={{ color: 'var(--gd-gold-strong)' }}>
                                Open →
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </article>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Recent Activity Only */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold tracking-tight">Recent Activity</h2>
            <button
              type="button"
              onClick={() => navigate({ section: 'timeline' })}
              className="text-xs font-medium cursor-pointer px-2 py-1 min-h-[44px] inline-flex items-center"
              style={{ color: 'var(--gd-gold-strong)' }}
            >
              Timeline →
            </button>
          </div>

          <div
            className="rounded-2xl p-4 border space-y-2.5 shadow-sm"
            style={{
              backgroundColor: 'var(--gd-activity-bg)',
              borderColor: 'var(--gd-activity-border)',
              color: 'var(--gd-activity-text)',
            }}
          >
            {data.timeline.length === 0 ? (
              <p className="text-xs py-4 text-center" style={{ color: 'var(--gd-activity-muted)' }}>
                No activity yet. Start by adding a product, note, or link.
              </p>
            ) : (
              <div>
                {data.timeline.slice(0, 7).map((ev, idx) => {
                  const prod = data.products.find((p) => p.id === ev.productId);
                  return (
                    <div
                      key={ev.id}
                      className={idx > 0 ? 'border-t pt-1 mt-1' : ''}
                      style={{ borderColor: 'var(--gd-activity-divider)' }}
                    >
                      <button
                        type="button"
                        onClick={() => handleActivityClick(ev)}
                        className="w-full text-left py-2 px-2 -mx-2 rounded-lg text-xs space-y-0.5 hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold" style={{ color: 'var(--gd-activity-accent)' }}>
                            {ev.action}
                          </span>
                          <span className="text-[11px]" style={{ color: 'var(--gd-activity-muted)' }}>
                            {formatRelativeTime(ev.timestamp)}
                          </span>
                        </div>
                        <div className="font-medium truncate" style={{ color: 'var(--gd-activity-text)' }}>
                          {ev.title}
                        </div>
                        {prod && (
                          <div className="text-[11px]" style={{ color: 'var(--gd-activity-muted)' }}>
                            {prod.name}
                          </div>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {pdfProduct && (
        <NotesPdfExportModal
          open={Boolean(pdfProduct)}
          defaultHeading={pdfProduct.name}
          defaultSideHeading={pdfProduct.description || ''}
          entries={(() => {
            const catOrder = new Map(
              data.categories
                .filter((c) => c.productId === pdfProduct.id)
                .sort((a, b) => a.order - b.order)
                .map((c, i) => [c.id, i]),
            );
            return data.entries
              .filter((e) => e.productId === pdfProduct.id)
              .sort((a, b) => {
                const oa = a.categoryId ? (catOrder.get(a.categoryId) ?? 999) : 999;
                const ob = b.categoryId ? (catOrder.get(b.categoryId) ?? 999) : 999;
                if (oa !== ob) return oa - ob;
                return a.createdAt.localeCompare(b.createdAt);
              });
          })()}
          categoryNamesById={Object.fromEntries(
            data.categories
              .filter((c) => c.productId === pdfProduct.id)
              .map((c) => [c.id, c.name]),
          )}
          onClose={() => setPdfProduct(null)}
        />
      )}

      {newProductOpen && (
        <div role="dialog" aria-modal="true" aria-label="Add New Product Workspace">
          <ProductFormModal
            open={newProductOpen}
            onClose={() => setNewProductOpen(false)}
            onCreated={(p) => openProduct(p.id, 'categories')}
          />
        </div>
      )}
    </div>
  );
};
