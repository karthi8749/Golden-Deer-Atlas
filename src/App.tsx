import React, { useState } from 'react';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { AppShell } from './components/layout/AppShell';
import { GitHubSyncModal } from './components/layout/GitHubSyncModal';
import { GlobalSearchModal } from './components/layout/GlobalSearchModal';
import { QuickCaptureModal, QuickCaptureTab } from './components/layout/QuickCaptureModal';
import { PageTourOverlay } from './components/layout/PageTourOverlay';
import { ContactsView } from './components/views/ContactsView';
import { DashboardView } from './components/views/DashboardView';
import { ExportKnowledgeView } from './components/views/ExportKnowledgeView';
import { FinancialsView } from './components/views/FinancialsView';
import { LibraryView } from './components/views/LibraryView';
import { ProductsView } from './components/views/ProductsView';
import { ProductWorkspaceView } from './components/views/ProductWorkspaceView';
import { ResourcesView } from './components/views/ResourcesView';
import { SettingsView } from './components/views/SettingsView';
import { TasksView } from './components/views/TasksView';
import { TimelineView } from './components/views/TimelineView';
import { VisualLibraryView } from './components/views/VisualLibraryView';

const GoldenDeerRouter: React.FC = () => {
  const { hydrated, route } = useWorkspace();
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickTab, setQuickTab] = useState<QuickCaptureTab>('note');
  const [quickProdId, setQuickProdId] = useState<string | undefined>(undefined);
  const [quickCatId, setQuickCatId] = useState<string | undefined>(undefined);

  const [searchOpen, setSearchOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const openQuick = (tab: QuickCaptureTab = 'note', productId?: string, categoryId?: string) => {
    setQuickTab(tab);
    setQuickProdId(productId);
    setQuickCatId(categoryId);
    setQuickOpen(true);
  };

  if (!hydrated) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-3"
        style={{ backgroundColor: 'var(--gd-bg)', color: 'var(--gd-text)' }}
      >
        <div className="p-2">
          <img src="./deer-logo.png" alt="Golden Deer Atlas" className="h-24 w-24 object-contain" />
        </div>
        <div className="text-xs font-medium" style={{ color: 'var(--gd-muted)' }}>
          Loading Golden Deer Atlas workspace...
        </div>
      </div>
    );
  }

  return (
    <>
      <AppShell
        onOpenQuickCapture={(tab) => openQuick(tab)}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenSync={() => setSyncOpen(true)}
        onOpenGuide={() => setGuideOpen(true)}
      >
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
      </AppShell>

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
    </>
  );
};

export function App() {
  return (
    <WorkspaceProvider>
      <GoldenDeerRouter />
    </WorkspaceProvider>
  );
}

export default App;
