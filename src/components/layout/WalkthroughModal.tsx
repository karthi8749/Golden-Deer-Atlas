import React, { useState } from 'react';
import {
  BookOpen,
  CloudUpload,
  FolderKanban,
  HelpCircle,
  LayoutList,
  PenTool,
  X,
} from 'lucide-react';

const WORKFLOW_STEPS = [
  {
    title: '1. Product → Category',
    icon: FolderKanban,
    items: [
      'Open any product (e.g. Cocopeat) from Dashboard.',
      'Create categories you want (e.g. Specs, Suppliers, Market).',
      'Click a category to open Notes, Visual Canvas, Links & Files, and Timeline.',
    ],
  },
  {
    title: '2. Notes & Visual Canvas',
    icon: PenTool,
    items: [
      'Notes: Save structured notes, custom fields, and decision reasons.',
      'Visual Canvas: Double-click to drop notes, pinch to zoom, draw lines or straight Arrows, paste photos (Ctrl+V), and open Full Screen.',
    ],
  },
  {
    title: '3. Sidebar Guide (All Sections)',
    icon: LayoutList,
    items: [
      'Dashboard — Resume last research & view your products.',
      'My Products — Add, edit, archive, or switch between products.',
      'Research Timeline — Chronological log & Old vs New version compare.',
      'Research Library — Search all notes & custom fields in one place.',
      'Saved Resources — Website links with your "why I saved this" notes.',
      'Visual Library — All uploaded images, screenshots & PDF/Excel docs.',
      'Suppliers & Buyers — Mill, buyer & agent contacts with custom quote fields.',
      'Export Knowledge — IEC, RCMC, HS Codes, Incoterms & customs notes.',
      'Financial Analysis — Unit & container cost/margin calculator (FOB/CIF).',
      'Tasks & Roadmap — Action checklist & Kanban board.',
      'Settings — Light/Dark theme, GitHub Sync, Backup JSON & Reset.',
    ],
  },
  {
    title: '4. Laptop ↔ Mobile Sync',
    icon: CloudUpload,
    items: [
      'Everything saves locally on your device automatically.',
      'Tap Upload to GitHub after editing on one device.',
      'Tap Refresh from GitHub on the other device to pull notes & photos.',
    ],
  },
];

export const WalkthroughModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const [step, setStep] = useState(0);
  if (!open) return null;

  const current = WORKFLOW_STEPS[step];
  const Icon = current.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[1px]">
      <div
        className="w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
      >
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--gd-border)' }}
        >
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4" style={{ color: 'var(--gd-gold-strong)' }} />
            <h3 className="text-sm sm:text-base font-semibold">Atlas — Quick Guide</h3>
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

        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          <div className="flex items-center gap-1.5">
            {WORKFLOW_STEPS.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                onClick={() => setStep(idx)}
                className="h-1.5 flex-1 rounded-full cursor-pointer transition-colors"
                style={{ backgroundColor: idx === step ? '#C89B3C' : 'var(--gd-border)' }}
              />
            ))}
          </div>

          <div
            className="rounded-2xl p-4 border space-y-3"
            style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
          >
            <div className="flex items-center gap-2.5">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="text-sm font-semibold">{current.title}</div>
            </div>

            <ul className="space-y-2 pt-1">
              {current.items.map((pt, i) => (
                <li key={i} className="flex items-start gap-2 leading-relaxed">
                  <span
                    className="w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5"
                    style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
                  >
                    {i + 1}
                  </span>
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="px-3.5 py-2 rounded-xl border cursor-pointer disabled:opacity-40"
              style={{ borderColor: 'var(--gd-border)' }}
            >
              Back
            </button>

            <button
              type="button"
              onClick={() => setStep(2)}
              className="flex items-center gap-1 text-xs font-medium cursor-pointer"
              style={{ color: 'var(--gd-gold-strong)' }}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Sidebar Guide</span>
            </button>

            {step < WORKFLOW_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(WORKFLOW_STEPS.length - 1, s + 1))}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
              >
                Next →
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--gd-navy)', color: '#FFFFFF' }}
              >
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
