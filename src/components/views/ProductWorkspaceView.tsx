import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ProductTab } from '../../types/workspace';
import { CategoriesSection } from '../product/CategoriesSection';
import { ProductFinancials } from '../product/ProductFinancials';
import { ProductOverview } from '../product/ProductOverview';
import { VisualCanvas } from '../product/VisualCanvas';
import { ContactsView } from './ContactsView';
import { LibraryView } from './LibraryView';
import { ResourcesView } from './ResourcesView';
import { TimelineView } from './TimelineView';
import { VisualLibraryView } from './VisualLibraryView';

const WORKSPACE_TABS: Array<{ id: ProductTab; label: string }> = [
  { id: 'categories', label: 'Categories & Research' },
  { id: 'overview', label: 'Overview' },
  { id: 'canvas', label: 'Visual Canvas' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'notes', label: 'Notes' },
  { id: 'resources', label: 'Links' },
  { id: 'media', label: 'Images & Docs' },
  { id: 'suppliers', label: 'Suppliers' },
  { id: 'buyers', label: 'Buyers' },
  { id: 'financials', label: 'Financials' },
];

export const ProductWorkspaceView: React.FC<{
  onQuickCaptureForProduct: (
    tab: 'note' | 'link' | 'image' | 'doc',
    productId: string,
    categoryId?: string,
  ) => void;
}> = ({ onQuickCaptureForProduct }) => {
  const { data, route, openProduct, navigate } = useWorkspace();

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
          className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
          style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
        >
          Back to My Products
        </button>
      </div>
    );
  }

  const activeTab = route.productTab || 'categories';

  return (
    <div className="space-y-5">
      {/* Top Product Identity + Horizontal Scrollable Tabs */}
      <div
        className="rounded-2xl border overflow-hidden"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        <div className="px-4 sm:px-5 pt-4 pb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => navigate({ section: 'dashboard' })}
              className="p-1.5 rounded-xl border cursor-pointer shrink-0"
              style={{ borderColor: 'var(--gd-border)' }}
              title="Back to Dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-semibold truncate">{product.name}</h1>
                <span
                  className="px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0"
                  style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
                >
                  {product.status || 'Exploring'}
                </span>
              </div>
              {product.description && (
                <p className="text-xs truncate" style={{ color: 'var(--gd-muted)' }}>
                  {product.description}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable Workspace Sub-Tabs */}
        <div
          className="px-3 sm:px-5 py-2 border-t flex items-center gap-1.5 overflow-x-auto"
          style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
        >
          {WORKSPACE_TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => openProduct(product.id, t.id)}
                className="px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--gd-card)' : 'transparent',
                  color: active ? 'var(--gd-gold-strong)' : 'var(--gd-muted)',
                  border: active ? '1px solid var(--gd-border)' : '1px solid transparent',
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'categories' && (
        <CategoriesSection
          product={product}
          selectedCategoryId={route.categoryId}
          onSelectCategory={(catId) => openProduct(product.id, 'categories', catId)}
          onQuickCaptureForCategory={(capTab, catId) =>
            onQuickCaptureForProduct(capTab, product.id, catId)
          }
        />
      )}
      {activeTab === 'overview' && <ProductOverview product={product} />}
      {activeTab === 'canvas' && <VisualCanvas product={product} />}
      {activeTab === 'timeline' && <TimelineView scopedProductId={product.id} />}
      {activeTab === 'notes' && <LibraryView scopedProductId={product.id} />}
      {activeTab === 'resources' && <ResourcesView scopedProductId={product.id} />}
      {activeTab === 'media' && <VisualLibraryView scopedProductId={product.id} />}
      {activeTab === 'suppliers' && <ContactsView scopedProductId={product.id} fixedRole="supplier" />}
      {activeTab === 'buyers' && <ContactsView scopedProductId={product.id} fixedRole="buyer" />}
      {activeTab === 'financials' && <ProductFinancials product={product} />}
    </div>
  );
};
