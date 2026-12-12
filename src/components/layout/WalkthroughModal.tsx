import React, { useState } from 'react';
import {
  CloudUpload,
  FolderKanban,
  HelpCircle,
  Maximize2,
  MousePointerClick,
  PenTool,
  X,
} from 'lucide-react';

const STEPS = [
  {
    title: '1. Dashboard → Product → Category',
    icon: FolderKanban,
    summary: 'Everything starts cleanly from your Products.',
    points: [
      'Click Cocopeat (or any product) from Dashboard to see its Categories.',
      'Click any Category (or create your own with + New Category) to open its dedicated workspace.',
      'Inside a Category, your Visual Canvas, Notes, Links & Files, and Timeline stay neatly organized together.',
    ],
  },
  {
    title: '2. Visual Canvas (Your Main Workspace)',
    icon: MousePointerClick,
    summary: 'Save notes, links, images & connections visually in one place.',
    points: [
      'Double-click anywhere on the board (or click + Note) to drop a card and edit directly inside it.',
      'Drop images, click + Image, or press Ctrl+V to paste screenshots straight onto the board.',
      'Click + Link to pin websites directly onto the canvas (they also auto-save to Links & Files).',
      'Click the ⤢ Full Screen button in the canvas toolbar to edit in full-screen studio mode.',
    ],
  },
  {
    title: '3. Draw Lines & Connect Cards Yourself',
    icon: PenTool,
    summary: 'Draw freehand lines or connect cards with arrows.',
    points: [
      'Drag from any small gold dot on the edge of a selected card to another card to draw a connecting arrow.',
      'Switch to the Draw Line (Pen) tool to sketch freehand lines, arrows, or underlines in Gold, Navy, or Red.',
      'Tap any connector line or stroke with Eraser to delete or edit labels.',
    ],
  },
  {
    title: '4. Laptop ↔ Mobile Two-Way Sync',
    icon: CloudUpload,
    summary: 'Work on laptop, sync to GitHub, refresh on mobile (and vice versa).',
    points: [
      'Everything saves automatically in your browser first — nothing is ever lost.',
      'Click Upload to GitHub in the top bar (or Sync on mobile) to save all notes, canvas, and images to your private GitHub repo.',
      'Open Golden Deer Atlas on your other device and tap Refresh from GitHub to pull everything immediately.',
    ],
  },
];

export const WalkthroughModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const [step, setStep] = useState(0);
  if (!open) return null;

  const current = STEPS[step];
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
            <h3 className="text-sm sm:text-base font-semibold">Golden Deer Atlas — Quick Guide</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg cursor-pointer" style={{ color: 'var(--gd-muted)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          {/* Step dots */}
          <div className="flex items-center gap-1.5">
            {STEPS.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                onClick={() => setStep(idx)}
                className="h-1.5 flex-1 rounded-full cursor-pointer transition-colors"
                style={{
                  backgroundColor: idx === step ? '#C89B3C' : 'var(--gd-border)',
                }}
              />
            ))}
          </div>

          <div
            className="rounded-2xl p-4 border space-y-3"
            style={{ backgroundColor: 'var(--gd-subtle)', borderColor: 'var(--gd-border)' }}
          >
            <div className="flex items-center gap-2.5">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--gd-gold-soft)', color: 'var(--gd-gold-strong)' }}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-semibold">{current.title}</div>
                <div style={{ color: 'var(--gd-muted)' }}>{current.summary}</div>
              </div>
            </div>

            <ul className="space-y-2 pt-1">
              {current.points.map((pt, i) => (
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
              Previous
            </button>

            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1" style={{ color: 'var(--gd-muted)' }}>
                <Maximize2 className="w-3 h-3" /> Tip: Click ⤢ on Visual Canvas for Fullscreen
              </span>
            </div>

            {step < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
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
                Got it!
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
