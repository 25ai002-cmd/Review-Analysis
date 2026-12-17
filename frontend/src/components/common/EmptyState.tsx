import { FileText } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-[#D0D5DD] bg-white px-6 py-12 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-md border border-[#E4E7EC] bg-[#F7F8FA] text-[#737B87]">
        <FileText className="h-5 w-5" />
      </div>
      <h3 className="mt-4 text-sm font-semibold text-[#20242B]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[#737B87]">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 rounded-md bg-[#455D7A] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#384C65]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
