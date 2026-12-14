import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckSquare, FileText, Image as ImageIcon, Link2, StickyNote, Upload, X } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { EntryType } from '../../types/workspace';

export type QuickCaptureTab = 'note' | 'link' | 'image' | 'doc' | 'task';

function validateOptionalWebUrl(raw: string): { valid: boolean; normalized: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, normalized: '' };
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return { valid: false, normalized: '' };
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname) {
      return { valid: false, normalized: '' };
    }
    return { valid: true, normalized: candidate };
  } catch {
    return { valid: false, normalized: '' };
  }
}

export const QuickCaptureModal: React.FC<{
  open: boolean;
  initialTab?: QuickCaptureTab;
  defaultProductId?: string;
  defaultCategoryId?: string;
  onClose: () => void;
}> = ({ open, initialTab = 'note', defaultProductId, defaultCategoryId, onClose }) => {
  const { data, route, addEntry, addResource, uploadAsset, addTask, notify } = useWorkspace();

  const [tab, setTab] = useState<QuickCaptureTab>(initialTab);
  const [productId, setProductId] = useState<string>(defaultProductId || '');
  const [categoryId, setCategoryId] = useState<string>(defaultCategoryId || '');

  // Note fields
  const [noteTitle, setNoteTitle] = useState('');
  const [noteType, setNoteType] = useState<EntryType>('note');
  const [noteContent, setNoteContent] = useState('');
  const [rationale, setRationale] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');

  // Link fields
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkTakeaway, setLinkTakeaway] = useState('');
  const [urlError, setUrlError] = useState('');

  // File fields
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileTitle, setFileTitle] = useState('');
  const [fileCaption, setFileCaption] = useState('');

  // Task fields
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [saving, setSaving] = useState(false);

  const prevOpenRef = useRef(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetForms = useCallback(() => {
    setNoteTitle('');
    setNoteType('note');
    setNoteContent('');
    setRationale('');
    setTagsRaw('');
    setLinkUrl('');
    setLinkTitle('');
    setLinkTakeaway('');
    setUrlError('');
    setSelectedFile(null);
    setFileTitle('');
    setFileCaption('');
    setTaskTitle('');
    setTaskDesc('');
    setSaving(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const handleClose = useCallback(() => {
    resetForms();
    onClose();
  }, [onClose, resetForms]);

  // Initialize tab/product/category ONLY when open transitions false -> true
  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = open;
    if (open && !wasOpen) {
      setTab(initialTab);
      const activeRouteProdId =
        route.section === 'product-workspace' &&
        route.productId &&
        data.products.some((p) => p.id === route.productId)
          ? route.productId
          : undefined;
      const resolvedProdId =
        defaultProductId ||
        activeRouteProdId ||
        data.products.find((p) => !p.archived)?.id ||
        '';
      setProductId(resolvedProdId);

      const rawCatId =
        defaultCategoryId ??
        (!defaultProductId && route.section === 'product-workspace' ? route.categoryId : undefined);
      const validCatId =
        rawCatId &&
        data.categories.some((c) => c.id === rawCatId && c.productId === resolvedProdId)
          ? rawCatId
          : '';
      setCategoryId(validCatId);
    } else if (!open && wasOpen) {
      resetForms();
    }
  }, [
    open,
    initialTab,
    defaultProductId,
    defaultCategoryId,
    route.section,
    route.productId,
    route.categoryId,
    data.products,
    data.categories,
    resetForms,
  ]);

  // Escape key closes modal cleanly
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const dialogs = document.querySelectorAll('[role="dialog"]');
        if (
          dialogs.length > 0 &&
          dialogRef.current &&
          dialogs[dialogs.length - 1] !== dialogRef.current
        ) {
          return;
        }
        e.preventDefault();
        handleClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleClose, open]);

  // Support Ctrl+V image paste inside modal without colliding with underlying views/modals
  useEffect(() => {
    if (!open) return;
    const onPaste = (e: ClipboardEvent) => {
      const dialogs = document.querySelectorAll('[role="dialog"]');
      if (
        dialogs.length > 0 &&
        dialogRef.current &&
        dialogs[dialogs.length - 1] !== dialogRef.current
      ) {
        return;
      }
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) {
            e.preventDefault();
            setSelectedFile(f);
            setTab('image');
            setFileTitle((prev) => prev || `Pasted screenshot ${new Date().toLocaleTimeString()}`);
            notify('Image pasted from clipboard!', 'info');
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [notify, open]);

  if (!open) return null;

  const productCategories = data.categories.filter((c) => c.productId === productId);
  const parseTags = () =>
    tagsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const canSubmit =
    tab === 'note'
      ? Boolean(noteTitle.trim() || noteContent.trim())
      : tab === 'link'
        ? Boolean(linkTitle.trim() || linkUrl.trim())
        : tab === 'image' || tab === 'doc'
          ? Boolean(selectedFile)
          : Boolean(taskTitle.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    let validatedLinkUrl = '';
    if (tab === 'link') {
      const { valid, normalized } = validateOptionalWebUrl(linkUrl);
      if (!valid) {
        setUrlError('Please enter a valid http:// or https:// website URL, or leave it blank.');
        notify('Please enter a valid http:// or https:// website URL.', 'error');
        return;
      }
      validatedLinkUrl = normalized;
    }

    setSaving(true);
    try {
      if (tab === 'note') {
        addEntry({
          productId: productId || undefined,
          categoryId: categoryId || undefined,
          title: noteTitle.trim() || noteContent.trim().slice(0, 50),
          entryType: noteType,
          content: noteContent.trim(),
          decisionRationale: rationale.trim() || undefined,
          customFields: [],
          tags: parseTags(),
          linkedResourceIds: [],
          linkedAssetIds: [],
        });
        notify('Research note saved.', 'success');
      } else if (tab === 'link') {
        addResource({
          url: validatedLinkUrl,
          title: linkTitle.trim(),
          takeaway: linkTakeaway.trim(),
          productId: productId || undefined,
          categoryId: categoryId || undefined,
          tags: parseTags(),
        });
        notify('Website link saved.', 'success');
      } else if (tab === 'image' || tab === 'doc') {
        if (!selectedFile) return;
        await uploadAsset(selectedFile, {
          title: fileTitle.trim(),
          caption: fileCaption.trim(),
          productId: productId || undefined,
          categoryId: categoryId || undefined,
          tags: parseTags(),
        });
        notify(tab === 'image' ? 'Image uploaded.' : 'Document saved.', 'success');
      } else if (tab === 'task') {
        addTask({
          title: taskTitle.trim(),
          description: taskDesc.trim(),
          status: 'todo',
          productId: productId || undefined,
          categoryId: categoryId || undefined,
        });
        notify('Task added.', 'success');
      }
      resetForms();
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Could not save quick capture. Please try again.';
      notify(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const tabs: Array<{ id: QuickCaptureTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'note', label: 'Note', icon: StickyNote },
    { id: 'link', label: 'Link', icon: Link2 },
    { id: 'image', label: 'Image', icon: ImageIcon },
    { id: 'doc', label: 'Document', icon: FileText },
    { id: 'task', label: 'Task', icon: CheckSquare },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[1px]"
      onClick={handleClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-capture-title"
        className="w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-3 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--gd-border)' }}
        >
          <h3 id="quick-capture-title" className="text-sm sm:text-base font-semibold">
            Quick Capture
          </h3>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close Quick Capture"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-lg cursor-pointer hover:opacity-80"
            style={{ color: 'var(--gd-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Capture Type Tabs */}
        <div
          className="px-4 py-2 border-b flex items-center gap-1.5 overflow-x-auto"
          style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
        >
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--gd-card)' : 'transparent',
                  color: active ? 'var(--gd-gold-strong)' : 'var(--gd-muted)',
                  border: active ? '1px solid var(--gd-border)' : '1px solid transparent',
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 overflow-y-auto text-xs">
          {/* Optional Product & Category placement */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Product (optional)</span>
              <select
                value={productId}
                onChange={(e) => {
                  setProductId(e.target.value);
                  setCategoryId('');
                }}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              >
                <option value="">General / Unassigned</option>
                {data.products
                  .filter((p) => !p.archived || p.id === productId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </label>

            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Category (optional)</span>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                disabled={!productId || productCategories.length === 0}
                className="w-full px-3 py-2 rounded-xl border bg-transparent disabled:opacity-50"
                style={{ borderColor: 'var(--gd-border)' }}
              >
                <option value="">
                  {productCategories.length === 0 ? 'No categories yet' : 'No specific category'}
                </option>
                {productCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {tab === 'note' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="sm:col-span-2 space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Title</span>
                  <input
                    type="text"
                    placeholder="What is this research about?"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>
                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-muted)' }}>Type (optional)</span>
                  <select
                    value={noteType}
                    onChange={(e) => setNoteType(e.target.value as EntryType)}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    <option value="note">Note</option>
                    <option value="box">Research Box</option>
                    <option value="finding">Finding</option>
                    <option value="decision">Decision</option>
                    <option value="question">Question</option>
                  </select>
                </label>
              </div>
              <label className="space-y-1 block">
                <span style={{ color: 'var(--gd-muted)' }}>Research Notes *</span>
                <textarea
                  required={!noteTitle.trim()}
                  rows={4}
                  placeholder="Write your notes in English, Tamil, or Tanglish..."
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  className="gd-auto-grow w-full px-3 py-2 rounded-xl border bg-transparent max-h-[45dvh]"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>
              {noteType === 'decision' && (
                <label className="space-y-1 block">
                  <span style={{ color: 'var(--gd-gold-strong)' }}>Why did I make this decision?</span>
                  <input
                    type="text"
                    placeholder="Record reason so you remember months later..."
                    value={rationale}
                    onChange={(e) => setRationale(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border bg-transparent"
                    style={{ borderColor: 'var(--gd-border)' }}
                  />
                </label>
              )}
            </>
          )}

          {tab === 'link' && (
            <>
              <label className="space-y-1 block">
                <span style={{ color: 'var(--gd-muted)' }}>Website Name * (if no URL)</span>
                <input
                  type="text"
                  placeholder="e.g. Coir Board of India, Alibaba"
                  value={linkTitle}
                  onChange={(e) => setLinkTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>
              <label className="space-y-1 block">
                <span style={{ color: 'var(--gd-muted)' }}>Website URL (optional)</span>
                <input
                  type="text"
                  placeholder="https://coirboard.gov.in or example.com (optional)"
                  value={linkUrl}
                  onChange={(e) => {
                    setLinkUrl(e.target.value);
                    if (urlError) setUrlError('');
                  }}
                  className="w-full px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: urlError ? '#B91C1C' : 'var(--gd-border)' }}
                />
                {urlError && (
                  <span className="text-[11px] block" style={{ color: 'var(--gd-danger)' }}>
                    {urlError}
                  </span>
                )}
              </label>
              <label className="space-y-1 block">
                <span style={{ color: 'var(--gd-muted)' }}>Context (optional)</span>
                <textarea
                  rows={3}
                  placeholder="Context — what did you research or see on this website?"
                  value={linkTakeaway}
                  onChange={(e) => setLinkTakeaway(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>
            </>
          )}

          {(tab === 'image' || tab === 'doc') && (
            <>
              <label
                className="flex flex-col items-center justify-center gap-2 p-6 rounded-xl border-2 border-dashed cursor-pointer text-center"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
              >
                <Upload className="w-6 h-6" style={{ color: 'var(--gd-gold-strong)' }} />
                <span className="font-medium">
                  {selectedFile
                    ? selectedFile.name
                    : tab === 'image'
                      ? 'Tap to choose an image (or press Ctrl+V to paste screenshot)'
                      : 'Tap to choose PDF, Excel, CSV, Word, or Text document'}
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={tab === 'image' ? 'image/*' : '.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.md,image/*'}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setSelectedFile(f);
                      setFileTitle((prev) => prev || f.name.replace(/\.[^.]+$/, ''));
                    }
                    e.target.value = '';
                  }}
                />
              </label>
              <label className="space-y-1 block">
                <span style={{ color: 'var(--gd-muted)' }}>Title (optional)</span>
                <input
                  type="text"
                  placeholder="Label for this file"
                  value={fileTitle}
                  onChange={(e) => setFileTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>
              <label className="space-y-1 block">
                <span style={{ color: 'var(--gd-muted)' }}>Notes / Caption (optional)</span>
                <input
                  type="text"
                  placeholder="e.g. Pollachi sample moisture reading"
                  value={fileCaption}
                  onChange={(e) => setFileCaption(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>
            </>
          )}

          {tab === 'task' && (
            <>
              <label className="space-y-1 block">
                <span style={{ color: 'var(--gd-muted)' }}>Task / Action *</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Call Pollachi mill for low-EC lab report"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>
              <label className="space-y-1 block">
                <span style={{ color: 'var(--gd-muted)' }}>Notes (optional)</span>
                <textarea
                  rows={3}
                  placeholder="Extra details..."
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>
            </>
          )}

          {tab !== 'task' && (
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Tags (optional, comma-separated)</span>
              <input
                type="text"
                placeholder="e.g. EU, Price, Sample"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 min-h-[44px] rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--gd-border)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !canSubmit}
              className="px-4 py-2 min-h-[44px] rounded-xl font-semibold cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
