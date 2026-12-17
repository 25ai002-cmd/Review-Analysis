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
import type { AnalyticsResponse, NavTab, SentimentLabel } from '../types/sentiment';

interface AnalyticsPageProps {
  onNavigate: (tab: NavTab) => void;
}

const SENTIMENT_COLORS: Record<SentimentLabel, string> = {
  Positive: '#23865B',
  Negative: '#D14B4B',
  Neutral: '#A47B32',
};

export function AnalyticsPage({ onNavigate }: AnalyticsPageProps) {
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
        Loading analytics...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-md border border-[#D14B4B]/30 bg-[#D14B4B]/5 p-5 text-sm text-[#D14B4B]">
        Failed to load analytics: {error}
      </div>
    );
  }

  if (!data || data.total_reviews === 0) {
    return (
      <EmptyState
        title="No analytics data available"
        description="Analyse customer reviews first to generate sentiment distributions, daily volume charts, and common term frequencies."
        actionLabel="Go to Analyse Text"
        onAction={() => onNavigate('analyse')}
      />
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-md border border-[#E4E7EC] bg-white p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#20242B]">
              Overall Sentiment Share
            </h2>
            <p className="text-xs text-[#737B87]">
              Proportion of {data.total_reviews.toLocaleString()} analysed reviews across all classes
            </p>
          </div>
          <div className="text-xs text-[#737B87]">
            Mean confidence:{' '}
            <span className="font-semibold text-[#20242B]">
              {(data.average_confidence * 100).toFixed(1)}%
            </span>
          </div>
        </div>

        <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#F0F2F5]">
          {(['Positive', 'Neutral', 'Negative'] as SentimentLabel[]).map((label) => {
            const pct = data.sentiment_percentages[label];
            if (pct <= 0) return null;
            return (
              <div
                key={label}
                style={{ width: `${pct}%`, backgroundColor: SENTIMENT_COLORS[label] }}
                title={`${label}: ${pct}%`}
              />
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap gap-6 text-xs">
          {(['Positive', 'Neutral', 'Negative'] as SentimentLabel[]).map((label) => (
            <div key={label} className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: SENTIMENT_COLORS[label] }}
              />
              <span className="font-medium text-[#20242B]">{label}:</span>
              <span className="tabular-nums text-[#737B87]">
                {data.sentiment_counts[label]} ({data.sentiment_percentages[label]}%)
              </span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-md border border-[#E4E7EC] bg-white p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#20242B]">
              Positive vs Negative vs Neutral Distribution
            </h2>
            <p className="text-xs text-[#737B87]">Total review count by predicted class</p>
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
              Review Volume by Date
            </h2>
            <p className="text-xs text-[#737B87]">Total reviews analysed per day</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.trend_over_time} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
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
                <Bar dataKey="total" name="Total Reviews" fill="#455D7A" radius={[4, 4, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="rounded-md border border-[#E4E7EC] bg-white p-5">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-[#20242B]">
            Sentiment Changes Over Time
          </h2>
          <p className="text-xs text-[#737B87]">
            Daily trajectory of Positive, Negative, and Neutral review counts
          </p>
        </div>
        <div className="h-72">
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

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {(['Positive', 'Negative', 'Neutral'] as SentimentLabel[]).map((label) => {
          const terms = data.top_terms_by_sentiment[label] || [];
          const maxCount = terms.length > 0 ? terms[0].count : 1;
          return (
            <div key={label} className="rounded-md border border-[#E4E7EC] bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#20242B]">
                  Most Common {label} Words
                </h3>
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: SENTIMENT_COLORS[label] }}
                />
              </div>
              {terms.length === 0 ? (
                <p className="text-xs text-[#737B87]">
                  No {label.toLowerCase()} reviews analysed yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {terms.slice(0, 8).map((item) => (
                    <div key={item.term}>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="font-medium text-[#20242B]">{item.term}</span>
                        <span className="tabular-nums text-[#737B87]">{item.count}</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F0F2F5]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${(item.count / maxCount) * 100}%`,
                            backgroundColor: SENTIMENT_COLORS[label],
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
