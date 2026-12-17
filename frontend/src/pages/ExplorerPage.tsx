import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  Eye,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { apiClient } from '../api/client';
import { EmptyState } from '../components/common/EmptyState';
import { SentimentBadge } from '../components/common/SentimentBadge';
import type { NavTab, ReviewRecord, SentimentLabel } from '../types/sentiment';

interface ExplorerPageProps {
  onNavigate: (tab: NavTab) => void;
}

const SENTIMENT_FILTERS = ['All', 'Positive', 'Negative', 'Neutral'] as const;

export function ExplorerPage({ onNavigate }: ExplorerPageProps) {
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [sentimentFilter, setSentimentFilter] = useState<string>('All');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'created_at' | 'confidence'>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedReview, setSelectedReview] = useState<ReviewRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | number | null>(null);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getReviews({
        sentiment: sentimentFilter,
        search: searchQuery,
        sort_by: sortBy,
        sort_order: sortOrder,
        page,
        page_size: pageSize,
      });
      setReviews(res.items);
      setTotal(res.total);
      setTotalPages(res.total_pages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch reviews.');
    } finally {
      setLoading(false);
    }
  }, [sentimentFilter, searchQuery, sortBy, sortOrder, page]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput);
  };

  const handleDelete = async (id: string | number) => {
    setDeletingId(id);
    try {
      await apiClient.deleteReview(id);
      if (selectedReview?.id === id) {
        setSelectedReview(null);
      }
      await fetchReviews();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete review.');
    } finally {
      setDeletingId(null);
    }
  };

  const toggleSort = (field: 'created_at' | 'confidence') => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-md border border-[#E4E7EC] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <form onSubmit={handleSearchSubmit} className="flex flex-1 items-center gap-2">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737B87]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search review text..."
              className="w-full rounded-md border border-[#D0D5DD] bg-white py-1.5 pl-9 pr-3 text-sm text-[#20242B] placeholder:text-[#737B87] focus:border-[#455D7A] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-md border border-[#D0D5DD] bg-[#F7F8FA] px-3 py-1.5 text-sm font-medium text-[#20242B] hover:bg-[#EDF0F4]"
          >
            Search
          </button>
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setSearchQuery('');
                setPage(1);
              }}
              className="text-xs text-[#737B87] hover:text-[#20242B]"
            >
              Reset
            </button>
          )}
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-md border border-[#E4E7EC] bg-[#F7F8FA] p-0.5">
            {SENTIMENT_FILTERS.map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => {
                  setSentimentFilter(filter);
                  setPage(1);
                }}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                  sentimentFilter === filter
                    ? 'bg-white text-[#20242B] shadow-sm'
                    : 'text-[#737B87] hover:text-[#20242B]'
                }`}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-[#D14B4B]/30 bg-[#D14B4B]/5 p-4 text-sm text-[#D14B4B]">
          {error}
        </div>
      )}

      {!loading && total === 0 && !searchQuery && sentimentFilter === 'All' ? (
        <EmptyState
          title="No stored reviews found"
          description="Analysed reviews are automatically saved here for filtering, inspection, and export."
          actionLabel="Analyse a Review"
          onAction={() => onNavigate('analyse')}
        />
      ) : (
        <div className="overflow-hidden rounded-md border border-[#E4E7EC] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F7F8FA] text-xs font-semibold uppercase tracking-wider text-[#737B87]">
                  <th className="px-4 py-3">Review Text</th>
                  <th className="px-4 py-3">Predicted Sentiment</th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('confidence')}
                      className="inline-flex items-center gap-1 hover:text-[#20242B]"
                    >
                      Confidence
                      <ArrowDownUp className="h-3.5 w-3.5" />
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('created_at')}
                      className="inline-flex items-center gap-1 hover:text-[#20242B]"
                    >
                      Date Analysed
                      <ArrowDownUp className="h-3.5 w-3.5" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-[#737B87]">
                      Loading reviews...
                    </td>
                  </tr>
                ) : reviews.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-[#737B87]">
                      No reviews match your current filter criteria.
                    </td>
                  </tr>
                ) : (
                  reviews.map((row) => (
                    <tr key={row.id} className="hover:bg-[#F7F8FA]/60">
                      <td className="max-w-md px-4 py-3">
                        <p className="line-clamp-2 text-[#20242B]">{row.review_text}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <SentimentBadge sentiment={row.predicted_sentiment} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums text-[#20242B]">
                        {(row.confidence * 100).toFixed(1)}%
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-[#737B87]">
                        {new Date(row.created_at).toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedReview(row)}
                            className="rounded p-1.5 text-[#737B87] hover:bg-[#F0F3F7] hover:text-[#20242B]"
                            title="View review details"
                            aria-label="View review details"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(row.id)}
                            disabled={deletingId === row.id}
                            className="rounded p-1.5 text-[#737B87] hover:bg-[#D14B4B]/10 hover:text-[#D14B4B] disabled:opacity-50"
                            title="Delete review"
                            aria-label="Delete review"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-[#E4E7EC] bg-[#F7F8FA] px-4 py-3 text-xs text-[#737B87]">
            <span>
              Showing {reviews.length} of {total} records (Page {page} of {totalPages})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded border border-[#D0D5DD] bg-white px-2.5 py-1 font-medium text-[#20242B] hover:bg-[#F7F8FA] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded border border-[#D0D5DD] bg-white px-2.5 py-1 font-medium text-[#20242B] hover:bg-[#F7F8FA] disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#20242B]/40 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-md border border-[#E4E7EC] bg-white p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#E4E7EC] pb-4">
              <div>
                <h3 className="text-base font-semibold text-[#20242B]">
                  Review Analysis Detail #{selectedReview.id}
                </h3>
                <p className="mt-0.5 text-xs text-[#737B87]">
                  Analysed on {new Date(selectedReview.created_at).toLocaleString()} via{' '}
                  {selectedReview.model_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReview(null)}
                className="rounded p-1 text-[#737B87] hover:bg-[#F7F8FA] hover:text-[#20242B]"
                aria-label="Close detail modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <div className="text-xs font-medium uppercase tracking-wider text-[#737B87]">
                  Original Review
                </div>
                <p className="mt-1.5 rounded border border-[#E4E7EC] bg-[#F7F8FA] p-3 text-sm leading-relaxed text-[#20242B]">
                  {selectedReview.review_text}
                </p>
              </div>

              <div className="flex items-center justify-between rounded border border-[#E4E7EC] px-4 py-3">
                <SentimentBadge sentiment={selectedReview.predicted_sentiment} size="md" />
                <div className="text-sm font-semibold tabular-nums text-[#20242B]">
                  Confidence: {(selectedReview.confidence * 100).toFixed(1)}%
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                {(['Positive', 'Neutral', 'Negative'] as SentimentLabel[]).map((label) => (
                  <div key={label} className="rounded border border-[#E4E7EC] p-2.5">
                    <div className="text-xs text-[#737B87]">{label}</div>
                    <div className="mt-0.5 text-sm font-semibold tabular-nums text-[#20242B]">
                      {((selectedReview.probabilities[label] || 0) * 100).toFixed(1)}%
                    </div>
                  </div>
                ))}
              </div>

              {selectedReview.important_words.length > 0 && (
                <div>
                  <div className="text-xs font-medium uppercase tracking-wider text-[#737B87]">
                    Influential Terms
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedReview.important_words.map((w) => (
                      <span
                        key={w.term}
                        className="rounded border border-[#E4E7EC] bg-[#F7F8FA] px-2 py-0.5 text-xs text-[#20242B]"
                      >
                        {w.term} ({w.weight.toFixed(3)})
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="text-xs font-medium uppercase tracking-wider text-[#737B87]">
                  Preprocessed Text
                </div>
                <div className="mt-1.5 rounded border border-[#E4E7EC] bg-[#F7F8FA] p-2.5 font-mono text-xs text-[#20242B]">
                  {selectedReview.cleaned_text}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
