import { useEffect, useState } from 'react';
import { apiClient } from './api/client';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { AboutPage } from './pages/AboutPage';
import { AnalysePage } from './pages/AnalysePage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { ExplorerPage } from './pages/ExplorerPage';
import { ModelPerformancePage } from './pages/ModelPerformancePage';
import { OverviewPage } from './pages/OverviewPage';
import { ProductIntelligencePage } from './pages/ProductIntelligencePage';
import type { HealthResponse, NavTab } from './types/sentiment';

const PAGE_META: Record<NavTab, { title: string; description: string }> = {
  overview: {
    title: 'Overview',
    description: 'Summary of stored customer sentiment analyses, product intelligence, and recent activity',
  },
  analyse: {
    title: 'Analyse Text',
    description: 'Classify new customer feedback using the trained TF-IDF ML pipeline',
  },
  'product-intelligence': {
    title: 'Worth to Buy?',
    description: 'Paste any product URL to analyse past reviews and see if it is worth buying',
  },
  explorer: {
    title: 'Review Explorer',
    description: 'Search, filter, sort, and inspect individual analysed reviews',
  },
  analytics: {
    title: 'Analytics',
    description: 'Sentiment distribution, daily volume trends, and frequent terms',
  },
  models: {
    title: 'Model Performance',
    description: 'Benchmark comparison of trained classifiers on the hold-out test set',
  },
  about: {
    title: 'About Project',
    description: 'Architecture, dataset documentation, and NLP pipeline specification',
  },
};

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('product-intelligence');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    apiClient
      .getHealth()
      .then(setHealth)
      .catch(() => setHealth({
        status: 'degraded',
        model_loaded: false,
        active_model: null,
        database_connected: false,
        total_reviews_stored: 0,
      }));
  }, [activeTab]);

  const meta = PAGE_META[activeTab];

  return (
    <div className="flex min-h-screen bg-[#F7F8FA] text-[#20242B]">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          title={meta.title}
          description={meta.description}
          health={health}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />

        <main className="flex-1 p-3 sm:p-5 lg:p-8">
          {activeTab === 'overview' && <OverviewPage onNavigate={setActiveTab} />}
          {activeTab === 'analyse' && <AnalysePage />}
          {activeTab === 'product-intelligence' && <ProductIntelligencePage />}
          {activeTab === 'explorer' && <ExplorerPage onNavigate={setActiveTab} />}
          {activeTab === 'analytics' && <AnalyticsPage onNavigate={setActiveTab} />}
          {activeTab === 'models' && <ModelPerformancePage />}
          {activeTab === 'about' && <AboutPage />}
        </main>
      </div>
    </div>
  );
}

export default App;
