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

  for (const rawLine of lines) {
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

async function resolveImageDataUrl(
  assetId: string,
  getAssetBlobUrl: (id: string) => Promise<string | null>,
): Promise<string | null> {
  try {
    const url = await getAssetBlobUrl(assetId);
    if (!url) return null;
    if (url.startsWith('data:')) return url;
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(url);
      reader.readAsDataURL(blob);
    });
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

  await Promise.all(
    Array.from(uniqueImgIds).map(async (id) => {
      const resolved = await resolveImageDataUrl(id, getAssetBlobUrl);
      if (resolved) imageUrlByAssetId.set(id, resolved);
    }),
  );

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
    .doc-header {
      border-left: 5px solid #C89B3C;
      padding: 4px 0 12px 14px;
      margin-bottom: 18px;
      border-bottom: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
    }
    .doc-title {
      margin: 0;
      font-size: 22px;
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
    .doc-meta {
      text-align: right;
      font-size: 11px;
      color: #64748b;
      white-space: nowrap;
    }
    .note-card {
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 14px 16px;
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
      margin-bottom: 3px;
    }
    .note-header {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin-bottom: 8px;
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
      margin-top: 10px;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 10px;
    }
    .screenshot-item {
      margin: 0;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      overflow: hidden;
      background: #f8fafc;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .screenshot-item img {
      display: block;
      width: 100%;
      max-height: 260px;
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
          <header class="doc-header">
            <div>
              <h1 class="doc-title">${escapeHtml(categoryHeading || 'Research Notes')}</h1>
              ${
                sideHeading.trim()
                  ? `<p class="doc-side-heading">${escapeHtml(sideHeading.trim())}</p>`
                  : ''
              }
            </div>
            <div class="doc-meta">
              <div><strong>Golden Deer Atlas</strong></div>
              <div>${entries.length} ${entries.length === 1 ? 'note' : 'notes'} • ${escapeHtml(
                new Date().toLocaleDateString(),
              )}</div>
            </div>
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
