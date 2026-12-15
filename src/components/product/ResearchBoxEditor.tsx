import React, { useEffect, useRef, useState } from 'react';
import {
  Bold,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Heading2,
  Italic,
  Link2,
  List,
  ListOrdered,
  Paperclip,
  Plus,
  Quote,
  Trash2,
  Underline,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  CustomField,
  CustomFieldType,
  EntryType,
  MediaAsset,
  ResearchEntry,
} from '../../types/workspace';
import { formatBytes } from '../../utils/format';
import { createId } from '../../utils/id';
import { AssetPreview } from '../common/AssetPreview';

interface PendingFileAttachment {
  tempId: string;
  file: File;
  title: string;
  isImage: boolean;
  isSvgOrHtml: boolean;
  previewUrl: string | null;
}

interface PendingLinkAttachment {
  tempId: string;
  title: string;
  url: string;
  domain: string;
  takeaway: string;
}

type PreviewTarget =
  | { kind: 'existing'; asset: MediaAsset }
  | { kind: 'pending'; item: PendingFileAttachment };

function isSafeHttpUrl(url?: string): url is string {
  return Boolean(url && /^https?:\/\//i.test(url.trim()));
}

function normalizeDraftUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return trimmed; // preserve non-http scheme so isSafeHttpUrl blocks rendering it as href
  return `https://${trimmed}`;
}

