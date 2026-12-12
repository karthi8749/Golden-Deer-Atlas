import React, { useEffect, useState } from 'react';
import { CheckSquare, FileText, Image as ImageIcon, Link2, StickyNote, Upload, X } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { EntryType } from '../../types/workspace';

export type QuickCaptureTab = 'note' | 'link' | 'image' | 'doc' | 'task';

export const QuickCaptureModal: React.FC<{
  open: boolean;
  initialTab?: QuickCaptureTab;
  defaultProductId?: string;
  defaultCategoryId?: string;
  onClose: () => void;
}> = ({ open, initialTab = 'note', defaultProductId, defaultCategoryId, onClose }) => {
  const { data, addEntry, addResource, uploadAsset, addTask, notify } = useWorkspace();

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

  // File fields
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileTitle, setFileTitle] = useState('');
  const [fileCaption, setFileCaption] = useState('');

  // Task fields
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setProductId(defaultProductId || data.products.find((p) => !p.archived)?.id || '');
      setCategoryId(defaultCategoryId || '');
    }
  }, [open, initialTab, defaultProductId, defaultCategoryId, data.products]);

  // Support Ctrl+V image paste inside modal when on image tab!
  useEffect(() => {
    if (!open) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) {
            setSelectedFile(f);
            setTab('image');
            if (!fileTitle) setFileTitle(`Pasted screenshot ${new Date().toLocaleTimeString()}`);
            notify('Image pasted from clipboard!', 'info');
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [open, fileTitle, notify]);

  if (!open) return null;

  const productCategories = data.categories.filter((c) => c.productId === productId);
  const parseTags = () =>
    tagsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const resetForms = () => {
    setNoteTitle('');
    setNoteContent('');
    setRationale('');
    setTagsRaw('');
    setLinkUrl('');
    setLinkTitle('');
    setLinkTakeaway('');
    setSelectedFile(null);
    setFileTitle('');
    setFileCaption('');
    setTaskTitle('');
    setTaskDesc('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (tab === 'note') {
        if (!noteTitle.trim() && !noteContent.trim()) return;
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
        if (!linkUrl.trim()) return;
        addResource({
          url: linkUrl,
          title: linkTitle,
          takeaway: linkTakeaway,
          productId: productId || undefined,
          categoryId: categoryId || undefined,
          tags: parseTags(),
        });
        notify('Website link saved.', 'success');
      } else if (tab === 'image' || tab === 'doc') {
        if (!selectedFile) return;
        await uploadAsset(selectedFile, {
          title: fileTitle,
          caption: fileCaption,
          productId: productId || undefined,
          categoryId: categoryId || undefined,
          tags: parseTags(),
        });
        notify(tab === 'image' ? 'Image uploaded.' : 'Document saved.', 'success');
      } else if (tab === 'task') {
        if (!taskTitle.trim()) return;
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[1px]">
      <div
        className="w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--gd-border)' }}
        >
          <h3 className="text-sm sm:text-base font-semibold">Quick Capture</h3>
          <button type="button" onClick={onClose} className="p-1 rounded-lg cursor-pointer" style={{ color: 'var(--gd-muted)' }}>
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
                  .filter((p) => !p.archived)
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
                  className="w-full px-3 py-2 rounded-xl border bg-transparent resize-y"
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
                <span style={{ color: 'var(--gd-muted)' }}>Website URL *</span>
                <input
                  type="text"
                  required
                  placeholder="https://coirboard.gov.in or example.com"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>
              <label className="space-y-1 block">
                <span style={{ color: 'var(--gd-muted)' }}>Link Title (optional)</span>
                <input
                  type="text"
                  placeholder="Auto-fills from domain if left blank"
                  value={linkTitle}
                  onChange={(e) => setLinkTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>
              <label className="space-y-1 block">
                <span style={{ color: 'var(--gd-muted)' }}>Why I saved this / Key takeaway (optional)</span>
                <textarea
                  rows={3}
                  placeholder="Remember what you learned from this page..."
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
                  type="file"
                  accept={tab === 'image' ? 'image/*' : '.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.md,image/*'}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setSelectedFile(f);
                      if (!fileTitle) setFileTitle(f.name.replace(/\.[^.]+$/, ''));
                    }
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
              onClick={onClose}
              className="px-4 py-2 rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--gd-border)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || ((tab === 'image' || tab === 'doc') && !selectedFile)}
              className="px-4 py-2 rounded-xl font-semibold cursor-pointer disabled:opacity-50"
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
