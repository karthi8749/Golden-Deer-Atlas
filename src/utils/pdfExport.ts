import { MediaAsset, ResearchEntry, SavedResource } from '../types/workspace';

export interface PdfExportOptions {
  categoryHeading: string;
  sideHeading: string;
  entries: ResearchEntry[];
  assets: MediaAsset[];
  resources: SavedResource[];
  getAssetBlobUrl: (assetId: string) => Promise<string | null>;
  categoryNamesById?: Record<string, string>;
  includeTimestamps?: boolean;
  includeLinks: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderInlineMarkdown(text: string): string {
  let out = escapeHtml(text);
  out = out.replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/__([^_\n]+?)__/g, '<u>$1</u>');
  out = out.replace(/~~([^~\n]+?)~~/g, '<del>$1</del>');
  out = out.replace(/`([^`\n]+?)`/g, '<code>$1</code>');
  out = out.replace(/\*([^*\n]+?)\*/g, '<em>$1</em>');
  return out;
}

function isPrintTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('-')) return false;
  const stripped = trimmed.replace(/^\|/, '').replace(/\|$/, '');
  const parts = stripped.split('|').map((p) => p.trim());
  return parts.length >= 2 && parts.every((p) => /^:?-{2,}:?$/.test(p));
}

function parsePrintTableCells(line: string): string[] {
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

function renderMarkdownToPrintHtml(content: string): string {
  if (!content.trim()) return '';
  const lines = content.split(/\r?\n/);
  const parts: string[] = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      parts.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      parts.push('</ol>');
      inOl = false;
    }
  };

  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i];

    // GFM Markdown Table block
    if (
      rawLine.includes('|') &&
      i + 1 < lines.length &&
      isPrintTableSeparator(lines[i + 1])
    ) {
      closeLists();
      const head = parsePrintTableCells(rawLine);
      const bodyRows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
        bodyRows.push(parsePrintTableCells(lines[i]));
        i++;
      }
      const colCount = Math.max(head.length, ...bodyRows.map((r) => r.length), 1);
      const padRow = (r: string[]) => {
        const out = [...r];
        while (out.length < colCount) out.push('');
        return out.slice(0, colCount);
      };
      const thead = `<thead><tr>${padRow(head)
        .map((c) => `<th>${renderInlineMarkdown(c)}</th>`)
        .join('')}</tr></thead>`;
      const tbody = `<tbody>${bodyRows
        .map((r) => `<tr>${padRow(r).map((c) => `<td>${renderInlineMarkdown(c)}</td>`).join('')}</tr>`)
        .join('')}</tbody>`;
      parts.push(`<table class="md-table">${thead}${tbody}</table>`);
      continue;
    }

    i++;
    const trimmed = rawLine.trim();
    if (!trimmed) {
      closeLists();
      parts.push('<div class="spacer"></div>');
      continue;
    }

    const headingMatch = rawLine.match(/^\s*(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      closeLists();
      const level = headingMatch[1].length;
      const tag = level === 1 ? 'h3' : 'h4';
      parts.push(`<${tag} class="md-h">${renderInlineMarkdown(headingMatch[2])}</${tag}>`);
      continue;
    }

    const checkMatch = rawLine.match(/^\s*[-*]\s+\[([ xX])\]\s*(.*)$/);
    if (checkMatch) {
      closeLists();
      const checked = checkMatch[1].toLowerCase() === 'x';
      parts.push(
        `<div class="checklist-item ${checked ? 'checked' : ''}"><span class="checkbox">${
          checked ? '✓' : ''
        }</span><span>${renderInlineMarkdown(checkMatch[2])}</span></div>`,
      );
      continue;
    }

    const ulMatch = rawLine.match(/^\s*[-*•]\s+(.*)$/);
    if (ulMatch) {
      if (inOl) {
        parts.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        parts.push('<ul>');
        inUl = true;
      }
      parts.push(`<li>${renderInlineMarkdown(ulMatch[1])}</li>`);
      continue;
    }

    const olMatch = rawLine.match(/^\s*\d+\.\s+(.*)$/);
    if (olMatch) {
      if (inUl) {
        parts.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        parts.push('<ol>');
        inOl = true;
      }
      parts.push(`<li>${renderInlineMarkdown(olMatch[1])}</li>`);
      continue;
    }

    const quoteMatch = rawLine.match(/^\s*>\s*(.*)$/);
    if (quoteMatch) {
      closeLists();
      parts.push(`<blockquote>${renderInlineMarkdown(quoteMatch[1])}</blockquote>`);
      continue;
    }

    closeLists();
    parts.push(`<p>${renderInlineMarkdown(rawLine)}</p>`);
  }

  closeLists();
  return parts.join('');
}

async function resolveUrlToDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function resolveImageDataUrl(
  assetId: string,
  getAssetBlobUrl: (id: string) => Promise<string | null>,
): Promise<string | null> {
  try {
    const url = await getAssetBlobUrl(assetId);
    if (!url) return null;
    if (url.startsWith('data:')) return url;
    return (await resolveUrlToDataUrl(url)) || url;
  } catch {
    return null;
  }
}

export async function printResearchNotesAsPdf(options: PdfExportOptions): Promise<void> {
  const {
    categoryHeading,
    sideHeading,
    entries,
    assets,
    resources,
    getAssetBlobUrl,
    categoryNamesById,
    includeTimestamps = false,
    includeLinks,
  } = options;

  const assetMap = new Map(assets.map((a) => [a.id, a]));
  const resourceMap = new Map(resources.map((r) => [r.id, r]));

  // Pre-resolve all attached images to data URLs so they print reliably
  const imageUrlByAssetId = new Map<string, string>();
  const uniqueImgIds = new Set<string>();
  for (const entry of entries) {
    for (const id of entry.linkedAssetIds) {
      const ast = assetMap.get(id);
      if (ast && ast.kind === 'image' && ast.mimeType !== 'image/svg+xml') {
        uniqueImgIds.add(id);
      }
    }
  }

  const [logoDataUrl] = await Promise.all([
    resolveUrlToDataUrl('./deer-logo.png'),
    ...Array.from(uniqueImgIds).map(async (id) => {
      const resolved = await resolveImageDataUrl(id, getAssetBlobUrl);
      if (resolved) imageUrlByAssetId.set(id, resolved);
    }),
  ]);

  const notesHtml = entries
    .map((entry, idx) => {
      const imageUrls = entry.linkedAssetIds
        .map((id) => ({ asset: assetMap.get(id), src: imageUrlByAssetId.get(id) }))
        .filter((x): x is { asset: MediaAsset; src: string } => Boolean(x.asset && x.src));

      const imagesHtml =
        imageUrls.length > 0
          ? `<div class="screenshots-grid">${imageUrls
              .map(
                ({ asset, src }) => `
              <figure class="screenshot-item">
                <img src="${src}" alt="${escapeHtml(asset.title || asset.filename || 'Image')}" />
              </figure>`,
              )
              .join('')}</div>`
          : '';

      const linkedResources = includeLinks
        ? entry.linkedResourceIds
            .map((id) => resourceMap.get(id))
            .filter((r): r is SavedResource => Boolean(r))
        : [];

      const linksHtml =
        linkedResources.length > 0
          ? `<div class="links-row">${linkedResources
              .map(
                (r) =>
                  `<span class="link-pill"><strong>${escapeHtml(r.title)}</strong>${
                    r.url ? `: ${escapeHtml(r.url)}` : ''
                  }</span>`,
              )
              .join('')}</div>`
          : '';

      const rationaleHtml = entry.decisionRationale
        ? `<div class="rationale-box"><strong>Decision Rationale:</strong> ${escapeHtml(
            entry.decisionRationale,
          )}</div>`
        : '';

      const fieldsHtml =
        entry.customFields.length > 0
          ? `<div class="fields-row">${entry.customFields
              .map(
                (cf) =>
                  `<span class="field-pill">${escapeHtml(cf.label)}: <strong>${escapeHtml(
                    cf.value,
                  )}</strong></span>`,
              )
              .join('')}</div>`
          : '';

      const timestampHtml = includeTimestamps
        ? `<div class="note-meta">Updated ${escapeHtml(
            new Date(entry.updatedAt).toLocaleString(),
          )}</div>`
        : '';

      const catName =
        entry.categoryId && categoryNamesById?.[entry.categoryId]
          ? categoryNamesById[entry.categoryId]
          : '';
      const categoryBadgeHtml = catName
        ? `<div class="note-cat-badge">${escapeHtml(catName)}</div>`
        : '';

      return `
        <section class="note-card">
          <div class="note-header">
            <span class="note-num">${idx + 1}.</span>
            <div class="note-title-wrap">
              ${categoryBadgeHtml}
              <h2 class="note-title">${escapeHtml(entry.title || 'Untitled Note')}</h2>
              ${timestampHtml}
            </div>
          </div>
          ${entry.content ? `<div class="note-body">${renderMarkdownToPrintHtml(entry.content)}</div>` : ''}
          ${rationaleHtml}
          ${fieldsHtml}
          ${imagesHtml}
          ${linksHtml}
        </section>
      `;
    })
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(categoryHeading || 'Golden Deer Atlas Notes')}</title>
  <style>
    @page {
      size: A4;
      margin: 0;
    }
    * {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      padding: 0 14mm;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0F1D36;
      background: #ffffff;
      line-height: 1.5;
      font-size: 13px;
    }
    .page-table {
      width: 100%;
      border-collapse: collapse;
    }
    .page-table thead {
      display: table-header-group;
    }
    .page-table tfoot {
      display: table-footer-group;
    }
    .page-margin-spacer {
      height: 14mm;
    }
    .doc-brand-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 10px;
      margin-bottom: 10px;
      border-bottom: 2px solid #C89B3C;
    }
    .doc-brand-left {
      display: flex;
      flex-direction: row;
      align-items: center;
      text-align: left;
      gap: 10px;
    }
    .doc-brand-logo {
      width: 92px;
      height: 92px;
      object-fit: contain;
      display: block;
    }
    .doc-brand-name {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.18em;
      color: #C89B3C;
      text-transform: uppercase;
      line-height: 1.1;
    }
    .doc-brand-sub {
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.26em;
      color: #0F1D36;
      text-transform: uppercase;
      margin-top: 1px;
    }
    .doc-count-pill {
      font-size: 11px;
      font-weight: 600;
      color: #0F1D36;
      background: #fef9ec;
      border: 1px solid #e6d39c;
      border-radius: 999px;
      padding: 3px 10px;
      white-space: nowrap;
    }
    .doc-header {
      padding: 0 0 8px;
      margin-bottom: 10px;
    }
    .doc-title {
      margin: 0;
      font-size: 21px;
      font-weight: 800;
      color: #0F1D36;
      letter-spacing: -0.02em;
    }
    .doc-side-heading {
      margin: 4px 0 0;
      font-size: 13px;
      font-weight: 600;
      color: #9A701E;
    }
    .note-card {
      border: 1px solid #e6dcc3;
      border-left: 4px solid #C89B3C;
      border-radius: 12px;
      padding: 16px 18px;
      margin-bottom: 14px;
      background: #ffffff;
    }
    .note-card + .note-card {
      page-break-before: always;
      break-before: page;
    }
    .note-cat-badge {
      display: inline-block;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #9A701E;
      background: #fef9ec;
      border: 1px solid #f0dfb0;
      border-radius: 4px;
      padding: 1px 6px;
      margin-bottom: 4px;
    }
    .note-header {
      display: flex;
      align-items: flex-start;
      gap: 9px;
      padding-bottom: 10px;
      margin-bottom: 10px;
      border-bottom: 1px solid #f1ece0;
      break-after: avoid;
    }
    .note-num {
      font-weight: 800;
      font-size: 15px;
      color: #C89B3C;
    }
    .note-title {
      margin: 0;
      font-size: 15px;
      font-weight: 700;
      color: #0F1D36;
    }
    .note-meta {
      font-size: 11px;
      color: #64748b;
      margin-top: 2px;
    }
    .note-body {
      font-size: 13px;
      color: #1e293b;
    }
    .note-body p {
      margin: 0 0 6px;
    }
    .note-body .spacer {
      height: 6px;
    }
    .note-body .md-h {
      margin: 8px 0 4px;
      font-size: 14px;
      font-weight: 700;
      color: #0F1D36;
    }
    .note-body ul, .note-body ol {
      margin: 4px 0 8px;
      padding-left: 20px;
    }
    .note-body li {
      margin-bottom: 3px;
    }
    .note-body blockquote {
      margin: 6px 0;
      padding-left: 10px;
      border-left: 3px solid #C89B3C;
      color: #475569;
      font-style: italic;
    }
    .note-body code {
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 1px 4px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11.5px;
    }
    .note-body .md-table {
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0 10px;
      font-size: 12px;
      border: 1px solid #cbd5e1;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .note-body .md-table th,
    .note-body .md-table td {
      border: 1px solid #cbd5e1;
      padding: 6px 9px;
      text-align: left;
      vertical-align: top;
    }
    .note-body .md-table th {
      background: #fef9ec;
      color: #0F1D36;
      font-weight: 700;
    }
    .checklist-item {
      display: flex;
      align-items: flex-start;
      gap: 7px;
      margin-bottom: 4px;
    }
    .checklist-item.checked span:last-child {
      text-decoration: line-through;
      color: #64748b;
    }
    .checkbox {
      width: 13px;
      height: 13px;
      border: 1.5px solid #C89B3C;
      border-radius: 3px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 10px;
      font-weight: 700;
      color: #0F1D36;
      background: transparent;
      margin-top: 2px;
      flex-shrink: 0;
    }
    .checklist-item.checked .checkbox {
      background: #C89B3C;
    }
    .rationale-box {
      margin-top: 8px;
      padding: 7px 10px;
      border-radius: 6px;
      background: #fef9ec;
      border: 1px solid #f0dfb0;
      font-size: 11.5px;
      color: #334155;
    }
    .fields-row, .links-row {
      margin-top: 8px;
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .field-pill, .link-pill {
      font-size: 11px;
      color: #334155;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 2px 8px;
    }
    .screenshots-grid {
      margin-top: 12px;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .screenshot-item {
      margin: 0;
      height: 185px;
      border: 1.5px solid #d6c7a1;
      border-radius: 10px;
      padding: 6px;
      overflow: hidden;
      background: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .screenshot-item img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
      background: #ffffff;
    }
  </style>
</head>
<body>
  <table class="page-table">
    <thead><tr><td><div class="page-margin-spacer"></div></td></tr></thead>
    <tfoot><tr><td><div class="page-margin-spacer"></div></td></tr></tfoot>
    <tbody>
      <tr>
        <td>
          <div class="doc-brand-bar">
            <div class="doc-brand-left">
              ${
                logoDataUrl
                  ? `<img src="${logoDataUrl}" alt="Golden Deer" class="doc-brand-logo" />`
                  : ''
              }
              <div>
                <div class="doc-brand-name">GOLDEN DEER</div>
                <div class="doc-brand-sub">Atlas</div>
              </div>
            </div>
            <div class="doc-count-pill">${entries.length} ${entries.length === 1 ? 'Note' : 'Notes'}</div>
          </div>
          <header class="doc-header">
            <h1 class="doc-title">${escapeHtml(categoryHeading || 'Research Notes')}</h1>
            ${
              sideHeading.trim()
                ? `<p class="doc-side-heading">${escapeHtml(sideHeading.trim())}</p>`
                : ''
            }
          </header>
          <main>${notesHtml}</main>
        </td>
      </tr>
    </tbody>
  </table>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const triggerPrint = () => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1000);
  };

  const imgs = Array.from(doc.images);
  if (imgs.length === 0) {
    setTimeout(triggerPrint, 100);
  } else {
    Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((resolve) => {
              img.onload = () => resolve();
              img.onerror = () => resolve();
            }),
      ),
    ).then(() => setTimeout(triggerPrint, 120));
  }
}
