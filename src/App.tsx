import React, { Suspense, useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { GoldenDeerLoader } from './components/common/GoldenDeerLoader';
import { AppShell } from './components/layout/AppShell';
import type { QuickCaptureTab } from './components/layout/QuickCaptureModal';

const GitHubSyncModal = React.lazy(() =>
  import('./components/layout/GitHubSyncModal').then((m) => ({ default: m.GitHubSyncModal })),
);
const GlobalSearchModal = React.lazy(() =>
  import('./components/layout/GlobalSearchModal').then((m) => ({ default: m.GlobalSearchModal })),
);
const QuickCaptureModal = React.lazy(() =>
  import('./components/layout/QuickCaptureModal').then((m) => ({ default: m.QuickCaptureModal })),
);
const PageTourOverlay = React.lazy(() =>
  import('./components/layout/PageTourOverlay').then((m) => ({ default: m.PageTourOverlay })),
);

const ContactsView = React.lazy(() =>
  import('./components/views/ContactsView').then((m) => ({ default: m.ContactsView })),
);
const DashboardView = React.lazy(() =>
  import('./components/views/DashboardView').then((m) => ({ default: m.DashboardView })),
);
const ExportKnowledgeView = React.lazy(() =>
  import('./components/views/ExportKnowledgeView').then((m) => ({ default: m.ExportKnowledgeView })),
);
const FinancialsView = React.lazy(() =>
  import('./components/views/FinancialsView').then((m) => ({ default: m.FinancialsView })),
);
const LibraryView = React.lazy(() =>
  import('./components/views/LibraryView').then((m) => ({ default: m.LibraryView })),
);
const ProductsView = React.lazy(() =>
  import('./components/views/ProductsView').then((m) => ({ default: m.ProductsView })),
);
const ProductWorkspaceView = React.lazy(() =>
  import('./components/views/ProductWorkspaceView').then((m) => ({
    default: m.ProductWorkspaceView,
  })),
);
const ResourcesView = React.lazy(() =>
  import('./components/views/ResourcesView').then((m) => ({ default: m.ResourcesView })),
);
const SettingsView = React.lazy(() =>
  import('./components/views/SettingsView').then((m) => ({ default: m.SettingsView })),
);
const TasksView = React.lazy(() =>
  import('./components/views/TasksView').then((m) => ({ default: m.TasksView })),
);
const TimelineView = React.lazy(() =>
  import('./components/views/TimelineView').then((m) => ({ default: m.TimelineView })),
);
const VisualLibraryView = React.lazy(() =>
  import('./components/views/VisualLibraryView').then((m) => ({ default: m.VisualLibraryView })),
);

interface ErrorBoundaryProps {
  children: React.ReactNode;
  resetKey?: string;
  compact?: boolean;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Golden Deer Atlas caught error:', error, info);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  private handleReset = () => {
    try {
      window.location.hash = '#/dashboard';
    } catch {
      // ignore hash reset errors
    }
    this.setState({ hasError: false, errorMessage: '' });
  };

  private handleReload = () => {
    try {
      decodeURIComponent(window.location.hash);
    } catch {
      window.location.hash = '#/dashboard';
    }
    window.location.reload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className={`${
          this.props.compact ? 'min-h-[50vh]' : 'min-h-screen'
        } flex items-center justify-center p-6`}
        style={{ backgroundColor: 'var(--gd-bg, #F8F7F4)', color: 'var(--gd-text, #10203A)' }}
      >
        <div
          className="w-full max-w-md rounded-2xl border p-6 shadow-lg space-y-4 text-center"
          style={{
            backgroundColor: 'var(--gd-card, #FFFFFF)',
            borderColor: 'var(--gd-border, #E5DFD5)',
          }}
        >
          <div
            className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
            style={{
              backgroundColor: 'rgba(185, 28, 28, 0.12)',
              color: 'var(--gd-danger, #B91C1C)',
            }}
          >
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold">Unable to display this view</h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--gd-muted, #5D6B82)' }}>
              {this.state.errorMessage}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={this.handleReset}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-medium cursor-pointer"
              style={{ borderColor: 'var(--gd-border, #E5DFD5)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset View</span>
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--gd-navy, #0F1D36)' }}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload App</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}

const ViewSuspenseFallback: React.FC = () => (
  <div className="min-h-[55vh] flex flex-col items-center justify-center p-6">
    <GoldenDeerLoader size={128} label="Loading view" sublabel="Preparing workspace" />
  </div>
);

const GoldenDeerRouter: React.FC = () => {
  const { hydrated, route, data } = useWorkspace();
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickTab, setQuickTab] = useState<QuickCaptureTab>('note');
  const [quickProdId, setQuickProdId] = useState<string | undefined>(undefined);
  const [quickCatId, setQuickCatId] = useState<string | undefined>(undefined);

  const [searchOpen, setSearchOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const theme = data.settings.theme === 'dark' ? 'dark' : 'light';
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#091223' : '#F8F7F4');
    }
  }, [theme]);

  const openQuick = (tab: QuickCaptureTab = 'note', productId?: string, categoryId?: string) => {
    setQuickTab(tab);
    setQuickProdId(productId);
    setQuickCatId(categoryId);
    setQuickOpen(true);
  };

  if (!hydrated) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center p-6"
        style={{ backgroundColor: 'var(--gd-bg)', color: 'var(--gd-text)' }}
      >
        <GoldenDeerLoader
          size={168}
          label="Golden Deer Atlas"
          sublabel="Loading workspace"
          syncWithBoot
        />
      </div>
    );
  }

  const viewResetKey = `${route.section}:${route.productId || ''}:${route.categoryId || ''}:${route.productTab || ''}`;

  return (
    <>
      <AppShell
        onOpenQuickCapture={(tab, pid, cid) => openQuick(tab, pid, cid)}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenSync={() => setSyncOpen(true)}
        onOpenGuide={() => setGuideOpen(true)}
      >
        <AppErrorBoundary compact resetKey={viewResetKey}>
          <Suspense fallback={<ViewSuspenseFallback />}>
            {route.section === 'dashboard' && (
              <DashboardView
                onOpenQuickCapture={(tab) => openQuick(tab)}
                onOpenGuide={() => setGuideOpen(true)}
              />
            )}
            {route.section === 'products' && <ProductsView />}
            {route.section === 'product-workspace' && (
              <ProductWorkspaceView
                onQuickCaptureForProduct={(tab, pid, cid) => openQuick(tab, pid, cid)}
              />
            )}
            {route.section === 'timeline' && <TimelineView />}
            {route.section === 'library' && <LibraryView />}
            {route.section === 'resources' && <ResourcesView />}
            {route.section === 'visuals' && <VisualLibraryView />}
            {route.section === 'contacts' && <ContactsView />}
            {route.section === 'export-knowledge' && <ExportKnowledgeView />}
            {route.section === 'financials' && <FinancialsView />}
            {route.section === 'tasks' && <TasksView />}
            {route.section === 'settings' && <SettingsView onOpenSync={() => setSyncOpen(true)} />}
          </Suspense>
        </AppErrorBoundary>
      </AppShell>

      <Suspense fallback={null}>
        <QuickCaptureModal
          open={quickOpen}
          initialTab={quickTab}
          defaultProductId={quickProdId}
          defaultCategoryId={quickCatId}
          onClose={() => setQuickOpen(false)}
        />
        <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
        <GitHubSyncModal open={syncOpen} onClose={() => setSyncOpen(false)} />
        <PageTourOverlay open={guideOpen} route={route} onClose={() => setGuideOpen(false)} />
      </Suspense>
    </>
  );
};

export function App() {
  return (
    <AppErrorBoundary>
      <WorkspaceProvider>
        <GoldenDeerRouter />
      </WorkspaceProvider>
    </AppErrorBoundary>
  );
}

export default App;
