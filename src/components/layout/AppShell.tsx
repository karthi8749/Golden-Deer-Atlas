import React, { useEffect, useState } from 'react';
import {
  Anchor,
  BookOpen,
  Calculator,
  CheckSquare,
  Clock,
  CloudUpload,
  FolderKanban,
  HelpCircle,
  Image as ImageIcon,
  LayoutDashboard,
  Link2,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { NavSection } from '../../types/workspace';
import { BrandLogo } from '../common/BrandLogo';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.FC<{ className?: string }>;
  group: 'research' | 'business' | 'system';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'research' },
  { id: 'products', label: 'My Products', icon: FolderKanban, group: 'research' },
  { id: 'timeline', label: 'Research Timeline', icon: Clock, group: 'research' },
  { id: 'library', label: 'Research Library', icon: BookOpen, group: 'research' },
  { id: 'resources', label: 'Saved Resources', icon: Link2, group: 'research' },
  { id: 'visuals', label: 'Visual Library', icon: ImageIcon, group: 'research' },
  { id: 'contacts', label: 'Suppliers & Buyers', icon: Users, group: 'business' },
  { id: 'export-knowledge', label: 'Export Knowledge', icon: Anchor, group: 'business' },
  { id: 'financials', label: 'Financial Analysis', icon: Calculator, group: 'business' },
  { id: 'tasks', label: 'Tasks & Roadmap', icon: CheckSquare, group: 'business' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'system' },
];

