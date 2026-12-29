import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Clock,
  Download,
  Eraser,
  ExternalLink,
  FileText,
  GitBranch,
  Image as ImageIcon,
  Link2,
  Maximize2,
  Minimize2,
  MousePointer2,
  Pencil,
  PenTool,
  Pin,
  Plus,
  Redo2,
  Search,
  Sparkles,
  StickyNote,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  CanvasArrow,
  CanvasEdge,
  CanvasNode,
  CanvasNodeType,
  CanvasStroke,
  CustomField,
  MediaAsset,
  Product,
  ResearchEntry,
} from '../../types/workspace';
import { createId } from '../../utils/id';
import {
  buildCitationTrail,
  evaluateStaleness,
} from '../../utils/researchIntel';
import { AssetPreview } from '../common/AssetPreview';
import { ConfirmModal } from '../common/ConfirmModal';
import { CitationTrailPanel } from './CitationTrailPanel';
import { ConflictAlertsBar } from './ConflictAlertsBar';
import { ResearchAssistantModal } from './ResearchAssistantModal';

type ToolMode = 'move' | 'draw' | 'arrow' | 'erase' | 'connect';

type PendingCanvasDelete =
  | { kind: 'node'; id: string; label: string }
  | { kind: 'edge'; id: string; label: string }
  | { kind: 'arrow'; id: string; label: string }
  | { kind: 'clear_strokes'; label: string };

