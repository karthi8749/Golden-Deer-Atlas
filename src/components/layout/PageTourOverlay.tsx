import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, HelpCircle, X } from 'lucide-react';
import { RouteState } from '../../context/WorkspaceContext';

interface TourStep {
  selector: string;
  title: string;
  text: string;
}

function getCandidateSteps(route: RouteState): TourStep[] {
  if (route.section === 'dashboard') {
    return [
      {
        selector: '[data-tour="dash-add-product"]',
        title: 'Add Product',
        text: 'Click here to add a new export product (like Spices, Coir, or Charcoal).',
      },
      {
        selector: '[data-tour="dash-product-card"]',
        title: 'Open Product',
        text: 'Click any product card (e.g. Cocopeat) to open its categories and research.',
      },
      {
        selector: '[data-tour="dash-resume"]',
        title: 'Continue Research',
        text: 'Click Resume anytime to jump straight back to where you stopped last.',
      },
      {
        selector: '[data-tour="topbar-sync"]',
        title: 'GitHub Sync',
        text: 'Click here to upload research to GitHub or pull updates from your other device.',
      },
    ];
  }

  if (route.section === 'products') {
    return [
      {
        selector: '[data-tour="prod-add"]',
        title: 'New Product',
        text: 'Click here to create a new product workspace (only the name is required).',
      },
      {
        selector: '[data-tour="prod-search"]',
        title: 'Search & Archive',
        text: 'Search products by name/country or switch to view archived products.',
      },
      {
        selector: '[data-tour="prod-open"]',
        title: 'Open Workspace',
        text: 'Click Open Workspace → on any product card to view its categories.',
      },
    ];
  }

  if (route.section === 'product-workspace') {
    if (route.categoryId) {
      // Category view — dynamically matches whichever inner tab (Notes, Visual Canvas, Links & Files, Timeline) is visible!
      return [
        {
          selector: '[data-tour="cat-tab-notes"]',
          title: 'Notes Tab',
          text: 'Your structured notes, custom fields, and decision reasons live here.',
        },
        {
          selector: '[data-tour="cat-notes-add"]',
          title: 'Add Note',
          text: 'Click here to create a note with your own custom fields and decision reason.',
        },
        {
          selector: '[data-tour="cat-note-compare"]',
          title: 'Compare Versions',
          text: 'Click Compare on any note card to diff Old vs New understanding side-by-side.',
        },
        {
          selector: '[data-tour="cat-tab-canvas"]',
          title: 'Visual Canvas Tab',
          text: 'Click here to switch to your interactive Visual Canvas board.',
        },
        {
          selector: '[data-tour="canvas-add-note"]',
          title: 'Add Card on Canvas',
          text: 'Click + Note (or double-click anywhere on the canvas) to write directly on the board.',
        },
        {
          selector: '[data-tour="canvas-draw"]',
          title: 'Draw Lines & Arrows',
          text: 'Use Draw to sketch freehand or Arrow to drag straight directional arrows.',
        },
        {
          selector: '[data-tour="canvas-media"]',
          title: 'Add Web Link & Images',
          text: 'Use Add Web Link (Website Name + Context) or + Image (or Ctrl+V) to save sources on canvas.',
        },
        {
          selector: '[data-tour="canvas-connect"]',
          title: 'Connect Cards',
          text: 'Tap Connect (or drag a card’s gold edge dot) to draw connecting arrows between cards.',
        },
        {
          selector: '[data-tour="canvas-full"]',
          title: 'Full Screen & Pinch Zoom',
          text: 'Click Full to edit in Full Screen, and pinch with 2 fingers to zoom in or out.',
        },
        {
          selector: '[data-tour="res-add"]',
          title: 'Add Web Link',
          text: 'Click here to record a website name, URL, and context on what you researched.',
        },
        {
          selector: '[data-tour="vis-upload"]',
          title: 'Upload Images & Docs',
          text: 'Click Upload Files (or drag & drop / Ctrl+V) to add photos or PDFs.',
        },
        {
          selector: '[data-tour="tl-search"]',
          title: 'Filter Timeline',
          text: 'Search chronological updates inside this category.',
        },
      ];
    }

    if (route.productTab === 'canvas') {
      return [
        {
          selector: '[data-tour="canvas-add-note"]',
          title: 'Add Card',
          text: 'Click + Note (or double-click the board) to drop an editable note card.',
        },
        {
          selector: '[data-tour="canvas-draw"]',
          title: 'Draw & Arrows',
          text: 'Use Draw for freehand lines or Arrow to place straight vector arrows.',
        },
        {
          selector: '[data-tour="canvas-full"]',
          title: 'Full Screen',
          text: 'Click Full to expand the canvas to Full Screen, and pinch to zoom.',
        },
      ];
    }

    if (route.productTab === 'financials') {
      return [
        {
          selector: '[data-tour="fin-new"]',
          title: 'Create Scenario',
          text: 'Click here to start a new unit & shipment cost scenario.',
        },
        {
          selector: '[data-tour="fin-summary"]',
          title: 'Live Margin Metrics',
          text: 'Cost per unit, total shipment cost, gross profit, and margin % update live here.',
        },
        {
          selector: '[data-tour="fin-add-cost"]',
          title: 'Add Cost Items',
          text: 'Click Add Cost Line (or tap cost ideas below) to build your custom cost sheet.',
        },
      ];
    }

    if (route.productTab === 'suppliers' || route.productTab === 'buyers') {
      return [
        {
          selector: '[data-tour="cnt-add"]',
          title: 'Add Contact',
          text: 'Click here to add a supplier or buyer with custom fields like MOQ and price.',
        },
        {
          selector: '[data-tour="cnt-search"]',
          title: 'Search Contacts',
          text: 'Search by company, city, country, or notes.',
        },
      ];
    }

    // Product Categories landing screen
    return [
      {
        selector: '[data-tour="cat-new"]',
        title: 'Create Category',
        text: 'Click here to create your own category (or pick a suggestion below).',
      },
      {
        selector: '[data-tour="cat-card"]',
        title: 'Open Category',
        text: 'Click any category card to enter its Notes and Visual Canvas.',
      },
      {
        selector: '[data-tour="prod-tools"]',
        title: 'Workspace Tools',
        text: 'Jump directly to Product Visual Canvas, All Notes, Suppliers, Buyers, or Financials.',
      },
    ];
  }

  if (route.section === 'timeline') {
    return [
      {
        selector: '[data-tour="tl-search"]',
        title: 'Filter Timeline',
        text: 'Filter chronological history by product or search keywords.',
      },
      {
        selector: '[data-tour="tl-compare"]',
        title: 'Compare Old vs New',
        text: 'Click Compare Old vs New to inspect how your notes evolved over time.',
      },
    ];
  }

  if (route.section === 'library') {
    return [
      {
        selector: '[data-tour="lib-add"]',
        title: 'Add Entry',
        text: 'Click here to add a note, finding, or decision with custom fields.',
      },
      {
        selector: '[data-tour="lib-search"]',
        title: 'Search & Filter',
        text: 'Search across notes, decision rationales, and custom field values.',
      },
      {
        selector: '[data-tour="lib-compare-check"]',
        title: 'Compare Any 2 Entries',
        text: 'Tick Select to Compare on any two entries to diff them side-by-side.',
      },
    ];
  }

  if (route.section === 'resources') {
    return [
      {
        selector: '[data-tour="res-add"]',
        title: 'Add Web Link',
        text: 'Click here to record a website name, optional URL, and context on what you researched.',
      },
      {
        selector: '[data-tour="res-search"]',
        title: 'Filter Saved Links',
        text: 'Search links by domain, takeaway note, or filter by product.',
      },
    ];
  }

  if (route.section === 'visuals') {
    return [
      {
        selector: '[data-tour="vis-upload"]',
        title: 'Upload Images & Docs',
        text: 'Click Upload Files, drop files below, or press Ctrl+V to paste screenshots.',
      },
      {
        selector: '[data-tour="vis-filters"]',
        title: 'Filter Media',
        text: 'Switch between All Files, Images, and Documents or search by title.',
      },
    ];
  }

  if (route.section === 'contacts') {
    return [
      {
        selector: '[data-tour="cnt-add"]',
        title: 'Add Supplier or Buyer',
        text: 'Click here to add a supplier, buyer, or agent with custom quote fields.',
      },
      {
        selector: '[data-tour="cnt-search"]',
        title: 'Filter Contacts',
        text: 'Filter by Suppliers, Buyers, Agents or search by location and notes.',
      },
    ];
  }

  if (route.section === 'export-knowledge') {
    return [
      {
        selector: '[data-tour="ek-add"]',
        title: 'Add Export Note',
        text: 'Click here (or tap a topic idea below) to save IEC, RCMC, HS code, or customs rules.',
      },
      {
        selector: '[data-tour="ek-search"]',
        title: 'Search Export Rules',
        text: 'Search or filter by topic whenever you need export reference details.',
      },
    ];
  }

  if (route.section === 'financials') {
    return [
      {
        selector: '[data-tour="fin-new"]',
        title: 'New Cost Scenario',
        text: 'Click here to create a unit & shipment cost sheet (FOB / CIF).',
      },
      {
        selector: '[data-tour="fin-summary"]',
          title: 'Live Margin Summary',
          text: 'View calculated Cost / Unit, Total Cost, Gross Profit, and Margin % here.',
      },
      {
        selector: '[data-tour="fin-add-cost"]',
        title: 'Add Cost Line',
        text: 'Add your own per-unit or per-shipment costs, or click optional suggestions below.',
      },
    ];
  }

  if (route.section === 'tasks') {
    return [
      {
        selector: '[data-tour="tsk-form"]',
        title: 'Create Task',
        text: 'Type a follow-up action, pick a product/priority, and click Add Task.',
      },
      {
        selector: '[data-tour="tsk-view"]',
        title: 'List or Board View',
        text: 'Switch between Checklist and Kanban Board views here.',
      },
    ];
  }

  if (route.section === 'settings') {
    return [
      {
        selector: '[data-tour="set-theme"]',
        title: 'Theme Mode',
        text: 'Click here to switch between Light Mode and Dark Navy Mode.',
      },
      {
        selector: '[data-tour="set-sync"]',
        title: 'GitHub Sync Setup',
        text: 'Click here to connect your private repo for Laptop ↔ Mobile push and pull.',
      },
      {
        selector: '[data-tour="set-backup"]',
        title: 'Backup & Reset',
        text: 'Download a JSON backup, restore a backup, load demo data, or reset anytime.',
      },
    ];
  }

  return [];
}

