import React, { useState } from 'react';
import { ArrowLeft, Calculator, LayoutGrid, Pencil, StickyNote, Users, X } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { CategoriesSection } from '../product/CategoriesSection';
import { ProductFinancials } from '../product/ProductFinancials';
import { ProductOverview } from '../product/ProductOverview';
import { VisualCanvas } from '../product/VisualCanvas';
import { ContactsView } from './ContactsView';
import { LibraryView } from './LibraryView';
import { ResourcesView } from './ResourcesView';
import { VisualLibraryView } from './VisualLibraryView';

export const ProductWorkspaceView: React.FC<{
  onQuickCaptureForProduct?: (
    tab: 'note' | 'link' | 'image' | 'doc',
    productId: string,
    categoryId?: string,
  ) => void;
}> = () => {
  const { data, route, openProduct, navigate } = useWorkspace();
  const [editModalOpen, setEditModalOpen] = useState(false);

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

  // If a category is selected, show Category workspace cleanly without extra headers
  if (route.categoryId) {
    return (
      <CategoriesSection
        product={product}
        selectedCategoryId={route.categoryId}
        onSelectCategory={(catId) => openProduct(product.id, 'categories', catId)}
      />
    );
  }

  const activeSection = route.productTab && route.productTab !== 'overview' ? route.productTab : 'categories';

  return (
    <div className="space-y-6">
      {/* Clean Minimal Header — No Boxed Tab Container, No Overview Tab */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (activeSection !== 'categories') openProduct(product.id, 'categories');
              else navigate({ section: 'dashboard' });
            }}
            className="p-2 rounded-xl border cursor-pointer shrink-0"
            style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
            title={activeSection !== 'categories' ? 'Back to Categories' : 'Back to Dashboard'}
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
                className="p-1.5 rounded-lg border cursor-pointer"
                style={{ borderColor: 'var(--gd-border)', color: 'var(--gd-muted)' }}
                title="Product Settings, Memory & Stages"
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
      </div>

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
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-medium cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <LayoutGrid className="w-3.5 h-3.5" style={{ color: 'var(--gd-gold-strong)' }} />
                <span>Product Visual Canvas</span>
              </button>
              <button
                type="button"
                onClick={() => openProduct(product.id, 'notes')}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-medium cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <StickyNote className="w-3.5 h-3.5" style={{ color: 'var(--gd-gold-strong)' }} />
                <span>All Notes</span>
              </button>
              <button
                type="button"
                onClick={() => openProduct(product.id, 'suppliers')}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-medium cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <Users className="w-3.5 h-3.5" style={{ color: 'var(--gd-gold-strong)' }} />
                <span>Suppliers</span>
              </button>
              <button
                type="button"
                onClick={() => openProduct(product.id, 'buyers')}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-medium cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
              >
                <Users className="w-3.5 h-3.5" style={{ color: 'var(--gd-gold-strong)' }} />
                <span>Buyers</span>
              </button>
              <button
                type="button"
                onClick={() => openProduct(product.id, 'financials')}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-medium cursor-pointer hover:opacity-90"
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
      {activeSection === 'media' && <VisualLibraryView scopedProductId={product.id} />}
      {activeSection === 'suppliers' && <ContactsView scopedProductId={product.id} fixedRole="supplier" />}
      {activeSection === 'buyers' && <ContactsView scopedProductId={product.id} fixedRole="buyer" />}
      {activeSection === 'financials' && <ProductFinancials product={product} />}

      {/* Clean Modal for Product Info / Stages / Memory Notes (replaces Overview tab) */}
      {editModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[1px]">
          <div
            className="w-full max-w-3xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            style={{ backgroundColor: 'var(--gd-bg)', borderColor: 'var(--gd-border)' }}
          >
            <div
              className="px-5 py-3.5 border-b flex items-center justify-between"
              style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
            >
              <span className="text-sm font-semibold">{product.name} — Details, Stages &amp; Memory</span>
              <button type="button" onClick={() => setEditModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto">
              <ProductOverview product={product} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
