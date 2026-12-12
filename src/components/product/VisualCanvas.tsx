import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  GitFork,
  Grid,
  Maximize2,
  Plus,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { CanvasNode, CanvasNodeType, Product } from '../../types/workspace';
import { createId } from '../../utils/id';
import { AssetPreview } from '../common/AssetPreview';

const NODE_META: Record<CanvasNodeType, { label: string; border: string; badgeBg: string; badgeText: string }> = {
  box: { label: 'Research Box', border: '#C89B3C', badgeBg: 'var(--gd-gold-soft)', badgeText: 'var(--gd-gold-strong)' },
  note: { label: 'Note', border: 'var(--gd-border)', badgeBg: 'var(--gd-subtle)', badgeText: 'var(--gd-text)' },
  link: { label: 'Link', border: '#2563EB', badgeBg: 'rgba(37,99,235,0.12)', badgeText: '#2563EB' },
  image: { label: 'Image', border: '#7A5640', badgeBg: 'var(--gd-brown-soft)', badgeText: 'var(--gd-brown)' },
  question: { label: 'Question', border: '#D97706', badgeBg: 'rgba(217,119,6,0.12)', badgeText: '#D97706' },
  decision: { label: 'Decision', border: '#15803D', badgeBg: 'rgba(21,128,61,0.13)', badgeText: 'var(--gd-success)' },
  supplier: { label: 'Supplier / Buyer', border: '#7A5640', badgeBg: 'var(--gd-brown-soft)', badgeText: 'var(--gd-brown)' },
  frame: { label: 'Group', border: 'var(--gd-muted)', badgeBg: 'var(--gd-subtle)', badgeText: 'var(--gd-muted)' },
};

const NODE_W = 230;
const NODE_H = 120;

