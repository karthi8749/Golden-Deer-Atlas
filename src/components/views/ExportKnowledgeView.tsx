import React, { useEffect, useMemo, useState } from 'react';
import { Anchor, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { ExportKnowledgeItem } from '../../types/workspace';
import { formatRelativeTime } from '../../utils/format';
import { ConfirmModal } from '../common/ConfirmModal';
import { FormattedNoteContent, toggleChecklistLine } from '../common/FormattedNoteContent';
import { RichTextNoteEditor } from '../common/RichTextNoteEditor';

const OPTIONAL_EXPORT_TOPICS = [
  'Licenses & Registrations (IEC / RCMC)',
  'HS Codes & Tariffs',
  'Incoterms & Pricing (FOB / CIF)',
  'Shipping & Customs Documentation',
  'Quality & Lab Testing',
  'Payment Terms & Risk (LC / TT)',
];

export const ExportKnowledgeView: React.FC = () => {
  const { data, addKnowledgeItem, updateKnowledgeItem, deleteKnowledgeItem, notify } =
    useWorkspace();
  const [search, setSearch] = useState('');
  const [topicFilter, setTopicFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExportKnowledgeItem | null>(null);
  const [deleting, setDeleting] = useState<ExportKnowledgeItem | null>(null);

  const [topic, setTopic] = useState('');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen]);

  const topics = useMemo(
    () => Array.from(new Set(data.exportKnowledge.map((k) => k.topic).filter(Boolean))),
    [data.exportKnowledge],
  );

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.exportKnowledge.filter((k) => {
      if (topicFilter !== 'all' && k.topic !== topicFilter) return false;
      if (!q) return true;
      return (
        k.title.toLowerCase().includes(q) ||
        k.topic.toLowerCase().includes(q) ||
        k.summary.toLowerCase().includes(q) ||
        k.content.toLowerCase().includes(q) ||
        k.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [data.exportKnowledge, search, topicFilter]);

  const openEditor = (item?: ExportKnowledgeItem, presetTopic?: string) => {
    if (item) {
      setEditing(item);
      setTopic(item.topic);
      setTitle(item.title);
      setSummary(item.summary);
      setContent(item.content);
      setTagsRaw(item.tags.join(', '));
    } else {
      setEditing(null);
      setTopic(presetTopic || '');
      setTitle('');
      setSummary('');
      setContent('');
      setTagsRaw('');
    }
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const payload = {
      topic: topic.trim() || 'General Export',
      title: title.trim(),
      summary: summary.trim(),
      content: content.trim(),
      productIds: editing?.productIds || [],
      tags: tagsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      customFields: editing?.customFields || [],
      linkedResourceIds: editing?.linkedResourceIds || [],
      linkedAssetIds: editing?.linkedAssetIds || [],
    };
    if (editing) {
      updateKnowledgeItem(editing.id, payload);
      notify('Export knowledge updated.', 'success');
    } else {
      addKnowledgeItem(payload);
      notify('Saved export reference.', 'success');
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base sm:text-lg font-semibold">Export Knowledge</h2>
        <button
          type="button"
          data-tour="ek-add"
          onClick={() => openEditor()}
          className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Note</span>
        </button>
      </div>

      {/* Optional Topic Ideas (Never auto-created!) */}
      <div
        className="gd-pill-row rounded-xl p-3 border items-center text-xs"
        style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
      >
        <span style={{ color: 'var(--gd-muted)' }}>Optional topic ideas (click to draft):</span>
        {OPTIONAL_EXPORT_TOPICS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => openEditor(undefined, t)}
            className="px-3 py-1.5 min-h-[44px] inline-flex items-center rounded-full border cursor-pointer hover:opacity-80"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
          >
            + {t}
          </button>
        ))}
      </div>

      <div data-tour="ek-search" className="flex flex-wrap gap-2 text-xs">
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl border flex-1 min-w-[200px]"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <Search className="w-3.5 h-3.5" style={{ color: 'var(--gd-muted)' }} />
          <input
            type="text"
            aria-label="Search export rules, codes, procedures"
            placeholder="Search export rules, codes, procedures..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent outline-none flex-1"
          />
        </div>

        {topics.length > 0 && (
          <select
            aria-label="Filter export knowledge by topic"
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
          >
            <option value="all">All Topics</option>
            {topics.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        )}
      </div>

      {modalOpen && !editing && (
        <div
          className="rounded-2xl p-4 sm:p-5 border shadow-lg space-y-3"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'rgba(200,155,60,0.45)' }}
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--gd-border)' }}>
            <h3 className="text-sm font-semibold">Add Export Knowledge</h3>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              aria-label="Close export knowledge editor"
              className="p-1.5 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleSave} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 block">
                <span style={{ color: 'var(--gd-muted)' }}>Topic</span>
                <input
                  type="text"
                  placeholder="Topic (e.g. Customs, Incoterms, Licenses)"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="gd-no-focus-outline w-full px-3 py-2 rounded-xl border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>
              <label className="space-y-1 block">
                <span className="font-medium">Title *</span>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="Title *"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="gd-no-focus-outline w-full px-3 py-2 rounded-xl border bg-transparent text-sm"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
              </label>
            </div>
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Short Summary (optional)</span>
              <input
                type="text"
                placeholder="Short summary (optional)"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="gd-no-focus-outline w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
            <div className="space-y-1">
              <span className="block" style={{ color: 'var(--gd-muted)' }}>Detailed Steps / Checklist / Notes</span>
              <div className="rounded-xl p-3 border" style={{ borderColor: 'var(--gd-border)' }}>
                <RichTextNoteEditor
                  value={content}
                  onChange={setContent}
                  placeholder="Detailed steps, checklist, or notes..."
                  minHeightClass="min-h-[120px]"
                />
              </div>
            </div>
            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Tags (comma-separated)</span>
              <input
                type="text"
                placeholder="Tags (comma-separated)"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                className="gd-no-focus-outline w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 min-h-[40px] rounded-xl border cursor-pointer"
                style={{ borderColor: 'var(--gd-border)' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 min-h-[40px] rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {list.length === 0 && !modalOpen ? (
        <div
          className="rounded-2xl p-8 border border-dashed text-center space-y-2 text-xs"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
        >
          <Anchor className="w-7 h-7 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
          <div className="text-sm font-semibold">No export knowledge notes yet</div>
          <p style={{ color: 'var(--gd-muted)' }}>
            Document what you learn about export compliance, customs, ports, and payments in your own words.
          </p>
        </div>
      ) : list.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {list.map((k) =>
            modalOpen && editing?.id === k.id ? (
              <div
                key={k.id}
                className="md:col-span-2 rounded-2xl p-4 sm:p-5 border shadow-lg space-y-3"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'rgba(200,155,60,0.45)' }}
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--gd-border)' }}>
                  <h3 className="text-sm font-semibold">Edit Export Knowledge</h3>
                  <button
                    type="button"
                    onClick={() => {
                      setModalOpen(false);
                      setEditing(null);
                    }}
                    aria-label="Close export knowledge editor"
                    className="p-1.5 rounded-lg cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <form onSubmit={handleSave} className="space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1 block">
                      <span style={{ color: 'var(--gd-muted)' }}>Topic</span>
                      <input
                        type="text"
                        placeholder="Topic (e.g. Customs, Incoterms, Licenses)"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        className="gd-no-focus-outline w-full px-3 py-2 rounded-xl border bg-transparent"
                        style={{ borderColor: 'var(--gd-border)' }}
                      />
                    </label>
                    <label className="space-y-1 block">
                      <span className="font-medium">Title *</span>
                      <input
                        type="text"
                        required
                        autoFocus
                        placeholder="Title *"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="gd-no-focus-outline w-full px-3 py-2 rounded-xl border bg-transparent text-sm"
                        style={{ borderColor: 'var(--gd-border)' }}
                      />
                    </label>
                  </div>
                  <label className="space-y-1 block">
                    <span style={{ color: 'var(--gd-muted)' }}>Short Summary (optional)</span>
                    <input
                      type="text"
                      placeholder="Short summary (optional)"
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                      className="gd-no-focus-outline w-full px-3 py-2 rounded-xl border bg-transparent"
                      style={{ borderColor: 'var(--gd-border)' }}
                    />
                  </label>
                  <div className="space-y-1">
                    <span className="block" style={{ color: 'var(--gd-muted)' }}>Detailed Steps / Checklist / Notes</span>
                    <div className="rounded-xl p-3 border" style={{ borderColor: 'var(--gd-border)' }}>
                      <RichTextNoteEditor
                        value={content}
                        onChange={setContent}
                        placeholder="Detailed steps, checklist, or notes..."
                        minHeightClass="min-h-[120px]"
                      />
                    </div>
                  </div>
                  <label className="space-y-1 block">
                    <span style={{ color: 'var(--gd-muted)' }}>Tags (comma-separated)</span>
                    <input
                      type="text"
                      placeholder="Tags (comma-separated)"
                      value={tagsRaw}
                      onChange={(e) => setTagsRaw(e.target.value)}
                      className="gd-no-focus-outline w-full px-3 py-2 rounded-xl border bg-transparent"
                      style={{ borderColor: 'var(--gd-border)' }}
                    />
                  </label>
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setModalOpen(false);
                        setEditing(null);
                      }}
                      className="px-4 py-2 min-h-[40px] rounded-xl border cursor-pointer"
                      style={{ borderColor: 'var(--gd-border)' }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 min-h-[40px] rounded-xl font-semibold cursor-pointer"
                      style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                    >
                      Save
                    </button>
                  </div>
                </form>
              </div>
            ) : (
            <div
              key={k.id}
              className="rounded-2xl p-4 sm:p-5 border space-y-2.5 text-xs flex flex-col justify-between"
              style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span
                      className="inline-block px-2 py-0.5 rounded-md font-medium"
                      style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
                    >
                      {k.topic}
                    </span>
                    <h3 className="text-sm sm:text-base font-semibold mt-1 break-words">{k.title}</h3>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditor(k)}
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border cursor-pointer"
                      style={{ borderColor: 'var(--gd-border)' }}
                      title="Edit note"
                      aria-label={`Edit ${k.title}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(k)}
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border cursor-pointer hover:text-red-500"
                      style={{ borderColor: 'var(--gd-border)' }}
                      title="Delete note"
                      aria-label={`Delete ${k.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {k.summary && <p className="font-medium">{k.summary}</p>}
                {k.content && (
                  <FormattedNoteContent
                    content={k.content}
                    onToggleChecklist={(lineIdx) =>
                      updateKnowledgeItem(k.id, {
                        content: toggleChecklistLine(k.content, lineIdx),
                      })
                    }
                  />
                )}
              </div>

              <div className="space-y-2 pt-1">
                {k.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {k.tags.map((t) => (
                      <span
                        key={t}
                        className="px-2 py-0.5 rounded-md text-[11px]"
                        style={{ backgroundColor: 'var(--gd-subtle)', color: 'var(--gd-muted)' }}
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
                <div className="text-[11px]" style={{ color: 'var(--gd-muted)' }}>
                  Updated {formatRelativeTime(k.updatedAt)}
                </div>
              </div>
            </div>
            ),
          )}
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(deleting)}
        title="Delete Export Note?"
        message={`Delete "${deleting?.title}"?`}
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) deleteKnowledgeItem(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
};