const NODE_BADGE: Record<CanvasNodeType, { label: string; border: string; bg: string; color: string }> = {
  box: { label: 'Note', border: '#C89B3C', bg: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' },
  note: { label: 'Note', border: 'var(--gd-border)', bg: 'var(--gd-subtle)', color: 'var(--gd-muted)' },
  link: { label: 'Link', border: 'var(--gd-link)', bg: 'rgba(59,130,246,0.14)', color: 'var(--gd-link)' },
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

function isSafeHttpUrl(url?: string): url is string {
  return Boolean(url && /^https?:\/\//i.test(url.trim()));
}

function isSvgOrHtmlAsset(asset: MediaAsset): boolean {
  return (
    asset.mimeType === 'image/svg+xml' ||
    asset.mimeType === 'text/html' ||
    /\.(svg|html?)$/i.test(asset.filename)
  );
}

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
    clearCanvasStrokes,
    addCanvasArrow,
    updateCanvasArrow,
    deleteCanvasArrow,
    restoreCanvasSnapshot,
    addResource,
    uploadAsset,
    getAssetBlobUrl,
    notify,
  } = useWorkspace();

  const nodes = useMemo(
    () =>
      data.canvasNodes.filter(
        (n) => n.productId === product.id && (!categoryId || n.categoryId === categoryId),
      ),
    [categoryId, data.canvasNodes, product.id],
  );

  const edges = useMemo(
    () =>
      data.canvasEdges.filter(
        (e) => e.productId === product.id && (!categoryId || e.categoryId === categoryId),
      ),
    [categoryId, data.canvasEdges, product.id],
  );

  const strokes = useMemo(
    () =>
      (data.canvasStrokes || []).filter(
        (s) => s.productId === product.id && (!categoryId || s.categoryId === categoryId),
      ),
    [categoryId, data.canvasStrokes, product.id],
  );

  const arrows = useMemo(
    () =>
      (data.canvasArrows || []).filter(
        (a) => a.productId === product.id && (!categoryId || a.categoryId === categoryId),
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
  const [draggingPos, setDraggingPos] = useState<{ id: string; x: number; y: number } | null>(null);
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

  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinSearch, setPinSearch] = useState('');
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [showTrail, setShowTrail] = useState(false);

  const activeTrail = useMemo(
    () => (showTrail && selectedId ? buildCitationTrail(selectedId, data, product.id) : null),
    [data, product.id, selectedId, showTrail],
  );

  const activeTrailStaleness = useMemo(
    () =>
      activeTrail ? evaluateStaleness(activeTrail.node, data.settings.staleDefaults) : null,
    [activeTrail, data.settings.staleDefaults],
  );

  const focusNodeOnCanvas = (nodeId: string) => {
    const target = nodes.find((n) => n.id === nodeId);
    if (!target) return;
    setSelectedId(nodeId);
    setShowTrail(true);
    const rect = boardRef.current?.getBoundingClientRect();
    const w = rect?.width || 800;
    const h = rect?.height || 500;
    setPan({
      x: Math.round(w / 2 - (target.x + CARD_W / 2) * zoom),
      y: Math.round(h / 2 - (target.y + CARD_MIN_H / 2) * zoom),
    });
  };

  const [pendingDelete, setPendingDelete] = useState<PendingCanvasDelete | null>(null);

  const [lightboxAsset, setLightboxAsset] = useState<MediaAsset | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [lightboxLoading, setLightboxLoading] = useState(false);

  // Hover & inline-edit state for labels centered on connector lines and arrows
  const [hoveredLineKey, setHoveredLineKey] = useState<string | null>(null);
  const [editingLineKey, setEditingLineKey] = useState<string | null>(null);
  const [lineDraft, setLineDraft] = useState('');
  const hoverTimeoutRef = useRef<number | null>(null);
  const lineActionPointerRef = useRef(false);

  const boardRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Measured card heights via ResizeObserver for accurate ports, edges, and drop targets
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const cardHeightsRef = useRef<Map<string, number>>(new Map());
  const [cardHeights, setCardHeights] = useState<Record<string, number>>({});
  const roRef = useRef<ResizeObserver | null>(null);
  const cardRefCallbacks = useRef<Map<string, (el: HTMLDivElement | null) => void>>(new Map());

  // Fresh refs for pointer/wheel/window listeners
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const panRef = useRef(pan);
  panRef.current = pan;
  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;
  const edgesRef = useRef(edges);
  edgesRef.current = edges;
  const strokesRef = useRef(strokes);
  strokesRef.current = strokes;
  const arrowsRef = useRef(arrows);
  arrowsRef.current = arrows;

  // Undo / Redo history stack
  type CanvasSnapshot = {
    nodes: CanvasNode[];
    edges: CanvasEdge[];
    strokes: CanvasStroke[];
    arrows: CanvasArrow[];
  };
  const undoStackRef = useRef<CanvasSnapshot[]>([]);
  const redoStackRef = useRef<CanvasSnapshot[]>([]);
  const [, setHistoryTick] = useState(0);

  const captureSnapshot = (): CanvasSnapshot => ({
    nodes: nodesRef.current.map((n) => ({ ...n })),
    edges: edgesRef.current.map((e) => ({ ...e })),
    strokes: strokesRef.current.map((s) => ({ ...s, points: s.points.map((p) => ({ ...p })) })),
    arrows: arrowsRef.current.map((a) => ({ ...a })),
  });

  const pushHistory = () => {
    undoStackRef.current = [...undoStackRef.current.slice(-29), captureSnapshot()];
    redoStackRef.current = [];
    setHistoryTick((t) => t + 1);
  };
  const pushHistoryRef = useRef(pushHistory);
  pushHistoryRef.current = pushHistory;

  const handleUndo = () => {
    const prev = undoStackRef.current[undoStackRef.current.length - 1];
    if (!prev) return;
    undoStackRef.current = undoStackRef.current.slice(0, -1);
    redoStackRef.current = [...redoStackRef.current.slice(-29), captureSnapshot()];
    restoreCanvasSnapshot(productIdRef.current, categoryIdRef.current, prev);
    setHistoryTick((t) => t + 1);
  };

  const handleRedo = () => {
    const next = redoStackRef.current[redoStackRef.current.length - 1];
    if (!next) return;
    redoStackRef.current = redoStackRef.current.slice(0, -1);
    undoStackRef.current = [...undoStackRef.current.slice(-29), captureSnapshot()];
    restoreCanvasSnapshot(productIdRef.current, categoryIdRef.current, next);
    setHistoryTick((t) => t + 1);
  };
  const penColorRef = useRef(penColor);
  penColorRef.current = penColor;
  const productIdRef = useRef(product.id);
  productIdRef.current = product.id;
  const categoryIdRef = useRef(categoryId);
  categoryIdRef.current = categoryId;

  const draggingPosRef = useRef<{ id: string; x: number; y: number } | null>(null);
  const liveStrokeRef = useRef<Array<{ x: number; y: number }> | null>(null);
  const liveArrowRef = useRef<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const portDragLineRef = useRef<{
    fromId: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);
  const lastDragMovedRef = useRef(false);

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

  const getNodeHeight = (id: string) => cardHeights[id] ?? cardHeightsRef.current.get(id) ?? CARD_MIN_H;

  const getNodePos = (node: CanvasNode) =>
    draggingPos && draggingPos.id === node.id
      ? { x: draggingPos.x, y: draggingPos.y }
      : { x: node.x, y: node.y };

  const selectTool = (next: ToolMode) => {
    setTool(next);
    if (next !== 'move') {
      setEditingId(null);
    }
    if (next !== 'connect') {
      setConnectFromId(null);
    }
    setEditingLineKey(null);
    setHoveredLineKey(null);
  };

  const closeLinkModal = () => {
    setLinkModalOpen(false);
    setLinkTitle('');
    setLinkUrl('');
    setLinkNote('');
  };

  const connectNodes = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const exists = edgesRef.current.some((e) => e.fromNodeId === fromId && e.toNodeId === toId);
    if (exists) {
      notify('These cards are already connected.', 'info');
      return;
    }
    pushHistoryRef.current();
    addCanvasEdge({
      productId: productIdRef.current,
      categoryId: categoryIdRef.current,
      fromNodeId: fromId,
      toNodeId: toId,
      style: 'solid',
    });
  };

  const connectNodesRef = useRef(connectNodes);
  connectNodesRef.current = connectNodes;

  const updateCanvasNodeRef = useRef(updateCanvasNode);
  updateCanvasNodeRef.current = updateCanvasNode;
  const addCanvasStrokeRef = useRef(addCanvasStroke);
  addCanvasStrokeRef.current = addCanvasStroke;
  const addCanvasArrowRef = useRef(addCanvasArrow);
  addCanvasArrowRef.current = addCanvasArrow;

  const finishPointerInteraction = (pointerId?: number) => {
    if (pointerId !== undefined) {
      pointersRef.current.delete(pointerId);
      if (pointersRef.current.size < 2) {
        pinchRef.current = null;
      }
      try {
        if (boardRef.current?.hasPointerCapture?.(pointerId)) {
          boardRef.current.releasePointerCapture(pointerId);
        }
      } catch {
        // ignore
      }
    }

    const d = dragRef.current;
    if (!d) {
      if (pointersRef.current.size === 0) {
        if (liveStrokeRef.current) {
          liveStrokeRef.current = null;
          setLiveStroke(null);
        }
        if (liveArrowRef.current) {
          liveArrowRef.current = null;
          setLiveArrow(null);
        }
        if (portDragLineRef.current) {
          portDragLineRef.current = null;
          setPortDragLine(null);
        }
        if (draggingPosRef.current) {
          draggingPosRef.current = null;
          setDraggingPos(null);
        }
      }
      return;
    }

    dragRef.current = null;
    lastDragMovedRef.current = d.moved;

    if (d.kind === 'node' && d.nodeId) {
      const dp = draggingPosRef.current;
      draggingPosRef.current = null;
      setDraggingPos(null);
      if (d.moved && dp && dp.id === d.nodeId) {
        pushHistoryRef.current();
        updateCanvasNodeRef.current(d.nodeId, { x: dp.x, y: dp.y });
      }
    }

    if (d.kind === 'draw') {
      const pts = liveStrokeRef.current;
      liveStrokeRef.current = null;
      setLiveStroke(null);
      if (pts && pts.length > 1) {
        pushHistoryRef.current();
        addCanvasStrokeRef.current({
          productId: productIdRef.current,
          categoryId: categoryIdRef.current,
          points: pts,
          color: penColorRef.current,
          width: 3,
        });
      }
    }

    if (d.kind === 'arrow') {
      const ar = liveArrowRef.current;
      liveArrowRef.current = null;
      setLiveArrow(null);
      if (ar && Math.hypot(ar.x2 - ar.x1, ar.y2 - ar.y1) > 12) {
        pushHistoryRef.current();
        addCanvasArrowRef.current({
          productId: productIdRef.current,
          categoryId: categoryIdRef.current,
          x1: ar.x1,
          y1: ar.y1,
          x2: ar.x2,
          y2: ar.y2,
          color: penColorRef.current,
        });
      }
    }

    if (d.kind === 'port') {
      const pdl = portDragLineRef.current;
      portDragLineRef.current = null;
      setPortDragLine(null);
      if (pdl) {
        const target = nodesRef.current.find((n) => {
          if (n.id === pdl.fromId) return false;
          const h = cardHeightsRef.current.get(n.id) ?? CARD_MIN_H;
          return (
            pdl.x2 >= n.x - 16 &&
            pdl.x2 <= n.x + CARD_W + 16 &&
            pdl.y2 >= n.y - 16 &&
            pdl.y2 <= n.y + h + 20
          );
        });
        if (target) {
          connectNodesRef.current(pdl.fromId, target.id);
        }
      }
    }
  };

  const finishPointerInteractionRef = useRef(finishPointerInteraction);
  finishPointerInteractionRef.current = finishPointerInteraction;

  // ResizeObserver for card heights
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      let changed = false;
      const updates: Record<string, number> = {};
      for (const entry of entries) {
        const el = entry.target as HTMLElement;
        const id = el.dataset.nodeId;
        if (!id) continue;
        const measured = Math.max(
          CARD_MIN_H,
          Math.round(el.offsetHeight || entry.borderBoxSize?.[0]?.blockSize || entry.contentRect.height || CARD_MIN_H),
        );
        if (cardHeightsRef.current.get(id) !== measured) {
          cardHeightsRef.current.set(id, measured);
          updates[id] = measured;
          changed = true;
        }
      }
      if (changed) {
        setCardHeights((prev) => ({ ...prev, ...updates }));
      }
    });
    roRef.current = ro;
    cardRefs.current.forEach((el) => ro.observe(el));
    return () => {
      ro.disconnect();
      roRef.current = null;
    };
  }, []);

  const getCardRefCallback = (nodeId: string) => {
    let cb = cardRefCallbacks.current.get(nodeId);
    if (!cb) {
      cb = (el: HTMLDivElement | null) => {
        const prevEl = cardRefs.current.get(nodeId);
        if (prevEl === el) return;
        if (prevEl) {
          roRef.current?.unobserve(prevEl);
          cardRefs.current.delete(nodeId);
        }
        if (el) {
          cardRefs.current.set(nodeId, el);
          roRef.current?.observe(el);
          const measured = Math.max(CARD_MIN_H, Math.round(el.offsetHeight || CARD_MIN_H));
          if (cardHeightsRef.current.get(nodeId) !== measured) {
            cardHeightsRef.current.set(nodeId, measured);
            setCardHeights((prev) => (prev[nodeId] === measured ? prev : { ...prev, [nodeId]: measured }));
          }
        } else {
          cardHeightsRef.current.delete(nodeId);
        }
      };
      cardRefCallbacks.current.set(nodeId, cb);
    }
    return cb;
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const active = document.activeElement as HTMLElement | null;
      const inInput =
        active?.tagName === 'INPUT' ||
        active?.tagName === 'TEXTAREA' ||
        Boolean(active?.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && !inInput && !linkModalOpen && !lightboxAsset && !pendingDelete && !pinModalOpen) {
        const key = e.key.toLowerCase();
        if (key === 'z' && !e.shiftKey) {
          e.preventDefault();
          handleUndo();
          return;
        }
        if (key === 'y' || (key === 'z' && e.shiftKey)) {
          e.preventDefault();
          handleRedo();
          return;
        }
      }

      if (e.key === 'Escape') {
        if (lightboxAsset) {
          setLightboxAsset(null);
        } else if (pinModalOpen) {
          setPinModalOpen(false);
        } else if (linkModalOpen) {
          closeLinkModal();
        } else if (editingLineKey) {
          setEditingLineKey(null);
          setHoveredLineKey(null);
        } else if (editingId) {
          setEditingId(null);
        } else if (connectFromId) {
          setConnectFromId(null);
          setTool('move');
        } else if (fullscreen) {
          setFullscreen(false);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [connectFromId, editingId, editingLineKey, fullscreen, lightboxAsset, linkModalOpen, pinModalOpen, pendingDelete]);

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current !== null) {
        window.clearTimeout(hoverTimeoutRef.current);
      }
    };
  }, []);

  // Non-passive wheel listener so Ctrl+Wheel / trackpad pinch zooms canvas cleanly
  useEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const curZoom = zoomRef.current;
      const curPan = panRef.current;
      const factor = e.deltaY < 0 ? 1.08 : 0.92;
      const nextZoom = Math.min(2.5, Math.max(0.35, Number((curZoom * factor).toFixed(2))));
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const canvasX = (mx - curPan.x) / curZoom;
      const canvasY = (my - curPan.y) / curZoom;
      setZoom(nextZoom);
      setPan({
        x: Math.round(mx - canvasX * nextZoom),
        y: Math.round(my - canvasY * nextZoom),
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Window pointerup/pointercancel fallback when pointer leaves canvas
  useEffect(() => {
    const onWinPointerEnd = (e: PointerEvent) => {
      finishPointerInteractionRef.current(e.pointerId);
    };
    window.addEventListener('pointerup', onWinPointerEnd);
    window.addEventListener('pointercancel', onWinPointerEnd);
    return () => {
      window.removeEventListener('pointerup', onWinPointerEnd);
      window.removeEventListener('pointercancel', onWinPointerEnd);
    };
  }, []);

  // Lightbox blob URL loader
  useEffect(() => {
    if (!lightboxAsset) {
      setLightboxUrl(null);
      setLightboxLoading(false);
      return;
    }
    let active = true;
    setLightboxLoading(true);
    setLightboxUrl(null);
    getAssetBlobUrl(lightboxAsset.id)
      .then((resolved) => {
        if (!active) return;
        setLightboxUrl(resolved);
        setLightboxLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLightboxUrl(null);
        setLightboxLoading(false);
      });
    return () => {
      active = false;
    };
  }, [getAssetBlobUrl, lightboxAsset]);

  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      if (linkModalOpen || lightboxAsset || pendingDelete) return;
      if (document.querySelector('[role="dialog"]')) return;
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            try {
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
                x: Math.round((80 - panRef.current.x) / zoomRef.current),
                y: Math.round((80 - panRef.current.y) / zoomRef.current),
                linkedAssetId: uploaded.id,
                customFields: [],
              });
              notify('Pasted image onto canvas.', 'success');
            } catch (err) {
              notify(err instanceof Error ? err.message : 'Failed to paste image.', 'error');
            }
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [addCanvasNode, categoryId, lightboxAsset, linkModalOpen, notify, pendingDelete, product.id, uploadAsset]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.round((clientX - rect.left - panRef.current.x) / zoomRef.current),
      y: Math.round((clientY - rect.top - panRef.current.y) / zoomRef.current),
    };
  };

  const captureBoardPointer = (pointerId: number) => {
    try {
      boardRef.current?.setPointerCapture(pointerId);
    } catch {
      // ignore synthetic or unsupported pointer capture
    }
  };

  const startPinchIfTwoPointers = () => {
    if (pointersRef.current.size !== 2 || !boardRef.current) return false;
    const pts = Array.from(pointersRef.current.values());
    const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    if (dist < 10) return false;
    const rect = boardRef.current.getBoundingClientRect();
    const curZoom = zoomRef.current;
    const curPan = panRef.current;
    const midScreenX = (pts[0].x + pts[1].x) / 2 - rect.left;
    const midScreenY = (pts[0].y + pts[1].y) / 2 - rect.top;

    // Commit any active node move before handing off to pinch
    const d = dragRef.current;
    if (d?.kind === 'node' && d.nodeId && d.moved && draggingPosRef.current?.id === d.nodeId) {
      updateCanvasNode(d.nodeId, { x: draggingPosRef.current.x, y: draggingPosRef.current.y });
    }
    draggingPosRef.current = null;
    setDraggingPos(null);

    pinchRef.current = {
      startDist: dist,
      startZoom: curZoom,
      startPanX: curPan.x,
      startPanY: curPan.y,
      midCanvasX: (midScreenX - curPan.x) / curZoom,
      midCanvasY: (midScreenY - curPan.y) / curZoom,
    };
    dragRef.current = null;
    liveStrokeRef.current = null;
    setLiveStroke(null);
    liveArrowRef.current = null;
    setLiveArrow(null);
    portDragLineRef.current = null;
    setPortDragLine(null);
    return true;
  };

  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (startPinchIfTwoPointers()) {
      captureBoardPointer(e.pointerId);
      return;
    }

    lastDragMovedRef.current = false;
    const target = e.target as HTMLElement;
    const isBg = target === e.currentTarget || Boolean(target.dataset.canvasBg);

    if (tool === 'draw') {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      const next = [pt];
      liveStrokeRef.current = next;
      setLiveStroke(next);
      dragRef.current = {
        kind: 'draw',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: 0,
        origY: 0,
        moved: false,
      };
      captureBoardPointer(e.pointerId);
      return;
    }

    if (tool === 'arrow') {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      const next = { x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y };
      liveArrowRef.current = next;
      setLiveArrow(next);
      dragRef.current = {
        kind: 'arrow',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: pt.x,
        origY: pt.y,
        moved: false,
      };
      captureBoardPointer(e.pointerId);
      return;
    }

    if (!isBg) return;
    setSelectedId(null);
    if (editingId) setEditingId(null);
    if (editingLineKey) setEditingLineKey(null);
    if (hoveredLineKey) setHoveredLineKey(null);

    dragRef.current = {
      kind: 'pan',
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: panRef.current.x,
      origY: panRef.current.y,
      moved: false,
    };
    captureBoardPointer(e.pointerId);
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
    cancelHoverClear();
    const trimmed = lineDraft.trim();
    if (kind === 'edge') {
      updateCanvasEdge(id, { label: trimmed || undefined });
    } else {
      updateCanvasArrow(id, { label: trimmed || undefined });
    }
    const key = `${kind}:${id}`;
    setEditingLineKey((cur) => (cur === key ? null : cur));
    setHoveredLineKey((cur) => (cur === key ? null : cur));
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent) => {
    if (tool !== 'move') return;
    const target = e.target as HTMLElement;
    if (target !== e.currentTarget && !target.dataset.canvasBg) return;
    const pt = toCanvasCoords(e.clientX, e.clientY);
    pushHistory();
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
      captureBoardPointer(e.pointerId);
      return;
    }

    lastDragMovedRef.current = false;
    if (tool === 'draw' || tool === 'arrow' || editingId === node.id) return;
    e.stopPropagation();

    if (tool === 'erase') {
      return;
    }

    if (tool === 'connect') {
      if (!connectFromId) {
        setConnectFromId(node.id);
        notify('Tap target card to connect.', 'info');
      } else if (connectFromId !== node.id) {
        connectNodes(connectFromId, node.id);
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
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (startPinchIfTwoPointers()) {
      e.stopPropagation();
      captureBoardPointer(e.pointerId);
      return;
    }
    e.stopPropagation();
    const pos = getNodePos(node);
    const x1 = pos.x + ox;
    const y1 = pos.y + oy;
    const nextLine = { fromId: node.id, x1, y1, x2: x1, y2: y1 };
    portDragLineRef.current = nextLine;
    setPortDragLine(nextLine);
    dragRef.current = {
      kind: 'port',
      nodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: x1,
      origY: y1,
      moved: false,
    };
    captureBoardPointer(e.pointerId);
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
      if (d.moved && !boardRef.current?.hasPointerCapture?.(e.pointerId)) {
        captureBoardPointer(e.pointerId);
      }
      const nextPos = {
        id: d.nodeId,
        x: Math.max(0, Math.round(d.origX + dx / zoomRef.current)),
        y: Math.max(0, Math.round(d.origY + dy / zoomRef.current)),
      };
      draggingPosRef.current = nextPos;
      setDraggingPos(nextPos);
    } else if (d.kind === 'draw') {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      const prev = liveStrokeRef.current;
      if (!prev || prev.length === 0) {
        const next = [pt];
        liveStrokeRef.current = next;
        setLiveStroke(next);
      } else {
        const last = prev[prev.length - 1];
        if (last.x !== pt.x || last.y !== pt.y) {
          const next = [...prev, pt];
          liveStrokeRef.current = next;
          setLiveStroke(next);
        }
      }
    } else if (d.kind === 'arrow') {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      const next = { x1: d.origX, y1: d.origY, x2: pt.x, y2: pt.y };
      liveArrowRef.current = next;
      setLiveArrow(next);
    } else if (d.kind === 'port' && portDragLineRef.current) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      const next = { ...portDragLineRef.current, x2: pt.x, y2: pt.y };
      portDragLineRef.current = next;
      setPortDragLine(next);
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    finishPointerInteraction(e.pointerId);
  };

  const createNoteCard = (type: CanvasNodeType = 'box') => {
    pushHistory();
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
    selectTool('move');
    setSelectedId(created.id);
    setEditingId(created.id);
  };

  const handleImageDropOrUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    pushHistory();
    let i = 0;
    try {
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
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to upload file.', 'error');
    }
  };

  const handleAddLinkCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkTitle.trim() && !linkUrl.trim()) return;
    pushHistory();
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
      body: res.takeaway || '',
      x: Math.max(20, Math.round((100 - pan.x) / zoom)),
      y: Math.max(20, Math.round((100 - pan.y) / zoom)),
      linkedResourceId: res.id,
      customFields: [],
    });
    closeLinkModal();
    notify('Web link added to canvas.', 'success');
  };

  const handlePinNote = (entry: ResearchEntry) => {
    pushHistory();
    const offset = (nodes.length % 6) * 28;
    const nodeType: CanvasNodeType =
      entry.entryType === 'decision'
        ? 'decision'
        : entry.entryType === 'question'
          ? 'question'
          : 'note';
    const created = addCanvasNode({
      productId: product.id,
      categoryId,
      type: nodeType,
      title: entry.title,
      body: entry.content,
      x: Math.max(20, Math.round((80 - pan.x + offset) / zoom)),
      y: Math.max(20, Math.round((80 - pan.y + offset) / zoom)),
      linkedEntryId: entry.id,
      customFields: entry.customFields ? entry.customFields.map((cf) => ({ ...cf })) : [],
    });
    selectTool('move');
    setSelectedId(created.id);
    setPinModalOpen(false);
    setPinSearch('');
    notify('Note pinned onto canvas.', 'success');
  };

  const handleExportPng = () => {
    if (nodes.length === 0 && strokes.length === 0 && arrows.length === 0) {
      notify('Add at least one card, drawing, or arrow before exporting.', 'info');
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const n of nodes) {
      const pos = getNodePos(n);
      const nh = getNodeHeight(n.id);
      minX = Math.min(minX, pos.x);
      minY = Math.min(minY, pos.y);
      maxX = Math.max(maxX, pos.x + CARD_W);
      maxY = Math.max(maxY, pos.y + nh);
    }
    for (const st of strokes) {
      for (const p of st.points) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      }
    }
    for (const ar of arrows) {
      minX = Math.min(minX, ar.x1, ar.x2);
      minY = Math.min(minY, ar.y1, ar.y2);
      maxX = Math.max(maxX, ar.x1, ar.x2);
      maxY = Math.max(maxY, ar.y1, ar.y2);
    }

    const pad = 48;
    const width = Math.max(480, Math.ceil(maxX - minX + pad * 2));
    const height = Math.max(320, Math.ceil(maxY - minY + pad * 2));
    const ox = -minX + pad;
    const oy = -minY + pad;
    const scale = Math.min(2, Math.max(1, 2400 / Math.max(width, height)));

    const off = document.createElement('canvas');
    off.width = Math.round(width * scale);
    off.height = Math.round(height * scale);
    const ctx = off.getContext('2d');
    if (!ctx) return;

    const isDark = data.settings.theme === 'dark';
    ctx.scale(scale, scale);

    // Background + subtle dot grid
    ctx.fillStyle = isDark ? '#0B1528' : '#F8F7F4';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,29,54,0.09)';
    for (let gx = 16; gx < width; gx += 24) {
      for (let gy = 16; gy < height; gy += 24) {
        ctx.beginPath();
        ctx.arc(gx, gy, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Helper for rounded rects
    const roundRectPath = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };

    const drawLabelPill = (x: number, y: number, label?: string) => {
      if (!label) return;
      ctx.font = '600 11px system-ui, sans-serif';
      const tw = ctx.measureText(label).width;
      const pw = tw + 14;
      const ph = 20;
      roundRectPath(x - pw / 2, y - ph / 2, pw, ph, 6);
      ctx.fillStyle = isDark ? '#14233F' : '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#C89B3C';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = isDark ? '#F3D06B' : '#0F1D36';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x, y);
    };

    // Draw connector edges
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    for (const edge of edges) {
      const a = nodeMap.get(edge.fromNodeId);
      const b = nodeMap.get(edge.toNodeId);
      if (!a || !b) continue;
      const pa = getNodePos(a);
      const pb = getNodePos(b);
      const x1 = pa.x + CARD_W / 2 + ox;
      const y1 = pa.y + getNodeHeight(a.id) / 2 + oy;
      const x2 = pb.x + CARD_W / 2 + ox;
      const y2 = pb.y + getNodeHeight(b.id) / 2 + oy;
      ctx.save();
      ctx.strokeStyle = '#C89B3C';
      ctx.lineWidth = 2;
      if (edge.style === 'dashed') ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
      drawLabelPill((x1 + x2) / 2, (y1 + y2) / 2, edge.label);
    }

    // Draw freehand strokes
    for (const st of strokes) {
      if (st.points.length < 2) continue;
      ctx.save();
      ctx.strokeStyle = st.color;
      ctx.lineWidth = st.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(st.points[0].x + ox, st.points[0].y + oy);
      for (let i = 1; i < st.points.length; i++) {
        ctx.lineTo(st.points[i].x + ox, st.points[i].y + oy);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Draw arrows
    for (const ar of arrows) {
      const x1 = ar.x1 + ox;
      const y1 = ar.y1 + oy;
      const x2 = ar.x2 + ox;
      const y2 = ar.y2 + oy;
      ctx.save();
      ctx.strokeStyle = ar.color || '#C89B3C';
      ctx.fillStyle = ar.color || '#C89B3C';
      ctx.lineWidth = 2.2;
      if (ar.style === 'dashed') ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const head = 10;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      drawLabelPill((x1 + x2) / 2, (y1 + y2) / 2, ar.label);
    }

    // Draw cards
    for (const n of nodes) {
      const pos = getNodePos(n);
      const x = pos.x + ox;
      const y = pos.y + oy;
      const h = getNodeHeight(n.id);
      const badge = NODE_BADGE[n.type] || NODE_BADGE.note;

      roundRectPath(x, y, CARD_W, h, 14);
      ctx.fillStyle = isDark ? '#12213B' : '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = badge.border.startsWith('var') ? (isDark ? '#273D64' : '#E2DED5') : badge.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Badge label
      ctx.font = '600 10px system-ui, sans-serif';
      ctx.fillStyle = '#C89B3C';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(badge.label.toUpperCase(), x + 12, y + 10);

      // Title
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillStyle = isDark ? '#F4F5F7' : '#0F1D36';
      const titleText = n.title.length > 28 ? `${n.title.slice(0, 27)}…` : n.title;
      ctx.fillText(titleText, x + 12, y + 26);

      // Body preview (up to 4 wrapped lines)
      if (n.body) {
        ctx.font = '400 11px system-ui, sans-serif';
        ctx.fillStyle = isDark ? '#A7B4C9' : '#5F6B7A';
        const cleanBody = n.body.replace(/\*\*|__|~~|`/g, '');
        const words = cleanBody.split(/\s+/);
        const lines: string[] = [];
        let cur = '';
        for (const w of words) {
          const test = cur ? `${cur} ${w}` : w;
          if (ctx.measureText(test).width > CARD_W - 24) {
            if (cur) lines.push(cur);
            cur = w;
            if (lines.length >= 4) break;
          } else {
            cur = test;
          }
        }
        if (cur && lines.length < 4) lines.push(cur);
        lines.forEach((ln, idx) => {
          ctx.fillText(ln, x + 12, y + 48 + idx * 15);
        });
      }
    }

    off.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug = product.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'canvas';
      a.href = url;
      a.download = `golden-deer-${slug}-canvas.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      notify('Canvas exported as PNG.', 'success');
    }, 'image/png');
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

  const lineHitStrokeWidth = Math.max(20, 24 / zoom);
  const svgLinesInteractive = tool === 'move' || tool === 'erase';

  return (
    <div
      className={fullscreen ? 'fixed inset-0 z-50 flex flex-col p-2.5 sm:p-4 gap-2.5' : 'space-y-2.5'}
      style={fullscreen ? { backgroundColor: 'var(--gd-bg)' } : undefined}
    >
      {(fullscreen || Boolean(categoryId)) && (
        <ConflictAlertsBar productId={product.id} compact />
      )}
      {/* Single-row horizontal scroll on Mobile, clean wrap on Desktop */}
      <div
        className="rounded-2xl px-2.5 py-2 border flex flex-nowrap md:flex-wrap items-center justify-between gap-2 text-xs shrink-0 overflow-x-auto md:overflow-visible gd-scroll-contain"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        <div className="flex flex-nowrap md:flex-wrap items-center gap-1.5 shrink-0 md:shrink">
          <button
            type="button"
            onClick={() => selectTool('move')}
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
              onClick={() => selectTool(tool === 'draw' ? 'move' : 'draw')}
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
              onClick={() => selectTool(tool === 'arrow' ? 'move' : 'arrow')}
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
            <div className="flex items-center gap-0.5 px-1 shrink-0">
              {PEN_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setPenColor(c.hex)}
                  title={c.name}
                  aria-label={`Pen color ${c.name}`}
                  className="min-w-[44px] min-h-[44px] md:min-w-[32px] md:min-h-[32px] flex items-center justify-center rounded-lg cursor-pointer shrink-0"
                >
                  <span
                    className="w-4 h-4 rounded-full block"
                    style={{
                      backgroundColor: c.hex,
                      outline: penColor === c.hex ? '2px solid var(--gd-text)' : 'none',
                      outlineOffset: '1.5px',
                    }}
                  />
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => selectTool(tool === 'erase' ? 'move' : 'erase')}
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

          {strokes.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setPendingDelete({
                  kind: 'clear_strokes',
                  label: `${strokes.length} pen drawing${strokes.length > 1 ? 's' : ''}`,
                })
              }
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border font-medium cursor-pointer whitespace-nowrap shrink-0 hover:text-red-500"
              style={{ borderColor: 'var(--gd-border)' }}
              title="Clear Pen Drawings"
              aria-label="Clear Pen Drawings"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Drawings</span>
            </button>
          )}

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

          <button
            type="button"
            onClick={() => setPinModalOpen(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border cursor-pointer whitespace-nowrap shrink-0"
            style={{ borderColor: 'var(--gd-border)' }}
            title="Pin an existing note onto the canvas"
          >
            <Pin className="w-3.5 h-3.5" />
            <span>Pin Note</span>
          </button>

          <button
            type="button"
            onClick={() => setAssistantOpen(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border font-semibold cursor-pointer whitespace-nowrap shrink-0"
            style={{
              borderColor: 'var(--gd-gold)',
              backgroundColor: 'var(--gd-gold-soft)',
              color: 'var(--gd-gold-strong)',
            }}
            title="Clip web text/URL, summarize & drop linked cards onto canvas"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Clip &amp; Drop</span>
          </button>

          {selectedId && (
            <button
              type="button"
              onClick={() => setShowTrail((prev) => !prev)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border font-semibold cursor-pointer whitespace-nowrap shrink-0"
              style={{
                borderColor: showTrail ? 'var(--gd-gold)' : 'var(--gd-border)',
                backgroundColor: showTrail ? 'var(--gd-navy)' : 'transparent',
                color: showTrail ? '#FFFFFF' : 'var(--gd-text)',
              }}
              title="Inspect citation sources, backlinks & downstream impact"
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Trail</span>
            </button>
          )}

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
            onChange={(e) => {
              void handleImageDropOrUpload(e.target.files);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            data-tour="canvas-connect"
            onClick={() => selectTool(tool === 'connect' ? 'move' : 'connect')}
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

        {/* Undo/Redo, Export PNG, Zoom & Fullscreen */}
        <div className="flex flex-nowrap md:flex-wrap items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStackRef.current.length === 0}
            className="p-1.5 rounded-lg border cursor-pointer shrink-0 disabled:opacity-35 disabled:cursor-not-allowed"
            style={{ borderColor: 'var(--gd-border)' }}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStackRef.current.length === 0}
            className="p-1.5 rounded-lg border cursor-pointer shrink-0 disabled:opacity-35 disabled:cursor-not-allowed"
            style={{ borderColor: 'var(--gd-border)' }}
            title="Redo (Ctrl+Y)"
            aria-label="Redo"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg border cursor-pointer whitespace-nowrap shrink-0"
            style={{ borderColor: 'var(--gd-border)' }}
            title="Export Canvas as PNG"
            aria-label="Export Canvas as PNG"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PNG</span>
          </button>
          <div className="h-4 w-px mx-0.5 shrink-0" style={{ backgroundColor: 'var(--gd-border)' }} />
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.35, Number((z - 0.1).toFixed(2))))}
            className="p-1.5 rounded-lg border cursor-pointer shrink-0"
            style={{ borderColor: 'var(--gd-border)' }}
            title="Zoom out"
            aria-label="Zoom out"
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
            title="Reset zoom & pan"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.1).toFixed(2))))}
            className="p-1.5 rounded-lg border cursor-pointer shrink-0"
            style={{ borderColor: 'var(--gd-border)' }}
            title="Zoom in"
            aria-label="Zoom in"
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
        onDoubleClick={handleCanvasDoubleClick}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void handleImageDropOrUpload(e.dataTransfer.files);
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
              const fromPos = getNodePos(from);
              const toPos = getNodePos(to);
              const fromH = getNodeHeight(from.id);
              const toH = getNodeHeight(to.id);
              const x1 = fromPos.x + CARD_W / 2;
              const y1 = fromPos.y + fromH / 2;
              const x2 = toPos.x + CARD_W / 2;
              const y2 = toPos.y + toH / 2;
              const c1x = x1 + (x2 - x1) * 0.4;
              const c2x = x2 - (x2 - x1) * 0.4;
              const lineKey = `edge:${edge.id}`;
              const isHighlighted = hoveredLineKey === lineKey || editingLineKey === lineKey;
              const isImpactEdge = Boolean(activeTrail?.downstreamEdgeIds.has(edge.id));
              const isContradict = /contradict/i.test(edge.label || '');
              const edgeColor = isContradict ? '#DC2626' : isImpactEdge ? '#E0B85C' : '#C89B3C';

              return (
                <g
                  key={edge.id}
                  onMouseEnter={() => {
                    if (tool === 'move') enterLineHover(lineKey);
                  }}
                  onMouseLeave={() => leaveLineHover(lineKey)}
                  onPointerDown={(ev) => {
                    pointersRef.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
                    if (pointersRef.current.size >= 2 || startPinchIfTwoPointers()) {
                      captureBoardPointer(ev.pointerId);
                      return;
                    }
                    if (tool !== 'draw' && tool !== 'arrow') ev.stopPropagation();
                  }}
                  onClick={(ev) => {
                    if (tool === 'draw' || tool === 'arrow' || tool === 'connect') return;
                    ev.stopPropagation();
                    if (tool === 'erase') {
                      setPendingDelete({
                        kind: 'edge',
                        id: edge.id,
                        label: edge.label || 'connector line',
                      });
                    } else if (tool === 'move') {
                      startEditLine(lineKey, edge.label);
                    }
                  }}
                  style={{ cursor: tool === 'erase' || tool === 'move' ? 'pointer' : 'default' }}
                >
                  <path
                    d={`M ${x1} ${y1} C ${c1x} ${y1}, ${c2x} ${y2}, ${x2} ${y2}`}
                    stroke={edgeColor}
                    strokeWidth={isHighlighted || isImpactEdge ? '4' : '2.5'}
                    strokeDasharray={edge.style === 'dashed' || isContradict ? '6 4' : undefined}
                    fill="none"
                    pointerEvents="none"
                    markerEnd={isContradict ? 'url(#gd-arrow-DC2626)' : 'url(#gd-arrow-C89B3C)'}
                  />
                  <path
                    d={`M ${x1} ${y1} C ${c1x} ${y1}, ${c2x} ${y2}, ${x2} ${y2}`}
                    stroke="transparent"
                    strokeWidth={lineHitStrokeWidth}
                    fill="none"
                    pointerEvents={svgLinesInteractive ? 'stroke' : 'none'}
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
                    if (tool === 'move') enterLineHover(lineKey);
                  }}
                  onMouseLeave={() => leaveLineHover(lineKey)}
                  onPointerDown={(ev) => {
                    pointersRef.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
                    if (pointersRef.current.size >= 2 || startPinchIfTwoPointers()) {
                      captureBoardPointer(ev.pointerId);
                      return;
                    }
                    if (tool !== 'draw' && tool !== 'arrow') ev.stopPropagation();
                  }}
                  onClick={(ev) => {
                    if (tool === 'draw' || tool === 'arrow' || tool === 'connect') return;
                    ev.stopPropagation();
                    if (tool === 'erase') {
                      setPendingDelete({
                        kind: 'arrow',
                        id: ar.id,
                        label: ar.label || 'arrow',
                      });
                    } else if (tool === 'move') {
                      startEditLine(lineKey, ar.label);
                    }
                  }}
                  style={{ cursor: tool === 'erase' || tool === 'move' ? 'pointer' : 'default' }}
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
                    strokeWidth={lineHitStrokeWidth}
                    pointerEvents={svgLinesInteractive ? 'stroke' : 'none'}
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
                onPointerDown={(ev) => {
                  pointersRef.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
                  if (pointersRef.current.size >= 2 || startPinchIfTwoPointers()) {
                    captureBoardPointer(ev.pointerId);
                    return;
                  }
                  if (tool === 'erase') ev.stopPropagation();
                }}
                onClick={(ev) => {
                  if (tool !== 'erase') return;
                  ev.stopPropagation();
                  pushHistory();
                  deleteCanvasStroke(st.id);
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
                  strokeWidth={lineHitStrokeWidth}
                  fill="none"
                  pointerEvents={tool === 'erase' ? 'stroke' : 'none'}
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
            const pos = getNodePos(node);
            const cardH = getNodeHeight(node.id);
            const linkedAsset = node.linkedAssetId
              ? data.assets.find((a) => a.id === node.linkedAssetId)
              : undefined;
            const linkedLink = node.linkedResourceId
              ? data.resources.find((r) => r.id === node.linkedResourceId)
              : undefined;
            const isDownstreamImpact = Boolean(activeTrail?.downstreamNodeIds.has(node.id));
            const nodeStaleness =
              node.type !== 'frame' && node.type !== 'image'
                ? evaluateStaleness(node, data.settings.staleDefaults)
                : null;

            return (
              <div
                key={node.id}
                ref={getCardRefCallback(node.id)}
                data-node-id={node.id}
                onPointerDown={(e) => handleCardPointerDown(e, node)}
                onClick={(e) => {
                  if (tool === 'erase') {
                    e.stopPropagation();
                    setPendingDelete({
                      kind: 'node',
                      id: node.id,
                      label: node.title || 'Untitled Note',
                    });
                  }
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (tool === 'move') {
                    setSelectedId(node.id);
                    setEditingId(node.id);
                  }
                }}
                className="group absolute rounded-2xl p-3 border shadow-sm flex flex-col gap-2 transition-shadow"
                style={{
                  left: pos.x,
                  top: pos.y,
                  width: CARD_W,
                  minHeight: CARD_MIN_H,
                  zIndex: isEditing ? 35 : isSelected ? 25 : isDownstreamImpact ? 20 : 10,
                  backgroundColor: 'var(--gd-card)',
                  borderColor: isSelected
                    ? '#C89B3C'
                    : isDownstreamImpact
                      ? '#E0B85C'
                      : nodeStaleness?.isStale
                        ? 'rgba(217,119,6,0.65)'
                        : meta.border,
                  boxShadow: isSelected
                    ? '0 0 0 2px rgba(200,155,60,0.35)'
                    : isDownstreamImpact
                      ? '0 0 0 3px rgba(224,184,92,0.45)'
                      : undefined,
                  cursor:
                    tool === 'erase'
                      ? 'pointer'
                      : tool === 'move' && !isEditing
                        ? 'grab'
                        : 'default',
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
                      onPointerDown={(e) => handlePortPointerDown(e, node, CARD_W, cardH / 2)}
                      className={`absolute top-1/2 -right-1.5 -translate-y-1/2 w-3 h-3 rounded-full border border-white cursor-crosshair transition-opacity ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                      style={{ backgroundColor: '#C89B3C' }}
                    />
                    <div
                      onPointerDown={(e) => handlePortPointerDown(e, node, CARD_W / 2, cardH)}
                      className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full border border-white cursor-crosshair transition-opacity ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                      style={{ backgroundColor: '#C89B3C' }}
                    />
                    <div
                      onPointerDown={(e) => handlePortPointerDown(e, node, 0, cardH / 2)}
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
                      onPointerDown={(e) => e.stopPropagation()}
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
                    <div className="flex items-center gap-1 min-w-0">
                      <span
                        className="px-2 py-0.5 rounded-md text-[10px] font-semibold"
                        style={{ backgroundColor: meta.bg, color: meta.color }}
                      >
                        {meta.label}
                      </span>
                      {nodeStaleness?.isStale && (
                        <span
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[9px] font-semibold"
                          style={{ backgroundColor: 'rgba(217,119,6,0.16)', color: '#D97706' }}
                          title={nodeStaleness.label}
                        >
                          <Clock className="w-2.5 h-2.5" />
                          {nodeStaleness.ageDays}d
                        </span>
                      )}
                      {isDownstreamImpact && (
                        <span
                          className="px-1.5 py-0.5 rounded-md text-[9px] font-semibold"
                          style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
                        >
                          Impact
                        </span>
                      )}
                    </div>
                  )}

                  {isSelected && (
                    <div className="flex items-center gap-1" onPointerDown={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingId(isEditing ? null : node.id);
                        }}
                        aria-label={isEditing ? 'Done editing card' : 'Edit card'}
                        className="px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--gd-subtle)', color: 'var(--gd-text)' }}
                      >
                        {isEditing ? <Check className="w-3 h-3 text-emerald-500" /> : 'Edit'}
                      </button>
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          setPendingDelete({
                            kind: 'node',
                            id: node.id,
                            label: node.title || 'Untitled Note',
                          });
                        }}
                        aria-label="Delete card"
                        title="Delete card"
                        className="p-0.5 rounded hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>

                {linkedAsset && (
                  <button
                    type="button"
                    onClick={(e) => {
                      if (tool === 'erase' || tool === 'connect' || tool === 'draw' || tool === 'arrow') return;
                      if (lastDragMovedRef.current) return;
                      e.stopPropagation();
                      setLightboxAsset(linkedAsset);
                    }}
                    className="rounded-lg overflow-hidden border block w-full text-left cursor-pointer hover:opacity-90"
                    style={{ borderColor: 'var(--gd-border)' }}
                    title={`Open ${linkedAsset.filename}`}
                    aria-label={`Preview or download ${linkedAsset.filename}`}
                  >
                    <AssetPreview asset={linkedAsset} className="w-full h-24 object-cover" />
                  </button>
                )}

                {isEditing ? (
                  <div
                    className="space-y-2 text-xs touch-auto select-text"
                    onPointerDown={(e) => {
                      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
                      if (pointersRef.current.size >= 2 || startPinchIfTwoPointers()) {
                        captureBoardPointer(e.pointerId);
                        return;
                      }
                      if (tool === 'draw' || tool === 'arrow') return;
                      e.stopPropagation();
                    }}
                  >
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
                      <div key={cf.id} className="flex gap-1 items-center min-w-0">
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
                          aria-label="Remove field"
                          className="text-red-500 cursor-pointer shrink-0"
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
                    <div className="text-xs font-semibold leading-snug break-words">{node.title}</div>
                    {node.body && (
                      <div
                        className="text-[11px] whitespace-pre-line leading-relaxed break-words"
                        style={{ color: 'var(--gd-muted)' }}
                      >
                        {node.body}
                      </div>
                    )}
                    {linkedLink && linkedLink.url && (
                      isSafeHttpUrl(linkedLink.url) ? (
                        <a
                          href={linkedLink.url.trim()}
                          target="_blank"
                          rel="noopener noreferrer"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-[11px] underline min-w-0"
                          style={{ color: 'var(--gd-link)' }}
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate">{linkedLink.domain || linkedLink.url}</span>
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] min-w-0" style={{ color: 'var(--gd-muted)' }}>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate">{linkedLink.domain || linkedLink.url}</span>
                        </span>
                      )
                    )}
                    {node.customFields && node.customFields.length > 0 && (
                      <div
                        className="pt-1.5 border-t space-y-1 text-[11px]"
                        style={{ borderColor: 'var(--gd-border)' }}
                      >
                        {node.customFields.map((cf) => (
                          <div key={cf.id} className="flex justify-between gap-2 min-w-0">
                            <span className="min-w-0 break-words" style={{ color: 'var(--gd-muted)' }}>
                              {cf.label}
                            </span>
                            {cf.type === 'url' && isSafeHttpUrl(cf.value) ? (
                              <a
                                href={cf.value.trim()}
                                target="_blank"
                                rel="noopener noreferrer"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => e.stopPropagation()}
                                className="font-semibold underline min-w-0 break-all text-right"
                                style={{ color: 'var(--gd-gold-strong)' }}
                              >
                                {cf.value}
                              </a>
                            ) : (
                              <span className="font-semibold min-w-0 break-words text-right">{cf.value}</span>
                            )}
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
              const fromPos = getNodePos(from);
              const toPos = getNodePos(to);
              const fromH = getNodeHeight(from.id);
              const toH = getNodeHeight(to.id);
              return [
                {
                  kind: 'edge' as const,
                  id: edge.id,
                  key: `edge:${edge.id}`,
                  midX: (fromPos.x + CARD_W / 2 + toPos.x + CARD_W / 2) / 2,
                  midY: (fromPos.y + fromH / 2 + toPos.y + toH / 2) / 2,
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
                onPointerDown={(e) => {
                  pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
                  if (pointersRef.current.size >= 2 || startPinchIfTwoPointers()) {
                    captureBoardPointer(e.pointerId);
                    return;
                  }
                  if (tool === 'draw' || tool === 'arrow') return;
                  e.stopPropagation();
                }}
                onMouseEnter={() => {
                  if (tool === 'move') enterLineHover(item.key);
                }}
                onMouseLeave={() => leaveLineHover(item.key)}
                onClick={(e) => {
                  if (tool === 'draw' || tool === 'arrow' || tool === 'connect') return;
                  e.stopPropagation();
                }}
                style={{
                  left: item.midX,
                  top: item.midY,
                  transform: 'translate(-50%, -50%)',
                  zIndex: isEditingLine ? 45 : isHovered ? 40 : 18,
                  pointerEvents: tool === 'draw' || tool === 'arrow' || tool === 'connect' ? 'none' : undefined,
                }}
                className="absolute"
              >
                {isEditingLine ? (
                  <div
                    onBlur={(e) => {
                      if (lineActionPointerRef.current) return;
                      const nextFocus = e.relatedTarget as Node | null;
                      if (nextFocus && e.currentTarget.contains(nextFocus)) return;
                      commitLineEdit(item.kind, item.id);
                    }}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg border shadow-lg touch-auto select-text"
                    style={{ backgroundColor: '#0F1D36', borderColor: '#E0B85C' }}
                  >
                    <input
                      autoFocus
                      type="text"
                      value={lineDraft}
                      onChange={(e) => setLineDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                          e.preventDefault();
                          commitLineEdit(item.kind, item.id);
                        } else if (e.key === 'Escape') {
                          e.preventDefault();
                          e.stopPropagation();
                          cancelHoverClear();
                          setEditingLineKey(null);
                          setHoveredLineKey(null);
                        }
                      }}
                      placeholder="Type label..."
                      className="w-28 sm:w-36 bg-transparent outline-none text-[11px] font-semibold"
                      style={{ color: '#E0B85C' }}
                    />
                    <button
                      type="button"
                      onPointerDown={() => {
                        lineActionPointerRef.current = true;
                        window.setTimeout(() => {
                          lineActionPointerRef.current = false;
                        }, 350);
                      }}
                      onClick={() => {
                        lineActionPointerRef.current = false;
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
                      aria-label="Toggle solid or dashed line"
                    >
                      {item.style === 'dashed' ? '---' : '—'}
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => {
                        lineActionPointerRef.current = true;
                        window.setTimeout(() => {
                          lineActionPointerRef.current = false;
                        }, 350);
                      }}
                      onClick={() => {
                        lineActionPointerRef.current = false;
                        commitLineEdit(item.kind, item.id);
                      }}
                      className="p-0.5 rounded cursor-pointer text-emerald-400 hover:bg-white/10"
                      title="Save label"
                      aria-label="Save label"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => {
                        lineActionPointerRef.current = true;
                        window.setTimeout(() => {
                          lineActionPointerRef.current = false;
                        }, 350);
                      }}
                      onClick={() => {
                        lineActionPointerRef.current = false;
                        cancelHoverClear();
                        setEditingLineKey(null);
                        setHoveredLineKey(null);
                        setPendingDelete({
                          kind: item.kind,
                          id: item.id,
                          label: item.label || (item.kind === 'edge' ? 'connector line' : 'arrow'),
                        });
                      }}
                      className="p-0.5 rounded cursor-pointer text-red-400 hover:bg-white/10"
                      title="Delete line"
                      aria-label="Delete line"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ) : hasLabel ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (tool === 'erase') {
                        setPendingDelete({
                          kind: item.kind,
                          id: item.id,
                          label: item.label || (item.kind === 'edge' ? 'connector line' : 'arrow'),
                        });
                      } else if (tool === 'move') {
                        startEditLine(item.key, item.label);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border cursor-pointer shadow-sm transition-all whitespace-nowrap"
                    style={{
                      backgroundColor: '#0F1D36',
                      color: '#E0B85C',
                      borderColor: isHovered ? '#E0B85C' : 'rgba(224,184,92,0.3)',
                    }}
                    title={tool === 'erase' ? 'Click to delete line' : 'Click to edit label'}
                  >
                    <span>{item.label}</span>
                    {isHovered && tool === 'move' && <Pencil className="w-2.5 h-2.5 opacity-80" />}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (tool === 'move') startEditLine(item.key, '');
                    }}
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

      {/* Add Web Link Modal */}
      {linkModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={closeLinkModal}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="canvas-link-modal-title"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAddLinkCard}
            className="w-full max-w-sm rounded-2xl border p-4 shadow-xl space-y-3 text-xs"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
          >
            <div className="flex items-center justify-between">
              <span id="canvas-link-modal-title" className="text-sm font-semibold">
                Add Web Link
              </span>
              <button
                type="button"
                onClick={closeLinkModal}
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-lg cursor-pointer hover:opacity-80"
                aria-label="Close modal"
              >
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
                onClick={closeLinkModal}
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

      {/* Safe In-App Attachment Lightbox */}
      {lightboxAsset && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
          onClick={() => setLightboxAsset(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="canvas-lightbox-title"
            className="w-full max-w-3xl rounded-2xl border overflow-hidden max-h-[90vh] flex flex-col"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-4 py-3 border-b flex items-center justify-between gap-2"
              style={{ borderColor: 'var(--gd-border)' }}
            >
              <span id="canvas-lightbox-title" className="text-sm font-semibold truncate">
                {lightboxAsset.title}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                {lightboxUrl && (
                  <a
                    href={lightboxUrl}
                    download={lightboxAsset.filename}
                    className="px-3 py-1 rounded-lg border text-xs cursor-pointer inline-flex items-center gap-1"
                    style={{ borderColor: 'var(--gd-border)' }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxAsset(null)}
                  className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-lg cursor-pointer hover:opacity-80"
                  aria-label="Close preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 overflow-auto flex-1 flex items-center justify-center">
              {lightboxLoading ? (
                <div className="py-10 text-xs" style={{ color: 'var(--gd-muted)' }}>
                  Loading attachment...
                </div>
              ) : !lightboxUrl ? (
                <div className="text-center space-y-2 py-10 text-xs">
                  <FileText className="w-10 h-10 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
                  <div className="font-semibold">{lightboxAsset.filename}</div>
                  <p style={{ color: 'var(--gd-muted)' }}>
                    File not cached locally yet — try Sync / Refresh from GitHub.
                  </p>
                </div>
              ) : lightboxAsset.kind === 'image' && !isSvgOrHtmlAsset(lightboxAsset) ? (
                <img
                  src={lightboxUrl}
                  alt={lightboxAsset.title}
                  className="max-h-[70vh] w-auto object-contain rounded-lg"
                />
              ) : lightboxAsset.mimeType === 'application/pdf' ? (
                <div className="w-full space-y-3">
                  <iframe
                    src={lightboxUrl}
                    title={lightboxAsset.title}
                    className="w-full h-[65vh] rounded-lg"
                  />
                  <div className="flex justify-center">
                    <a
                      href={lightboxUrl}
                      download={lightboxAsset.filename}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold"
                      style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download {lightboxAsset.filename}</span>
                    </a>
                  </div>
                </div>
              ) : (
                <div className="text-center space-y-3 py-10 text-xs">
                  <FileText className="w-10 h-10 mx-auto" style={{ color: 'var(--gd-gold-strong)' }} />
                  <div className="font-semibold">{lightboxAsset.filename}</div>
                  <a
                    href={lightboxUrl}
                    download={lightboxAsset.filename}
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

      {/* Pin Existing Note to Canvas Modal */}
      {pinModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 gd-dialog-backdrop">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pin Existing Note to Canvas"
            className="gd-dialog-panel w-full max-w-md rounded-2xl border p-5 space-y-3 shadow-2xl max-h-[82vh] flex flex-col"
            style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Pin className="w-4 h-4" style={{ color: '#C89B3C' }} />
                <h3 className="text-sm font-semibold">Pin Existing Note to Canvas</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPinModalOpen(false);
                  setPinSearch('');
                }}
                aria-label="Close"
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-lg cursor-pointer hover:opacity-80"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative text-xs">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--gd-muted)' }}
              />
              <input
                type="text"
                autoFocus
                placeholder="Search your notes..."
                value={pinSearch}
                onChange={(e) => setPinSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl border bg-transparent"
                style={{ borderColor: 'var(--gd-border)' }}
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {(() => {
                const q = pinSearch.trim().toLowerCase();
                const candidates = data.entries
                  .filter((e) => e.productId === product.id)
                  .filter((e) =>
                    !q
                      ? true
                      : e.title.toLowerCase().includes(q) || e.content.toLowerCase().includes(q),
                  )
                  .sort((a, b) => {
                    const aCat = a.categoryId === categoryId ? 0 : 1;
                    const bCat = b.categoryId === categoryId ? 0 : 1;
                    if (aCat !== bCat) return aCat - bCat;
                    return b.updatedAt.localeCompare(a.updatedAt);
                  });

                if (candidates.length === 0) {
                  return (
                    <div className="py-8 text-center text-xs" style={{ color: 'var(--gd-muted)' }}>
                      No matching notes found for this product.
                    </div>
                  );
                }

                return candidates.map((entry) => {
                  const alreadyPinned = nodes.some((n) => n.linkedEntryId === entry.id);
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => handlePinNote(entry)}
                      className="w-full text-left p-3 rounded-xl border hover:border-[#C89B3C] transition-colors cursor-pointer space-y-1"
                      style={{
                        backgroundColor: 'var(--gd-surface)',
                        borderColor: alreadyPinned ? 'rgba(200,155,60,0.5)' : 'var(--gd-border)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold truncate">{entry.title}</span>
                        {alreadyPinned && (
                          <span
                            className="text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0"
                            style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
                          >
                            Pinned
                          </span>
                        )}
                      </div>
                      {entry.content && (
                        <p className="text-[11px] line-clamp-2" style={{ color: 'var(--gd-muted)' }}>
                          {entry.content.replace(/\*\*|__|~~|`/g, '')}
                        </p>
                      )}
                    </button>
                  );
                });
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Floating Citation Trail & Impact Panel */}
      {showTrail && activeTrail && activeTrailStaleness && (
        <div
          className="fixed bottom-4 right-4 z-40"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <CitationTrailPanel
            trail={activeTrail}
            staleness={activeTrailStaleness}
            onFocusNode={focusNodeOnCanvas}
            onClose={() => setShowTrail(false)}
          />
        </div>
      )}

      {/* Auto-Research Clipper Modal */}
      <ResearchAssistantModal
        open={assistantOpen}
        product={product}
        categoryId={categoryId}
        onClose={() => setAssistantOpen(false)}
      />

      {/* Confirmation Modal for Deleting Cards, Lines, or Pen Drawings */}
      <ConfirmModal
        open={Boolean(pendingDelete)}
        title={
          pendingDelete?.kind === 'clear_strokes'
            ? 'Clear Pen Drawings?'
            : pendingDelete?.kind === 'node'
              ? 'Delete Canvas Card?'
              : 'Delete Line?'
        }
        message={
          pendingDelete?.kind === 'clear_strokes'
            ? `Clear all ${pendingDelete.label} on this canvas?`
            : `Delete "${pendingDelete?.label}" from the canvas?`
        }
        confirmLabel={pendingDelete?.kind === 'clear_strokes' ? 'Clear Drawings' : 'Delete'}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          pushHistory();
          if (pendingDelete.kind === 'node') {
            deleteCanvasNode(pendingDelete.id);
            if (selectedId === pendingDelete.id) setSelectedId(null);
            if (editingId === pendingDelete.id) setEditingId(null);
            if (connectFromId === pendingDelete.id) setConnectFromId(null);
          } else if (pendingDelete.kind === 'edge') {
            deleteCanvasEdge(pendingDelete.id);
          } else if (pendingDelete.kind === 'arrow') {
            deleteCanvasArrow(pendingDelete.id);
          } else if (pendingDelete.kind === 'clear_strokes') {
            clearCanvasStrokes(product.id, categoryId);
            notify('Pen drawings cleared.', 'info');
          }
          setPendingDelete(null);
        }}
      />
    </div>
  );
};
