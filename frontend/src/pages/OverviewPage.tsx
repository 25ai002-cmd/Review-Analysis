import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiClient } from '../api/client';
import { EmptyState } from '../components/common/EmptyState';
import { SentimentBadge } from '../components/common/SentimentBadge';
import { StatCard } from '../components/common/StatCard';
import type { AnalyticsResponse, NavTab, SentimentLabel } from '../types/sentiment';

interface OverviewPageProps {
  onNavigate: (tab: NavTab) => void;
}

const SENTIMENT_COLORS: Record<SentimentLabel, string> = {
  Positive: '#23865B',
  Negative: '#D14B4B',
  Neutral: '#A47B32',
};

export function OverviewPage({ onNavigate }: OverviewPageProps) {
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiClient
      .getAnalytics()
      .then((res) => {
        if (active) {
          setData(res);
          setError(null);
        }
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="rounded-md border border-[#E4E7EC] bg-white p-8 text-sm text-[#737B87]">
        Loading overview metrics...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-md border border-[#D14B4B]/30 bg-[#D14B4B]/5 p-5 text-sm text-[#D14B4B]">
        Failed to load overview data: {error}
      </div>
    );
  }

  if (!data || (data.total_reviews === 0 && (data.product_summary?.products_analysed || 0) === 0)) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total Reviews" value={0} subtext="No records stored yet" />
          <StatCard label="Positive" value={0} accentColor="#23865B" subtext="0.0% of total" />
          <StatCard label="Negative" value={0} accentColor="#D14B4B" subtext="0.0% of total" />
          <StatCard label="Neutral" value={0} accentColor="#A47B32" subtext="0.0% of total" />
        </div>

        <EmptyState
          title="No customer reviews or products analysed yet"
          description="Submit your first customer review on Analyse Text or run a full product evaluation on Product Intelligence to populate overview metrics, trends, and purchase recommendations."
          actionLabel="Analyse First Review"
          onAction={() => onNavigate('analyse')}
        />
      </div>
    );
  }

  const posTerms = data.top_terms_by_sentiment.Positive || [];
  const negTerms = data.top_terms_by_sentiment.Negative || [];
  const prod = data.product_summary;

  return (
    <div className="space-y-6">
      {prod && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#737B87]">
              Product Intelligence Summary
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('product-intelligence')}
              className="text-xs font-medium text-[#455D7A] hover:underline"
            >
              Open Product Intelligence
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard
              label="Products Analysed"
              value={prod.products_analysed}
              subtext="Stored product reports"
            />
            <StatCard
              label="Product Reviews"
              value={prod.total_product_reviews_processed.toLocaleString()}
              subtext="Processed across products"
            />
            <StatCard
              label="Avg. Product Sentiment"
              value={`${prod.average_positive_sentiment_pct}%`}
              subtext="Mean positive share"
            />
            <StatCard
              label="Worth Buying"
              value={prod.worth_buying_count}
              accentColor="#23865B"
              subtext="Recommended products"
            />
            <StatCard
              label="Not Recommended"
              value={prod.not_recommended_count}
              accentColor="#D14B4B"
              subtext="Flagged products"
            />
          </div>

          {prod.recent_product_analyses.length > 0 && (
            <div className="overflow-hidden rounded-md border border-[#E4E7EC] bg-white">
              <div className="border-b border-[#E4E7EC] px-5 py-3">
                <h3 className="text-sm font-semibold text-[#20242B]">
                  Recent Product Analyses
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E4E7EC] bg-[#F7F8FA] font-semibold uppercase tracking-wider text-[#737B87]">
                      <th className="px-5 py-2.5">Product</th>
                      <th className="px-5 py-2.5">Category</th>
                      <th className="px-5 py-2.5">Reviews</th>
                      <th className="px-5 py-2.5">Score</th>
                      <th className="px-5 py-2.5">Recommendation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E7EC]">
                    {prod.recent_product_analyses.map((item) => (
                      <tr key={item.id}>
                        <td className="px-5 py-2.5 font-medium text-[#20242B]">{item.name}</td>
                        <td className="px-5 py-2.5 text-[#737B87]">{item.category}</td>
                        <td className="px-5 py-2.5 tabular-nums">{item.total_reviews}</td>
                        <td className="px-5 py-2.5 tabular-nums">
                          {item.overall_score !== null ? `${item.overall_score}/100` : 'N/A'}
                        </td>
                        <td className="px-5 py-2.5 font-semibold">{item.recommendation}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Reviews Analysed"
          value={data.total_reviews.toLocaleString()}
          subtext={`Avg. confidence ${(data.average_confidence * 100).toFixed(1)}%`}
        />
        <StatCard
          label="Positive Reviews"
          value={data.sentiment_counts.Positive.toLocaleString()}
          subtext={`${data.sentiment_percentages.Positive}% of total`}
          accentColor="#23865B"
        />
        <StatCard
          label="Negative Reviews"
          value={data.sentiment_counts.Negative.toLocaleString()}
          subtext={`${data.sentiment_percentages.Negative}% of total`}
          accentColor="#D14B4B"
        />
        <StatCard
          label="Neutral Reviews"
          value={data.sentiment_counts.Neutral.toLocaleString()}
          subtext={`${data.sentiment_percentages.Neutral}% of total`}
          accentColor="#A47B32"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-md border border-[#E4E7EC] bg-white p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#20242B]">
              Sentiment Distribution
            </h2>
            <p className="text-xs text-[#737B87]">
              Breakdown of stored predictions across sentiment classes
            </p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.distribution} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
                <XAxis dataKey="sentiment" tick={{ fontSize: 12, fill: '#737B87' }} axisLine={{ stroke: '#E4E7EC' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#737B87' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E4E7EC',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Reviews" radius={[4, 4, 0, 0]} maxBarSize={56}>
                  {data.distribution.map((entry) => (
                    <Cell key={entry.sentiment} fill={SENTIMENT_COLORS[entry.sentiment]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-md border border-[#E4E7EC] bg-white p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#20242B]">
              Sentiment Trend Over Time
            </h2>
            <p className="text-xs text-[#737B87]">
              Daily count of analysed reviews grouped by sentiment
            </p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.trend_over_time} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#737B87' }} axisLine={{ stroke: '#E4E7EC' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#737B87' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E4E7EC',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line type="monotone" dataKey="positive" name="Positive" stroke="#23865B" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="negative" name="Negative" stroke="#D14B4B" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="neutral" name="Neutral" stroke="#A47B32" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-md border border-[#E4E7EC] bg-white p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#20242B]">
                Recent Analysed Reviews
              </h2>
              <p className="text-xs text-[#737B87]">Latest predictions persisted in the database</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('explorer')}
              className="text-xs font-medium text-[#455D7A] hover:underline"
            >
              View all in Explorer
            </button>
          </div>

          <div className="divide-y divide-[#E4E7EC]">
            {data.recent_reviews.map((review) => (
              <div key={review.id} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm text-[#20242B]">{review.review_text}</p>
                  <div className="mt-1 flex items-center gap-3 text-xs text-[#737B87]">
                    <span>{new Date(review.created_at).toLocaleString()}</span>
                    <span>Confidence: {(review.confidence * 100).toFixed(1)}%</span>
                  </div>
                </div>
                <div className="shrink-0 pt-0.5">
                  <SentimentBadge sentiment={review.predicted_sentiment} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-md border border-[#E4E7EC] bg-white p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#20242B]">
              Frequent Terms by Polarity
            </h2>
            <p className="text-xs text-[#737B87]">Most common tokens in stored reviews</p>
          </div>

          <div className="space-y-5">
            <div>
              <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-[#23865B]">
                Positive Terms
              </h3>
              {posTerms.length === 0 ? (
                <p className="text-xs text-[#737B87]">No positive reviews recorded yet.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {posTerms.slice(0, 8).map((item) => (
                    <span
                      key={item.term}
                      className="rounded border border-[#23865B]/25 bg-[#23865B]/5 px-2 py-0.5 text-xs text-[#20242B]"
                    >
                      {item.term}{' '}
                      <span className="text-[#737B87]">({item.count})</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-[#D14B4B]">
                Negative Terms
              </h3>
              {negTerms.length === 0 ? (
                <p className="text-xs text-[#737B87]">No negative reviews recorded yet.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {negTerms.slice(0, 8).map((item) => (
                    <span
                      key={item.term}
                      className="rounded border border-[#D14B4B]/25 bg-[#D14B4B]/5 px-2 py-0.5 text-xs text-[#20242B]"
                    >
                      {item.term}{' '}
                      <span className="text-[#737B87]">({item.count})</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
