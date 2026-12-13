import React, { useState } from 'react';
import {
  Anchor,
  BookOpen,
  Calculator,
  CheckSquare,
  Clock,
  FolderKanban,
  HelpCircle,
  Image as ImageIcon,
  LayoutDashboard,
  Link2,
  PenTool,
  Settings,
  Users,
  X,
} from 'lucide-react';

interface SectionGuide {
  id: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  steps: string[];
}

const SECTION_GUIDES: SectionGuide[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    steps: [
      'Click "+ Add Product" (top right of My Products) to add a new product.',
      'Click any product card (e.g. Cocopeat) to open its categories.',
      'Click "Resume" on Continue Research anytime to jump back to where you stopped.',
    ],
  },
  {
    id: 'products',
    label: 'My Products',
    icon: FolderKanban,
    steps: [
      'Click "Add Product", type the product name (all other fields are optional), and save.',
      'Click "Open Workspace →" on a product to create Categories, Notes, and Visual Canvas.',
      'Use Edit (✎), Archive, or Delete (🗑) on a card to manage your products.',
    ],
  },
  {
    id: 'canvas',
    label: 'Visual Canvas (Inside Category)',
    icon: PenTool,
    steps: [
      'Open a Product → click a Category → click the "Visual Canvas" tab.',
      'Double-click empty space (or tap "+ Note") to add a note card and type directly inside it.',
      'Use "Draw" for freehand lines, "Arrow" for straight arrows, "Connect" (or drag card edge dots) to link cards, pinch to zoom, and tap "Full" for fullscreen.',
      'Click "+ Link" or "+ Image" (or paste Ctrl+V) to save links and photos straight onto the canvas.',
    ],
  },
  {
    id: 'timeline',
    label: 'Research Timeline',
    icon: Clock,
    steps: [
      'Open Research Timeline to see every update in chronological order.',
      'Filter by Product or type keywords in the search box to find past updates.',
      'Click "Compare Old vs New" on any updated note to see what changed side-by-side.',
    ],
  },
  {
    id: 'library',
    label: 'Research Library',
    icon: BookOpen,
    steps: [
      'Click "Add Note" to create a structured note with your own custom fields and decision reason.',
      'Filter by Product or Entry Type (Box, Note, Finding, Decision, Question).',
      'Tick "Select to Compare" on any 2 entries and click "Compare (2)" to view differences.',
    ],
  },
  {
    id: 'resources',
    label: 'Saved Resources',
    icon: Link2,
    steps: [
      'Click "Save Link", paste any website URL, and add a short note on why you saved it.',
      'Optionally tag it to a Product and Category so you never lose your source.',
      'Click the check circle when you finish reviewing a link, or click the title to open the site.',
    ],
  },
  {
    id: 'visuals',
    label: 'Visual Library',
    icon: ImageIcon,
    steps: [
      'Click "Upload Files", drag & drop files, or press Ctrl+V to paste screenshots.',
      'Switch between "Images" and "Documents" (PDF, Excel, Word, CSV) or search by title.',
      'Tap any card to preview it full-size or download the file.',
    ],
  },
  {
    id: 'contacts',
    label: 'Suppliers & Buyers',
    icon: Users,
    steps: [
      'Click "Add Contact", enter the name (required), and select Supplier, Buyer, or Agent.',
      'Add optional Pros/Cons and click "+ Add Field" for custom details like MOQ or Price.',
      'Use the Supplier / Buyer tabs or search bar to compare contacts quickly.',
    ],
  },
  {
    id: 'export',
    label: 'Export Knowledge',
    icon: Anchor,
    steps: [
      'Click "Add Note" (or click an optional topic chip like HS Codes or Incoterms).',
      'Write export steps, license checklists (IEC, RCMC), or customs rules in your own words.',
      'Filter by Topic or search whenever you need to recall export procedures.',
    ],
  },
  {
    id: 'financials',
    label: 'Financial Analysis',
    icon: Calculator,
    steps: [
      'Click "New Scenario", set Currency, Incoterm, Unit, Units/Shipment, and Selling Price.',
      'Click "Add Cost Line" (or optional cost chips) and set each item as Per Unit or Per Shipment.',
      'Check live Cost/Unit, Gross Profit, and Margin % at the top — add more scenarios to compare.',
    ],
  },
  {
    id: 'tasks',
    label: 'Tasks & Roadmap',
    icon: CheckSquare,
    steps: [
      'Type a follow-up action in the top bar, choose Product/Priority, and click "Add Task".',
      'Switch between "List" and "Board" view to organize To Research, In Progress, Waiting, and Done.',
      'Click the circle next to a task to mark it complete.',
    ],
  },
  {
    id: 'settings',
    label: 'Settings & GitHub Sync',
    icon: Settings,
    steps: [
      'Toggle Light / Dark Mode or update your Business Name and Default Currency.',
      'Click "Open GitHub Sync Controls" (or "GitHub Sync" in the top bar) to connect your private repo.',
      'After editing on Laptop, tap "Upload to GitHub" — on Mobile, tap "Refresh from GitHub" (and vice versa).',
      'Use "Download JSON Backup" anytime to keep an offline copy, or "Reset" to start fresh.',
    ],
  },
];

export const WalkthroughModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const [activeId, setActiveId] = useState<string>(SECTION_GUIDES[0].id);
  if (!open) return null;

  const current = SECTION_GUIDES.find((g) => g.id === activeId) || SECTION_GUIDES[0];
  const Icon = current.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[1px]">
      <div
        className="w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        {/* Header */}
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--gd-border)' }}
        >
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4" style={{ color: 'var(--gd-gold-strong)' }} />
            <h3 className="text-sm sm:text-base font-semibold">Step-by-Step Guide</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg cursor-pointer"
            style={{ color: 'var(--gd-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: Clean Section List + Separate Step-by-Step Instructions */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          {/* Section Picker Chips */}
          <div className="flex flex-wrap gap-1.5">
            {SECTION_GUIDES.map((g) => {
              const active = g.id === current.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setActiveId(g.id)}
                  className="px-2.5 py-1.5 rounded-xl border font-medium cursor-pointer whitespace-nowrap transition-colors"
                  style={{
                    backgroundColor: active ? '#C89B3C' : 'var(--gd-subtle)',
                    borderColor: active ? '#C89B3C' : 'var(--gd-border)',
                    color: active ? '#0F1D36' : 'var(--gd-text)',
                    fontWeight: active ? 600 : 500,
                  }}
                >
                  {g.label}
                </button>
              );
            })}
          </div>

          {/* Active Section Steps */}
          <div
            className="rounded-2xl p-4 sm:p-5 border space-y-3"
            style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
          >
            <div className="flex items-center gap-2.5">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
              >
                <Icon className="w-4 h-4" />
              </div>
              <h4 className="text-sm sm:text-base font-semibold">{current.label}</h4>
            </div>

            <ol className="space-y-2.5 pt-1">
              {current.steps.map((step, i) => (
                <li key={i} className="flex items-start gap-2.5 leading-relaxed">
                  <span
                    className="px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0"
                    style={{ backgroundColor: '#0F1D36', color: '#E0B85C' }}
                  >
                    Step {i + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};