export const VisualCanvas: React.FC<{ product: Product }> = ({ product }) => {
  const {
    data,
    addCanvasNode,
    updateCanvasNode,
    deleteCanvasNode,
    addCanvasEdge,
    deleteCanvasEdge,
    notify,
  } = useWorkspace();

  const nodes = useMemo(
    () => data.canvasNodes.filter((n) => n.productId === product.id),
    [data.canvasNodes, product.id],
  );
  const edges = useMemo(
    () => data.canvasEdges.filter((e) => e.productId === product.id),
    [data.canvasEdges, product.id],
  );

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 20, y: 20 });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectMode, setConnectMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [importDrawerOpen, setImportDrawerOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    kind: 'pan' | 'node';
    nodeId?: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;

  const createQuickNode = (type: CanvasNodeType) => {
    const offset = nodes.length * 26;
    const node = addCanvasNode({
      productId: product.id,
      type,
      title: `New ${NODE_META[type].label}`,
      body: '',
      x: Math.round((80 - pan.x + (offset % 240)) / zoom),
      y: Math.round((70 - pan.y + (offset % 180)) / zoom),
      customFields: [],
    });
    setSelectedNodeId(node.id);
  };

  const handlePointerDownCanvas = (e: React.PointerEvent) => {
    if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.canvasBg) return;
    dragRef.current = {
      kind: 'pan',
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: pan.x,
      origY: pan.y,
      moved: false,
    };
  };

  const handlePointerDownNode = (e: React.PointerEvent, node: CanvasNode) => {
    e.stopPropagation();
    if (connectMode) {
      if (!connectSourceId) {
        setConnectSourceId(node.id);
        notify('Now tap the target card to draw the arrow.', 'info');
      } else if (connectSourceId !== node.id) {
        const label = window.prompt('Optional arrow label (e.g. verifies, supplies, leads to):', '') ?? '';
        addCanvasEdge({
          productId: product.id,
          fromNodeId: connectSourceId,
          toNodeId: node.id,
          label: label.trim() || undefined,
          style: 'solid',
        });
        setConnectSourceId(null);
        setConnectMode(false);
        notify('Connected cards.', 'success');
      } else {
        setConnectSourceId(null);
      }
      return;
    }

    dragRef.current = {
      kind: 'node',
      nodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: node.x,
      origY: node.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startClientX;
    const dy = e.clientY - d.startClientY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) d.moved = true;

    if (d.kind === 'pan') {
      setPan({ x: d.origX + dx, y: d.origY + dy });
    } else if (d.kind === 'node' && d.nodeId) {
      updateCanvasNode(d.nodeId, {
        x: Math.max(0, Math.round(d.origX + dx / zoom)),
        y: Math.max(0, Math.round(d.origY + dy / zoom)),
      });
    }
  };

  const handlePointerUp = () => {
    const d = dragRef.current;
    if (d?.kind === 'node' && d.nodeId && !d.moved) {
      setSelectedNodeId(d.nodeId);
    }
    dragRef.current = null;
  };

  const autoArrange = () => {
    const cols = 3;
    nodes.forEach((n, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      updateCanvasNode(n.id, { x: 48 + col * 280, y: 48 + row * 190 });
    });
    setPan({ x: 16, y: 16 });
    setZoom(1);
    notify('Arranged cards neatly.', 'info');
  };

  const productEntries = data.entries.filter((e) => e.productId === product.id);
  const productAssets = data.assets.filter((a) => a.productId === product.id);
  const productLinks = data.resources.filter((r) => r.productId === product.id);

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div
        className="rounded-2xl p-3 border flex flex-wrap items-center justify-between gap-2 text-xs"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => createQuickNode('box')}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer"
            style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Box</span>
          </button>
          <button
            type="button"
            onClick={() => createQuickNode('note')}
            className="px-2.5 py-1.5 rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--gd-border)' }}
          >
            + Note
          </button>
          <button
            type="button"
            onClick={() => createQuickNode('question')}
            className="px-2.5 py-1.5 rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--gd-border)' }}
          >
            + Question
          </button>
          <button
            type="button"
            onClick={() => createQuickNode('decision')}
            className="px-2.5 py-1.5 rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--gd-border)' }}
          >
            + Decision
          </button>
          <button
            type="button"
            onClick={() => setImportDrawerOpen((v) => !v)}
            className="px-2.5 py-1.5 rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
          >
            Add Saved Item
          </button>
          <button
            type="button"
            onClick={() => {
              setConnectMode((v) => !v);
              setConnectSourceId(null);
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-medium cursor-pointer"
            style={{
              backgroundColor: connectMode ? 'var(--gd-navy)' : 'var(--gd-card)',
              borderColor: connectMode ? 'var(--gd-gold)' : 'var(--gd-border)',
              color: connectMode ? '#FFFFFF' : 'var(--gd-text)',
            }}
          >
            <GitFork className="w-3.5 h-3.5" />
            <span>{connectMode ? (connectSourceId ? 'Select Target...' : 'Select Source...') : 'Connect'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={autoArrange}
            className="p-1.5 rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--gd-border)' }}
            title="Auto-arrange cards"
          >
            <Grid className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
            className="p-1.5 rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--gd-border)' }}
            title="Zoom out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="px-1.5 font-mono">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(2))))}
            className="p-1.5 rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--gd-border)' }}
            title="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 20, y: 20 });
            }}
            className="p-1.5 rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--gd-border)' }}
            title="Reset view"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Picker to place existing Notes / Images / Links onto Canvas */}
      {importDrawerOpen && (
        <div
          className="rounded-2xl p-3.5 border text-xs space-y-2.5"
          style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-gold)' }}
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold">Place existing {product.name} items onto Canvas</span>
            <button type="button" onClick={() => setImportDrawerOpen(false)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {productEntries.map((ent) => (
              <button
                key={ent.id}
                type="button"
                onClick={() => {
                  addCanvasNode({
                    productId: product.id,
                    type: ent.entryType === 'decision' ? 'decision' : ent.entryType === 'question' ? 'question' : 'box',
                    title: ent.title,
                    body: ent.content.slice(0, 120),
                    x: 80 + ((nodes.length * 45) % 400),
                    y: 70 + ((nodes.length * 45) % 240),
                    linkedEntryId: ent.id,
                    customFields: ent.customFields,
                  });
                  setImportDrawerOpen(false);
                }}
                className="px-2.5 py-1 rounded-lg border cursor-pointer hover:opacity-80"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
              >
                + Note: {ent.title}
              </button>
            ))}
            {productAssets.map((ast) => (
              <button
                key={ast.id}
                type="button"
                onClick={() => {
                  addCanvasNode({
                    productId: product.id,
                    type: 'image',
                    title: ast.title,
                    body: ast.caption || ast.filename,
                    x: 80 + ((nodes.length * 45) % 400),
                    y: 70 + ((nodes.length * 45) % 240),
                    linkedAssetId: ast.id,
                    customFields: [],
                  });
                  setImportDrawerOpen(false);
                }}
                className="px-2.5 py-1 rounded-lg border cursor-pointer hover:opacity-80"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
              >
                + File: {ast.title}
              </button>
            ))}
            {productLinks.map((lnk) => (
              <button
                key={lnk.id}
                type="button"
                onClick={() => {
                  addCanvasNode({
                    productId: product.id,
                    type: 'link',
                    title: lnk.title,
                    body: lnk.takeaway || lnk.url,
                    x: 80 + ((nodes.length * 45) % 400),
                    y: 70 + ((nodes.length * 45) % 240),
                    linkedResourceId: lnk.id,
                    customFields: [{ id: createId('cf'), label: 'URL', value: lnk.url, type: 'url' }],
                  });
                  setImportDrawerOpen(false);
                }}
                className="px-2.5 py-1 rounded-lg border cursor-pointer hover:opacity-80"
                style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
              >
                + Link: {lnk.title}
              </button>
            ))}
            {productEntries.length === 0 && productAssets.length === 0 && productLinks.length === 0 && (
              <span style={{ color: 'var(--gd-muted)' }}>
                No existing notes, links, or images in {product.name} yet — create cards directly with + Box / + Note above.
              </span>
            )}
          </div>
        </div>
      )}

      {/* Main Board + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div
          ref={containerRef}
          data-canvas-bg="true"
          onPointerDown={handlePointerDownCanvas}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`${
            selectedNode ? 'lg:col-span-8' : 'lg:col-span-12'
          } rounded-2xl border gd-canvas-grid relative overflow-hidden touch-none select-none`}
          style={{
            borderColor: 'var(--gd-border)',
            height: '520px',
            backgroundColor: 'var(--gd-bg)',
            cursor: dragRef.current?.kind === 'pan' ? 'grabbing' : 'grab',
          }}
        >
          {nodes.length === 0 && (
            <div
              data-canvas-bg="true"
              className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center pointer-events-none"
            >
              <div className="text-sm font-semibold">Visual Canvas for {product.name}</div>
              <p className="text-xs max-w-sm mt-1" style={{ color: 'var(--gd-muted)' }}>
                Click <strong>+ Box</strong>, <strong>+ Note</strong>, or <strong>Add Saved Item</strong> to visually map your ideas, images, suppliers, and decisions. Drag anywhere to move!
              </p>
            </div>
          )}

          {/* Transform Layer */}
          <div
            data-canvas-bg="true"
            className="absolute inset-0 origin-top-left"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            }}
          >
            {/* SVG Edges */}
            <svg className="overflow-visible absolute top-0 left-0 w-1 h-1 pointer-events-none">
              <defs>
                <marker id="gd-arrow" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto">
                  <path d="M0,0 L9,4.5 L0,9 Z" fill="#C89B3C" />
                </marker>
              </defs>
              {edges.map((edge) => {
                const from = nodes.find((n) => n.id === edge.fromNodeId);
                const to = nodes.find((n) => n.id === edge.toNodeId);
                if (!from || !to) return null;
                const x1 = from.x + NODE_W / 2;
                const y1 = from.y + NODE_H / 2;
                const x2 = to.x + NODE_W / 2;
                const y2 = to.y + NODE_H / 2;
                const midX = (x1 + x2) / 2;
                const midY = (y1 + y2) / 2;
                const c1x = x1 + (x2 - x1) * 0.4;
                const c2x = x2 - (x2 - x1) * 0.4;

                return (
                  <g key={edge.id}>
                    <path
                      d={`M ${x1} ${y1} C ${c1x} ${y1}, ${c2x} ${y2}, ${x2} ${y2}`}
                      stroke="#C89B3C"
                      strokeWidth="2.2"
                      strokeDasharray={edge.style === 'dashed' ? '6 4' : undefined}
                      fill="none"
                      markerEnd="url(#gd-arrow)"
                    />
                    {edge.label && (
                      <g transform={`translate(${midX}, ${midY})`}>
                        <rect
                          x={-(edge.label.length * 3.8 + 10)}
                          y={-11}
                          width={edge.label.length * 7.6 + 20}
                          height={22}
                          rx={6}
                          fill="#0F1D36"
                        />
                        <text
                          textAnchor="middle"
                          dy="4"
                          fill="#E0B85C"
                          fontSize="11"
                          fontWeight="600"
                        >
                          {edge.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Draggable Nodes */}
            {nodes.map((node) => {
              const meta = NODE_META[node.type] || NODE_META.box;
              const isSelected = node.id === selectedNodeId || node.id === connectSourceId;
              const linkedAsset = node.linkedAssetId
                ? data.assets.find((a) => a.id === node.linkedAssetId)
                : undefined;

              return (
                <div
                  key={node.id}
                  onPointerDown={(e) => handlePointerDownNode(e, node)}
                  className="absolute rounded-2xl p-3 border shadow-sm cursor-move flex flex-col gap-1.5 transition-shadow"
                  style={{
                    left: node.x,
                    top: node.y,
                    width: NODE_W,
                    minHeight: NODE_H,
                    backgroundColor: 'var(--gd-card)',
                    borderColor: isSelected ? '#C89B3C' : meta.border,
                    boxShadow: isSelected ? '0 0 0 2px rgba(200,155,60,0.35)' : undefined,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="px-2 py-0.5 rounded-md text-[10px] font-semibold"
                      style={{ backgroundColor: meta.badgeBg, color: meta.badgeText }}
                    >
                      {meta.label}
                    </span>
                    <ArrowRight className="w-3 h-3 opacity-35" />
                  </div>

                  {linkedAsset && (
                    <div className="rounded-lg overflow-hidden border" style={{ borderColor: 'var(--gd-border)' }}>
                      <AssetPreview asset={linkedAsset} className="w-full h-20 object-cover" />
                    </div>
                  )}

                  <div className="text-xs font-semibold leading-snug line-clamp-2">{node.title}</div>
                  {node.body && (
                    <div className="text-[11px] line-clamp-3 leading-relaxed" style={{ color: 'var(--gd-muted)' }}>
                      {node.body}
                    </div>
                  )}

                  {node.customFields.length > 0 && (
                    <div className="pt-1 border-t flex flex-wrap gap-1" style={{ borderColor: 'var(--gd-border)' }}>
                      {node.customFields.slice(0, 2).map((cf) => (
                        <span
                          key={cf.id}
                          className="px-1.5 py-0.5 rounded text-[10px]"
                          style={{ backgroundColor: 'var(--gd-subtle)' }}
                        >
                          {cf.label}: <strong>{cf.value}</strong>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Node Inspector Drawer */}
        {selectedNode && (
          <div
            className="lg:col-span-4 rounded-2xl p-4 border space-y-3 text-xs h-fit"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold text-sm">Edit Canvas Card</span>
              <button
                type="button"
                onClick={() => setSelectedNodeId(null)}
                className="p-1 rounded-lg cursor-pointer"
                style={{ color: 'var(--gd-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Card Type</span>
              <select
                value={selectedNode.type}
                onChange={(e) => updateCanvasNode(selectedNode.id, { type: e.target.value as CanvasNodeType })}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              >
                {Object.entries(NODE_META).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Title</span>
              <input
                type="text"
                value={selectedNode.title}
                onChange={(e) => updateCanvasNode(selectedNode.id, { title: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>

            <label className="space-y-1 block">
              <span style={{ color: 'var(--gd-muted)' }}>Details / Notes</span>
              <textarea
                rows={4}
                value={selectedNode.body}
                onChange={(e) => updateCanvasNode(selectedNode.id, { body: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </label>

            {/* Connections on this node */}
            {edges.some((ed) => ed.fromNodeId === selectedNode.id || ed.toNodeId === selectedNode.id) && (
              <div className="space-y-1.5 pt-1">
                <span style={{ color: 'var(--gd-muted)' }}>Connections</span>
                {edges
                  .filter((ed) => ed.fromNodeId === selectedNode.id || ed.toNodeId === selectedNode.id)
                  .map((ed) => {
                    const otherId = ed.fromNodeId === selectedNode.id ? ed.toNodeId : ed.fromNodeId;
                    const other = nodes.find((n) => n.id === otherId);
                    return (
                      <div
                        key={ed.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border"
                        style={{ borderColor: 'var(--gd-border)', backgroundColor: 'var(--gd-subtle)' }}
                      >
                        <span className="truncate">
                          {ed.fromNodeId === selectedNode.id ? '→ ' : '← '}
                          {other?.title || 'Card'}
                          {ed.label ? ` (${ed.label})` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteCanvasEdge(ed.id)}
                          className="text-red-500 cursor-pointer"
                          title="Remove connection"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
              </div>
            )}

            <div className="pt-2 flex justify-between items-center border-t" style={{ borderColor: 'var(--gd-border)' }}>
              <button
                type="button"
                onClick={() => {
                  deleteCanvasNode(selectedNode.id);
                  setSelectedNodeId(null);
                }}
                className="flex items-center gap-1 text-red-500 font-medium cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove Card</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedNodeId(null)}
                className="px-3 py-1.5 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
