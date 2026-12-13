import React, { useState } from 'react';
import {
  ArrowRight,
  Compass,
  HelpCircle,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { formatRelativeTime } from '../../utils/format';
import { AssetPreview } from '../common/AssetPreview';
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

  const activeProducts = data.products.filter((p) => !p.archived);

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

  const isBlankWorkspace =
    data.entries.length === 0 &&
    data.categories.length === 0 &&
    data.resources.length === 0 &&
    !data.settings.demoBannerDismissed;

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
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl border font-medium cursor-pointer"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Quick Guide</span>
              </button>
            )}
            <button
              type="button"
              onClick={loadDemoShowcase}
              className="px-3 py-1.5 rounded-xl font-semibold cursor-pointer"
              style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
            >
              Load Sample Demo
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ demoBannerDismissed: true })}
              className="px-2.5 py-1.5 rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--gd-border)' }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Continue Research Card */}
      {lastProduct && (data.entries.length > 0 || data.categories.length > 0 || lastProduct.pendingQuestions || lastProduct.nextPlannedAction) && (
        <div
          className="rounded-2xl p-4 sm:p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-gold)' }}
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
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shrink-0 cursor-pointer whitespace-nowrap"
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
            <h2 className="text-base font-semibold">My Products</h2>
            <button
              type="button"
              data-tour="dash-add-product"
              onClick={() => setNewProductOpen(true)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>
          </div>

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
                <div
                  key={prod.id}
                  data-tour={idx === 0 ? 'dash-product-card' : undefined}
                  onClick={() => openProduct(prod.id, 'categories')}
                  className="rounded-2xl border overflow-hidden cursor-pointer transition-all hover:shadow-md flex flex-col justify-between"
                  style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
                >
                  {cover && (
                    <div className="border-b" style={{ borderColor: 'var(--gd-border)' }}>
                      <AssetPreview asset={cover} className="w-full h-32 object-cover" />
                    </div>
                  )}

                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-semibold">{prod.name}</h3>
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
                        className="pt-2 border-t flex items-center justify-between text-xs"
                        style={{ borderColor: 'var(--gd-border)' }}
                      >
                        <span style={{ color: 'var(--gd-muted)' }}>
                          {prodCats.length} categories · {prodEntries.length} notes · {prodNodes.length} canvas
                        </span>
                        <span className="font-semibold shrink-0" style={{ color: 'var(--gd-gold-strong)' }}>
                          Open →
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Recent Activity Only */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Recent Activity</h2>
            <button
              type="button"
              onClick={() => navigate({ section: 'timeline' })}
              className="text-xs font-medium cursor-pointer"
              style={{ color: 'var(--gd-gold-strong)' }}
            >
              Timeline →
            </button>
          </div>

          <div
            className="rounded-2xl p-4 border space-y-2.5"
            style={{ backgroundColor: '#5C3F2D', borderColor: '#7A5640', color: '#FDFBF7' }}
          >
            {data.timeline.length === 0 ? (
              <p className="text-xs py-4 text-center" style={{ color: '#DECBB8' }}>
                No activity yet.
              </p>
            ) : (
              <div>
                {data.timeline.slice(0, 7).map((ev, idx) => {
                  const prod = data.products.find((p) => p.id === ev.productId);
                  return (
                    <div
                      key={ev.id}
                      className={`py-2.5 first:pt-0 last:pb-0 text-xs space-y-0.5 ${
                        idx > 0 ? 'border-t' : ''
                      }`}
                      style={{ borderColor: 'rgba(255, 255, 255, 0.14)' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold" style={{ color: '#E8C36A' }}>
                          {ev.action}
                        </span>
                        <span className="text-[11px]" style={{ color: '#DECBB8' }}>
                          {formatRelativeTime(ev.timestamp)}
                        </span>
                      </div>
                      <div className="font-medium truncate" style={{ color: '#FDFBF7' }}>
                        {ev.title}
                      </div>
                      {prod && (
                        <div className="text-[11px]" style={{ color: '#DECBB8' }}>
                          {prod.name}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <ProductFormModal
        open={newProductOpen}
        onClose={() => setNewProductOpen(false)}
        onCreated={(p) => openProduct(p.id, 'categories')}
      />
    </div>
  );
};
