import {
  BarChart3,
  Cpu,
  FileSearch,
  Info,
  LayoutDashboard,
  PackageSearch,
  Table2,
  X,
} from 'lucide-react';
import type { NavTab } from '../../types/sentiment';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'product-intelligence', label: 'Worth to Buy?', icon: PackageSearch },
  { id: 'analyse', label: 'Analyse Text', icon: FileSearch },
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'explorer', label: 'Review Explorer', icon: Table2 },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'models', label: 'Model Performance', icon: Cpu },
  { id: 'about', label: 'About', icon: Info },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (tab: NavTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col border-r border-[#E4E7EC] bg-white">
      <div className="flex items-start justify-between border-b border-[#E4E7EC] px-5 py-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-4 w-1 rounded-sm bg-[#455D7A]" />
            <span className="text-base font-semibold tracking-tight text-[#20242B]">
              SentiScope
            </span>
          </div>
          <p className="mt-1 text-xs leading-snug text-[#737B87]">
            Customer Sentiment &amp; Review Intelligence
          </p>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded p-1 text-[#737B87] hover:bg-[#F7F8FA] lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Primary Navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#F0F3F7] text-[#20242B]'
                  : 'text-[#737B87] hover:bg-[#F7F8FA] hover:text-[#20242B]'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive ? 'text-[#455D7A]' : 'text-[#737B87]'
                }`}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-[#E4E7EC] px-5 py-3.5 text-xs text-[#737B87]">
        <div>NLP Classification Pipeline</div>
        <div className="mt-0.5 text-[11px]">TF-IDF + Supervised ML</div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#20242B]/30"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 max-w-[80vw]">{navContent}</aside>
        </div>
      )}
    </>
  );
}
