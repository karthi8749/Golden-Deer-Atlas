import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Eraser,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Maximize2,
  Minimize2,
  MousePointer2,
  PenTool,
  Plus,
  StickyNote,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { CanvasNode, CanvasNodeType, CustomField, Product } from '../../types/workspace';
import { createId } from '../../utils/id';
import { AssetPreview } from '../common/AssetPreview';

type ToolMode = 'move' | 'draw' | 'erase' | 'connect';

const NODE_BADGE: Record<CanvasNodeType, { label: string; border: string; bg: string; color: string }> = {
  box: { label: 'Note', border: '#C89B3C', bg: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' },
  note: { label: 'Note', border: 'var(--gd-border)', bg: 'var(--gd-subtle)', color: 'var(--gd-muted)' },
  link: { label: 'Link', border: '#2563EB', bg: 'rgba(37,99,235,0.12)', color: '#2563EB' },
  image: { label: 'Image', border: '#7A5640', bg: 'var(--gd-brown-soft)', color: 'var(--gd-brown)' },
  question: { label: 'Question', border: '#D97706', bg: 'rgba(217,119,6,0.12)', color: '#D97706' },
  decision: { label: 'Decision', border: '#15803D', bg: 'rgba(21,128,61,0.13)', color: 'var(--gd-success)' },
  supplier: { label: 'Supplier', border: '#7A5640', bg: 'var(--gd-brown-soft)', color: 'var(--gd-brown)' },
  frame: { label: 'Group', border: 'var(--gd-muted)', bg: 'var(--gd-subtle)', color: 'var(--gd-muted)' },
};

const PEN_COLORS = [
  { name: 'Gold', hex: '#C89B3C' },
  { name: 'Navy', hex: '#1E3A8A' },
  { name: 'Red', hex: '#DC2626' },
  { name: 'Green', hex: '#15803D' },
];

const CARD_W = 240;
const CARD_MIN_H = 112;

export const VisualCanvas: React.FC<{
  product: Product;
  categoryId?: string;
}> = ({ product, categoryId }) => {
  const {
    data,
    addCanvasNode,
    updateCanvasNode,
    deleteCanvasNode,
    addCanvasEdge,
    deleteCanvasEdge,
    addCanvasStroke,
    deleteCanvasStroke,
    addResource,
    uploadAsset,
    notify,
  } = useWorkspace();

  const nodes = useMemo(
    () =>
      data.canvasNodes.filter(
        (n) => n.productId === product.id && (!categoryId || !n.categoryId || n.categoryId === categoryId),
      ),
    [categoryId, data.canvasNodes, product.id],
  );

  const edges = useMemo(
    () =>
      data.canvasEdges.filter(
        (e) => e.productId === product.id && (!categoryId || !e.categoryId || e.categoryId === categoryId),
      ),
    [categoryId, data.canvasEdges, product.id],
  );

  const strokes = useMemo(
    () =>
      (data.canvasStrokes || []).filter(
        (s) => s.productId === product.id && (!categoryId || !s.categoryId || s.categoryId === categoryId),
      ),
    [categoryId, data.canvasStrokes, product.id],
  );

  const [tool, setTool] = useState<ToolMode>('move');
  const [penColor, setPenColor] = useState('#C89B3C');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 24, y: 24 });
  const [fullscreen, setFullscreen] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [portDragLine, setPortDragLine] = useState<{
    fromId: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);
  const [liveStroke, setLiveStroke] = useState<Array<{ x: number; y: number }> | null>(null);

  // Quick Link Popover
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkNote, setLinkNote] = useState('');

  const boardRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const dragRef = useRef<{
    kind: 'pan' | 'node' | 'draw' | 'port';
    nodeId?: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  // Escape exits fullscreen or editing cleanly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingId) setEditingId(null);
        else if (connectFromId) {
          setConnectFromId(null);
          setTool('move');
        } else if (fullscreen) setFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [connectFromId, editingId, fullscreen]);

  // Ctrl+V paste screenshot directly onto canvas!
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            const uploaded = await uploadAsset(file, {
              title: `Canvas image ${new Date().toLocaleTimeString()}`,
              productId: product.id,
              categoryId,
            });
            addCanvasNode({
              productId: product.id,
              categoryId,
              type: 'image',
              title: uploaded.title,
              body: '',
              x: Math.round((80 - pan.x) / zoom),
              y: Math.round((80 - pan.y) / zoom),
              linkedAssetId: uploaded.id,
              customFields: [],
            });
            notify('Pasted image onto canvas.', 'success');
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [addCanvasNode, categoryId, notify, pan.x, pan.y, product.id, uploadAsset, zoom]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.round((clientX - rect.left - pan.x) / zoom),
      y: Math.round((clientY - rect.top - pan.y) / zoom),
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    const isBg = target === e.currentTarget || Boolean(target.dataset.canvasBg);

    if (tool === 'draw') {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      setLiveStroke([pt]);
      dragRef.current = {
        kind: 'draw',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: 0,
        origY: 0,
        moved: false,
      };
      return;
    }

    if (!isBg) return;
    setSelectedId(null);
    if (editingId) setEditingId(null);

    dragRef.current = {
      kind: 'pan',
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: pan.x,
      origY: pan.y,
      moved: false,
    };
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent) => {
    if (tool !== 'move') return;
    const target = e.target as HTMLElement;
    if (target !== e.currentTarget && !target.dataset.canvasBg) return;
    const pt = toCanvasCoords(e.clientX, e.clientY);
    const created = addCanvasNode({
      productId: product.id,
      categoryId,
      type: 'box',
      title: 'New Note',
      body: '',
      x: Math.max(10, pt.x - CARD_W / 2),
      y: Math.max(10, pt.y - 40),
      customFields: [],
    });
    setSelectedId(created.id);
    setEditingId(created.id);
  };

  const handleCardPointerDown = (e: React.PointerEvent, node: CanvasNode) => {
    if (tool === 'draw' || editingId === node.id) return;
    e.stopPropagation();

    if (tool === 'erase') {
      deleteCanvasNode(node.id);
      if (selectedId === node.id) setSelectedId(null);
      return;
    }

    if (tool === 'connect') {
      if (!connectFromId) {
        setConnectFromId(node.id);
        notify('Now tap the target card to connect.', 'info');
      } else if (connectFromId !== node.id) {
        addCanvasEdge({
          productId: product.id,
          categoryId,
          fromNodeId: connectFromId,
          toNodeId: node.id,
          style: 'solid',
        });
        setConnectFromId(null);
        setTool('move');
      } else {
        setConnectFromId(null);
      }
      return;
    }

    setSelectedId(node.id);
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

  const handlePortPointerDown = (e: React.PointerEvent, node: CanvasNode, ox: number, oy: number) => {
    e.stopPropagation();
    const x1 = node.x + ox;
    const y1 = node.y + oy;
    setPortDragLine({ fromId: node.id, x1, y1, x2: x1, y2: y1 });
    dragRef.current = {
      kind: 'port',
      nodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: x1,
      origY: y1,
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
    } else if (d.kind === 'draw') {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      setLiveStroke((prev) => (prev ? [...prev, pt] : [pt]));
    } else if (d.kind === 'port' && portDragLine) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      setPortDragLine({ ...portDragLine, x2: pt.x, y2: pt.y });
    }
  };

  const handlePointerUp = () => {
    const d = dragRef.current;
    if (d?.kind === 'draw' && liveStroke && liveStroke.length > 1) {
      addCanvasStroke({
        productId: product.id,
        categoryId,
        points: liveStroke,
        color: penColor,
        width: 3,
      });
    }
    if (d?.kind === 'port' && portDragLine) {
      const target = nodes.find(
        (n) =>
          n.id !== portDragLine.fromId &&
          portDragLine.x2 >= n.x - 16 &&
          portDragLine.x2 <= n.x + CARD_W + 16 &&
          portDragLine.y2 >= n.y - 16 &&
          portDragLine.y2 <= n.y + CARD_MIN_H + 60,
      );
      if (target) {
        addCanvasEdge({
          productId: product.id,
          categoryId,
          fromNodeId: portDragLine.fromId,
          toNodeId: target.id,
          style: 'solid',
        });
      }
    }
    setLiveStroke(null);
    setPortDragLine(null);
    dragRef.current = null;
  };

  const createNoteCard = (type: CanvasNodeType = 'box') => {
    const offset = (nodes.length % 6) * 28;
    const created = addCanvasNode({
      productId: product.id,
      categoryId,
      type,
      title: type === 'question' ? 'Question?' : type === 'decision' ? 'Decision' : 'New Note',
      body: '',
      x: Math.max(16, Math.round((70 - pan.x + offset) / zoom)),
      y: Math.max(16, Math.round((60 - pan.y + offset) / zoom)),
      customFields: [],
    });
    setTool('move');
    setSelectedId(created.id);
    setEditingId(created.id);
  };

  const handleImageDropOrUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    let i = 0;
    for (const file of Array.from(files)) {
      const uploaded = await uploadAsset(file, {
        title: file.name.replace(/\.[^.]+$/, ''),
        productId: product.id,
        categoryId,
      });
      addCanvasNode({
        productId: product.id,
        categoryId,
        type: uploaded.kind === 'image' ? 'image' : 'note',
        title: uploaded.title,
        body: '',
        x: Math.max(20, Math.round((90 - pan.x + i * 30) / zoom)),
        y: Math.max(20, Math.round((90 - pan.y + i * 30) / zoom)),
        linkedAssetId: uploaded.id,
        customFields: [],
      });
      i++;
    }
    notify('Added file onto canvas & saved to Links & Files.', 'success');
  };

  const handleAddLinkCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkUrl.trim()) return;
    const res = addResource({
      url: linkUrl,
      title: linkTitle,
      takeaway: linkNote,
      productId: product.id,
      categoryId,
    });
    addCanvasNode({
      productId: product.id,
      categoryId,
      type: 'link',
      title: res.title,
      body: res.takeaway || res.url,
      x: Math.max(20, Math.round((100 - pan.x) / zoom)),
      y: Math.max(20, Math.round((100 - pan.y) / zoom)),
      linkedResourceId: res.id,
      customFields: [{ id: createId('cf'), label: 'URL', value: res.url, type: 'url' }],
    });
    setLinkUrl('');
    setLinkTitle('');
    setLinkNote('');
    setLinkModalOpen(false);
    notify('Link placed on canvas & saved.', 'success');
  };

  const pointsToPath = (pts: Array<{ x: number; y: number }>) => {
    if (pts.length === 0) return '';
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  };

  const addCustomFieldToCard = (node: CanvasNode) => {
    const next: CustomField[] = [
      ...(node.customFields || []),
      { id: createId('cf'), label: 'Field', value: '', type: 'text' },
    ];
    updateCanvasNode(node.id, { customFields: next });
  };

  return (
    <div
      className={
        fullscreen
          ? 'fixed inset-0 z-50 flex flex-col p-3 sm:p-4 gap-3'
          : 'space-y-3'
      }
      style={fullscreen ? { backgroundColor: 'var(--gd-bg)' } : undefined}
    >
      {/* Simple Minimal Toolbar */}
      <div
        className="rounded-2xl px-3 py-2 border flex flex-wrap items-center justify-between gap-2 text-xs shrink-0"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setTool('move');
              setConnectFromId(null);
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border font-medium cursor-pointer"
            style={{
              backgroundColor: tool === 'move' ? 'var(--gd-navy)' : 'transparent',
              borderColor: tool === 'move' ? 'var(--gd-navy)' : 'var(--gd-border)',
              color: tool === 'move' ? '#FFFFFF' : 'var(--gd-text)',
            }}
          >
            <MousePointer2 className="w-3.5 h-3.5" />
            <span>Move</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTool(tool === 'draw' ? 'move' : 'draw');
              setEditingId(null);
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border font-medium cursor-pointer"
            style={{
              backgroundColor: tool === 'draw' ? 'var(--gd-navy)' : 'transparent',
              borderColor: tool === 'draw' ? 'var(--gd-navy)' : 'var(--gd-border)',
              color: tool === 'draw' ? '#FFFFFF' : 'var(--gd-text)',
            }}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Draw Line</span>
          </button>

          {tool === 'draw' && (
            <div className="flex items-center gap-1 px-1.5">
              {PEN_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setPenColor(c.hex)}
                  title={c.name}
                  className="w-4 h-4 rounded-full cursor-pointer"
                  style={{
                    backgroundColor: c.hex,
                    outline: penColor === c.hex ? '2px solid var(--gd-text)' : 'none',
                    outlineOffset: '2px',
                  }}
                />
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => setTool(tool === 'erase' ? 'move' : 'erase')}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border font-medium cursor-pointer"
            style={{
              backgroundColor: tool === 'erase' ? '#B91C1C' : 'transparent',
              borderColor: tool === 'erase' ? '#B91C1C' : 'var(--gd-border)',
              color: tool === 'erase' ? '#FFFFFF' : 'var(--gd-text)',
            }}
            title="Click any card, line, or drawn stroke to delete"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Erase</span>
          </button>

          <div className="h-4 w-px mx-0.5" style={{ backgroundColor: 'var(--gd-border)' }} />

          <button
            type="button"
            onClick={() => createNoteCard('box')}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-semibold cursor-pointer"
            style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
          >
            <StickyNote className="w-3.5 h-3.5" />
            <span>+ Note</span>
          </button>

          <button
            type="button"
            onClick={() => setLinkModalOpen(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border cursor-pointer"
            style={{ borderColor: 'var(--gd-border)' }}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>+ Link</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border cursor-pointer"
            style={{ borderColor: 'var(--gd-border)' }}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>+ Image</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
            className="hidden"
            onChange={(e) => handleImageDropOrUpload(e.target.files)}
          />

          <button
            type="button"
            onClick={() => {
              setTool(tool === 'connect' ? 'move' : 'connect');
              setConnectFromId(null);
            }}
            className="px-2.5 py-1.5 rounded-xl border cursor-pointer"
            style={{
              backgroundColor: tool === 'connect' ? 'var(--gd-gold-soft)' : 'transparent',
              borderColor: tool === 'connect' ? 'var(--gd-gold)' : 'var(--gd-border)',
              color: tool === 'connect' ? 'var(--gd-gold-strong)' : 'var(--gd-text)',
            }}
          >
            {tool === 'connect' ? (connectFromId ? 'Tap 2nd Card' : 'Tap 1st Card') : 'Connect'}
          </button>
        </div>

        {/* Zoom & Fullscreen Toggle */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
            className="p-1.5 rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--gd-border)' }}
            title="Zoom out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 24, y: 24 });
            }}
            className="px-2 py-1 rounded-lg border font-mono cursor-pointer"
            style={{ borderColor: 'var(--gd-border)' }}
            title="Reset zoom & pan"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2, Number((z + 0.1).toFixed(2))))}
            className="p-1.5 rounded-lg border cursor-pointer"
            style={{ borderColor: 'var(--gd-border)' }}
            title="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setFullscreen((f) => !f)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border font-medium cursor-pointer"
            style={{
              backgroundColor: fullscreen ? 'var(--gd-navy)' : 'var(--gd-subtle)',
              borderColor: fullscreen ? 'var(--gd-navy)' : 'var(--gd-border)',
              color: fullscreen ? '#FFFFFF' : 'var(--gd-text)',
            }}
            title={fullscreen ? 'Exit Full Screen (Esc)' : 'Open Canvas in Full Screen'}
          >
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{fullscreen ? 'Exit Full' : 'Full Screen'}</span>
          </button>
        </div>
      </div>

      {/* Interactive Canvas Surface */}
      <div
        ref={boardRef}
        data-canvas-bg="true"
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleCanvasDoubleClick}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleImageDropOrUpload(e.dataTransfer.files);
        }}
        className={`rounded-2xl border gd-canvas-grid relative overflow-hidden touch-none select-none ${
          fullscreen ? 'flex-1' : 'h-[540px] sm:h-[600px]'
        }`}
        style={{
          borderColor: 'var(--gd-border)',
          backgroundColor: 'var(--gd-bg)',
          cursor:
            tool === 'draw'
              ? 'crosshair'
              : tool === 'erase'
                ? 'not-allowed'
                : dragRef.current?.kind === 'pan'
                  ? 'grabbing'
                  : 'default',
        }}
      >
        {nodes.length === 0 && strokes.length === 0 && (
          <div
            data-canvas-bg="true"
            className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center pointer-events-none"
          >
            <div className="text-sm font-semibold">Blank Visual Research Canvas</div>
            <p className="text-xs max-w-md mt-1.5 leading-relaxed" style={{ color: 'var(--gd-muted)' }}>
              <strong>Double-click anywhere</strong> to drop a note · <strong>Draw Line</strong> to sketch · <strong>Ctrl+V / drop photos</strong> directly onto the board · Click <strong>Full Screen</strong> anytime.
            </p>
          </div>
        )}

        {/* Transform Container */}
        <div
          data-canvas-bg="true"
          className="absolute inset-0 origin-top-left"
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
        >
          {/* Connector Arrows + Freehand Drawn Lines SVG */}
          <svg className="overflow-visible absolute top-0 left-0 w-1 h-1">
            <defs>
              <marker id="gd-arrow" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto">
                <path d="M0,0 L9,4.5 L0,9 Z" fill="#C89B3C" />
              </marker>
            </defs>

            {/* Saved Connector Lines */}
            {edges.map((edge) => {
              const from = nodes.find((n) => n.id === edge.fromNodeId);
              const to = nodes.find((n) => n.id === edge.toNodeId);
              if (!from || !to) return null;
              const x1 = from.x + CARD_W / 2;
              const y1 = from.y + CARD_MIN_H / 2;
              const x2 = to.x + CARD_W / 2;
              const y2 = to.y + CARD_MIN_H / 2;
              const c1x = x1 + (x2 - x1) * 0.4;
              const c2x = x2 - (x2 - x1) * 0.4;
              const midX = (x1 + x2) / 2;
              const midY = (y1 + y2) / 2;

              return (
                <g
                  key={edge.id}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    if (tool === 'erase') deleteCanvasEdge(edge.id);
                  }}
                  style={{ cursor: tool === 'erase' ? 'pointer' : 'default' }}
                >
                  <path
                    d={`M ${x1} ${y1} C ${c1x} ${y1}, ${c2x} ${y2}, ${x2} ${y2}`}
                    stroke="#C89B3C"
                    strokeWidth="2.5"
                    strokeDasharray={edge.style === 'dashed' ? '6 4' : undefined}
                    fill="none"
                    markerEnd="url(#gd-arrow)"
                  />
                  {/* Wide transparent hit target for easy click/erase */}
                  <path
                    d={`M ${x1} ${y1} C ${c1x} ${y1}, ${c2x} ${y2}, ${x2} ${y2}`}
                    stroke="transparent"
                    strokeWidth="14"
                    fill="none"
                  />
                  {edge.label && (
                    <g transform={`translate(${midX}, ${midY})`}>
                      <rect
                        x={-(edge.label.length * 3.6 + 8)}
                        y={-10}
                        width={edge.label.length * 7.2 + 16}
                        height={20}
                        rx={6}
                        fill="#0F1D36"
                      />
                      <text textAnchor="middle" dy="3.5" fill="#E0B85C" fontSize="11" fontWeight="600">
                        {edge.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Live Port Drag Preview */}
            {portDragLine && (
              <line
                x1={portDragLine.x1}
                y1={portDragLine.y1}
                x2={portDragLine.x2}
                y2={portDragLine.y2}
                stroke="#C89B3C"
                strokeWidth="2.5"
                strokeDasharray="5 4"
                markerEnd="url(#gd-arrow)"
              />
            )}

            {/* Saved Freehand Strokes */}
            {strokes.map((st) => (
              <g
                key={st.id}
                onClick={(ev) => {
                  ev.stopPropagation();
                  if (tool === 'erase') deleteCanvasStroke(st.id);
                }}
                style={{ cursor: tool === 'erase' ? 'pointer' : 'default' }}
              >
                <path
                  d={pointsToPath(st.points)}
                  stroke={st.color}
                  strokeWidth={st.width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
                <path
                  d={pointsToPath(st.points)}
                  stroke="transparent"
                  strokeWidth={14}
                  fill="none"
                />
              </g>
            ))}

            {/* Active Drawing Stroke */}
            {liveStroke && liveStroke.length > 1 && (
              <path
                d={pointsToPath(liveStroke)}
                stroke={penColor}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            )}
          </svg>

          {/* Draggable & Inline-Editable Cards */}
          {nodes.map((node) => {
            const meta = NODE_BADGE[node.type] || NODE_BADGE.box;
            const isSelected = node.id === selectedId || node.id === connectFromId;
            const isEditing = node.id === editingId;
            const linkedAsset = node.linkedAssetId
              ? data.assets.find((a) => a.id === node.linkedAssetId)
              : undefined;
            const linkedLink = node.linkedResourceId
              ? data.resources.find((r) => r.id === node.linkedResourceId)
              : undefined;

            return (
              <div
                key={node.id}
                onPointerDown={(e) => handleCardPointerDown(e, node)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (tool === 'move') {
                    setSelectedId(node.id);
                    setEditingId(node.id);
                  }
                }}
                className="group absolute rounded-2xl p-3 border shadow-sm flex flex-col gap-2 transition-shadow"
                style={{
                  left: node.x,
                  top: node.y,
                  width: CARD_W,
                  minHeight: CARD_MIN_H,
                  backgroundColor: 'var(--gd-card)',
                  borderColor: isSelected ? '#C89B3C' : meta.border,
                  boxShadow: isSelected ? '0 0 0 2px rgba(200,155,60,0.35)' : undefined,
                  cursor: tool === 'move' && !isEditing ? 'grab' : 'default',
                }}
              >
                {/* Drag-to-Connect Edge Dots (Top, Right, Bottom, Left) */}
                {tool === 'move' && !isEditing && (
                  <>
                    <div
                      onPointerDown={(e) => handlePortPointerDown(e, node, CARD_W / 2, 0)}
                      title="Drag to connect"
                      className={`absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full border border-white cursor-crosshair transition-opacity ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                      style={{ backgroundColor: '#C89B3C' }}
                    />
                    <div
                      onPointerDown={(e) => handlePortPointerDown(e, node, CARD_W, CARD_MIN_H / 2)}
                      title="Drag to connect"
                      className={`absolute top-1/2 -right-1.5 -translate-y-1/2 w-3 h-3 rounded-full border border-white cursor-crosshair transition-opacity ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                      style={{ backgroundColor: '#C89B3C' }}
                    />
                    <div
                      onPointerDown={(e) => handlePortPointerDown(e, node, CARD_W / 2, CARD_MIN_H)}
                      title="Drag to connect"
                      className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full border border-white cursor-crosshair transition-opacity ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                      style={{ backgroundColor: '#C89B3C' }}
                    />
                    <div
                      onPointerDown={(e) => handlePortPointerDown(e, node, 0, CARD_MIN_H / 2)}
                      title="Drag to connect"
                      className={`absolute top-1/2 -left-1.5 -translate-y-1/2 w-3 h-3 rounded-full border border-white cursor-crosshair transition-opacity ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                      style={{ backgroundColor: '#C89B3C' }}
                    />
                  </>
                )}

                {/* Card Header */}
                <div className="flex items-center justify-between gap-1.5">
                  {isEditing ? (
                    <select
                      value={node.type}
                      onChange={(e) => updateCanvasNode(node.id, { type: e.target.value as CanvasNodeType })}
                      className="px-1.5 py-0.5 rounded text-[10px] border bg-transparent"
                      style={{ borderColor: 'var(--gd-border)' }}
                    >
                      <option value="box">Note</option>
                      <option value="decision">Decision</option>
                      <option value="question">Question</option>
                      <option value="supplier">Supplier</option>
                      <option value="link">Link</option>
                      <option value="image">Image</option>
                    </select>
                  ) : (
                    <span
                      className="px-2 py-0.5 rounded-md text-[10px] font-semibold"
                      style={{ backgroundColor: meta.bg, color: meta.color }}
                    >
                      {meta.label}
                    </span>
                  )}

                  {isSelected && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingId(isEditing ? null : node.id);
                        }}
                        className="px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--gd-subtle)', color: 'var(--gd-text)' }}
                      >
                        {isEditing ? <Check className="w-3 h-3 text-emerald-600" /> : 'Edit'}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteCanvasNode(node.id);
                          setSelectedId(null);
                        }}
                        className="p-0.5 rounded hover:text-red-500 cursor-pointer"
                        title="Delete card"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Image Thumbnail if Image Card */}
                {linkedAsset && (
                  <div className="rounded-lg overflow-hidden border" style={{ borderColor: 'var(--gd-border)' }}>
                    <AssetPreview asset={linkedAsset} className="w-full h-24 object-cover" />
                  </div>
                )}

                {/* Inline Editing vs Display */}
                {isEditing ? (
                  <div className="space-y-2 text-xs" onPointerDown={(e) => e.stopPropagation()}>
                    <input
                      autoFocus
                      type="text"
                      value={node.title}
                      onChange={(e) => updateCanvasNode(node.id, { title: e.target.value })}
                      placeholder="Card title"
                      className="w-full px-2 py-1 rounded-lg border bg-transparent font-semibold"
                      style={{ borderColor: 'var(--gd-border)' }}
                    />
                    <textarea
                      rows={3}
                      value={node.body}
                      onChange={(e) => updateCanvasNode(node.id, { body: e.target.value })}
                      placeholder="Write your notes here..."
                      className="w-full px-2 py-1 rounded-lg border bg-transparent resize-y"
                      style={{ borderColor: 'var(--gd-border)' }}
                    />
                    {/* Inline Custom Fields */}
                    {(node.customFields || []).map((cf) => (
                      <div key={cf.id} className="flex gap-1 items-center">
                        <input
                          type="text"
                          value={cf.label}
                          placeholder="Field"
                          onChange={(e) =>
                            updateCanvasNode(node.id, {
                              customFields: node.customFields.map((x) =>
                                x.id === cf.id ? { ...x, label: e.target.value } : x,
                              ),
                            })
                          }
                          className="w-20 px-1.5 py-1 rounded border bg-transparent text-[11px]"
                          style={{ borderColor: 'var(--gd-border)' }}
                        />
                        <input
                          type="text"
                          value={cf.value}
                          placeholder="Value"
                          onChange={(e) =>
                            updateCanvasNode(node.id, {
                              customFields: node.customFields.map((x) =>
                                x.id === cf.id ? { ...x, value: e.target.value } : x,
                              ),
                            })
                          }
                          className="flex-1 min-w-0 px-1.5 py-1 rounded border bg-transparent text-[11px]"
                          style={{ borderColor: 'var(--gd-border)' }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateCanvasNode(node.id, {
                              customFields: node.customFields.filter((x) => x.id !== cf.id),
                            })
                          }
                          className="text-red-500 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => addCustomFieldToCard(node)}
                      className="text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                      style={{ color: 'var(--gd-gold-strong)' }}
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Field</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="text-xs font-semibold leading-snug">{node.title}</div>
                    {node.body && (
                      <div className="text-[11px] whitespace-pre-line leading-relaxed" style={{ color: 'var(--gd-muted)' }}>
                        {node.body}
                      </div>
                    )}
                    {linkedLink && (
                      <a
                        href={linkedLink.url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-[11px] underline"
                        style={{ color: '#2563EB' }}
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span className="truncate">{linkedLink.domain}</span>
                      </a>
                    )}
                    {node.customFields && node.customFields.length > 0 && (
                      <div
                        className="pt-1.5 border-t space-y-1 text-[11px]"
                        style={{ borderColor: 'var(--gd-border)' }}
                      >
                        {node.customFields.map((cf) => (
                          <div key={cf.id} className="flex justify-between gap-2">
                            <span style={{ color: 'var(--gd-muted)' }}>{cf.label}</span>
                            <span className="font-semibold">{cf.value}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Link Popover */}
      {linkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <form
            onSubmit={handleAddLinkCard}
            className="w-full max-w-sm rounded-2xl border p-4 shadow-xl space-y-3 text-xs"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Add Link Card to Canvas</span>
              <button type="button" onClick={() => setLinkModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              autoFocus
              placeholder="Website URL * (https://...)"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
            <input
              type="text"
              placeholder="Label (optional)"
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
            <input
              type="text"
              placeholder="Quick note (optional)"
              value={linkNote}
              onChange={(e) => setLinkNote(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLinkModalOpen(false)}
                className="px-3 py-1.5 rounded-xl border cursor-pointer"
                style={{ borderColor: 'var(--gd-border)' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
              >
                Add to Canvas
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
