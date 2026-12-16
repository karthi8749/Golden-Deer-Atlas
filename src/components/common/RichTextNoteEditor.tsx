import React, { useEffect, useRef } from 'react';
import {
  Bold,
  CheckSquare,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Quote,
  Underline,
} from 'lucide-react';

interface RichTextNoteEditorProps {
  value: string;
  onChange: (markdown: string) => void;
  placeholder?: string;
  minHeightClass?: string;
  onPasteFiles?: (files: FileList) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function inlineMarkdownToHtml(text: string): string {
  let out = escapeHtml(text);
  out = out.replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/__([^_\n]+?)__/g, '<u>$1</u>');
  out = out.replace(/\*([^*\n]+?)\*/g, '<em>$1</em>');
  return out;
}

function markdownToHtml(md: string): string {
  if (!md.trim()) return '';
  const lines = md.split(/\r?\n/);
  const htmlParts: string[] = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      htmlParts.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      htmlParts.push('</ol>');
      inOl = false;
    }
  };

  for (const line of lines) {
    const hMatch = line.match(/^\s*#{1,3}\s+(.*)$/);
    if (hMatch) {
      closeLists();
      htmlParts.push(`<h2>${inlineMarkdownToHtml(hMatch[1])}</h2>`);
      continue;
    }

    const qMatch = line.match(/^\s*>\s*(.*)$/);
    if (qMatch) {
      closeLists();
      htmlParts.push(`<blockquote>${inlineMarkdownToHtml(qMatch[1])}</blockquote>`);
      continue;
    }

    const ulMatch = line.match(/^\s*[-*•]\s+(.*)$/);
    if (ulMatch && !/^\s*[-*]\s+\[[ xX]\]/.test(line)) {
      if (inOl) {
        htmlParts.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        htmlParts.push('<ul>');
        inUl = true;
      }
      htmlParts.push(`<li>${inlineMarkdownToHtml(ulMatch[1])}</li>`);
      continue;
    }

    const olMatch = line.match(/^\s*\d+\.\s+(.*)$/);
    if (olMatch) {
      if (inUl) {
        htmlParts.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        htmlParts.push('<ol>');
        inOl = true;
      }
      htmlParts.push(`<li>${inlineMarkdownToHtml(olMatch[1])}</li>`);
      continue;
    }

    closeLists();
    if (!line.trim()) {
      htmlParts.push('<div><br></div>');
    } else {
      htmlParts.push(`<div>${inlineMarkdownToHtml(line)}</div>`);
    }
  }

  closeLists();
  return htmlParts.join('');
}

function nodeToMarkdown(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent || '').replace(/\u00A0/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  const childrenMd = Array.from(el.childNodes).map(nodeToMarkdown).join('');

  if (tag === 'strong' || tag === 'b') {
    const inner = childrenMd.trim();
    return inner ? `**${inner}**` : '';
  }
  if (tag === 'em' || tag === 'i') {
    const inner = childrenMd.trim();
    return inner ? `*${inner}*` : '';
  }
  if (tag === 'u') {
    const inner = childrenMd.trim();
    return inner ? `__${inner}__` : '';
  }
  if (tag === 'br') return '\n';
  if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
    return `## ${childrenMd.replace(/\n+/g, ' ').trim()}\n`;
  }
  if (tag === 'blockquote') {
    return `> ${childrenMd.replace(/\n+/g, ' ').trim()}\n`;
  }
  if (tag === 'ul') {
    const items = Array.from(el.children)
      .filter((c) => c.tagName.toLowerCase() === 'li')
      .map((li) => `- ${Array.from(li.childNodes).map(nodeToMarkdown).join('').trim()}`);
    return items.join('\n') + '\n';
  }
  if (tag === 'ol') {
    const items = Array.from(el.children)
      .filter((c) => c.tagName.toLowerCase() === 'li')
      .map((li, idx) => `${idx + 1}. ${Array.from(li.childNodes).map(nodeToMarkdown).join('').trim()}`);
    return items.join('\n') + '\n';
  }
  if (tag === 'div' || tag === 'p') {
    const trimmed = childrenMd.replace(/\n$/, '');
    return `${trimmed}\n`;
  }
  return childrenMd;
}

function htmlToMarkdown(root: HTMLElement): string {
  const raw = Array.from(root.childNodes).map(nodeToMarkdown).join('');
  return raw.replace(/\n{3,}/g, '\n\n').trimEnd();
}

export const RichTextNoteEditor: React.FC<RichTextNoteEditorProps> = ({
  value,
  onChange,
  placeholder = 'Write anything on your mind (English / Tamil / Tanglish)...',
  minHeightClass = 'min-h-[160px]',
  onPasteFiles,
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const lastEmittedRef = useRef<string>(value);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value !== lastEmittedRef.current || !el.innerHTML) {
      el.innerHTML = markdownToHtml(value);
      lastEmittedRef.current = value;
    }
  }, [value]);

  const syncMarkdown = () => {
    const el = editorRef.current;
    if (!el) return;
    const md = htmlToMarkdown(el);
    lastEmittedRef.current = md;
    onChange(md);
  };

  const exec = (command: string, commandValue?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, commandValue);
    syncMarkdown();
  };

  const insertChecklist = () => {
    editorRef.current?.focus();
    document.execCommand('insertText', false, '- [ ] ');
    syncMarkdown();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      const key = e.key.toLowerCase();
      if (key === 'b') {
        e.preventDefault();
        exec('bold');
        return;
      }
      if (key === 'i') {
        e.preventDefault();
        exec('italic');
        return;
      }
      if (key === 'u') {
        e.preventDefault();
        exec('underline');
        return;
      }
    }
  };

  return (
    <div className="space-y-2.5">
      {/* Rich-Text Formatting Toolbar */}
      <div
        className="flex flex-wrap items-center gap-1 px-2 py-1.5 rounded-xl border"
        style={{ backgroundColor: 'var(--gd-surface)', borderColor: 'var(--gd-border)' }}
        role="toolbar"
        aria-label="Text formatting"
      >
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec('bold')}
          title="Bold (Ctrl+B)"
          aria-label="Bold"
          className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec('italic')}
          title="Italic / Slant (Ctrl+I)"
          aria-label="Italic"
          className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec('underline')}
          title="Underline (Ctrl+U)"
          aria-label="Underline"
          className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Underline className="w-3.5 h-3.5" />
        </button>

        <span className="w-px h-4 mx-0.5" style={{ backgroundColor: 'var(--gd-border)' }} />

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec('formatBlock', '<h2>')}
          title="Heading"
          aria-label="Heading"
          className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Heading2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec('insertUnorderedList')}
          title="Bullet List"
          aria-label="Bullet List"
          className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <List className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec('insertOrderedList')}
          title="Numbered List"
          aria-label="Numbered List"
          className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={insertChecklist}
          title="Checklist"
          aria-label="Checklist"
          className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <CheckSquare className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec('formatBlock', '<blockquote>')}
          title="Quote"
          aria-label="Quote"
          className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Quote className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* WYSIWYG Editable Surface (no yellow outline, no raw * stars) */}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        data-placeholder={placeholder}
        onInput={syncMarkdown}
        onKeyDown={handleKeyDown}
        onPaste={(e) => {
          if (e.clipboardData?.files?.length && onPasteFiles) {
            e.preventDefault();
            onPasteFiles(e.clipboardData.files);
          }
        }}
        className={`gd-rich-editor gd-no-focus-outline w-full text-sm bg-transparent leading-relaxed break-words ${minHeightClass}`}
      />
    </div>
  );
};
