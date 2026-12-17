import { Menu } from 'lucide-react';
import type { HealthResponse } from '../../types/sentiment';

interface HeaderProps {
  title: string;
  description: string;
  health: HealthResponse | null;
  onOpenMobileMenu: () => void;
}

export function Header({
  title,
  description,
  health,
  onOpenMobileMenu,
}: HeaderProps) {
  const isHealthy = health?.status === 'ok' && health.model_loaded;

  return (
    <header className="border-b border-[#E4E7EC] bg-white px-3 py-3 sm:px-5 sm:py-4 lg:px-8">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="shrink-0 rounded-md border border-[#E4E7EC] p-2 text-[#20242B] hover:bg-[#F7F8FA] lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold text-[#20242B] sm:text-lg">{title}</h1>
            <p className="hidden text-xs text-[#737B87] sm:block">{description}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 rounded-md border border-[#E4E7EC] bg-[#F7F8FA] px-2.5 py-1.5 text-xs sm:px-3">
          <span
            className={`h-2 w-2 rounded-full ${
              health === null
                ? 'bg-[#737B87]'
                : isHealthy
                  ? 'bg-[#23865B]'
                  : 'bg-[#D14B4B]'
            }`}
          />
          <span className="font-medium text-[#20242B]">
            {health === null
              ? 'Connecting...'
              : isHealthy
                ? 'System Ready'
                : 'Model Offline'}
          </span>
          {health?.active_model && (
            <span className="hidden border-l border-[#E4E7EC] pl-2 text-[#737B87] sm:inline">
              {health.active_model}
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
