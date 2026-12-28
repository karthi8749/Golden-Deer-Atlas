import React, { useEffect, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { Product } from '../../types/workspace';

const EXAMPLE_PRODUCTS = [
  'Cocopeat',
  'Coir Fibre',
  'Coconut Shell Charcoal',
  'Spices',
  'Agricultural Products',
];

const SUGGESTED_CATEGORIES = [
  'Product Analysis',
  'Market Research',
  'Supplier Research',
  'Competitor Analysis',
  'Financial Analysis',
];

export const ProductFormModal: React.FC<{
  open: boolean;
  editingProduct?: Product | null;
  onClose: () => void;
  onCreated?: (product: Product) => void;
}> = ({ open, editingProduct, onClose, onCreated }) => {
  const { addProduct, updateProduct, uploadAsset, notify } = useWorkspace();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('Exploring');
  const [startDate, setStartDate] = useState('');
  const [countriesRaw, setCountriesRaw] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [selectedStarters, setSelectedStarters] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingProduct) {
      setName(editingProduct.name);
      setDescription(editingProduct.description || '');
      setStatus(editingProduct.status || 'Exploring');
      setStartDate(editingProduct.researchStartDate || '');
      setCountriesRaw((editingProduct.targetCountries || []).join(', '));
      setTagsRaw((editingProduct.tags || []).join(', '));
      setCoverFile(null);
      setSelectedStarters([]);
    } else {
      setName('');
      setDescription('');
      setStatus('Exploring');
      setStartDate(new Date().toISOString().slice(0, 10));
      setCountriesRaw('');
      setTagsRaw('');
      setCoverFile(null);
      setSelectedStarters([]); // Never pre-checked! User explicitly chooses if wanted.
    }
  }, [open, editingProduct]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const parseCsv = (raw: string) =>
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const toggleStarter = (cat: string) => {
    setSelectedStarters((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (editingProduct) {
        let coverAssetId = editingProduct.coverAssetId;
        if (coverFile) {
          const uploaded = await uploadAsset(coverFile, {
            title: `${name.trim()} cover`,
            productId: editingProduct.id,
          });
          coverAssetId = uploaded.id;
        }
        updateProduct(editingProduct.id, {
          name: name.trim(),
          description: description.trim(),
          status: status.trim() || 'Exploring',
          researchStartDate: startDate || undefined,
          targetCountries: parseCsv(countriesRaw),
          tags: parseCsv(tagsRaw),
          coverAssetId,
        });
        notify(`Updated "${name.trim()}".`, 'success');
      } else {
        const created = await addProduct({
          name: name.trim(),
          description,
          status,
          researchStartDate: startDate || undefined,
          targetCountries: parseCsv(countriesRaw),
          tags: parseCsv(tagsRaw),
          coverFile,
          starterCategories: selectedStarters,
        });
        notify(`Created product "${created.name}".`, 'success');
        onCreated?.(created);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-form-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[1px] gd-dialog-backdrop"
      onClick={onClose}
    >
      <div
        className="gd-dialog-panel w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--gd-border)' }}
        >
          <h3 id="product-form-modal-title" className="text-sm sm:text-base font-semibold tracking-tight">
            {editingProduct ? `Edit ${editingProduct.name}` : 'Add New Product Workspace'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-lg cursor-pointer hover:opacity-80"
            style={{ color: 'var(--gd-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 overflow-y-auto text-xs">
          {!editingProduct && (
            <div className="space-y-1.5">
              <span style={{ color: 'var(--gd-muted)' }}>
                Optional example ideas (click to fill, or type any product):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLE_PRODUCTS.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setName(ex)}
                    className="px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-80"
                    style={{
                      backgroundColor: name === ex ? 'var(--gd-gold-soft)' : 'var(--gd-subtle)',
                      borderColor: name === ex ? 'var(--gd-gold)' : 'var(--gd-border)',
                    }}
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          )}

          <label className="space-y-1 block">
            <span className="font-medium">Product Name *</span>
            <input
              type="text"
              required
              autoFocus
              placeholder="e.g. Cocopeat, Turmeric, Coconut Charcoal..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border bg-transparent text-sm"
              style={{ borderColor: 'var(--gd-border)' }}
            />
          </label>

          <label className="space-y-1 block">
            <span style={{ color: 'var(--gd-muted)' }}>Description (optional)</span>
            <textarea
              rows={2}
              placeholder="Short summary of what you want to explore..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Status (optional)</span>
              <input
                type="text"
                list="gd-status-suggestions"
                placeholder="Exploring, Researching, Ready..."
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
              <datalist id="gd-status-suggestions">
                <option value="Exploring" />
                <option value="Researching" />
                <option value="Supplier Evaluation" />
                <option value="Feasible" />
                <option value="Paused" />
                <option value="Ready for Launch" />
              </datalist>
            </label>

            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Research Start Date (optional)</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Target Countries (optional, comma-separated)</span>
              <input
                type="text"
                placeholder="e.g. Netherlands, UAE, USA"
                value={countriesRaw}
                onChange={(e) => setCountriesRaw(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>

            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Tags (optional, comma-separated)</span>
              <input
                type="text"
                placeholder="e.g. Agriculture, Coir, Export"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
          </div>

          <label
            className="flex items-center gap-3 p-3 rounded-xl border cursor-pointer"
            style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
          >
            <Upload className="w-4 h-4 shrink-0" style={{ color: 'var(--gd-gold-strong)' }} />
            <span className="truncate">
              {coverFile ? coverFile.name : 'Upload optional product cover photo'}
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
            />
          </label>

          {/* Optional Starter Categories — Unchecked by default! */}
          {!editingProduct && (
            <div
              className="p-3.5 rounded-xl border space-y-2"
              style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
            >
              <div>
                <div className="font-semibold">Optional starter categories (select only if wanted)</div>
                <div style={{ color: 'var(--gd-muted)' }}>
                  None are created automatically. Leave blank to start completely from scratch.
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {SUGGESTED_CATEGORIES.map((cat) => {
                  const checked = selectedStarters.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleStarter(cat)}
                      className="px-2.5 py-1 rounded-lg border cursor-pointer transition-colors"
                      style={{
                        backgroundColor: checked ? '#C89B3C' : 'var(--gd-card)',
                        borderColor: checked ? '#C89B3C' : 'var(--gd-border)',
                        color: checked ? '#0F1D36' : 'var(--gd-text)',
                        fontWeight: checked ? 600 : 400,
                      }}
                    >
                      {checked ? '✓ ' : '+ '}
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--gd-border)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="px-4 py-2 rounded-xl font-semibold cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
            >
              {saving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
