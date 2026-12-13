import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Eraser,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Maximize2,
  Minimize2,
  MousePointer2,
  Pencil,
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

type ToolMode = 'move' | 'draw' | 'arrow' | 'erase' | 'connect';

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
    updateCanvasEdge,
    deleteCanvasEdge,
    addCanvasStroke,
    deleteCanvasStroke,
    addCanvasArrow,
    updateCanvasArrow,
    deleteCanvasArrow,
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

  const arrows = useMemo(
    () =>
      (data.canvasArrows || []).filter(
        (a) => a.productId === product.id && (!categoryId || !a.categoryId || a.categoryId === categoryId),
      ),
    [categoryId, data.canvasArrows, product.id],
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
  const [liveArrow, setLiveArrow] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);

  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkNote, setLinkNote] = useState('');

  // Hover & inline-edit state for labels centered on connector lines and arrows
  const [hoveredLineKey, setHoveredLineKey] = useState<string | null>(null);
  const [editingLineKey, setEditingLineKey] = useState<string | null>(null);
  const [lineDraft, setLineDraft] = useState('');
  const hoverTimeoutRef = useRef<number | null>(null);

  const boardRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Active pointers for 2-finger pinch-to-zoom!
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{
    startDist: number;
    startZoom: number;
    startPanX: number;
    startPanY: number;
    midCanvasX: number;
    midCanvasY: number;
  } | null>(null);

  const dragRef = useRef<{
    kind: 'pan' | 'node' | 'draw' | 'arrow' | 'port';
    nodeId?: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingLineKey) setEditingLineKey(null);
        else if (editingId) setEditingId(null);
        else if (connectFromId) {
          setConnectFromId(null);
          setTool('move');
        } else if (fullscreen) setFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [connectFromId, editingId, editingLineKey, fullscreen]);

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current !== null) {
        window.clearTimeout(hoverTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const clearPointer = (e: PointerEvent) => {
      pointersRef.current.delete(e.pointerId);
      if (pointersRef.current.size < 2) {
        pinchRef.current = null;
      }
    };
    window.addEventListener('pointerup', clearPointer);
    window.addEventListener('pointercancel', clearPointer);
    return () => {
      window.removeEventListener('pointerup', clearPointer);
      window.removeEventListener('pointercancel', clearPointer);
    };
  }, []);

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

  const handleWheelZoom = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return;
    const factor = e.deltaY < 0 ? 1.08 : 0.92;
    const nextZoom = Math.min(2.5, Math.max(0.35, Number((zoom * factor).toFixed(2))));
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const canvasX = (mx - pan.x) / zoom;
    const canvasY = (my - pan.y) / zoom;
    setZoom(nextZoom);
    setPan({
      x: Math.round(mx - canvasX * nextZoom),
      y: Math.round(my - canvasY * nextZoom),
    });
  };

  const startPinchIfTwoPointers = () => {
    if (pointersRef.current.size !== 2 || !boardRef.current) return false;
    const pts = Array.from(pointersRef.current.values());
    const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    if (dist < 10) return false;
    const rect = boardRef.current.getBoundingClientRect();
    const midScreenX = (pts[0].x + pts[1].x) / 2 - rect.left;
    const midScreenY = (pts[0].y + pts[1].y) / 2 - rect.top;
    pinchRef.current = {
      startDist: dist,
      startZoom: zoom,
      startPanX: pan.x,
      startPanY: pan.y,
      midCanvasX: (midScreenX - pan.x) / zoom,
      midCanvasY: (midScreenY - pan.y) / zoom,
    };
    dragRef.current = null;
    setLiveStroke(null);
    setLiveArrow(null);
    return true;
  };

  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (startPinchIfTwoPointers()) return;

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

    if (tool === 'arrow') {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      setLiveArrow({ x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y });
      dragRef.current = {
        kind: 'arrow',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: pt.x,
        origY: pt.y,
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

  const cancelHoverClear = () => {
    if (hoverTimeoutRef.current !== null) {
      window.clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
  };

  const enterLineHover = (key: string) => {
    cancelHoverClear();
    setHoveredLineKey(key);
  };

  const leaveLineHover = (key: string) => {
    cancelHoverClear();
    hoverTimeoutRef.current = window.setTimeout(() => {
      setHoveredLineKey((cur) => (cur === key ? null : cur));
    }, 220);
  };

  const startEditLine = (key: string, currentLabel?: string) => {
    cancelHoverClear();
    setHoveredLineKey(key);
    setEditingLineKey(key);
    setLineDraft(currentLabel || '');
  };

  const commitLineEdit = (kind: 'edge' | 'arrow', id: string) => {
    const trimmed = lineDraft.trim();
    if (kind === 'edge') {
      updateCanvasEdge(id, { label: trimmed || undefined });
    } else {
      updateCanvasArrow(id, { label: trimmed || undefined });
    }
    setEditingLineKey((cur) => (cur === `${kind}:${id}` ? null : cur));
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
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (startPinchIfTwoPointers()) {
      e.stopPropagation();
      return;
    }

    if (tool === 'draw' || tool === 'arrow' || editingId === node.id) return;
    e.stopPropagation();

    if (tool === 'erase') {
      deleteCanvasNode(node.id);
      if (selectedId === node.id) setSelectedId(null);
      return;
    }

    if (tool === 'connect') {
      if (!connectFromId) {
        setConnectFromId(node.id);
        notify('Tap target card to connect.', 'info');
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
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Handle active 2-finger pinch-to-zoom!
    if (pointersRef.current.size === 2 && pinchRef.current && boardRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const scale = dist / pinchRef.current.startDist;
      const nextZoom = Math.min(2.5, Math.max(0.35, Number((pinchRef.current.startZoom * scale).toFixed(2))));
      const rect = boardRef.current.getBoundingClientRect();
      const midScreenX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const midScreenY = (pts[0].y + pts[1].y) / 2 - rect.top;
      setZoom(nextZoom);
      setPan({
        x: Math.round(midScreenX - pinchRef.current.midCanvasX * nextZoom),
        y: Math.round(midScreenY - pinchRef.current.midCanvasY * nextZoom),
      });
      return;
    }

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
    } else if (d.kind === 'arrow') {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      setLiveArrow({ x1: d.origX, y1: d.origY, x2: pt.x, y2: pt.y });
    } else if (d.kind === 'port' && portDragLine) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      setPortDragLine({ ...portDragLine, x2: pt.x, y2: pt.y });
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
    }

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
    if (d?.kind === 'arrow' && liveArrow && Math.hypot(liveArrow.x2 - liveArrow.x1, liveArrow.y2 - liveArrow.y1) > 12) {
      addCanvasArrow({
        productId: product.id,
        categoryId,
        x1: liveArrow.x1,
        y1: liveArrow.y1,
        x2: liveArrow.x2,
        y2: liveArrow.y2,
        color: penColor,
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
    setLiveArrow(null);
    setPortDragLine(null);
    dragRef.current = null;
  };

  const createNoteCard = (type: CanvasNodeType = 'box') => {
    const offset = (nodes.length % 6) * 28;
    const created = addCanvasNode({
      productId: product.id,
      categoryId,
      type,
      title: 'New Note',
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
    notify('Saved onto canvas.', 'success');
  };

  const handleAddLinkCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkTitle.trim() && !linkUrl.trim()) return;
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
      customFields: res.url
        ? [{ id: createId('cf'), label: 'URL', value: res.url, type: 'url' }]
        : [],
    });
    setLinkUrl('');
    setLinkTitle('');
    setLinkNote('');
    setLinkModalOpen(false);
    notify('Web link added to canvas.', 'success');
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
      className={fullscreen ? 'fixed inset-0 z-50 flex flex-col p-2.5 sm:p-4 gap-2.5' : 'space-y-2.5'}
      style={fullscreen ? { backgroundColor: 'var(--gd-bg)' } : undefined}
    >
      {/* Clean Multi-Row Wrap on Mobile, 1 Row on Wide Screens — Zero Sideways Swipe */}
      <div
        className="rounded-2xl px-2.5 py-2 border flex flex-wrap items-center justify-between gap-1.5 text-xs shrink-0"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setTool('move');
              setConnectFromId(null);
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border font-medium cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: tool === 'move' ? 'var(--gd-navy)' : 'transparent',
              borderColor: tool === 'move' ? 'var(--gd-navy)' : 'var(--gd-border)',
              color: tool === 'move' ? '#FFFFFF' : 'var(--gd-text)',
            }}
          >
            <MousePointer2 className="w-3.5 h-3.5" />
            <span>Move</span>
          </button>

          <div data-tour="canvas-draw" className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setTool(tool === 'draw' ? 'move' : 'draw');
                setEditingId(null);
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border font-medium cursor-pointer whitespace-nowrap shrink-0"
              style={{
                backgroundColor: tool === 'draw' ? 'var(--gd-navy)' : 'transparent',
                borderColor: tool === 'draw' ? 'var(--gd-navy)' : 'var(--gd-border)',
                color: tool === 'draw' ? '#FFFFFF' : 'var(--gd-text)',
              }}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Draw</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTool(tool === 'arrow' ? 'move' : 'arrow');
                setEditingId(null);
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border font-medium cursor-pointer whitespace-nowrap shrink-0"
              style={{
                backgroundColor: tool === 'arrow' ? 'var(--gd-navy)' : 'transparent',
                borderColor: tool === 'arrow' ? 'var(--gd-navy)' : 'var(--gd-border)',
                color: tool === 'arrow' ? '#FFFFFF' : 'var(--gd-text)',
              }}
              title="Drag anywhere on canvas to draw a straight arrow"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>Arrow</span>
            </button>
          </div>

          {(tool === 'draw' || tool === 'arrow') && (
            <div className="flex items-center gap-1 px-1 shrink-0">
              {PEN_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setPenColor(c.hex)}
                  title={c.name}
                  className="w-4 h-4 rounded-full cursor-pointer shrink-0"
                  style={{
                    backgroundColor: c.hex,
                    outline: penColor === c.hex ? '2px solid var(--gd-text)' : 'none',
                    outlineOffset: '1.5px',
                  }}
                />
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => setTool(tool === 'erase' ? 'move' : 'erase')}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border font-medium cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: tool === 'erase' ? '#B91C1C' : 'transparent',
              borderColor: tool === 'erase' ? '#B91C1C' : 'var(--gd-border)',
              color: tool === 'erase' ? '#FFFFFF' : 'var(--gd-text)',
            }}
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>Erase</span>
          </button>

          <div className="h-4 w-px mx-0.5 shrink-0" style={{ backgroundColor: 'var(--gd-border)' }} />

          <button
            type="button"
            data-tour="canvas-add-note"
            onClick={() => createNoteCard('box')}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-semibold cursor-pointer whitespace-nowrap shrink-0"
            style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
          >
            <StickyNote className="w-3.5 h-3.5" />
            <span>+ Note</span>
          </button>

          <div data-tour="canvas-media" className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setLinkModalOpen(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border cursor-pointer whitespace-nowrap shrink-0"
              style={{ borderColor: 'var(--gd-border)' }}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Add Web Link</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border cursor-pointer whitespace-nowrap shrink-0"
              style={{ borderColor: 'var(--gd-border)' }}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>+ Image</span>
            </button>
          </div>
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
            data-tour="canvas-connect"
            onClick={() => {
              setTool(tool === 'connect' ? 'move' : 'connect');
              setConnectFromId(null);
            }}
            className="px-2.5 py-1.5 rounded-xl border cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: tool === 'connect' ? 'var(--gd-gold-soft)' : 'transparent',
              borderColor: tool === 'connect' ? 'var(--gd-gold)' : 'var(--gd-border)',
              color: tool === 'connect' ? 'var(--gd-gold-strong)' : 'var(--gd-text)',
            }}
          >
            {tool === 'connect' ? (connectFromId ? 'Tap 2nd' : 'Tap 1st') : 'Connect'}
          </button>
        </div>

        {/* Zoom & Fullscreen */}
        <div className="flex flex-wrap items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.35, Number((z - 0.1).toFixed(2))))}
            className="p-1.5 rounded-lg border cursor-pointer shrink-0"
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
            className="px-2 py-1 rounded-lg border font-mono cursor-pointer whitespace-nowrap shrink-0"
            style={{ borderColor: 'var(--gd-border)' }}
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.1).toFixed(2))))}
            className="p-1.5 rounded-lg border cursor-pointer shrink-0"
            style={{ borderColor: 'var(--gd-border)' }}
            title="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            data-tour="canvas-full"
            onClick={() => setFullscreen((f) => !f)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border font-medium cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: fullscreen ? 'var(--gd-navy)' : 'var(--gd-subtle)',
              borderColor: fullscreen ? 'var(--gd-navy)' : 'var(--gd-border)',
              color: fullscreen ? '#FFFFFF' : 'var(--gd-text)',
            }}
            title={fullscreen ? 'Exit Full Screen' : 'Full Screen'}
          >
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{fullscreen ? 'Exit' : 'Full'}</span>
          </button>
        </div>
      </div>

      {/* Interactive Canvas Surface with 2-Finger Pinch Zoom */}
      <div
        ref={boardRef}
        data-canvas-bg="true"
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheelZoom}
        onDoubleClick={handleCanvasDoubleClick}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleImageDropOrUpload(e.dataTransfer.files);
        }}
        className={`rounded-2xl border gd-canvas-grid relative overflow-hidden touch-none select-none ${
          fullscreen ? 'flex-1' : 'h-[520px] sm:h-[580px]'
        }`}
        style={{
          borderColor: 'var(--gd-border)',
          backgroundColor: 'var(--gd-bg)',
          cursor:
            tool === 'draw' || tool === 'arrow'
              ? 'crosshair'
              : tool === 'erase'
                ? 'not-allowed'
                : dragRef.current?.kind === 'pan'
                  ? 'grabbing'
                  : 'default',
        }}
      >
        {nodes.length === 0 && strokes.length === 0 && arrows.length === 0 && (
          <div
            data-canvas-bg="true"
            className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center pointer-events-none"
          >
            <div className="text-sm font-semibold">Visual Canvas</div>
            <p className="text-xs mt-1" style={{ color: 'var(--gd-muted)' }}>
              Double-click to add a note · Pinch to zoom · Draw or place arrows
            </p>
          </div>
        )}

        {/* Transform Container */}
        <div
          data-canvas-bg="true"
          className="absolute inset-0 origin-top-left"
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
        >
          {/* Connector Lines, Freehand Pen Strokes & Vector Arrows */}
          <svg
            pointerEvents="none"
            className="overflow-visible absolute top-0 left-0 w-1 h-1"
          >
            <defs>
              {['#C89B3C', '#1E3A8A', '#DC2626', '#15803D'].map((col) => (
                <marker
                  key={col}
                  id={`gd-arrow-${col.replace('#', '')}`}
                  markerWidth="10"
                  markerHeight="10"
                  refX="8"
                  refY="5"
                  orient="auto"
                >
                  <path d="M0,1 L9,5 L0,9 Z" fill={col} />
                </marker>
              ))}
            </defs>

            {/* Card-to-Card Connector Lines */}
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
              const lineKey = `edge:${edge.id}`;
              const isHighlighted = hoveredLineKey === lineKey || editingLineKey === lineKey;

              return (
                <g
                  key={edge.id}
                  onMouseEnter={() => {
                    if (tool === 'move' || tool === 'connect') enterLineHover(lineKey);
                  }}
                  onMouseLeave={() => leaveLineHover(lineKey)}
                  onPointerDown={(ev) => {
                    if (tool !== 'draw' && tool !== 'arrow') ev.stopPropagation();
                  }}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    if (tool === 'erase') deleteCanvasEdge(edge.id);
                    else if (tool !== 'draw' && tool !== 'arrow') {
                      startEditLine(lineKey, edge.label);
                    }
                  }}
                  style={{ cursor: tool === 'erase' ? 'pointer' : tool === 'move' ? 'pointer' : 'default' }}
                >
                  <path
                    d={`M ${x1} ${y1} C ${c1x} ${y1}, ${c2x} ${y2}, ${x2} ${y2}`}
                    stroke="#C89B3C"
                    strokeWidth={isHighlighted ? '3.5' : '2.5'}
                    strokeDasharray={edge.style === 'dashed' ? '6 4' : undefined}
                    fill="none"
                    pointerEvents="none"
                    markerEnd="url(#gd-arrow-C89B3C)"
                  />
                  <path
                    d={`M ${x1} ${y1} C ${c1x} ${y1}, ${c2x} ${y2}, ${x2} ${y2}`}
                    stroke="transparent"
                    strokeWidth="22"
                    fill="none"
                    pointerEvents="stroke"
                  />
                </g>
              );
            })}

            {/* Standalone Placed Straight Arrows */}
            {arrows.map((ar) => {
              const markerId = `gd-arrow-${(ar.color || '#C89B3C').replace('#', '')}`;
              const lineKey = `arrow:${ar.id}`;
              const isHighlighted = hoveredLineKey === lineKey || editingLineKey === lineKey;
              return (
                <g
                  key={ar.id}
                  onMouseEnter={() => {
                    if (tool === 'move' || tool === 'connect') enterLineHover(lineKey);
                  }}
                  onMouseLeave={() => leaveLineHover(lineKey)}
                  onPointerDown={(ev) => {
                    if (tool !== 'draw' && tool !== 'arrow') ev.stopPropagation();
                  }}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    if (tool === 'erase') deleteCanvasArrow(ar.id);
                    else if (tool !== 'draw' && tool !== 'arrow') {
                      startEditLine(lineKey, ar.label);
                    }
                  }}
                  style={{ cursor: tool === 'erase' ? 'pointer' : tool === 'move' ? 'pointer' : 'default' }}
                >
                  <line
                    x1={ar.x1}
                    y1={ar.y1}
                    x2={ar.x2}
                    y2={ar.y2}
                    stroke={ar.color || '#C89B3C'}
                    strokeWidth={isHighlighted ? '4' : '3'}
                    strokeDasharray={ar.style === 'dashed' ? '6 4' : undefined}
                    strokeLinecap="round"
                    pointerEvents="none"
                    markerEnd={`url(#${markerId})`}
                  />
                  <line
                    x1={ar.x1}
                    y1={ar.y1}
                    x2={ar.x2}
                    y2={ar.y2}
                    stroke="transparent"
                    strokeWidth="22"
                    pointerEvents="stroke"
                  />
                </g>
              );
            })}

            {/* Live Straight Arrow Preview */}
            {liveArrow && (
              <line
                x1={liveArrow.x1}
                y1={liveArrow.y1}
                x2={liveArrow.x2}
                y2={liveArrow.y2}
                stroke={penColor}
                strokeWidth="3"
                strokeLinecap="round"
                markerEnd={`url(#gd-arrow-${penColor.replace('#', '')})`}
              />
            )}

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
                markerEnd="url(#gd-arrow-C89B3C)"
              />
            )}

            {/* Freehand Drawn Pen Strokes */}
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
                  pointerEvents="none"
                  fill="none"
                />
                <path
                  d={pointsToPath(st.points)}
                  stroke="transparent"
                  strokeWidth={18}
                  fill="none"
                  pointerEvents="stroke"
                />
              </g>
            ))}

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
                {tool === 'move' && !isEditing && (
                  <>
                    <div
                      onPointerDown={(e) => handlePortPointerDown(e, node, CARD_W / 2, 0)}
                      className={`absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full border border-white cursor-crosshair transition-opacity ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                      style={{ backgroundColor: '#C89B3C' }}
                    />
                    <div
                      onPointerDown={(e) => handlePortPointerDown(e, node, CARD_W, CARD_MIN_H / 2)}
                      className={`absolute top-1/2 -right-1.5 -translate-y-1/2 w-3 h-3 rounded-full border border-white cursor-crosshair transition-opacity ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                      style={{ backgroundColor: '#C89B3C' }}
                    />
                    <div
                      onPointerDown={(e) => handlePortPointerDown(e, node, CARD_W / 2, CARD_MIN_H)}
                      className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full border border-white cursor-crosshair transition-opacity ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                      style={{ backgroundColor: '#C89B3C' }}
                    />
                    <div
                      onPointerDown={(e) => handlePortPointerDown(e, node, 0, CARD_MIN_H / 2)}
                      className={`absolute top-1/2 -left-1.5 -translate-y-1/2 w-3 h-3 rounded-full border border-white cursor-crosshair transition-opacity ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                      style={{ backgroundColor: '#C89B3C' }}
                    />
                  </>
                )}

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
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>

                {linkedAsset && (
                  <div className="rounded-lg overflow-hidden border" style={{ borderColor: 'var(--gd-border)' }}>
                    <AssetPreview asset={linkedAsset} className="w-full h-24 object-cover" />
                  </div>
                )}

                {isEditing ? (
                  <div className="space-y-2 text-xs" onPointerDown={(e) => e.stopPropagation()}>
                    <input
                      autoFocus
                      type="text"
                      value={node.title}
                      onChange={(e) => updateCanvasNode(node.id, { title: e.target.value })}
                      placeholder="Title"
                      className="w-full px-2 py-1 rounded-lg border bg-transparent font-semibold"
                      style={{ borderColor: 'var(--gd-border)' }}
                    />
                    <textarea
                      rows={3}
                      value={node.body}
                      onChange={(e) => updateCanvasNode(node.id, { body: e.target.value })}
                      placeholder="Write notes..."
                      className="w-full px-2 py-1 rounded-lg border bg-transparent resize-y"
                      style={{ borderColor: 'var(--gd-border)' }}
                    />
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
                    {linkedLink && linkedLink.url && (
                      <a
                        href={linkedLink.url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-[11px] underline"
                        style={{ color: '#2563EB' }}
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span className="truncate">{linkedLink.domain || linkedLink.url}</span>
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
          {/* Line & Arrow Midpoint Labels — Hover to reveal, Click to type inline */}
          {[
            ...edges.flatMap((edge) => {
              const from = nodes.find((n) => n.id === edge.fromNodeId);
              const to = nodes.find((n) => n.id === edge.toNodeId);
              if (!from || !to) return [];
              return [
                {
                  kind: 'edge' as const,
                  id: edge.id,
                  key: `edge:${edge.id}`,
                  midX: (from.x + CARD_W / 2 + to.x + CARD_W / 2) / 2,
                  midY: (from.y + CARD_MIN_H / 2 + to.y + CARD_MIN_H / 2) / 2,
                  label: edge.label || '',
                  style: edge.style || 'solid',
                },
              ];
            }),
            ...arrows.map((ar) => ({
              kind: 'arrow' as const,
              id: ar.id,
              key: `arrow:${ar.id}`,
              midX: (ar.x1 + ar.x2) / 2,
              midY: (ar.y1 + ar.y2) / 2,
              label: ar.label || '',
              style: ar.style || 'solid',
            })),
          ].map((item) => {
            const isHovered = hoveredLineKey === item.key;
            const isEditingLine = editingLineKey === item.key;
            const hasLabel = Boolean(item.label);

            if (!hasLabel && !isHovered && !isEditingLine) return null;

            return (
              <div
                key={item.key}
                onPointerDown={(e) => e.stopPropagation()}
                onMouseEnter={() => enterLineHover(item.key)}
                onMouseLeave={() => leaveLineHover(item.key)}
                onClick={(e) => e.stopPropagation()}
                style={{
                  left: item.midX,
                  top: item.midY,
                  transform: 'translate(-50%, -50%)',
                  zIndex: isEditingLine ? 40 : isHovered ? 30 : 20,
                }}
                className="absolute"
              >
                {isEditingLine ? (
                  <div
                    className="flex items-center gap-1 px-2 py-1 rounded-lg border shadow-lg"
                    style={{ backgroundColor: '#0F1D36', borderColor: '#E0B85C' }}
                  >
                    <input
                      autoFocus
                      type="text"
                      value={lineDraft}
                      onChange={(e) => setLineDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          commitLineEdit(item.kind, item.id);
                        } else if (e.key === 'Escape') {
                          e.preventDefault();
                          setEditingLineKey(null);
                        }
                      }}
                      onBlur={() => commitLineEdit(item.kind, item.id)}
                      placeholder="Type label..."
                      className="w-28 sm:w-36 bg-transparent outline-none text-[11px] font-semibold"
                      style={{ color: '#E0B85C' }}
                    />
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        const nextStyle = item.style === 'dashed' ? 'solid' : 'dashed';
                        if (item.kind === 'edge') updateCanvasEdge(item.id, { style: nextStyle });
                        else updateCanvasArrow(item.id, { style: nextStyle });
                      }}
                      className="px-1.5 py-0.5 rounded text-[10px] font-medium cursor-pointer border"
                      style={{
                        borderColor: 'rgba(224,184,92,0.45)',
                        color: '#E0B85C',
                        backgroundColor:
                          item.style === 'dashed' ? 'rgba(224,184,92,0.18)' : 'transparent',
                      }}
                      title="Toggle solid / dashed line"
                    >
                      {item.style === 'dashed' ? '---' : '—'}
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => commitLineEdit(item.kind, item.id)}
                      className="p-0.5 rounded cursor-pointer text-emerald-400 hover:bg-white/10"
                      title="Save label"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        if (item.kind === 'edge') deleteCanvasEdge(item.id);
                        else deleteCanvasArrow(item.id);
                        setEditingLineKey(null);
                      }}
                      className="p-0.5 rounded cursor-pointer text-red-400 hover:bg-white/10"
                      title="Delete line"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ) : hasLabel ? (
                  <button
                    type="button"
                    onClick={() => startEditLine(item.key, item.label)}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border cursor-pointer shadow-sm transition-all whitespace-nowrap"
                    style={{
                      backgroundColor: '#0F1D36',
                      color: '#E0B85C',
                      borderColor: isHovered ? '#E0B85C' : 'rgba(224,184,92,0.3)',
                    }}
                    title="Click to edit label"
                  >
                    <span>{item.label}</span>
                    {isHovered && <Pencil className="w-2.5 h-2.5 opacity-80" />}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => startEditLine(item.key, '')}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border border-dashed cursor-pointer shadow-md whitespace-nowrap"
                    style={{
                      backgroundColor: '#0F1D36',
                      color: '#E0B85C',
                      borderColor: '#E0B85C',
                    }}
                    title="Click to type label on this line"
                  >
                    <Pencil className="w-2.5 h-2.5" />
                    <span>+ Add text</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {linkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <form
            onSubmit={handleAddLinkCard}
            className="w-full max-w-sm rounded-2xl border p-4 shadow-xl space-y-3 text-xs"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Add Web Link</span>
              <button type="button" onClick={() => setLinkModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              placeholder="Website Name * (e.g. Coir Board, Alibaba)"
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
            <input
              type="text"
              placeholder="Website URL (https://... — optional)"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border bg-transparent"
              style={{ borderColor: 'var(--gd-border)' }}
            />
            <textarea
              rows={2}
              placeholder="Context — what did you see or find on this website?"
              value={linkNote}
              onChange={(e) => setLinkNote(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border bg-transparent resize-none"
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
                disabled={!linkTitle.trim() && !linkUrl.trim()}
                className="px-3.5 py-1.5 rounded-xl font-semibold cursor-pointer disabled:opacity-45"
                style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
              >
                Add Web Link
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