function safeDomainFromUrl(rawUrl: string): string {
  if (!rawUrl.trim()) return '';
  try {
    const normalized = normalizeDraftUrl(rawUrl);
    if (!isSafeHttpUrl(normalized)) return '';
    return new URL(normalized).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function isSvgOrHtmlFile(mimeType: string, filename: string): boolean {
  return (
    mimeType === 'image/svg+xml' ||
    mimeType === 'text/html' ||
    /\.(svg|html?)$/i.test(filename)
  );
}

export const ResearchBoxEditor: React.FC<{
  open: boolean;
  productId?: string;
  categoryId?: string;
  editingEntry?: ResearchEntry | null;
  inline?: boolean;
  onClose: () => void;
}> = ({ open, productId, categoryId, editingEntry, inline = false, onClose }) => {
  const { data, addEntry, updateEntry, addResource, uploadAsset, getAssetBlobUrl, notify } =
    useWorkspace();

  const effectiveProductId = productId ?? editingEntry?.productId;
  const effectiveCategoryId = categoryId ?? editingEntry?.categoryId;

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [entryType, setEntryType] = useState<EntryType>('note');
  const [decisionRationale, setDecisionRationale] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [linkedResourceIds, setLinkedResourceIds] = useState<string[]>([]);
  const [linkedAssetIds, setLinkedAssetIds] = useState<string[]>([]);
  const [pendingFiles, setPendingFiles] = useState<PendingFileAttachment[]>([]);
  const [pendingLinks, setPendingLinks] = useState<PendingLinkAttachment[]>([]);
  const [saveSnapshot, setSaveSnapshot] = useState(false);
  const [changeSummary, setChangeSummary] = useState('');
  const [saving, setSaving] = useState(false);

  // Inline Samsung-Notes style Web Link attachment controls
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [newLinkName, setNewLinkName] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkContext, setNewLinkContext] = useState('');
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  // Direct in-editor attachment preview / download modal
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pendingFilesRef = useRef<PendingFileAttachment[]>(pendingFiles);
  pendingFilesRef.current = pendingFiles;

  const focusSelection = (start: number, end: number) => {
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(start, end);
    });
  };

  const wrapSelection = (prefix: string, suffix: string, placeholder: string) => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => (prev ? `${prev} ${prefix}${placeholder}${suffix}` : `${prefix}${placeholder}${suffix}`));
      return;
    }
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const selected = content.slice(start, end);
    if (selected.length > 0) {
      const next = content.slice(0, start) + prefix + selected + suffix + content.slice(end);
      setContent(next);
      focusSelection(start + prefix.length, end + prefix.length);
    } else {
      const next = content.slice(0, start) + prefix + placeholder + suffix + content.slice(end);
      setContent(next);
      focusSelection(start + prefix.length, start + prefix.length + placeholder.length);
    }
  };

  const toggleLinePrefix = (prefix: string, numbered = false) => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => (prev ? `${prev}\n${numbered ? '1. ' : prefix}` : numbered ? '1. ' : prefix));
      return;
    }
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const lineStart = content.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const nextNewline = content.indexOf('\n', end);
    const lineEnd = nextNewline === -1 ? content.length : nextNewline;

    const block = content.slice(lineStart, lineEnd);
    const lines = block.split('\n');
    const allHavePrefix = lines.every((line) =>
      numbered ? /^\s*\d+\.\s+/.test(line) : line.startsWith(prefix),
    );

    const updatedLines = lines.map((line, idx) => {
      if (allHavePrefix) {
        return numbered ? line.replace(/^\s*\d+\.\s+/, '') : line.slice(prefix.length);
      }
      const cleaned = line.replace(/^\s*(?:#{1,3}\s+|[-*]\s+\[[ xX]\]\s+|[-*•]\s+|\d+\.\s+|>\s+)/, '');
      return `${numbered ? `${idx + 1}. ` : prefix}${cleaned}`;
    });

    const replacement = updatedLines.join('\n');
    const next = content.slice(0, lineStart) + replacement + content.slice(lineEnd);
    setContent(next);
    focusSelection(lineStart, lineStart + replacement.length);
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.ctrlKey || e.metaKey) {
      const key = e.key.toLowerCase();
      if (key === 'b') {
        e.preventDefault();
        wrapSelection('**', '**', 'bold');
        return;
      }
      if (key === 'i') {
        e.preventDefault();
        wrapSelection('*', '*', 'italic');
        return;
      }
      if (key === 'u') {
        e.preventDefault();
        wrapSelection('__', '__', 'underlined');
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      const el = e.currentTarget;
      const start = el.selectionStart ?? 0;
      const end = el.selectionEnd ?? 0;
      if (start !== end) return;

      const lineStart = content.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
      const currentLine = content.slice(lineStart, start);

      const checkMatch = currentLine.match(/^(\s*[-*]\s+\[[ xX]\]\s+)(.*)$/);
      const bulletMatch = currentLine.match(/^(\s*[-*•]\s+)(.*)$/);
      const numMatch = currentLine.match(/^(\s*)(\d+)\.\s+(.*)$/);

      if (checkMatch) {
        e.preventDefault();
        if (!checkMatch[2].trim()) {
          const next = content.slice(0, lineStart) + content.slice(start);
          setContent(next);
          focusSelection(lineStart, lineStart);
        } else {
          const insert = `\n- [ ] `;
          const next = content.slice(0, start) + insert + content.slice(start);
          setContent(next);
          focusSelection(start + insert.length, start + insert.length);
        }
      } else if (bulletMatch) {
        e.preventDefault();
        if (!bulletMatch[2].trim()) {
          const next = content.slice(0, lineStart) + content.slice(start);
          setContent(next);
          focusSelection(lineStart, lineStart);
        } else {
          const insert = `\n${bulletMatch[1]}`;
          const next = content.slice(0, start) + insert + content.slice(start);
          setContent(next);
          focusSelection(start + insert.length, start + insert.length);
        }
      } else if (numMatch) {
        e.preventDefault();
        if (!numMatch[3].trim()) {
          const next = content.slice(0, lineStart) + content.slice(start);
          setContent(next);
          focusSelection(lineStart, lineStart);
        } else {
          const nextNum = Number(numMatch[2]) + 1;
          const insert = `\n${numMatch[1]}${nextNum}. `;
          const next = content.slice(0, start) + insert + content.slice(start);
          setContent(next);
          focusSelection(start + insert.length, start + insert.length);
        }
      }
    }
  };

  const revokeAllPendingUrls = (items: PendingFileAttachment[]) => {
    for (const item of items) {
      if (item.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
    }
  };

  useEffect(() => {
    if (!open) {
      revokeAllPendingUrls(pendingFilesRef.current);
      setPendingFiles([]);
      setPendingLinks([]);
      setPreviewTarget(null);
      setSaving(false);
      return;
    }
    revokeAllPendingUrls(pendingFilesRef.current);
    setTitle(editingEntry?.title || '');
    setContent(editingEntry?.content || '');
    setEntryType(editingEntry?.entryType || 'note');
    setDecisionRationale(editingEntry?.decisionRationale || '');
    setTagsRaw((editingEntry?.tags || []).join(', '));
    setCustomFields(editingEntry?.customFields || []);
    setLinkedResourceIds(editingEntry?.linkedResourceIds || []);
    setLinkedAssetIds(editingEntry?.linkedAssetIds || []);
    setPendingFiles([]);
    setPendingLinks([]);
    setSaveSnapshot(false);
    setChangeSummary('');
    setSaving(false);
    setShowLinkInput(false);
    setNewLinkName('');
    setNewLinkUrl('');
    setNewLinkContext('');
    setPreviewTarget(null);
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

  // Cleanup any staged object URLs on unmount
  useEffect(() => {
    return () => {
      revokeAllPendingUrls(pendingFilesRef.current);
    };
  }, []);

  // Escape handler: closes attachment preview first, then closes editor
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (previewTarget) {
          setPreviewTarget(null);
        } else if (!saving) {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open, previewTarget, saving]);

  // Load preview URL for existing or pending attachments
  useEffect(() => {
    if (!previewTarget) {
      setPreviewUrl(null);
      setPreviewLoading(false);
      return;
    }
    if (previewTarget.kind === 'pending') {
      const f = previewTarget.item;
      if (f.previewUrl) {
        setPreviewUrl(f.previewUrl);
        setPreviewLoading(false);
        return;
      }
      const url = URL.createObjectURL(f.file);
      setPreviewUrl(url);
      setPreviewLoading(false);
      return () => {
        URL.revokeObjectURL(url);
      };
    }

    let active = true;
    setPreviewLoading(true);
    setPreviewUrl(null);
    getAssetBlobUrl(previewTarget.asset.id)
      .then((resolved) => {
        if (!active) return;
        setPreviewUrl(resolved);
        setPreviewLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setPreviewUrl(null);
        setPreviewLoading(false);
      });
    return () => {
      active = false;
    };
  }, [getAssetBlobUrl, previewTarget]);

  const stageFiles = (files: FileList | File[] | null, customTitle?: string) => {
    if (!files) return;
    const arr = Array.from(files);
    if (arr.length === 0) return;

    const staged: PendingFileAttachment[] = arr.map((file) => {
      const mime = file.type || '';
      const isSvgOrHtml = isSvgOrHtmlFile(mime, file.name);
      const isImage = mime.startsWith('image/');
      const previewUrl = isImage && !isSvgOrHtml ? URL.createObjectURL(file) : null;
      return {
        tempId: createId('pfile'),
        file,
        title: customTitle || file.name.replace(/\.[^.]+$/, '') || 'Untitled file',
        isImage,
        isSvgOrHtml,
        previewUrl,
      };
    });

    setPendingFiles((prev) => [...prev, ...staged]);
    notify(
      `Staged ${staged.length} file${staged.length > 1 ? 's' : ''} (click Save Note to keep).`,
      'info',
    );
  };

  // Support Ctrl+V image paste straight inside the note editor (staged until Save Note)
  useEffect(() => {
    if (!open) return;
    const onPaste = (e: ClipboardEvent) => {
      if (previewTarget || e.defaultPrevented) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) {
            e.preventDefault();
            e.stopPropagation();
            stageFiles([f], `Note image ${new Date().toLocaleTimeString()}`);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [open, previewTarget]);

  if (!open) return null;

  const attachedResources = data.resources.filter((r) => linkedResourceIds.includes(r.id));
  const attachedAssets = data.assets.filter((a) => linkedAssetIds.includes(a.id));

  const availableExistingResources = data.resources.filter(
    (r) =>
      (!effectiveProductId || !r.productId || r.productId === effectiveProductId) &&
      !linkedResourceIds.includes(r.id),
  );
  const availableExistingAssets = data.assets.filter(
    (a) =>
      (!effectiveProductId || !a.productId || a.productId === effectiveProductId) &&
      !linkedAssetIds.includes(a.id),
  );

  const cancelLinkDraft = () => {
    setShowLinkInput(false);
    setNewLinkName('');
    setNewLinkUrl('');
    setNewLinkContext('');
  };

  const handleAttachInlineLink = () => {
    if (!newLinkName.trim() && !newLinkUrl.trim()) return;
    const normalized = normalizeDraftUrl(newLinkUrl);
    const domain = safeDomainFromUrl(newLinkUrl);
    const stagedLink: PendingLinkAttachment = {
      tempId: createId('plink'),
      title: newLinkName.trim() || domain || normalized || 'Web Link',
      url: normalized,
      domain,
      takeaway: newLinkContext.trim(),
    };
    setPendingLinks((prev) => [...prev, stagedLink]);
    setNewLinkName('');
    setNewLinkUrl('');
    setNewLinkContext('');
    setShowLinkInput(false);
    notify('Web link staged (click Save Note to keep).', 'info');
  };

  const removePendingFile = (tempId: string) => {
    setPendingFiles((prev) => {
      const target = prev.find((f) => f.tempId === tempId);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.tempId !== tempId);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const hasInlineDraft = showLinkInput && Boolean(newLinkName.trim() || newLinkUrl.trim());
    if (
      !title.trim() &&
      !content.trim() &&
      linkedAssetIds.length === 0 &&
      pendingFiles.length === 0 &&
      linkedResourceIds.length === 0 &&
      pendingLinks.length === 0 &&
      !hasInlineDraft
    ) {
      return;
    }

    setSaving(true);

    let currentAssetIds = [...linkedAssetIds];
    const uploadedTempIds = new Set<string>();
    let firstUploadedTitle = '';

    try {
      for (const pf of pendingFiles) {
        const uploaded = await uploadAsset(pf.file, {
          title: pf.title,
          productId: effectiveProductId,
          categoryId: effectiveCategoryId,
        });
        currentAssetIds = [...currentAssetIds, uploaded.id];
        uploadedTempIds.add(pf.tempId);
        if (!firstUploadedTitle) firstUploadedTitle = uploaded.title;
        if (pf.previewUrl) URL.revokeObjectURL(pf.previewUrl);
      }
    } catch (err) {
      // Preserve any already uploaded assets so a retry doesn't duplicate them
      if (uploadedTempIds.size > 0) {
        setLinkedAssetIds(currentAssetIds);
        setPendingFiles((prev) => prev.filter((pf) => !uploadedTempIds.has(pf.tempId)));
      }
      setSaving(false);
      notify(err instanceof Error ? err.message : 'Failed to upload attached file.', 'error');
      return;
    }

    let finalResourceIds = [...linkedResourceIds];
    let firstCreatedLinkTitle = '';

    for (const pl of pendingLinks) {
      const res = addResource({
        url: pl.url,
        title: pl.title,
        takeaway: pl.takeaway,
        productId: effectiveProductId,
        categoryId: effectiveCategoryId,
      });
      finalResourceIds = [...finalResourceIds, res.id];
      if (!firstCreatedLinkTitle) firstCreatedLinkTitle = res.title;
    }

    if (hasInlineDraft) {
      const pendingRes = addResource({
        url: newLinkUrl,
        title: newLinkName,
        takeaway: newLinkContext,
        productId: effectiveProductId,
        categoryId: effectiveCategoryId,
      });
      finalResourceIds = [...finalResourceIds, pendingRes.id];
      if (!firstCreatedLinkTitle) firstCreatedLinkTitle = pendingRes.title;
    }

    const derivedTitle =
      title.trim() ||
      content.trim().split(/\r?\n/)[0]?.slice(0, 60) ||
      attachedResources[0]?.title ||
      firstCreatedLinkTitle ||
      attachedAssets[0]?.title ||
      firstUploadedTitle ||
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
          linkedAssetIds: currentAssetIds,
        },
        {
          saveRevision: saveSnapshot,
          changeSummary: changeSummary.trim() || 'Updated note',
        },
      );
      notify('Note saved.', 'success');
    } else {
      addEntry({
        productId: effectiveProductId || undefined,
        categoryId: effectiveCategoryId || undefined,
        title: derivedTitle,
        entryType,
        content: content.trim(),
        decisionRationale: decisionRationale.trim() || undefined,
        customFields: cleanFields,
        tags: cleanTags,
        linkedResourceIds: finalResourceIds,
        linkedAssetIds: currentAssetIds,
      });
      notify('Note saved.', 'success');
    }

    setPendingFiles([]);
    setPendingLinks([]);
    setSaving(false);
    onClose();
  };

  const previewFilename =
    previewTarget?.kind === 'existing'
      ? previewTarget.asset.filename
      : previewTarget?.item.file.name || 'file';
  const previewTitle =
    previewTarget?.kind === 'existing'
      ? previewTarget.asset.title
      : previewTarget?.item.title || 'Preview';
  const previewMime =
    previewTarget?.kind === 'existing'
      ? previewTarget.asset.mimeType
      : previewTarget?.item.file.type || '';
  const previewIsSvgOrHtml =
    previewTarget?.kind === 'existing'
      ? isSvgOrHtmlFile(previewTarget.asset.mimeType, previewTarget.asset.filename)
      : Boolean(previewTarget?.item.isSvgOrHtml);
  const previewIsImage =
    previewTarget?.kind === 'existing'
      ? previewTarget.asset.kind === 'image' && !previewIsSvgOrHtml
      : Boolean(previewTarget?.item.isImage && !previewIsSvgOrHtml);
  const previewIsPdf = previewMime === 'application/pdf' || /\.pdf$/i.test(previewFilename);

  return (
    <div
      className={
        inline
          ? 'w-full'
          : 'fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/55 backdrop-blur-[1px] gd-dialog-backdrop'
      }
    >
      <form
        {...(inline
          ? {}
          : {
              role: 'dialog',
              'aria-modal': true,
              'aria-label': editingEntry ? 'Edit Research Note' : 'New Research Note',
            })}
        onSubmit={handleSubmit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') {
            const inputType = ((e.target as HTMLInputElement).type || 'text').toLowerCase();
            if (inputType !== 'submit' && inputType !== 'button') {
              e.preventDefault();
            }
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          stageFiles(e.dataTransfer.files);
        }}
        className={
          inline
            ? 'w-full rounded-2xl border shadow-lg overflow-hidden flex flex-col'
            : 'gd-dialog-panel w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] supports-[height:100dvh]:max-h-[92dvh]'
        }
        style={{
          backgroundColor: 'var(--gd-card)',
          borderColor: dragOver ? '#C89B3C' : inline ? 'rgba(200,155,60,0.45)' : 'var(--gd-border)',
        }}
      >
        {/* Minimal Samsung-Notes Style Top Bar */}
        <div
          className="px-4 sm:px-5 py-3 border-b flex flex-wrap items-center justify-between gap-2"
          style={{ borderColor: 'var(--gd-border)' }}
        >
          <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
            <button
              type="button"
              onClick={() => {
                if (showLinkInput) cancelLinkDraft();
                else setShowLinkInput(true);
              }}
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
              onChange={(e) => {
                stageFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-1.5 rounded-lg cursor-pointer shrink-0"
            style={{ color: 'var(--gd-muted)' }}
            aria-label="Close note editor"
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
                    e.stopPropagation();
                    handleAttachInlineLink();
                  }
                }}
                className="px-3 py-1.5 rounded-xl border bg-transparent min-w-0"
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
                    e.stopPropagation();
                    handleAttachInlineLink();
                  }
                }}
                className="px-3 py-1.5 rounded-xl border bg-transparent min-w-0"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <textarea
                rows={2}
                placeholder="Context — what did you see or find on this website?"
                value={newLinkContext}
                onChange={(e) => setNewLinkContext(e.target.value)}
                className="gd-auto-grow flex-1 px-3 py-1.5 rounded-xl border bg-transparent min-w-0 max-h-40"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-card)' }}
              />
              <div className="flex sm:flex-col justify-end gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={cancelLinkDraft}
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
        <div
          className={
            inline
              ? 'p-4 sm:p-5 space-y-3.5'
              : 'flex-1 gd-scroll-contain gd-scroll-hints p-4 sm:p-5 space-y-4'
          }
        >
          <input
            type="text"
            autoFocus={!editingEntry}
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full text-base sm:text-lg font-semibold bg-transparent outline-none focus:outline-none focus-visible:outline-none pb-2 border-b"
            style={{ borderColor: 'var(--gd-border)' }}
          />

          {/* Rich-Text Formatting Toolbar */}
          <div
            className="flex flex-wrap items-center gap-1 px-2 py-1.5 rounded-xl border"
            style={{ backgroundColor: 'var(--gd-surface)', borderColor: 'var(--gd-border)' }}
            role="toolbar"
            aria-label="Text formatting"
          >
            <button
              type="button"
              onClick={() => wrapSelection('**', '**', 'bold')}
              title="Bold (Ctrl+B)"
              aria-label="Bold"
              className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => wrapSelection('*', '*', 'italic')}
              title="Italic / Slant (Ctrl+I)"
              aria-label="Italic"
              className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => wrapSelection('__', '__', 'underlined')}
              title="Underline (Ctrl+U)"
              aria-label="Underline"
              className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Underline className="w-3.5 h-3.5" />
            </button>

            <span className="w-px h-4 mx-0.5" style={{ backgroundColor: 'var(--gd-border)' }} />

            <button
              type="button"
              onClick={() => toggleLinePrefix('## ')}
              title="Heading"
              aria-label="Heading"
              className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Heading2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => toggleLinePrefix('- ')}
              title="Bullet List"
              aria-label="Bullet List"
              className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => toggleLinePrefix('1. ', true)}
              title="Numbered List"
              aria-label="Numbered List"
              className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <ListOrdered className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => toggleLinePrefix('- [ ] ')}
              title="Checklist"
              aria-label="Checklist"
              className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <CheckSquare className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => toggleLinePrefix('> ')}
              title="Quote"
              aria-label="Quote"
              className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Quote className="w-3.5 h-3.5" />
            </button>
          </div>

          <textarea
            ref={textareaRef}
            rows={inline ? 6 : 8}
            placeholder="Write anything on your mind (English / Tamil / Tanglish)...&#10;Use the toolbar for Bold, Italic, Bullets & Checklists, or paste screenshots (Ctrl+V)."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={handleTextareaKeyDown}
            className={`gd-auto-grow w-full text-sm bg-transparent outline-none focus:outline-none focus-visible:outline-none leading-relaxed min-h-[150px] ${
              inline ? '' : 'max-h-[55dvh]'
            }`}
          />

          {/* Directly Attached & Staged Web Links */}
          {(attachedResources.length > 0 || pendingLinks.length > 0) && (
            <div className="space-y-1.5 text-xs">
              <div className="font-medium" style={{ color: 'var(--gd-muted)' }}>
                Web Links (Where You Researched This)
              </div>
              <div className="space-y-2">
                {attachedResources.map((res) => (
                  <div
                    key={res.id}
                    className="flex items-start justify-between gap-2 px-3 py-2 rounded-xl border min-w-0"
                    style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        {isSafeHttpUrl(res.url) ? (
                          <a
                            href={res.url.trim()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-semibold hover:underline min-w-0"
                            style={{ color: 'var(--gd-gold-strong)' }}
                          >
                            <Globe className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{res.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1.5 font-semibold min-w-0"
                            style={{ color: 'var(--gd-gold-strong)' }}
                          >
                            <Globe className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{res.title}</span>
                          </span>
                        )}
                        {res.domain && (
                          <span className="text-[11px]" style={{ color: 'var(--gd-muted)' }}>
                            ({res.domain})
                          </span>
                        )}
                      </div>
                      {res.takeaway && (
                        <p className="text-xs leading-snug break-words" style={{ color: 'var(--gd-muted)' }}>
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
                      aria-label={`Remove web link ${res.title}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {pendingLinks.map((pl) => (
                  <div
                    key={pl.tempId}
                    className="flex items-start justify-between gap-2 px-3 py-2 rounded-xl border min-w-0"
                    style={{
                      backgroundColor: 'var(--gd-subtle)',
                      borderColor: 'var(--gd-gold)',
                    }}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        {isSafeHttpUrl(pl.url) ? (
                          <a
                            href={pl.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-semibold hover:underline min-w-0"
                            style={{ color: 'var(--gd-gold-strong)' }}
                          >
                            <Globe className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{pl.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1.5 font-semibold min-w-0"
                            style={{ color: 'var(--gd-gold-strong)' }}
                          >
                            <Globe className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{pl.title}</span>
                          </span>
                        )}
                        {pl.domain && (
                          <span className="text-[11px]" style={{ color: 'var(--gd-muted)' }}>
                            ({pl.domain})
                          </span>
                        )}
                        <span
                          className="text-[10px] px-1.5 py-0.5 rounded font-medium"
                          style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
                        >
                          Pending save
                        </span>
                      </div>
                      {pl.takeaway && (
                        <p className="text-xs leading-snug break-words" style={{ color: 'var(--gd-muted)' }}>
                          {pl.takeaway}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingLinks((prev) => prev.filter((item) => item.tempId !== pl.tempId))
                      }
                      className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer shrink-0"
                      title="Discard staged web link"
                      aria-label={`Remove staged web link ${pl.title}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Directly Attached & Staged Images, PDFs & Files Inside the Note */}
          {(attachedAssets.length > 0 || pendingFiles.length > 0) && (
            <div className="space-y-2 text-xs">
              <div className="font-medium" style={{ color: 'var(--gd-muted)' }}>
                Attached Images &amp; Files (click to preview or download)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {attachedAssets.map((ast) => (
                  <div
                    key={ast.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setPreviewTarget({ kind: 'existing', asset: ast })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setPreviewTarget({ kind: 'existing', asset: ast });
                      }
                    }}
                    className="rounded-xl border overflow-hidden flex items-center justify-between gap-2 p-2 cursor-pointer hover:opacity-90"
                    style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
                    title={`Preview or download ${ast.filename}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {ast.kind === 'image' ? (
                        <div
                          className="w-14 h-12 rounded-lg overflow-hidden shrink-0 border"
                          style={{ borderColor: 'var(--gd-border)' }}
                        >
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
                      onClick={(e) => {
                        e.stopPropagation();
                        setLinkedAssetIds((prev) => prev.filter((id) => id !== ast.id));
                      }}
                      className="p-1 opacity-60 hover:text-red-500 cursor-pointer shrink-0"
                      title="Detach file"
                      aria-label={`Detach ${ast.filename}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {pendingFiles.map((pf) => (
                  <div
                    key={pf.tempId}
                    role="button"
                    tabIndex={0}
                    onClick={() => setPreviewTarget({ kind: 'pending', item: pf })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setPreviewTarget({ kind: 'pending', item: pf });
                      }
                    }}
                    className="rounded-xl border overflow-hidden flex items-center justify-between gap-2 p-2 cursor-pointer hover:opacity-90"
                    style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-gold)' }}
                    title={`Preview or download ${pf.file.name}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {pf.previewUrl ? (
                        <div
                          className="w-14 h-12 rounded-lg overflow-hidden shrink-0 border"
                          style={{ borderColor: 'var(--gd-border)' }}
                        >
                          <img src={pf.previewUrl} alt={pf.title} className="w-full h-full object-cover" />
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
                        <div className="font-medium truncate">{pf.title}</div>
                        <div className="text-[11px] truncate" style={{ color: 'var(--gd-muted)' }}>
                          {pf.file.name} · {formatBytes(pf.file.size)} · Pending save
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removePendingFile(pf.tempId);
                      }}
                      className="p-1 opacity-60 hover:text-red-500 cursor-pointer shrink-0"
                      title="Remove staged file"
                      aria-label={`Remove staged ${pf.file.name}`}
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
                  <label className="space-y-1 block min-w-0">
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
                  <label className="space-y-1 block min-w-0">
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
                        className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border bg-transparent min-w-0"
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
                        className="sm:col-span-5 px-2.5 py-1.5 rounded-lg border bg-transparent min-w-0"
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
                        className="sm:col-span-2 px-2 py-1.5 rounded-lg border min-w-0"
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
                        aria-label="Remove custom field"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {(availableExistingResources.length > 0 || availableExistingAssets.length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {availableExistingResources.length > 0 && (
                      <div className="rounded-xl p-2.5 border space-y-1 min-w-0" style={{ borderColor: 'var(--gd-border)' }}>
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
                      <div className="rounded-xl p-2.5 border space-y-1 min-w-0" style={{ borderColor: 'var(--gd-border)' }}>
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
              </div>
            )}
          </div>
        </div>

        {/* Visible Snapshot Option + Footer */}
        <div
          className="px-4 sm:px-5 py-3 border-t space-y-2.5 text-xs"
          style={{ borderColor: 'var(--gd-border)' }}
        >
          {editingEntry && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label className="flex items-center gap-2 font-medium cursor-pointer shrink-0">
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
                  placeholder="What changed? (optional)"
                  value={changeSummary}
                  onChange={(e) => setChangeSummary(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-1 rounded-lg border bg-transparent"
                  style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
                />
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--gd-border)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl font-semibold cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
            >
              {saving ? 'Saving...' : 'Save Note'}
            </button>
          </div>
        </div>
      </form>

      {/* In-Editor Safe Attachment Preview & Download Modal */}
      {previewTarget && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75"
          onClick={() => setPreviewTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="editor-preview-title"
            className="w-full max-w-3xl rounded-2xl border overflow-hidden max-h-[90vh] flex flex-col"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-4 py-3 border-b flex items-center justify-between gap-2"
              style={{ borderColor: 'var(--gd-border)' }}
            >
              <span id="editor-preview-title" className="text-sm font-semibold truncate">
                {previewTitle}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                {previewUrl && (
                  <a
                    href={previewUrl}
                    download={previewFilename}
                    className="px-3 py-1 rounded-lg border text-xs cursor-pointer inline-flex items-center gap-1"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewTarget(null)}
                  className="p-1 cursor-pointer"
                  aria-label="Close attachment preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 overflow-auto flex-1 flex items-center justify-center">
              {previewLoading ? (
                <div className="py-10 text-xs" style={{ color: 'var(--gd-muted)' }}>
                  Loading attachment...
                </div>
              ) : !previewUrl ? (
                <div className="text-center space-y-2 py-10 text-xs">
                  <FileText className="w-10 h-10 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
                  <div className="font-semibold">{previewFilename}</div>
                  <p style={{ color: 'var(--gd-muted)' }}>
                    File not cached locally yet — try Sync / Refresh from GitHub.
                  </p>
                </div>
              ) : previewIsImage ? (
                <img
                  src={previewUrl}
                  alt={previewTitle}
                  className="max-h-[70vh] w-auto object-contain rounded-lg"
                />
              ) : previewIsPdf ? (
                <div className="w-full space-y-3">
                  <iframe
                    src={previewUrl}
                    title={previewTitle}
                    className="w-full h-[65vh] rounded-lg"
                  />
                  <div className="flex justify-center">
                    <a
                      href={previewUrl}
                      download={previewFilename}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold"
                      style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download {previewFilename}</span>
                    </a>
                  </div>
                </div>
              ) : (
                <div className="text-center space-y-3 py-10 text-xs">
                  <FileText className="w-10 h-10 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
                  <div className="font-semibold">{previewFilename}</div>
                  <a
                    href={previewUrl}
                    download={previewFilename}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold"
                    style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download File</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