function isVisible(el: HTMLElement | null): el is HTMLElement {
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export const PageTourOverlay: React.FC<{
  open: boolean;
  route: RouteState;
  onClose: () => void;
}> = ({ open, route, onClose }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

  // Filter steps to only those whose target element is currently mounted & visible on this page
  const activeSteps = useMemo(() => {
    if (!open) return [];
    return getCandidateSteps(route).filter((s) => isVisible(document.querySelector(s.selector)));
  }, [open, route]);

  // Reset to step 0 when opened or page changes
  useEffect(() => {
    setStepIndex(0);
  }, [open, route.section, route.productId, route.productTab, route.categoryId]);

  const safeIndex = Math.min(stepIndex, Math.max(0, activeSteps.length - 1));
  const currentStep = activeSteps[safeIndex];

  const measure = useCallback(() => {
    if (!open || !currentStep) {
      setTargetRect(null);
      return;
    }
    const el = document.querySelector<HTMLElement>(currentStep.selector);
    if (!isVisible(el)) {
      setTargetRect(null);
      return;
    }
    setTargetRect(el.getBoundingClientRect());
  }, [currentStep, open]);

  useEffect(() => {
    if (!open || !currentStep) return;
    const el = document.querySelector<HTMLElement>(currentStep.selector);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
    const t = setTimeout(measure, 120);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [currentStep, measure, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' && safeIndex < activeSteps.length - 1) setStepIndex(safeIndex + 1);
      else if (e.key === 'ArrowLeft' && safeIndex > 0) setStepIndex(safeIndex - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeSteps.length, onClose, open, safeIndex]);

  if (!open) return null;

  // Fallback notice only if nothing on the page matched (unlikely)
  if (!currentStep || !targetRect) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55"
        onClick={onClose}
      >
        <div
          className="rounded-2xl p-4 border max-w-xs w-full text-xs space-y-3 shadow-xl"
          style={{ backgroundColor: '#0F1D36', borderColor: '#C89B3C', color: '#F8FAFC' }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold text-amber-300">Page Guide</span>
            <button type="button" onClick={onClose} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-slate-200">No tour targets available on this view yet.</p>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 rounded-xl font-semibold cursor-pointer"
            style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
  const pad = 6;
  const boxLeft = Math.max(4, targetRect.left - pad);
  const boxTop = Math.max(4, targetRect.top - pad);
  const boxWidth = Math.min(vw - boxLeft - 4, targetRect.width + pad * 2);
  const boxHeight = targetRect.height + pad * 2;

  const tipW = Math.min(320, vw - 24);
  const spaceBelow = vh - (boxTop + boxHeight);
  const showBelow = spaceBelow >= 170 || boxTop < 170;
  const tipTop = showBelow
    ? Math.min(vh - 160, boxTop + boxHeight + 12)
    : Math.max(12, boxTop - 160);
  const tipLeft = Math.max(12, Math.min(vw - tipW - 12, boxLeft));

  return (
    <div className="fixed inset-0 z-50">
      {/* Transparent click layer to dismiss when clicking outside */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Glowing Gold Spotlight Ring with outer dimmed backdrop */}
      <div
        className="fixed rounded-2xl pointer-events-none transition-all duration-200"
        style={{
          left: boxLeft,
          top: boxTop,
          width: boxWidth,
          height: boxHeight,
          border: '2.5px solid #E0B85C',
          boxShadow: '0 0 0 9999px rgba(7, 14, 28, 0.68)',
        }}
      />

      {/* Pointer Tooltip Card positioned directly next to highlighted element */}
      <div
        className="fixed rounded-2xl p-3.5 border shadow-2xl space-y-2.5 text-xs transition-all duration-200"
        style={{
          left: tipLeft,
          top: tipTop,
          width: tipW,
          backgroundColor: '#0F1D36',
          borderColor: '#C89B3C',
          color: '#F8FAFC',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold" style={{ color: '#E0B85C' }}>
            <HelpCircle className="w-3.5 h-3.5" />
            <span>
              Step {safeIndex + 1} of {activeSteps.length} · {currentStep.title}
            </span>
          </div>
          <button type="button" onClick={onClose} className="text-slate-300 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-slate-200 leading-relaxed">{currentStep.text}</p>

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            disabled={safeIndex === 0}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/15 text-slate-200 cursor-pointer disabled:opacity-35"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          {safeIndex < activeSteps.length - 1 ? (
            <button
              type="button"
              onClick={() => setStepIndex((i) => Math.min(activeSteps.length - 1, i + 1))}
              className="flex items-center gap-1 px-3 py-1 rounded-lg font-semibold cursor-pointer"
              style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1 rounded-lg font-semibold cursor-pointer"
              style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
