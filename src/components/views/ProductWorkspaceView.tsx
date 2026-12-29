import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  Pencil,
  Sparkles,
  StickyNote,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ProductTab } from '../../types/workspace';
import { CategoriesSection } from '../product/CategoriesSection';
import { ConflictAlertsBar } from '../product/ConflictAlertsBar';
import { ProductFinancials } from '../product/ProductFinancials';
import { ProductOverview } from '../product/ProductOverview';
import { ResearchAssistantModal } from '../product/ResearchAssistantModal';
import { VisualCanvas } from '../product/VisualCanvas';
import { ContactsView } from './ContactsView';
import { LibraryView } from './LibraryView';
import { ResourcesView } from './ResourcesView';
import { VisualLibraryView } from './VisualLibraryView';

const WORKSPACE_TOOL_TABS: Array<{ id: ProductTab; label: string }> = [
  { id: 'categories', label: 'Categories' },
  { id: 'canvas', label: 'Visual Canvas' },
  { id: 'notes', label: 'All Notes' },
  { id: 'resources', label: 'Saved Links' },
  { id: 'media', label: 'Links & Files' },
  { id: 'suppliers', label: 'Suppliers' },
  { id: 'buyers', label: 'Buyers' },
  { id: 'financials', label: 'Financials' },
];

