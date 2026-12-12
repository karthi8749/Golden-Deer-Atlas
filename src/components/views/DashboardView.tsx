import React, { useState } from 'react';
import {
  ArrowRight,
  CheckSquare,
  Compass,
  FileText,
  FolderKanban,
  Image as ImageIcon,
  Link2,
  Plus,
  Sparkles,
  StickyNote,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { formatRelativeTime } from '../../utils/format';
import { AssetPreview } from '../common/AssetPreview';
import { QuickCaptureTab } from '../layout/QuickCaptureModal';
import { ProductFormModal } from '../product/ProductFormModal';

export const DashboardView: React.FC<{
  onOpenQuickCapture: (tab: QuickCaptureTab) => void;
}> = ({ onOpenQuickCapture }) => {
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
  const totalImages = data.assets.filter((a) => a.kind === 'image').length;
  const totalDocs = data.assets.filter((a) => a.kind === 'document').length;
  const pendingTasks = data.tasks.filter((t) => t.status !== 'done').length;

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

  const metrics = [
    { label: 'Products', value: activeProducts.length, onClick: () => navigate({ section: 'products' }) },
    { label: 'Research Entries', value: data.entries.length, onClick: () => navigate({ section: 'library' }) },
    { label: 'Categories', value: data.categories.length, onClick: () => lastProduct && openProduct(lastProduct.id, 'categories') },
    { label: 'Saved Links', value: data.resources.length, onClick: () => navigate({ section: 'resources' }) },
    { label: 'Images', value: totalImages, onClick: () => navigate({ section: 'visuals' }) },
    { label: 'Documents', value: totalDocs, onClick: () => navigate({ section: 'visuals' }) },
    { label: 'Pending Tasks', value: pendingTasks, highlight: pendingTasks > 0, onClick: () => navigate({ section: 'tasks' }) },
  ];

  return (
    <div className="space-y-6">
      {/* Optional Clean Starter Banner (Never forced) */}
      {isBlankWorkspace && (
        <div
          className="rounded-2xl p-4 border flex flex-wrap items-center justify-between gap-3 text-xs"
          style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-gold)' }}
        >
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--gd-gold-strong)' }} />
            <div>
              <div className="font-semibold text-sm">Welcome to Golden Deer Atlas</div>
              <p style={{ color: 'var(--gd-muted)' }}>
                Your workspace starts clean with <strong>Cocopeat</strong> and zero fake numbers or forced templates. Click <strong>Cocopeat</strong> below to start adding your own categories &amp; research, or preview with sample export data.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadDemoShowcase}
              className="px-3 py-1.5 rounded-xl font-semibold cursor-pointer"
              style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
            >
              Load Sample Cocopeat Demo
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

      {/* E. Quick Capture Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
        <button
          type="button"
          onClick={() => onOpenQuickCapture('note')}
          className="flex items-center justify-center gap-2 p-3 rounded-2xl border font-medium cursor-pointer hover:opacity-90 transition-colors"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <StickyNote className="w-4 h-4" style={{ color: 'var(--gd-gold-strong)' }} />
          <span>+ Research Note</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenQuickCapture('link')}
          className="flex items-center justify-center gap-2 p-3 rounded-2xl border font-medium cursor-pointer hover:opacity-90 transition-colors"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <Link2 className="w-4 h-4" style={{ color: 'var(--gd-gold-strong)' }} />
          <span>+ Save Link</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenQuickCapture('image')}
          className="flex items-center justify-center gap-2 p-3 rounded-2xl border font-medium cursor-pointer hover:opacity-90 transition-colors"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <ImageIcon className="w-4 h-4" style={{ color: 'var(--gd-gold-strong)' }} />
          <span>+ Upload Image</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenQuickCapture('doc')}
          className="flex items-center justify-center gap-2 p-3 rounded-2xl border font-medium cursor-pointer hover:opacity-90 transition-colors"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <FileText className="w-4 h-4" style={{ color: 'var(--gd-gold-strong)' }} />
          <span>+ Add Document</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenQuickCapture('task')}
          className="col-span-2 sm:col-span-1 flex items-center justify-center gap-2 p-3 rounded-2xl border font-medium cursor-pointer hover:opacity-90 transition-colors"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <CheckSquare className="w-4 h-4" style={{ color: 'var(--gd-gold-strong)' }} />
          <span>+ Create Task</span>
        </button>
      </div>

      {/* C. Continue Research Card */}
      {lastProduct && (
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
                Last activity: {formatRelativeTime(data.resumeState.lastVisitedAt || lastProduct.updatedAt)}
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
                    <strong>Pending Question:</strong> {lastProduct.pendingQuestions}
                  </span>
                )}
                {lastProduct.nextPlannedAction && (
                  <span>
                    <strong>Next Action:</strong> {lastProduct.nextPlannedAction}
                  </span>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={resumeResearch}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shrink-0 cursor-pointer"
            style={{ backgroundColor: 'var(--gd-navy)', color: '#FFFFFF' }}
          >
            <span>Resume</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Real Database Counters (Zero Fake Statistics) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {metrics.map((m, idx) => (
          <button
            key={m.label}
            type="button"
            onClick={m.onClick}
            className={`${
              idx === metrics.length - 1 ? 'col-span-2 sm:col-span-4 lg:col-span-1' : ''
            } rounded-2xl p-3.5 border text-left cursor-pointer hover:opacity-90 transition-opacity`}
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
          >
            <div className="text-[11px]" style={{ color: 'var(--gd-muted)' }}>
              {m.label}
            </div>
            <div
              className="text-xl font-semibold mt-1"
              style={{ color: m.highlight ? 'var(--gd-gold-strong)' : 'var(--gd-text)' }}
            >
              {m.value}
            </div>
          </button>
        ))}
      </div>

      {/* A. My Products + B. Recent Activity + D. Research Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* A. My Products */}
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">My Products</h2>
              <p className="text-xs" style={{ color: 'var(--gd-muted)' }}>
                Click a product (e.g. Cocopeat) to view its categories and research data.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNewProductOpen(true)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {activeProducts.map((prod) => {
              const prodCats = data.categories.filter((c) => c.productId === prod.id);
              const prodEntries = data.entries.filter((e) => e.productId === prod.id);
              const prodStages = data.stages.filter((s) => s.productId === prod.id);
              const doneStages = prodStages.filter((s) => s.completed).length;
              const cover = prod.coverAssetId
                ? data.assets.find((a) => a.id === prod.coverAssetId)
                : undefined;

              return (
                <div
                  key={prod.id}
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

                      {prod.targetCountries.length > 0 && (
                        <div className="text-[11px]" style={{ color: 'var(--gd-muted)' }}>
                          {prod.targetCountries.join(' · ')}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2.5 pt-2">
                      {/* User-defined stage progress ONLY */}
                      {prodStages.length > 0 ? (
                        <div className="space-y-1 text-xs">
                          <div className="flex justify-between" style={{ color: 'var(--gd-muted)' }}>
                            <span>Your Research Stages</span>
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
                      ) : (
                        <div className="text-[11px]" style={{ color: 'var(--gd-muted)' }}>
                          {prodCats.length} {prodCats.length === 1 ? 'category' : 'categories'} ·{' '}
                          {prodEntries.length} {prodEntries.length === 1 ? 'entry' : 'entries'}
                        </div>
                      )}

                      <div
                        className="pt-2 border-t flex items-center justify-between text-xs"
                        style={{ borderColor: 'var(--gd-border)' }}
                      >
                        <span style={{ color: 'var(--gd-muted)' }}>
                          Updated {formatRelativeTime(prod.updatedAt)}
                        </span>
                        <span className="font-semibold" style={{ color: 'var(--gd-gold-strong)' }}>
                          Open Categories →
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Add Another Product Card */}
            <button
              type="button"
              onClick={() => setNewProductOpen(true)}
              className="rounded-2xl p-6 border-2 border-dashed flex flex-col items-center justify-center text-center gap-2 cursor-pointer hover:opacity-85 min-h-[170px]"
              style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
            >
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center"
                style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
              >
                <FolderKanban className="w-5 h-5" />
              </div>
              <div className="text-sm font-semibold">+ Add Another Product</div>
              <div className="text-xs" style={{ color: 'var(--gd-muted)' }}>
                Spices, Coir Fibre, Charcoal, Food, or any product
              </div>
            </button>
          </div>

          {/* D. Research Progress (Strictly Stage-Based & Category-State-Based) */}
          <div
            className="rounded-2xl p-4 sm:p-5 border space-y-3"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Research Progress</h3>
              <span className="text-xs" style={{ color: 'var(--gd-muted)' }}>
                Based strictly on user-defined stages &amp; category states
              </span>
            </div>

            {data.stages.length === 0 && data.categories.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--gd-muted)' }}>
                No stages or categories marked yet. Open a product&apos;s Overview tab to define your own stages, or mark categories as In Progress / Completed.
              </p>
            ) : (
              <div className="space-y-3">
                {activeProducts.map((prod) => {
                  const stgs = data.stages.filter((s) => s.productId === prod.id);
                  const cats = data.categories.filter((c) => c.productId === prod.id);
                  const stgDone = stgs.filter((s) => s.completed).length;
                  const catDone = cats.filter((c) => c.completionState === 'completed').length;
                  if (stgs.length === 0 && cats.length === 0) return null;

                  const ratio =
                    stgs.length > 0
                      ? stgDone / stgs.length
                      : cats.length > 0
                        ? catDone / cats.length
                        : 0;

                  return (
                    <div key={prod.id} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <button
                          type="button"
                          onClick={() => openProduct(prod.id, 'overview')}
                          className="font-medium hover:underline cursor-pointer"
                        >
                          {prod.name}
                        </button>
                        <span style={{ color: 'var(--gd-muted)' }}>
                          {stgs.length > 0
                            ? `${stgDone}/${stgs.length} stages done`
                            : `${catDone}/${cats.length} categories completed`}
                        </span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--gd-subtle)' }}>
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${Math.round(ratio * 100)}%`, backgroundColor: '#C89B3C' }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* B. Recent Research Activity */}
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
            className="rounded-2xl p-4 border space-y-3"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
          >
            {data.timeline.length === 0 ? (
              <p className="text-xs py-4 text-center" style={{ color: 'var(--gd-muted)' }}>
                No activity yet. Any note, link, image, or decision you add appears here.
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--gd-border)' }}>
                {data.timeline.slice(0, 7).map((ev) => {
                  const prod = data.products.find((p) => p.id === ev.productId);
                  return (
                    <div key={ev.id} className="py-2.5 first:pt-0 last:pb-0 text-xs space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold" style={{ color: 'var(--gd-gold-strong)' }}>
                          {ev.action}
                        </span>
                        <span className="text-[11px]" style={{ color: 'var(--gd-muted)' }}>
                          {formatRelativeTime(ev.timestamp)}
                        </span>
                      </div>
                      <div className="font-medium truncate">{ev.title}</div>
                      {(prod || ev.detail) && (
                        <div className="truncate" style={{ color: 'var(--gd-muted)' }}>
                          {prod ? `${prod.name}${ev.detail ? ' · ' : ''}` : ''}
                          {ev.detail || ''}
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
