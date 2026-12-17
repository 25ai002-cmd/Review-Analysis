interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  accentColor?: string;
}

export function StatCard({ label, value, subtext, accentColor }: StatCardProps) {
  return (
    <div className="rounded-md border border-[#E4E7EC] bg-white px-5 py-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-[#737B87]">
          {label}
        </span>
        {accentColor && (
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: accentColor }}
            aria-hidden="true"
          />
        )}
      </div>
      <div className="mt-2 text-2xl font-semibold tabular-nums text-[#20242B]">
        {value}
      </div>
      {subtext && <p className="mt-1 text-xs text-[#737B87]">{subtext}</p>}
    </div>
  );
}