export const AppShell: React.FC<{
  children: React.ReactNode;
  onOpenQuickCapture: (tab?: 'note' | 'link' | 'image' | 'doc' | 'task') => void;
  onOpenSearch: () => void;
  onOpenSync: () => void;
  onOpenGuide: () => void;
}> = ({ children, onOpenQuickCapture, onOpenSearch, onOpenSync, onOpenGuide }) => {
  const {
    data,
    route,
    navigate,
    toggleTheme,
    updateSettings,
    hasUnsyncedChanges,
    syncing,
    toasts,
    dismissToast,
  } = useWorkspace();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const sidebarClosed = data.settings.sidebarCollapsed;
  const isDark = data.settings.theme === 'dark';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenSearch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onOpenSearch]);

  const currentProduct =
    route.section === 'product-workspace' && route.productId
      ? data.products.find((p) => p.id === route.productId)
      : undefined;

  const currentCategory =
    currentProduct && route.categoryId
      ? data.categories.find((c) => c.id === route.categoryId)
      : undefined;

  const activeNavId: NavSection =
    route.section === 'product-workspace' ? 'products' : route.section;

  const pageTitle = (() => {
    if (currentProduct) return currentProduct.name;
    const item = NAV_ITEMS.find((n) => n.id === route.section);
    return item ? item.label : 'Dashboard';
  })();

  const handleNavClick = (id: NavSection) => {
    navigate({ section: id, categoryId: undefined, entryId: undefined });
    setMobileMenuOpen(false);
  };

  return (
    <div
      className="min-h-screen flex flex-col md:flex-row transition-colors duration-200"
      style={{ backgroundColor: 'var(--gd-bg)', color: 'var(--gd-text)' }}
    >
      {/* Desktop Slide-In / Slide-Out Sidebar */}
      <aside
        className={`hidden md:flex flex-col justify-between shrink-0 sticky top-0 h-screen transition-all duration-200 overflow-hidden ${
          sidebarClosed ? 'w-0 border-r-0 opacity-0 pointer-events-none' : 'w-56 border-r opacity-100'
        }`}
        style={{
          backgroundColor: '#0F1D36',
          borderColor: 'rgba(255,255,255,0.08)',
          color: '#E2E8F0',
        }}
      >
        <div className="flex flex-col min-h-0 flex-1 w-56">
          {/* Brand Logo Header — Compact so all 11 items fit cleanly */}
          <div className="px-3 py-2.5 border-b border-white/10 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleNavClick('dashboard')}
              className="flex items-center gap-2.5 min-w-0 cursor-pointer text-left"
              title="Golden Deer Atlas Dashboard"
            >
              <img
                src="./deer-logo.png"
                alt="Golden Deer Atlas"
                className="w-10 h-10 object-contain shrink-0"
              />
              <div className="min-w-0">
                <div className="text-[11px] font-bold tracking-wider uppercase text-amber-300 leading-tight">
                  Golden Deer
                </div>
                <div className="text-[10px] tracking-widest uppercase text-slate-400">
                  Atlas
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => updateSettings({ sidebarCollapsed: true })}
              className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 cursor-pointer shrink-0"
              title="Slide sidebar closed"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>

          {/* All 11 Nav Links — Clean compact spacing so all show cleanly without clipping */}
          <nav className="flex-1 overflow-y-auto px-2.5 py-2 space-y-0.5">
            {NAV_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              const active = activeNavId === item.id;
              const showBizHeader = idx === 6;
              const showSysDivider = idx === 10;
              return (
                <React.Fragment key={item.id}>
                  {showBizHeader && (
                    <div className="pt-2 pb-1 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400/70">
                      Business
                    </div>
                  )}
                  {showSysDivider && <div className="my-1.5 border-t border-white/10" />}
                  <button
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-[13px] transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? 'rgba(200, 155, 60, 0.16)' : 'transparent',
                      color: active ? '#E0B85C' : '#CBD5E1',
                      fontWeight: active ? 600 : 400,
                    }}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                </React.Fragment>
              );
            })}
          </nav>

          {/* Compact Footer */}
          <div className="px-3 py-2 border-t border-white/10 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-300 hover:bg-white/5 cursor-pointer"
            >
              {isDark ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar (Desktop & Mobile) */}
        <header
          className="sticky top-0 z-30 border-b backdrop-blur-md"
          style={{
            backgroundColor: isDark ? 'rgba(9, 18, 35, 0.88)' : 'rgba(248, 247, 244, 0.90)',
            borderColor: 'var(--gd-border)',
          }}
        >
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
            {/* Left: Desktop Slide-in Sidebar Toggle + Mobile Logo + Breadcrumb */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => updateSettings({ sidebarCollapsed: !sidebarClosed })}
                className="hidden md:flex items-center justify-center p-2 rounded-xl border cursor-pointer hover:opacity-85 shrink-0"
                style={{
                  backgroundColor: 'var(--gd-card)',
                  borderColor: 'var(--gd-border)',
                }}
                title={sidebarClosed ? 'Open sidebar' : 'Close sidebar'}
              >
                {sidebarClosed ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleNavClick('dashboard')}
                className="md:hidden shrink-0 cursor-pointer"
              >
                <BrandLogo compact />
              </button>

              <div className="min-w-0">
                {currentProduct ? (
                  <div className="flex items-center gap-1.5 text-xs sm:text-sm min-w-0">
                    <button
                      type="button"
                      onClick={() => handleNavClick('dashboard')}
                      className="hidden sm:inline hover:underline cursor-pointer"
                      style={{ color: 'var(--gd-muted)' }}
                    >
                      Dashboard
                    </button>
                    <span className="hidden sm:inline" style={{ color: 'var(--gd-muted)' }}>
                      /
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        navigate({
                          section: 'product-workspace',
                          productId: currentProduct.id,
                          productTab: 'categories',
                          categoryId: undefined,
                        })
                      }
                      className="font-semibold truncate cursor-pointer hover:underline"
                    >
                      {currentProduct.name}
                    </button>
                    {currentCategory && (
                      <>
                        <span style={{ color: 'var(--gd-muted)' }}>/</span>
                        <span className="font-medium truncate" style={{ color: 'var(--gd-gold-strong)' }}>
                          {currentCategory.name}
                        </span>
                      </>
                    )}
                  </div>
                ) : (
                  <h1 className="text-sm sm:text-base font-semibold truncate">{pageTitle}</h1>
                )}
              </div>
            </div>

            {/* Right: Search, Guide, Quick Add, GitHub Upload/Sync */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenGuide}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs cursor-pointer hover:opacity-85"
                style={{
                  backgroundColor: 'var(--gd-card)',
                  borderColor: 'var(--gd-border)',
                  color: 'var(--gd-muted)',
                }}
                title="How to use Golden Deer Atlas"
              >
                <HelpCircle className="w-3.5 h-3.5" style={{ color: 'var(--gd-gold-strong)' }} />
                <span className="hidden sm:inline">Guide</span>
              </button>

              <button
                type="button"
                onClick={onOpenSearch}
                className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs cursor-pointer hover:opacity-90"
                style={{
                  backgroundColor: 'var(--gd-card)',
                  borderColor: 'var(--gd-border)',
                  color: 'var(--gd-muted)',
                }}
                title="Search anything (Ctrl+K)"
              >
                <Search className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Search...</span>
              </button>

              <button
                type="button"
                onClick={onOpenSync}
                className="relative flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors"
                style={{
                  backgroundColor: hasUnsyncedChanges ? 'var(--gd-gold-soft)' : 'var(--gd-card)',
                  borderColor: hasUnsyncedChanges ? 'var(--gd-gold)' : 'var(--gd-border)',
                  color: hasUnsyncedChanges ? 'var(--gd-gold-strong)' : 'var(--gd-text)',
                }}
                title="Upload to GitHub or Refresh from GitHub across Laptop & Mobile"
              >
                {syncing ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CloudUpload className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">
                  {syncing ? 'Syncing...' : hasUnsyncedChanges ? 'Upload to GitHub' : 'GitHub Sync'}
                </span>
                {hasUnsyncedChanges && !syncing && (
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: 'var(--gd-gold)' }}
                    aria-label="Unsynced changes"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => onOpenQuickCapture('note')}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer shadow-xs"
                style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Quick Add</span>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                className="md:hidden p-2 rounded-xl border cursor-pointer"
                style={{ backgroundColor: 'var(--gd-card)', borderColor: 'var(--gd-border)' }}
                title="Switch theme"
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-24 md:pb-8 min-w-0">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t px-2 pt-1.5 pb-safe flex items-center justify-around"
        style={{
          backgroundColor: 'var(--gd-card)',
          borderColor: 'var(--gd-border)',
        }}
      >
        <button
          type="button"
          onClick={() => handleNavClick('dashboard')}
          className="flex flex-col items-center gap-0.5 py-1 px-3 text-[11px] cursor-pointer"
          style={{ color: activeNavId === 'dashboard' ? 'var(--gd-gold-strong)' : 'var(--gd-muted)' }}
        >
          <LayoutDashboard className="w-5 h-5" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavClick('products')}
          className="flex flex-col items-center gap-0.5 py-1 px-3 text-[11px] cursor-pointer"
          style={{ color: activeNavId === 'products' ? 'var(--gd-gold-strong)' : 'var(--gd-muted)' }}
        >
          <FolderKanban className="w-5 h-5" />
          <span>Products</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenQuickCapture('note')}
          className="flex items-center justify-center w-11 h-11 -mt-4 rounded-2xl shadow-md cursor-pointer"
          style={{ backgroundColor: '#C89B3C', color: '#0F1D36' }}
          aria-label="Quick Add"
        >
          <Plus className="w-6 h-6" />
        </button>

        <button
          type="button"
          onClick={onOpenSync}
          className="relative flex flex-col items-center gap-0.5 py-1 px-3 text-[11px] cursor-pointer"
          style={{ color: hasUnsyncedChanges ? 'var(--gd-gold-strong)' : 'var(--gd-muted)' }}
        >
          <CloudUpload className="w-5 h-5" />
          <span>Sync</span>
          {hasUnsyncedChanges && (
            <span
              className="absolute top-1 right-2.5 w-2 h-2 rounded-full"
              style={{ backgroundColor: 'var(--gd-gold)' }}
            />
          )}
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center gap-0.5 py-1 px-3 text-[11px] cursor-pointer"
          style={{ color: mobileMenuOpen ? 'var(--gd-gold-strong)' : 'var(--gd-muted)' }}
        >
          <Menu className="w-5 h-5" />
          <span>Menu</span>
        </button>
      </nav>

      {/* Mobile Full Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="flex-1 bg-black/50" onClick={() => setMobileMenuOpen(false)} />
          <div
            className="w-72 max-w-[85vw] h-full overflow-y-auto p-4 flex flex-col justify-between"
            style={{ backgroundColor: '#0F1D36', color: '#E2E8F0' }}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <BrandLogo compact />
                  <span className="text-xs font-semibold tracking-wider uppercase text-amber-300">
                    Golden Deer Atlas
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-lg text-slate-300 hover:bg-white/10"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeNavId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-left"
                      style={{
                        backgroundColor: active ? 'rgba(200,155,60,0.16)' : 'transparent',
                        color: active ? '#E0B85C' : '#E2E8F0',
                      }}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-20 md:bottom-5 right-3 sm:right-5 z-50 flex flex-col gap-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="rounded-xl px-4 py-2.5 text-xs font-medium shadow-lg border flex items-center justify-between gap-3"
              style={{
                backgroundColor: 'var(--gd-card)',
                borderColor:
                  t.type === 'error'
                    ? '#B91C1C'
                    : t.type === 'success'
                      ? 'var(--gd-gold)'
                      : 'var(--gd-border)',
                color: 'var(--gd-text)',
              }}
            >
              <span>{t.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="opacity-60 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
