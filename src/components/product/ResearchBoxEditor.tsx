import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { CustomField, CustomFieldType, EntryType, ResearchEntry } from '../../types/workspace';
import { createId } from '../../utils/id';

export const ResearchBoxEditor: React.FC<{
  open: boolean;
  productId?: string;
  categoryId?: string;
  editingEntry?: ResearchEntry | null;
  onClose: () => void;
}> = ({ open, productId, categoryId, editingEntry, onClose }) => {
  const { data, addEntry, updateEntry, notify } = useWorkspace();

  const [title, setTitle] = useState(editingEntry?.title || '');
  const [entryType, setEntryType] = useState<EntryType>(editingEntry?.entryType || 'box');
  const [content, setContent] = useState(editingEntry?.content || '');
  const [decisionRationale, setDecisionRationale] = useState(editingEntry?.decisionRationale || '');
  const [tagsRaw, setTagsRaw] = useState((editingEntry?.tags || []).join(', '));
  const [customFields, setCustomFields] = useState<CustomField[]>(editingEntry?.customFields || []);
  const [linkedResourceIds, setLinkedResourceIds] = useState<string[]>(
    editingEntry?.linkedResourceIds || [],
  );
  const [linkedAssetIds, setLinkedAssetIds] = useState<string[]>(
    editingEntry?.linkedAssetIds || [],
  );
  const [saveSnapshot, setSaveSnapshot] = useState(Boolean(editingEntry));
  const [changeSummary, setChangeSummary] = useState('');

  // Reset when modal opens with a different entry
  React.useEffect(() => {
    if (!open) return;
    setTitle(editingEntry?.title || '');
    setEntryType(editingEntry?.entryType || 'box');
    setContent(editingEntry?.content || '');
    setDecisionRationale(editingEntry?.decisionRationale || '');
    setTagsRaw((editingEntry?.tags || []).join(', '));
    setCustomFields(editingEntry?.customFields || []);
    setLinkedResourceIds(editingEntry?.linkedResourceIds || []);
    setLinkedAssetIds(editingEntry?.linkedAssetIds || []);
    setSaveSnapshot(Boolean(editingEntry));
    setChangeSummary('');
  }, [open, editingEntry]);

  if (!open) return null;

  const availableResources = data.resources.filter((r) => !productId || !r.productId || r.productId === productId);
  const availableAssets = data.assets.filter((a) => !productId || !a.productId || a.productId === productId);

  const addCustomFieldRow = () => {
    setCustomFields((prev) => [
      ...prev,
      { id: createId('cf'), label: '', value: '', type: 'text' },
    ]);
  };

  const updateFieldRow = (id: string, patch: Partial<CustomField>) => {
    setCustomFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  const removeFieldRow = (id: string) => {
    setCustomFields((prev) => prev.filter((f) => f.id !== id));
  };

  const toggleId = (list: string[], setList: React.Dispatch<React.SetStateAction<string[]>>, id: string) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim()) return;

    const cleanFields = customFields.filter((f) => f.label.trim() || f.value.trim());
    const cleanTags = tagsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (editingEntry) {
      updateEntry(
        editingEntry.id,
        {
          title: title.trim() || 'Untitled Research',
          entryType,
          content: content.trim(),
          decisionRationale: decisionRationale.trim() || undefined,
          customFields: cleanFields,
          tags: cleanTags,
          linkedResourceIds,
          linkedAssetIds,
        },
        {
          saveRevision: saveSnapshot,
          changeSummary: changeSummary.trim() || 'Updated research entry',
        },
      );
      notify(saveSnapshot ? 'Saved changes + revision snapshot.' : 'Saved changes.', 'success');
    } else {
      addEntry({
        productId: productId || undefined,
        categoryId: categoryId || undefined,
        title: title.trim() || 'Untitled Research',
        entryType,
        content: content.trim(),
        decisionRationale: decisionRationale.trim() || undefined,
        customFields: cleanFields,
        tags: cleanTags,
        linkedResourceIds,
        linkedAssetIds,
      });
      notify('Research entry added.', 'success');
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[1px]">
      <div
        className="w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--gd-border)' }}
        >
          <h3 className="text-sm sm:text-base font-semibold">
            {editingEntry ? 'Edit Research Box / Note' : 'New Research Box / Note'}
          </h3>
          <button type="button" onClick={onClose} className="p-1 rounded-lg cursor-pointer" style={{ color: 'var(--gd-muted)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="sm:col-span-2 space-y-1 block">
              <span className="font-medium">Title *</span>
              <input
                type="text"
                required
                placeholder="e.g. 5kg Block Spec, Mill Quote, EU Buyer Rules"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border bg-transparent text-sm"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>

            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Entry Type</span>
              <select
                value={entryType}
                onChange={(e) => setEntryType(e.target.value as EntryType)}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              >
                <option value="box">Research Box</option>
                <option value="note">Note</option>
                <option value="finding">Finding</option>
                <option value="decision">Decision</option>
                <option value="question">Open Question</option>
              </select>
            </label>
          </div>

          <label className="space-y-1 block">
            <span style={{ color: 'var(--gd-muted)' }}>Notes &amp; Analysis</span>
            <textarea
              rows={5}
              placeholder="Write everything you learned here (English / Tamil / Tanglish)..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border bg-transparent leading-relaxed"
              style={{ borderColor: 'var(--gd-border)' }}
            />
          </label>

          {/* Optional Decision Rationale */}
          <label className="space-y-1 block">
            <span style={{ color: 'var(--gd-gold-strong)' }}>
              Why I made this decision / Key takeaway (optional)
            </span>
            <input
              type="text"
              placeholder="Helps you remember why you chose this months later..."
              value={decisionRationale}
              onChange={(e) => setDecisionRationale(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
          </label>

          {/* Completely User-Defined Custom Fields */}
          <div
            className="rounded-xl p-3.5 border space-y-2.5"
            style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="font-semibold">Custom Fields (100% your own structure)</div>
                <div style={{ color: 'var(--gd-muted)' }}>
                  Add any attribute you need — e.g. EC Level, Moisture, Price, HS Code, MOQ.
                </div>
              </div>
              <button
                type="button"
                onClick={addCustomFieldRow}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-medium cursor-pointer shrink-0"
                style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Field</span>
              </button>
            </div>

            {customFields.map((field) => (
              <div key={field.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  placeholder="Field name (e.g. EC Level)"
                  value={field.label}
                  onChange={(e) => updateFieldRow(field.id, { label: e.target.value })}
                  className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
                />
                <input
                  type="text"
                  placeholder="Value (e.g. < 0.5 mS/cm)"
                  value={field.value}
                  onChange={(e) => updateFieldRow(field.id, { value: e.target.value })}
                  className="sm:col-span-5 px-2.5 py-1.5 rounded-lg border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
                />
                <select
                  value={field.type}
                  onChange={(e) => updateFieldRow(field.id, { type: e.target.value as CustomFieldType })}
                  className="sm:col-span-2 px-2 py-1.5 rounded-lg border"
                  style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
                >
                  <option value="text">Text</option>
                  <option value="number">Number</option>
                  <option value="currency">Currency</option>
                  <option value="url">URL</option>
                  <option value="rating">Rating</option>
                  <option value="tag">Tag</option>
                </select>
                <button
                  type="button"
                  onClick={() => removeFieldRow(field.id)}
                  className="sm:col-span-1 p-1.5 rounded-lg hover:text-red-500 cursor-pointer justify-self-end"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Attach Saved Links & Images/Docs */}
          {(availableResources.length > 0 || availableAssets.length > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {availableResources.length > 0 && (
                <div className="rounded-xl p-3 border space-y-2" style={{ borderColor: 'var(--gd-border)' }}>
                  <div className="font-semibold">Attach Saved Links</div>
                  <div className="max-h-28 overflow-y-auto space-y-1">
                    {availableResources.map((res) => (
                      <label key={res.id} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={linkedResourceIds.includes(res.id)}
                          onChange={() => toggleId(linkedResourceIds, setLinkedResourceIds, res.id)}
                        />
                        <span className="truncate">{res.title}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {availableAssets.length > 0 && (
                <div className="rounded-xl p-3 border space-y-2" style={{ borderColor: 'var(--gd-border)' }}>
                  <div className="font-semibold">Attach Images &amp; Documents</div>
                  <div className="max-h-28 overflow-y-auto space-y-1">
                    {availableAssets.map((ast) => (
                      <label key={ast.id} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={linkedAssetIds.includes(ast.id)}
                          onChange={() => toggleId(linkedAssetIds, setLinkedAssetIds, ast.id)}
                        />
                        <span className="truncate">{ast.title}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <label className="space-y-1 block">
            <span style={{ color: 'var(--gd-muted)' }}>Tags (optional, comma-separated)</span>
            <input
              type="text"
              placeholder="e.g. EU, Price, Quality"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
          </label>

          {/* Revision Snapshot Option on Edit */}
          {editingEntry && (
            <div
              className="rounded-xl p-3 border space-y-2"
              style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
            >
              <label className="flex items-center gap-2 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveSnapshot}
                  onChange={(e) => setSaveSnapshot(e.target.checked)}
                />
                <span>Save a revision snapshot (enables Old vs New comparison)</span>
              </label>
              {saveSnapshot && (
                <input
                  type="text"
                  placeholder="Optional note: What changed in your understanding?"
                  value={changeSummary}
                  onChange={(e) => setChangeSummary(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
                />
              )}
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
              className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
              style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
            >
              {editingEntry ? 'Save Changes' : 'Save Research Box'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