export const ProductWorkspaceView: React.FC<{
  onQuickCaptureForProduct?: (
    tab: 'note' | 'link' | 'image' | 'doc',
    productId: string,
    categoryId?: string,
  ) => void;
}> = () => {
  const { data, route, openProduct, navigate } = useWorkspace();
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);

  useEffect(() => {
    if (!editModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editModalOpen]);

  const product = data.products.find((p) => p.id === route.productId);
  if (!product) {
    return (
      <div
        className="rounded-2xl p-8 border text-center space-y-3 text-xs"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        <div className="text-sm font-semibold">Product workspace not found</div>
        <button
          type="button"
          onClick={() => navigate({ section: 'products' })}
          className="px-4 py-2 min-h-[44px] rounded-xl font-semibold cursor-pointer"
          style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
        >
          Back to My Products
        </button>
      </div>
    );
  }

  // Validate category belongs to this product so deleted/wrong category IDs never hide the product header
  const validCategoryId =
    route.categoryId &&
    data.categories.some((c) => c.id === route.categoryId && c.productId === product.id)
      ? route.categoryId
      : undefined;

  // If a valid category is selected, show Category workspace cleanly without extra headers
  if (validCategoryId) {
    return (
      <CategoriesSection
        product={product}
        selectedCategoryId={validCategoryId}
        onSelectCategory={(catId) => openProduct(product.id, 'categories', catId)}
      />
    );
  }

  const activeSection: ProductTab =
    route.productTab && route.productTab !== 'overview' ? route.productTab : 'categories';

  return (
    <div className="space-y-6">
      {/* Clean Minimal Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (activeSection !== 'categories') openProduct(product.id, 'categories');
              else navigate({ section: 'dashboard' });
            }}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border cursor-pointer shrink-0"
            style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
            title={activeSection !== 'categories' ? 'Back to Categories' : 'Back to Dashboard'}
            aria-label={activeSection !== 'categories' ? 'Back to Categories' : 'Back to Dashboard'}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-semibold truncate">{product.name}</h1>
              <span
                className="px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0"
                style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
              >
                {product.status || 'Exploring'}
              </span>
              <button
                type="button"
                onClick={() => setEditModalOpen(true)}
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg border cursor-pointer shrink-0"
                style={{ borderColor: 'var(--gd-border)', color: 'var(--gd-muted)' }}
                title="Product Settings, Memory & Stages"
                aria-label="Product Settings, Memory & Stages"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>
            {product.description && (
              <p className="text-xs truncate" style={{ color: 'var(--gd-muted)' }}>
                {product.description}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setAssistantOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl font-semibold text-xs cursor-pointer shrink-0"
          style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Clip Research</span>
        </button>
      </div>

      {/* Conflict & Stale Assumption Alerts */}
      <ConflictAlertsBar productId={product.id} />

      {/* Quick Tab Navigation when viewing a Product Tool */}
      {activeSection !== 'categories' && (
        <div
          className="flex flex-wrap items-center gap-1.5 border-b pb-2.5"
          style={{ borderColor: 'var(--gd-border)' }}
        >
          {WORKSPACE_TOOL_TABS.map((t) => {
            const active = activeSection === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => openProduct(product.id, t.id)}
                className="px-3 py-1.5 rounded-xl text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? '#C89B3C' : 'transparent',
                  color: active ? '#0F1D36' : 'var(--gd-muted)',
                  fontWeight: active ? 600 : 500,
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Content: Categories OR Selected Product Tool */}
      {activeSection === 'categories' && (
        <>
          <CategoriesSection
            product={product}
            selectedCategoryId={undefined}
            onSelectCategory={(catId) => openProduct(product.id, 'categories', catId)}
          />

          {/* Separate Clean Minimal Product Tools Below Categories */}
          <div className="pt-4 border-t space-y-2.5" style={{ borderColor: 'var(--gd-border)' }}>
            <div className="text-xs font-semibold" style={{ color: 'var(--gd-muted)' }}>
              {product.name} Workspace Tools
            </div>
            <div data-tour="prod-tools" className="flex flex-wrap gap-2 text-xs">
              <button
                type="button"
                onClick={() => openProduct(product.id, 'canvas')}
                className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl border font-medium cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <LayoutGrid className="w-3.5 h-3.5" style={{ color: 'var(--gd-gold-strong)' }} />
                <span>Product Visual Canvas</span>
              </button>
              <button
                type="button"
                onClick={() => openProduct(product.id, 'notes')}
                className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl border font-medium cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <StickyNote className="w-3.5 h-3.5" style={{ color: 'var(--gd-gold-strong)' }} />
                <span>All Notes</span>
              </button>
              <button
                type="button"
                onClick={() => openProduct(product.id, 'resources')}
                className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl border font-medium cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <Link2 className="w-3.5 h-3.5" style={{ color: 'var(--gd-gold-strong)' }} />
                <span>Saved Links</span>
              </button>
              <button
                type="button"
                onClick={() => openProduct(product.id, 'media')}
                className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl border font-medium cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <ImageIcon className="w-3.5 h-3.5" style={{ color: 'var(--gd-gold-strong)' }} />
                <span>Links &amp; Files</span>
              </button>
              <button
                type="button"
                onClick={() => openProduct(product.id, 'suppliers')}
                className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl border font-medium cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <Users className="w-3.5 h-3.5" style={{ color: 'var(--gd-gold-strong)' }} />
                <span>Suppliers</span>
              </button>
              <button
                type="button"
                onClick={() => openProduct(product.id, 'buyers')}
                className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl border font-medium cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <Users className="w-3.5 h-3.5" style={{ color: 'var(--gd-gold-strong)' }} />
                <span>Buyers</span>
              </button>
              <button
                type="button"
                onClick={() => openProduct(product.id, 'financials')}
                className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl border font-medium cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <Calculator className="w-3.5 h-3.5" style={{ color: 'var(--gd-gold-strong)' }} />
                <span>Financials</span>
              </button>
            </div>
          </div>
        </>
      )}

      {activeSection === 'canvas' && <VisualCanvas product={product} />}
      {activeSection === 'notes' && <LibraryView scopedProductId={product.id} />}
      {activeSection === 'resources' && <ResourcesView scopedProductId={product.id} />}
      {activeSection === 'media' && (
        <div className="space-y-6">
          <ResourcesView scopedProductId={product.id} />
          <div className="border-t pt-5" style={{ borderColor: 'var(--gd-border)' }}>
            <VisualLibraryView scopedProductId={product.id} />
          </div>
        </div>
      )}
      {activeSection === 'suppliers' && <ContactsView scopedProductId={product.id} fixedRole="supplier" />}
      {activeSection === 'buyers' && <ContactsView scopedProductId={product.id} fixedRole="buyer" />}
      {activeSection === 'financials' && <ProductFinancials product={product} />}

      {/* Clean Modal for Product Info / Stages / Memory Notes */}
      {editModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${product.name} — Details, Stages & Memory`}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[1px]"
          onClick={() => setEditModalOpen(false)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            style={{ backgroundColor: 'var(--gd-bg)', borderColor: 'var(--gd-border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-5 py-3 border-b flex items-center justify-between gap-2"
              style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
            >
              <span className="text-sm font-semibold truncate">
                {product.name} — Details, Stages &amp; Memory
              </span>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg cursor-pointer shrink-0"
                aria-label="Close product details"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto">
              <ProductOverview product={product} />
            </div>
          </div>
        </div>
      )}
      <ResearchAssistantModal
        open={assistantOpen}
        product={product}
        onClose={() => setAssistantOpen(false)}
        onDropped={() => openProduct(product.id, 'canvas')}
      />
    </div>
  );
};
