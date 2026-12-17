import type { SentimentLabel } from '../../types/sentiment';

interface SentimentBadgeProps {
  sentiment: SentimentLabel;
  size?: 'sm' | 'md';
}

const STYLES: Record<SentimentLabel, string> = {
  Positive: 'bg-[#23865B]/10 text-[#23865B] border-[#23865B]/25',
  Negative: 'bg-[#D14B4B]/10 text-[#D14B4B] border-[#D14B4B]/25',
  Neutral: 'bg-[#A47B32]/10 text-[#A47B32] border-[#A47B32]/25',
};

const DOT_STYLES: Record<SentimentLabel, string> = {
  Positive: 'bg-[#23865B]',
  Negative: 'bg-[#D14B4B]',
  Neutral: 'bg-[#A47B32]',
};

export function SentimentBadge({ sentiment, size = 'sm' }: SentimentBadgeProps) {
  const padding = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border font-medium ${padding} ${STYLES[sentiment]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${DOT_STYLES[sentiment]}`} />
      {sentiment}
    </span>
  );
}
