import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Globe,
  Link2,
  Paperclip,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { CustomField, CustomFieldType, EntryType, ResearchEntry } from '../../types/workspace';
import { formatBytes } from '../../utils/format';
import { createId } from '../../utils/id';
import { AssetPreview } from '../common/AssetPreview';

export const ResearchBoxEditor: React.FC<{
  open: boolean;
  productId?: string;
  categoryId?: string;
  editingEntry?: ResearchEntry | null;
  onClose: () => void;
}> = ({ open, productId, categoryId, editingEntry, onClose }) => {
  const { data, addEntry, updateEntry, addResource, uploadAsset, notify } = useWorkspace();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [entryType, setEntryType] = useState<EntryType>('note');
  const [decisionRationale, setDecisionRationale] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [linkedResourceIds, setLinkedResourceIds] = useState<string[]>([]);
  const [linkedAssetIds, setLinkedAssetIds] = useState<string[]>([]);
  const [saveSnapshot, setSaveSnapshot] = useState(false);
  const [changeSummary, setChangeSummary] = useState('');

  // Inline Samsung-Notes style Web Link attachment controls
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [newLinkName, setNewLinkName] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkContext, setNewLinkContext] = useState('');
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(editingEntry?.title || '');
    setContent(editingEntry?.content || '');
    setEntryType(editingEntry?.entryType || 'note');
    setDecisionRationale(editingEntry?.decisionRationale || '');
    setTagsRaw((editingEntry?.tags || []).join(', '));
    setCustomFields(editingEntry?.customFields || []);
    setLinkedResourceIds(editingEntry?.linkedResourceIds || []);
    setLinkedAssetIds(editingEntry?.linkedAssetIds || []);
    setSaveSnapshot(Boolean(editingEntry));
    setChangeSummary('');
    setShowLinkInput(false);
    setNewLinkName('');
    setNewLinkUrl('');
    setNewLinkContext('');
    // Only auto-expand extra fields if this entry already uses them
    setShowMoreOptions(
      Boolean(
        editingEntry &&
          (editingEntry.customFields.length > 0 ||
            editingEntry.decisionRationale ||
            editingEntry.tags.length > 0),
      ),
    );
  }, [open, editingEntry]);

  // Support Ctrl+V image paste straight inside the note editor!
  useEffect(() => {
    if (!open) return;
    const onPaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) {
            const uploaded = await uploadAsset(f, {
              title: `Note image ${new Date().toLocaleTimeString()}`,
              productId,
              categoryId,
            });
            setLinkedAssetIds((prev) => [...prev, uploaded.id]);
            notify('Pasted image attached to note.', 'success');
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [categoryId, notify, open, productId, uploadAsset]);

  if (!open) return null;

  const attachedResources = data.resources.filter((r) => linkedResourceIds.includes(r.id));
  const attachedAssets = data.assets.filter((a) => linkedAssetIds.includes(a.id));

  const availableExistingResources = data.resources.filter(
    (r) =>
      (!productId || !r.productId || r.productId === productId) &&
      !linkedResourceIds.includes(r.id),
  );
  const availableExistingAssets = data.assets.filter(
    (a) =>
      (!productId || !a.productId || a.productId === productId) &&
      !linkedAssetIds.includes(a.id),
  );

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const newIds: string[] = [];
    for (const file of Array.from(files)) {
      const uploaded = await uploadAsset(file, {
        title: file.name.replace(/\.[^.]+$/, ''),
        productId,
        categoryId,
      });
      newIds.push(uploaded.id);
    }
    setLinkedAssetIds((prev) => [...prev, ...newIds]);
    notify(`Attached ${newIds.length} file${newIds.length > 1 ? 's' : ''} to note.`, 'success');
  };

  const handleAttachInlineLink = () => {
    if (!newLinkName.trim() && !newLinkUrl.trim()) return;
    const res = addResource({
      url: newLinkUrl,
      title: newLinkName,
      takeaway: newLinkContext,
      productId,
      categoryId,
    });
    setLinkedResourceIds((prev) => [...prev, res.id]);
    setNewLinkName('');
    setNewLinkUrl('');
    setNewLinkContext('');
    setShowLinkInput(false);
    notify('Web link attached to note.', 'success');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const hasPendingLink = Boolean(newLinkName.trim() || newLinkUrl.trim());
    if (
      !title.trim() &&
      !content.trim() &&
      linkedAssetIds.length === 0 &&
      linkedResourceIds.length === 0 &&
      !hasPendingLink
    ) {
      return;
    }

    let finalResourceIds = linkedResourceIds;
    let firstPendingTitle = '';
    if (hasPendingLink) {
      const pendingRes = addResource({
        url: newLinkUrl,
        title: newLinkName,
        takeaway: newLinkContext,
        productId,
        categoryId,
      });
      finalResourceIds = [...linkedResourceIds, pendingRes.id];
      firstPendingTitle = pendingRes.title;
    }

    const derivedTitle =
      title.trim() ||
      content.trim().split(/\r?\n/)[0]?.slice(0, 60) ||
      attachedResources[0]?.title ||
      firstPendingTitle ||
      attachedAssets[0]?.title ||
      'Untitled Note';

    const cleanFields = customFields.filter((f) => f.label.trim() || f.value.trim());
    const cleanTags = tagsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (editingEntry) {
      updateEntry(
        editingEntry.id,
        {
          title: derivedTitle,
          entryType,
          content: content.trim(),
          decisionRationale: decisionRationale.trim() || undefined,
          customFields: cleanFields,
          tags: cleanTags,
          linkedResourceIds: finalResourceIds,
          linkedAssetIds,
        },
        {
          saveRevision: saveSnapshot,
          changeSummary: changeSummary.trim() || 'Updated note',
        },
      );
      notify('Note saved.', 'success');
    } else {
      addEntry({
        productId: productId || undefined,
        categoryId: categoryId || undefined,
        title: derivedTitle,
        entryType,
        content: content.trim(),
        decisionRationale: decisionRationale.trim() || undefined,
        customFields: cleanFields,
        tags: cleanTags,
        linkedResourceIds: finalResourceIds,
        linkedAssetIds,
      });
      notify('Note saved.', 'success');
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/55 backdrop-blur-[1px]">
      <form
        onSubmit={handleSubmit}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleUploadFiles(e.dataTransfer.files);
        }}
        className="w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        style={{
          backgroundColor: 'var(--gd-card)',
          borderColor: dragOver ? '#C89B3C' : 'var(--gd-border)',
        }}
      >
        {/* Minimal Samsung-Notes Style Top Bar */}
        <div
          className="px-4 sm:px-5 py-3 border-b flex items-center justify-between gap-2"
          style={{ borderColor: 'var(--gd-border)' }}
        >
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setShowLinkInput((v) => !v)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border cursor-pointer hover:opacity-85 whitespace-nowrap"
              style={{
                borderColor: showLinkInput ? '#C89B3C' : 'var(--gd-border)',
                backgroundColor: showLinkInput ? 'var(--gd-gold-soft)' : 'var(--gd-subtle)',
              }}
            >
              <Link2 className="w-3.5 h-3.5" style={{ color: 'var(--gd-gold-strong)' }} />
              <span>Add Web Link</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border cursor-pointer hover:opacity-85 whitespace-nowrap"
              style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
            >
              <Paperclip className="w-3.5 h-3.5" style={{ color: 'var(--gd-gold-strong)' }} />
              <span>+ Image / PDF / File</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.md,*/*"
              className="hidden"
              onChange={(e) => handleUploadFiles(e.target.files)}
            />
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg cursor-pointer"
            style={{ color: 'var(--gd-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Inline Add Web Link Strip (Website Name + URL + Context) */}
        {showLinkInput && (
          <div
            className="px-4 sm:px-5 py-3 border-b space-y-2 text-xs"
            style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                autoFocus
                placeholder="Website Name * (e.g. Coir Board, Alibaba, IndiaMART)"
                value={newLinkName}
                onChange={(e) => setNewLinkName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAttachInlineLink();
                  }
                }}
                className="px-3 py-1.5 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
              />
              <input
                type="text"
                placeholder="Website URL (https://... — optional)"
                value={newLinkUrl}
                onChange={(e) => setNewLinkUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAttachInlineLink();
                  }
                }}
                className="px-3 py-1.5 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <textarea
                rows={2}
                placeholder="Context — what did you see or find on this website?"
                value={newLinkContext}
                onChange={(e) => setNewLinkContext(e.target.value)}
                className="flex-1 px-3 py-1.5 rounded-xl border bg-transparent resize-none"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
              />
              <div className="flex sm:flex-col justify-end gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowLinkInput(false)}
                  className="px-3 py-1.5 rounded-xl border cursor-pointer"
                  style={{ borderColor: 'var(--gd-border)' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAttachInlineLink}
                  disabled={!newLinkName.trim() && !newLinkUrl.trim()}
                  className="px-3.5 py-1.5 rounded-xl font-semibold cursor-pointer disabled:opacity-45 whitespace-nowrap"
                  style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                >
                  Add Web Link
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Pure Spacious Note Sheet */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          <input
            type="text"
            autoFocus={!editingEntry}
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full text-base sm:text-lg font-semibold bg-transparent outline-none pb-2 border-b"
            style={{ borderColor: 'var(--gd-border)' }}
          />

          <textarea
            rows={8}
            placeholder="Write anything on your mind (English / Tamil / Tanglish)...&#10;Tip: You can also paste screenshots (Ctrl+V) or drop PDFs & files here."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full text-sm bg-transparent outline-none resize-y leading-relaxed min-h-[180px]"
          />

          {/* Directly Attached Web Links (Website Name + Context) */}
          {attachedResources.length > 0 && (
            <div className="space-y-1.5 text-xs">
              <div className="font-medium" style={{ color: 'var(--gd-muted)' }}>
                Web Links (Where You Researched This)
              </div>
              <div className="space-y-2">
                {attachedResources.map((res) => (
                  <div
                    key={res.id}
                    className="flex items-start justify-between gap-2 px-3 py-2 rounded-xl border"
                    style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {res.url ? (
                          <a
                            href={res.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 font-semibold hover:underline"
                            style={{ color: 'var(--gd-gold-strong)' }}
                          >
                            <Globe className="w-3.5 h-3.5 shrink-0" />
                            <span>{res.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1.5 font-semibold"
                            style={{ color: 'var(--gd-gold-strong)' }}
                          >
                            <Globe className="w-3.5 h-3.5 shrink-0" />
                            <span>{res.title}</span>
                          </span>
                        )}
                        {res.domain && (
                          <span className="text-[11px]" style={{ color: 'var(--gd-muted)' }}>
                            ({res.domain})
                          </span>
                        )}
                      </div>
                      {res.takeaway && (
                        <p className="text-xs leading-snug" style={{ color: 'var(--gd-muted)' }}>
                          {res.takeaway}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setLinkedResourceIds((prev) => prev.filter((id) => id !== res.id))
                      }
                      className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer shrink-0"
                      title="Remove web link from note"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Directly Attached Images, PDFs & Files Inside the Note */}
          {attachedAssets.length > 0 && (
            <div className="space-y-2 text-xs">
              <div className="font-medium" style={{ color: 'var(--gd-muted)' }}>
                Attached Images &amp; Files
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {attachedAssets.map((ast) => (
                  <div
                    key={ast.id}
                    className="rounded-xl border overflow-hidden flex items-center justify-between gap-2 p-2"
                    style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {ast.kind === 'image' ? (
                        <div className="w-14 h-12 rounded-lg overflow-hidden shrink-0 border" style={{ borderColor: 'var(--gd-border)' }}>
                          <AssetPreview asset={ast} className="w-full h-full object-cover" />
                        </div>
                      ) : (
                        <div
                          className="w-12 h-12 rounded-lg flex items-center justify-center shrink-0"
                          style={{ backgroundColor: 'var(--gd-card)', color: 'var(--gd-gold-strong)' }}
                        >
                          <FileText className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-medium truncate">{ast.title}</div>
                        <div className="text-[11px] truncate" style={{ color: 'var(--gd-muted)' }}>
                          {ast.filename} · {formatBytes(ast.sizeBytes)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setLinkedAssetIds((prev) => prev.filter((id) => id !== ast.id))
                      }
                      className="p-1 opacity-60 hover:text-red-500 cursor-pointer shrink-0"
                      title="Detach file"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Optional Extra Fields (Tucked cleanly away unless clicked) */}
          <div className="pt-2 border-t text-xs" style={{ borderColor: 'var(--gd-border)' }}>
            <button
              type="button"
              onClick={() => setShowMoreOptions((v) => !v)}
              className="flex items-center gap-1.5 font-medium cursor-pointer"
              style={{ color: 'var(--gd-muted)' }}
            >
              {showMoreOptions ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
              <span>Optional: Custom Fields, Decision Reason, Type &amp; Existing Files</span>
            </button>

            {showMoreOptions && (
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="space-y-1 block">
                    <span style={{ color: 'var(--gd-muted)' }}>Type</span>
                    <select
                      value={entryType}
                      onChange={(e) => setEntryType(e.target.value as EntryType)}
                      className="w-full px-3 py-1.5 rounded-xl border bg-transparent"
                      style={{ borderColor: 'var(--gd-border)' }}
                    >
                      <option value="note">Note</option>
                      <option value="box">Research Box</option>
                      <option value="finding">Finding</option>
                      <option value="decision">Decision</option>
                      <option value="question">Question</option>
                    </select>
                  </label>
                  <label className="space-y-1 block">
                    <span style={{ color: 'var(--gd-muted)' }}>Tags</span>
                    <input
                      type="text"
                      placeholder="e.g. Pollachi, Price"
                      value={tagsRaw}
                      onChange={(e) => setTagsRaw(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border bg-transparent"
                      style={{ borderColor: 'var(--gd-border)' }}
                    />
                  </label>
                </div>

                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-gold-strong)' }}>Decision / Takeaway Reason</span>
                  <input
                    type="text"
                    placeholder="Why I noted or decided this..."
                    value={decisionRationale}
                    onChange={(e) => setDecisionRationale(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>

                <div
                  className="rounded-xl p-3 border space-y-2"
                  style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Custom Fields</span>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomFields((prev) => [
                          ...prev,
                          { id: createId('cf'), label: '', value: '', type: 'text' },
                        ])
                      }
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium cursor-pointer"
                      style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Field</span>
                    </button>
                  </div>

                  {customFields.map((field) => (
                    <div key={field.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        placeholder="Field (e.g. EC Level)"
                        value={field.label}
                        onChange={(e) =>
                          setCustomFields((prev) =>
                            prev.map((f) => (f.id === field.id ? { ...f, label: e.target.value } : f)),
                          )
                        }
                        className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border bg-transparent"
                        style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
                      />
                      <input
                        type="text"
                        placeholder="Value"
                        value={field.value}
                        onChange={(e) =>
                          setCustomFields((prev) =>
                            prev.map((f) => (f.id === field.id ? { ...f, value: e.target.value } : f)),
                          )
                        }
                        className="sm:col-span-5 px-2.5 py-1.5 rounded-lg border bg-transparent"
                        style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
                      />
                      <select
                        value={field.type}
                        onChange={(e) =>
                          setCustomFields((prev) =>
                            prev.map((f) =>
                              f.id === field.id ? { ...f, type: e.target.value as CustomFieldType } : f,
                            ),
                          )
                        }
                        className="sm:col-span-2 px-2 py-1.5 rounded-lg border"
                        style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
                      >
                        <option value="text">Text</option>
                        <option value="number">Number</option>
                        <option value="currency">Currency</option>
                        <option value="url">URL</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setCustomFields((prev) => prev.filter((f) => f.id !== field.id))}
                        className="sm:col-span-1 p-1 hover:text-red-500 cursor-pointer justify-self-end"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {(availableExistingResources.length > 0 || availableExistingAssets.length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {availableExistingResources.length > 0 && (
                      <div className="rounded-xl p-2.5 border space-y-1" style={{ borderColor: 'var(--gd-border)' }}>
                        <div className="font-semibold">Link Existing Saved Links</div>
                        <div className="max-h-24 overflow-y-auto space-y-1">
                          {availableExistingResources.map((r) => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => setLinkedResourceIds((prev) => [...prev, r.id])}
                              className="block w-full text-left truncate hover:underline cursor-pointer"
                            >
                              + {r.title}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {availableExistingAssets.length > 0 && (
                      <div className="rounded-xl p-2.5 border space-y-1" style={{ borderColor: 'var(--gd-border)' }}>
                        <div className="font-semibold">Link Existing Files</div>
                        <div className="max-h-24 overflow-y-auto space-y-1">
                          {availableExistingAssets.map((a) => (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => setLinkedAssetIds((prev) => [...prev, a.id])}
                              className="block w-full text-left truncate hover:underline cursor-pointer"
                            >
                              + {a.title}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {editingEntry && (
                  <div
                    className="rounded-xl p-2.5 border space-y-1.5"
                    style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
                  >
                    <label className="flex items-center gap-2 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={saveSnapshot}
                        onChange={(e) => setSaveSnapshot(e.target.checked)}
                      />
                      <span>Save revision snapshot (for Old vs New compare)</span>
                    </label>
                    {saveSnapshot && (
                      <input
                        type="text"
                        placeholder="What changed?"
                        value={changeSummary}
                        onChange={(e) => setChangeSummary(e.target.value)}
                        className="w-full px-2.5 py-1 rounded-lg border bg-transparent"
                        style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
                      />
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          className="px-4 sm:px-5 py-3 border-t flex items-center justify-end gap-2 text-xs"
          style={{ borderColor: 'var(--gd-border)' }}
        >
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
            className="px-5 py-2 rounded-xl font-semibold cursor-pointer"
            style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
          >
            Save Note
          </button>
        </div>
      </form>
    </div>
  );
};
