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

  return (
    <div className={`space-y-1.5 text-xs sm:text-sm leading-relaxed break-words ${className}`}>
      {lines.map((rawLine, idx) => {
        const trimmed = rawLine.trim();

        if (!trimmed) {
          return <div key={idx} className="h-1.5" aria-hidden="true" />;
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
          return (
            <div key={idx} className={sizeClass}>
              {renderInline(headingText, `h-${idx}`)}
            </div>
          );
        }

        // Checklist (- [ ] or - [x])
        const checkMatch = rawLine.match(/^\s*[-*]\s+\[([ xX])\]\s*(.*)$/);
        if (checkMatch) {
          const checked = checkMatch[1].toLowerCase() === 'x';
          const itemText = checkMatch[2];
          return (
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
            </div>
          );
        }

        // Bullet list (- item or * item)
        const bulletMatch = rawLine.match(/^\s*[-*•]\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span
                className="mt-[0.45em] w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: '#C89B3C' }}
                aria-hidden="true"
              />
              <span className="flex-1">{renderInline(bulletMatch[1], `ul-${idx}`)}</span>
            </div>
          );
        }

        // Numbered list (1. item)
        const numMatch = rawLine.match(/^\s*(\d+)\.\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span
                className="font-semibold text-[0.9em] min-w-[1.25rem] shrink-0"
                style={{ color: '#C89B3C' }}
              >
                {numMatch[1]}.
              </span>
              <span className="flex-1">{renderInline(numMatch[2], `ol-${idx}`)}</span>
            </div>
          );
        }

        // Blockquote (> quote)
        const quoteMatch = rawLine.match(/^\s*>\s*(.*)$/);
        if (quoteMatch) {
          return (
            <blockquote
              key={idx}
              className="pl-3 py-0.5 border-l-2 italic"
              style={{ borderColor: '#C89B3C', color: 'var(--gd-muted)' }}
            >
              {renderInline(quoteMatch[1], `q-${idx}`)}
            </blockquote>
          );
        }

        // Normal paragraph line
        return <p key={idx}>{renderInline(rawLine, `p-${idx}`)}</p>;
      })}
    </div>
  );
};
