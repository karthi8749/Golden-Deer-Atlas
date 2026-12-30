import React, { useEffect, useRef, useState } from 'react';
import {
  Bold,
  CheckSquare,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Quote,
  Table2,
  Trash2,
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

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('-')) return false;
  const stripped = trimmed.replace(/^\|/, '').replace(/\|$/, '');
  const parts = stripped.split('|').map((p) => p.trim());
  return parts.length >= 2 && parts.every((p) => /^:?-{2,}:?$/.test(p));
}

function parseTableRowCells(line: string): string[] {
  const trimmed = line.trim();
  const stripped = trimmed.replace(/^\|/, '').replace(/(?<!\\)\|$/, '');
  const cells: string[] = [];
  let cur = '';
  for (let i = 0; i < stripped.length; i++) {
    const ch = stripped[i];
    if (ch === '\\' && stripped[i + 1] === '|') {
      cur += '|';
      i++;
    } else if (ch === '|') {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function buildHtmlTableFromRows(rows: string[][], useMarkdownInline = false): string {
  if (rows.length === 0) return '';
  const colCount = Math.max(...rows.map((r) => r.length), 1);
  const formatCell = (cell: string) =>
    useMarkdownInline ? inlineMarkdownToHtml(cell) : escapeHtml(cell);

  const normalizeRow = (r: string[]) => {
    const padded = [...r];
    while (padded.length < colCount) padded.push('');
    return padded.slice(0, colCount);
  };

  const head = normalizeRow(rows[0]);
  const body = rows.slice(1).map(normalizeRow);

  const thead = `<thead><tr>${head
    .map((c) => `<th>${c ? formatCell(c) : '<br>'}</th>`)
    .join('')}</tr></thead>`;
  const tbody = `<tbody>${body
    .map((r) => `<tr>${r.map((c) => `<td>${c ? formatCell(c) : '<br>'}</td>`).join('')}</tr>`)
    .join('')}</tbody>`;

  return `<table>${thead}${tbody}</table>`;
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

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // GFM Markdown Table block
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      closeLists();
      const rows: string[][] = [parseTableRowCells(line)];
      i += 2;
      while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
        rows.push(parseTableRowCells(lines[i]));
        i++;
      }
      htmlParts.push(buildHtmlTableFromRows(rows, true));
      continue;
    }

    const hMatch = line.match(/^\s*#{1,3}\s+(.*)$/);
    if (hMatch) {
      closeLists();
      htmlParts.push(`<h2>${inlineMarkdownToHtml(hMatch[1])}</h2>`);
      i++;
      continue;
    }

    const qMatch = line.match(/^\s*>\s*(.*)$/);
    if (qMatch) {
      closeLists();
      htmlParts.push(`<blockquote>${inlineMarkdownToHtml(qMatch[1])}</blockquote>`);
      i++;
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
      i++;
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
      i++;
      continue;
    }

    closeLists();
    if (!line.trim()) {
      htmlParts.push('<div><br></div>');
    } else {
      htmlParts.push(`<div>${inlineMarkdownToHtml(line)}</div>`);
    }
    i++;
  }

  closeLists();
  return htmlParts.join('');
}

function escapePipeCell(text: string): string {
  return text.replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim().replace(/\|/g, '\\|');
}

function serializeTableElement(tableEl: HTMLElement): string {
  const rowEls = Array.from(tableEl.querySelectorAll('tr'));
  if (rowEls.length === 0) return '';

  const rows: string[][] = rowEls.map((tr) =>
    Array.from(tr.querySelectorAll(':scope > th, :scope > td')).map((cell) =>
      escapePipeCell(Array.from(cell.childNodes).map(nodeToMarkdown).join('')),
    ),
  );

  const colCount = Math.max(...rows.map((r) => r.length), 1);
  const normalize = (r: string[]) => {
    const padded = [...r];
    while (padded.length < colCount) padded.push('');
    return padded.slice(0, colCount);
  };

  const head = normalize(rows[0]);
  const sep = Array(colCount).fill('---');
  const body = rows.slice(1).map(normalize);

  const lines = [
    `| ${head.join(' | ')} |`,
    `| ${sep.join(' | ')} |`,
    ...body.map((r) => `| ${r.join(' | ')} |`),
  ];

  return `\n${lines.join('\n')}\n\n`;
}

function nodeToMarkdown(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent || '').replace(/\u00A0/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();

  if (tag === 'table') {
    return serializeTableElement(el);
  }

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

function extractCleanRowsFromHtmlTable(htmlTable: HTMLTableElement): string[][] {
  const trEls = Array.from(htmlTable.querySelectorAll('tr'));
  return trEls
    .map((tr) =>
      Array.from(tr.querySelectorAll(':scope > th, :scope > td')).map((cell) =>
        (cell.textContent || '').replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim(),
      ),
    )
    .filter((r) => r.length > 0 && r.some((c) => c.length > 0));
}

function getActiveTableCell(editor: HTMLElement | null): HTMLTableCellElement | null {
  if (!editor) return null;
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  let node: Node | null = sel.anchorNode;
  while (node && node !== editor) {
    if (
      node.nodeType === Node.ELEMENT_NODE &&
      ((node as HTMLElement).tagName === 'TD' || (node as HTMLElement).tagName === 'TH')
    ) {
      return node as HTMLTableCellElement;
    }
    node = node.parentNode;
  }
  return null;
}

function placeCaretInElement(el: HTMLElement) {
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(true);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
}

const GRID_MAX = 6;

export const RichTextNoteEditor: React.FC<RichTextNoteEditorProps> = ({
  value,
  onChange,
  placeholder = 'Write anything on your mind (English / Tamil / Tanglish)...',
  minHeightClass = 'min-h-[160px]',
  onPasteFiles,
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const lastEmittedRef = useRef<string>(value);
  const tablePickerRef = useRef<HTMLDivElement>(null);

  const [tableMenuOpen, setTableMenuOpen] = useState(false);
  const [hoverSize, setHoverSize] = useState<{ rows: number; cols: number }>({ rows: 3, cols: 3 });
  const [customRows, setCustomRows] = useState(3);
  const [customCols, setCustomCols] = useState(3);
  const [inTable, setInTable] = useState(false);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value !== lastEmittedRef.current || !el.innerHTML) {
      el.innerHTML = markdownToHtml(value);
      lastEmittedRef.current = value;
    }
  }, [value]);

  useEffect(() => {
    if (!tableMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (tablePickerRef.current && !tablePickerRef.current.contains(e.target as Node)) {
        setTableMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [tableMenuOpen]);

  const updateInTableState = () => {
    setInTable(Boolean(getActiveTableCell(editorRef.current)));
  };

  const syncMarkdown = () => {
    const el = editorRef.current;
    if (!el) return;
    const md = htmlToMarkdown(el);
    lastEmittedRef.current = md;
    onChange(md);
    updateInTableState();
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

  const insertBlankTable = (rows: number, cols: number) => {
    const safeRows = Math.max(2, Math.min(20, Math.round(rows) || 3));
    const safeCols = Math.max(2, Math.min(12, Math.round(cols) || 3));
    const data: string[][] = [
      Array.from({ length: safeCols }, (_, c) => `Header ${c + 1}`),
      ...Array.from({ length: safeRows - 1 }, () => Array(safeCols).fill('')),
    ];
    const tableHtml = `${buildHtmlTableFromRows(data)}<div><br></div>`;
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    document.execCommand('insertHTML', false, tableHtml);
    syncMarkdown();
    setTableMenuOpen(false);
  };

  const addTableRow = () => {
    const cell = getActiveTableCell(editorRef.current);
    const tr = cell?.closest('tr');
    const table = cell?.closest('table');
    if (!tr || !table) return;
    const colCount = tr.cells.length || 1;
    const newRow = document.createElement('tr');
    for (let i = 0; i < colCount; i++) {
      const td = document.createElement('td');
      td.innerHTML = '<br>';
      newRow.appendChild(td);
    }
    const tbody = table.tBodies[0] || table;
    if (tr.parentElement?.tagName === 'THEAD') {
      tbody.insertBefore(newRow, tbody.firstChild);
    } else {
      tr.parentElement?.insertBefore(newRow, tr.nextSibling);
    }
    if (newRow.cells[0]) placeCaretInElement(newRow.cells[0]);
    syncMarkdown();
  };

  const addTableCol = () => {
    const cell = getActiveTableCell(editorRef.current);
    const table = cell?.closest('table');
    if (!cell || !table) return;
    const insertIdx = cell.cellIndex + 1;
    Array.from(table.rows).forEach((row) => {
      const isHead = row.parentElement?.tagName === 'THEAD';
      const newCell = document.createElement(isHead ? 'th' : 'td');
      newCell.innerHTML = isHead ? `Header ${insertIdx + 1}` : '<br>';
      const refCell = row.cells[insertIdx] || null;
      row.insertBefore(newCell, refCell);
    });
    syncMarkdown();
  };

  const deleteTableRow = () => {
    const cell = getActiveTableCell(editorRef.current);
    const tr = cell?.closest('tr');
    const table = cell?.closest('table');
    if (!tr || !table) return;
    if (table.rows.length <= 1) {
      table.remove();
    } else {
      tr.remove();
    }
    syncMarkdown();
  };

  const deleteTableCol = () => {
    const cell = getActiveTableCell(editorRef.current);
    const table = cell?.closest('table');
    if (!cell || !table) return;
    const colIdx = cell.cellIndex;
    const colCount = table.rows[0]?.cells.length || 0;
    if (colCount <= 1) {
      table.remove();
    } else {
      Array.from(table.rows).forEach((row) => {
        if (row.cells[colIdx]) row.deleteCell(colIdx);
      });
    }
    syncMarkdown();
  };

  const deleteWholeTable = () => {
    const cell = getActiveTableCell(editorRef.current);
    const table = cell?.closest('table');
    if (!table) return;
    table.remove();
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

    // MS Word-style Tab / Shift+Tab navigation inside tables
    if (e.key === 'Tab') {
      const cell = getActiveTableCell(editorRef.current);
      const table = cell?.closest('table');
      if (cell && table) {
        e.preventDefault();
        const allCells = Array.from(table.querySelectorAll('th, td')) as HTMLTableCellElement[];
        const idx = allCells.indexOf(cell);
        if (e.shiftKey) {
          if (idx > 0) placeCaretInElement(allCells[idx - 1]);
        } else if (idx >= 0 && idx < allCells.length - 1) {
          placeCaretInElement(allCells[idx + 1]);
        } else {
          addTableRow();
        }
        updateInTableState();
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    if (e.clipboardData?.files?.length && onPasteFiles) {
      e.preventDefault();
      onPasteFiles(e.clipboardData.files);
      return;
    }

    // 1. Smart HTML table paste (ChatGPT, web pages, Word, Google Docs)
    const htmlData = e.clipboardData?.getData('text/html') || '';
    if (htmlData.includes('<table')) {
      const doc = new DOMParser().parseFromString(htmlData, 'text/html');
      const tables = Array.from(doc.querySelectorAll('table'));
      if (tables.length > 0) {
        e.preventDefault();
        const htmlToInsert = tables
          .map((t) => buildHtmlTableFromRows(extractCleanRowsFromHtmlTable(t)))
          .filter(Boolean)
          .join('<div><br></div>');
        if (htmlToInsert) {
          document.execCommand('insertHTML', false, `${htmlToInsert}<div><br></div>`);
          syncMarkdown();
          return;
        }
      }
    }

    // 2. Smart TSV paste (Excel / Google Sheets) or Markdown pipe table paste
    const plainData = e.clipboardData?.getData('text/plain') || '';
    const nonEmptyLines = plainData
      .split(/\r?\n/)
      .map((l) => l.trimEnd())
      .filter((l) => l.trim().length > 0);

    if (nonEmptyLines.length >= 2) {
      // TSV check
      if (nonEmptyLines.every((l) => l.includes('\t'))) {
        e.preventDefault();
        const rows = nonEmptyLines.map((l) => l.split('\t').map((c) => c.trim()));
        document.execCommand('insertHTML', false, `${buildHtmlTableFromRows(rows)}<div><br></div>`);
        syncMarkdown();
        return;
      }

      // Markdown pipe table check
      if (nonEmptyLines[0].includes('|') && isTableSeparatorLine(nonEmptyLines[1])) {
        e.preventDefault();
        const html = markdownToHtml(plainData);
        document.execCommand('insertHTML', false, `${html}<div><br></div>`);
        syncMarkdown();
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

        <span className="w-px h-4 mx-0.5" style={{ backgroundColor: 'var(--gd-border)' }} />

        {/* MS Word–style Table Picker */}
        <div ref={tablePickerRef} className="relative">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setTableMenuOpen((v) => !v)}
            title="Insert Table"
            aria-label="Insert Table"
            aria-expanded={tableMenuOpen}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            style={
              tableMenuOpen
                ? { backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }
                : undefined
            }
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>Table</span>
          </button>

          {tableMenuOpen && (
            <div
              className="absolute left-0 top-full mt-1.5 z-40 rounded-xl border p-3 shadow-xl space-y-2.5 w-52"
              style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
            >
              <div className="text-[11px] font-semibold text-center" style={{ color: 'var(--gd-gold-strong)' }}>
                {hoverSize.cols} × {hoverSize.rows} Table
              </div>
              <div className="grid grid-cols-6 gap-1 justify-items-center">
                {Array.from({ length: GRID_MAX * GRID_MAX }, (_, idx) => {
                  const r = Math.floor(idx / GRID_MAX) + 1;
                  const c = (idx % GRID_MAX) + 1;
                  const active = r <= hoverSize.rows && c <= hoverSize.cols;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setHoverSize({ rows: Math.max(2, r), cols: Math.max(2, c) })}
                      onClick={() => insertBlankTable(Math.max(2, r), Math.max(2, c))}
                      aria-label={`Insert ${c} by ${r} table`}
                      className="w-5 h-5 rounded border transition-colors cursor-pointer"
                      style={{
                        borderColor: active ? '#C89B3C' : 'var(--gd-border)',
                        backgroundColor: active ? 'var(--gd-gold-soft)' : 'transparent',
                      }}
                    />
                  );
                })}
              </div>
              <div
                className="pt-2 border-t flex items-center gap-1.5 text-[11px]"
                style={{ borderColor: 'var(--gd-border)' }}
              >
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={customRows}
                  onChange={(e) => setCustomRows(Number(e.target.value))}
                  aria-label="Table rows"
                  className="w-11 px-1.5 py-1 rounded border bg-transparent text-center"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
                <span style={{ color: 'var(--gd-muted)' }}>×</span>
                <input
                  type="number"
                  min={2}
                  max={12}
                  value={customCols}
                  onChange={(e) => setCustomCols(Number(e.target.value))}
                  aria-label="Table columns"
                  className="w-11 px-1.5 py-1 rounded border bg-transparent text-center"
                  style={{ borderColor: 'var(--gd-border)' }}
                />
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => insertBlankTable(customRows, customCols)}
                  className="ml-auto px-2 py-1 rounded-lg font-semibold cursor-pointer"
                  style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                >
                  Insert
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Contextual Table Row/Column Edit Controls */}
        {inTable && (
          <>
            <span className="w-px h-4 mx-0.5" style={{ backgroundColor: 'var(--gd-border)' }} />
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={addTableRow}
              className="px-2 py-1 rounded-lg border text-[11px] font-medium cursor-pointer"
              style={{ borderColor: 'var(--gd-border)' }}
              title="Add row below"
            >
              + Row
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={addTableCol}
              className="px-2 py-1 rounded-lg border text-[11px] font-medium cursor-pointer"
              style={{ borderColor: 'var(--gd-border)' }}
              title="Add column right"
            >
              + Col
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={deleteTableRow}
              className="px-2 py-1 rounded-lg border text-[11px] cursor-pointer hover:text-red-500"
              style={{ borderColor: 'var(--gd-border)' }}
              title="Delete current row"
            >
              - Row
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={deleteTableCol}
              className="px-2 py-1 rounded-lg border text-[11px] cursor-pointer hover:text-red-500"
              style={{ borderColor: 'var(--gd-border)' }}
              title="Delete current column"
            >
              - Col
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={deleteWholeTable}
              className="p-1.5 rounded-lg border cursor-pointer hover:text-red-500"
              style={{ borderColor: 'var(--gd-border)' }}
              title="Delete table"
              aria-label="Delete table"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>

      {/* WYSIWYG Editable Surface (no yellow outline, clean tables) */}
      <div className="overflow-x-auto">
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          data-placeholder={placeholder}
          onInput={syncMarkdown}
          onKeyUp={updateInTableState}
          onMouseUp={updateInTableState}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          className={`gd-rich-editor gd-no-focus-outline w-full text-sm bg-transparent leading-relaxed break-words ${minHeightClass}`}
        />
      </div>
    </div>
  );
};
