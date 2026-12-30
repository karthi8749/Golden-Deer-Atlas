import React from 'react';
import { Check } from 'lucide-react';

interface FormattedNoteContentProps {
  content: string;
  className?: string;
  onToggleChecklist?: (lineIndex: number) => void;
}

/**
 * Safely parses inline markdown-like tokens (`**bold**`, `*italic*`,
 * `__underline__`, `~~strike~~`, `` `code` ``) into React elements
 * without any HTML injection.
 */
function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex =
    /(\*\*[^*\n]+?\*\*|__[^_\n]+?__|~~[^~\n]+?~~|`[^`\n]+?`|\*[^*\n]+?\*)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${tokenIdx++}`;

    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      nodes.push(
        <strong key={key} className="font-semibold">
          {renderInline(token.slice(2, -2), key)}
        </strong>,
      );
    } else if (token.startsWith('__') && token.endsWith('__') && token.length > 4) {
      nodes.push(
        <span key={key} className="underline underline-offset-2">
          {renderInline(token.slice(2, -2), key)}
        </span>,
      );
    } else if (token.startsWith('~~') && token.endsWith('~~') && token.length > 4) {
      nodes.push(
        <span key={key} className="line-through opacity-75">
          {renderInline(token.slice(2, -2), key)}
        </span>,
      );
    } else if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      nodes.push(
        <code
          key={key}
          className="px-1.5 py-0.5 rounded text-[0.88em] font-mono border"
          style={{
            backgroundColor: 'var(--gd-surface)',
            borderColor: 'var(--gd-border)',
          }}
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      nodes.push(
        <em key={key} className="italic">
          {renderInline(token.slice(1, -1), key)}
        </em>,
      );
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes.length > 0 ? nodes : [text];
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

export function toggleChecklistLine(content: string, lineIndex: number): string {
  const lines = content.split(/\r?\n/);
  if (lineIndex < 0 || lineIndex >= lines.length) return content;
  lines[lineIndex] = lines[lineIndex].replace(
    /^(\s*[-*]\s+\[)([ xX])(\]\s*.*)$/,
    (_, prefix: string, mark: string, suffix: string) =>
      `${prefix}${mark.toLowerCase() === 'x' ? ' ' : 'x'}${suffix}`,
  );
  return lines.join('\n');
}

export const FormattedNoteContent: React.FC<FormattedNoteContentProps> = ({
  content,
  className = '',
  onToggleChecklist,
}) => {
  const lines = content.split(/\r?\n/);
  const elements: React.ReactNode[] = [];

  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i];

    // GFM Markdown Table block
    if (
      rawLine.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const startIdx = i;
      const headerCells = parseTableRowCells(rawLine);
      const bodyRows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
        bodyRows.push(parseTableRowCells(lines[i]));
        i++;
      }
      const colCount = Math.max(headerCells.length, ...bodyRows.map((r) => r.length), 1);
      const padRow = (r: string[]) => {
        const out = [...r];
        while (out.length < colCount) out.push('');
        return out.slice(0, colCount);
      };

      const normHeader = padRow(headerCells);
      elements.push(
        <div
          key={`tbl-${startIdx}`}
          className="overflow-x-auto rounded-xl border my-2"
          style={{ borderColor: 'var(--gd-border)' }}
        >
          <table className="w-full border-collapse text-xs sm:text-sm">
            <thead>
              <tr style={{ backgroundColor: 'var(--gd-subtle)' }}>
                {normHeader.map((cell, ci) => (
                  <th
                    key={ci}
                    className="px-3 py-2 text-left font-semibold border-b border-r last:border-r-0 align-top"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    {renderInline(cell, `th-${startIdx}-${ci}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bodyRows.map((row, ri) => (
                <tr
                  key={ri}
                  className="border-b last:border-b-0"
                  style={{ borderColor: 'var(--gd-border)' }}
                >
                  {padRow(row).map((cell, ci) => (
                    <td
                      key={ci}
                      className="px-3 py-2 text-left border-r last:border-r-0 align-top"
                      style={{ borderColor: 'var(--gd-border)' }}
                    >
                      {renderInline(cell, `td-${startIdx}-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    const idx = i;
    i++;
    const trimmed = rawLine.trim();

    if (!trimmed) {
      elements.push(<div key={idx} className="h-1.5" aria-hidden="true" />);
      continue;
    }

    // Heading (#, ##, ###)
    const headingMatch = rawLine.match(/^\s*(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2];
      const sizeClass =
        level === 1
          ? 'text-base sm:text-lg font-bold pt-1'
          : level === 2
            ? 'text-sm sm:text-base font-semibold pt-0.5'
            : 'text-xs sm:text-sm font-semibold';
      elements.push(
        <div key={idx} className={sizeClass}>
          {renderInline(headingText, `h-${idx}`)}
        </div>,
      );
      continue;
    }

    // Checklist (- [ ] or - [x])
    const checkMatch = rawLine.match(/^\s*[-*]\s+\[([ xX])\]\s*(.*)$/);
    if (checkMatch) {
      const checked = checkMatch[1].toLowerCase() === 'x';
      const itemText = checkMatch[2];
      elements.push(
        <div key={idx} className="flex items-start gap-2 pl-0.5">
          <button
            type="button"
            disabled={!onToggleChecklist}
            onClick={() => onToggleChecklist?.(idx)}
            aria-label={checked ? 'Uncheck item' : 'Check item'}
            className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
              onToggleChecklist ? 'cursor-pointer hover:border-[#C89B3C]' : 'cursor-default'
            }`}
            style={{
              borderColor: checked ? '#C89B3C' : 'var(--gd-border)',
              backgroundColor: checked ? '#C89B3C' : 'transparent',
              color: '#0F1D36',
            }}
          >
            {checked && <Check className="w-3 h-3 stroke-[3]" />}
          </button>
          <span className={checked ? 'line-through opacity-65' : ''}>
            {renderInline(itemText, `chk-${idx}`)}
          </span>
        </div>,
      );
      continue;
    }

    // Bullet list (- item or * item)
    const bulletMatch = rawLine.match(/^\s*[-*•]\s+(.*)$/);
    if (bulletMatch) {
      elements.push(
        <div key={idx} className="flex items-start gap-2 pl-1">
          <span
            className="mt-[0.45em] w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: '#C89B3C' }}
            aria-hidden="true"
          />
          <span className="flex-1">{renderInline(bulletMatch[1], `ul-${idx}`)}</span>
        </div>,
      );
      continue;
    }

    // Numbered list (1. item)
    const numMatch = rawLine.match(/^\s*(\d+)\.\s+(.*)$/);
    if (numMatch) {
      elements.push(
        <div key={idx} className="flex items-start gap-2 pl-1">
          <span
            className="font-semibold text-[0.9em] min-w-[1.25rem] shrink-0"
            style={{ color: '#C89B3C' }}
          >
            {numMatch[1]}.
          </span>
          <span className="flex-1">{renderInline(numMatch[2], `ol-${idx}`)}</span>
        </div>,
      );
      continue;
    }

    // Blockquote (> quote)
    const quoteMatch = rawLine.match(/^\s*>\s*(.*)$/);
    if (quoteMatch) {
      elements.push(
        <blockquote
          key={idx}
          className="pl-3 py-0.5 border-l-2 italic"
          style={{ borderColor: '#C89B3C', color: 'var(--gd-muted)' }}
        >
          {renderInline(quoteMatch[1], `q-${idx}`)}
        </blockquote>,
      );
      continue;
    }

    // Normal paragraph line
    elements.push(<p key={idx}>{renderInline(rawLine, `p-${idx}`)}</p>);
  }

  return (
    <div className={`space-y-1.5 text-xs sm:text-sm leading-relaxed break-words ${className}`}>
      {elements}
    </div>
  );
};
