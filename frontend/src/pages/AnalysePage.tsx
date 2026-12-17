import { useState } from 'react';
import { AlertCircle, Eraser, Send } from 'lucide-react';
import { apiClient } from '../api/client';
import { SentimentBadge } from '../components/common/SentimentBadge';
import type { AnalyseResponse, SentimentLabel } from '../types/sentiment';

const EXAMPLE_REVIEWS: { label: string; text: string }[] = [
  {
    label: 'Positive Example',
    text: 'The build quality is solid, delivery arrived a day early, and customer support answered my setup question within minutes. Very satisfied with this purchase.',
  },
  {
    label: 'Negative Example',
    text: 'Stopped working after three days and the battery drains almost immediately. Refund support was unhelpful and the packaging arrived damaged.',
  },
  {
    label: 'Neutral Example',
    text: 'The product arrived on Tuesday and matches the dimensions listed on the page. Setup took about fifteen minutes as described in the manual.',
  },
];

const BAR_COLORS: Record<SentimentLabel, string> = {
  Positive: '#23865B',
  Negative: '#D14B4B',
  Neutral: '#A47B32',
};

export function AnalysePage() {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyseResponse | null>(null);

  const charCount = text.length;
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  const handleAnalyse = async () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setError('Please enter a customer review before running sentiment analysis.');
      return;
    }
    if (trimmed.length < 3) {
      setError('Please enter at least 3 characters for meaningful sentiment analysis.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.analyseText(trimmed);
      setResult(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyse review.');
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setText('');
    setError(null);
    setResult(null);
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <section className="rounded-md border border-[#E4E7EC] bg-white p-5 xl:col-span-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#20242B]">
              Review Text Input
            </h2>
            <p className="text-xs text-[#737B87]">
              Enter customer feedback, product review, or support comment
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLE_REVIEWS.map((example) => (
              <button
                key={example.label}
                type="button"
                onClick={() => {
                  setText(example.text);
                  setError(null);
                }}
                className="rounded border border-[#E4E7EC] bg-[#F7F8FA] px-2.5 py-1 text-xs font-medium text-[#20242B] transition-colors hover:bg-[#EDF0F4]"
              >
                {example.label}
              </button>
            ))}
          </div>
        </div>

        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (error) setError(null);
          }}
          rows={9}
          placeholder="Paste or type a customer review here..."
          className="w-full rounded-md border border-[#D0D5DD] bg-white p-3.5 text-sm leading-relaxed text-[#20242B] placeholder:text-[#737B87]/70 focus:border-[#455D7A] focus:outline-none focus:ring-1 focus:ring-[#455D7A]"
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#737B87]">
          <div className="flex items-center gap-4 tabular-nums">
            <span>{charCount} characters</span>
            <span>{wordCount} words</span>
          </div>
          <span>Saved automatically to Review Explorer upon analysis</span>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-md border border-[#D14B4B]/30 bg-[#D14B4B]/5 px-3.5 py-2.5 text-xs text-[#D14B4B]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            onClick={handleAnalyse}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-md bg-[#455D7A] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#384C65] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {loading ? 'Analysing...' : 'Analyse Sentiment'}
          </button>

          <button
            type="button"
            onClick={handleClear}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-md border border-[#D0D5DD] bg-white px-4 py-2 text-sm font-medium text-[#20242B] transition-colors hover:bg-[#F7F8FA]"
          >
            <Eraser className="h-4 w-4 text-[#737B87]" />
            Clear
          </button>
        </div>
      </section>

      <section className="rounded-md border border-[#E4E7EC] bg-white p-5 xl:col-span-5">
        <h2 className="text-sm font-semibold text-[#20242B]">Analysis Result</h2>
        <p className="text-xs text-[#737B87]">
          Classification output, class probabilities, and token attribution
        </p>

        {!result ? (
          <div className="mt-6 rounded-md border border-dashed border-[#D0D5DD] bg-[#F7F8FA] p-6 text-center text-xs text-[#737B87]">
            Submit a review to view the predicted sentiment, class probabilities,
            influential terms, and preprocessing summary.
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <div className="flex items-center justify-between rounded-md border border-[#E4E7EC] bg-[#F7F8FA] px-4 py-3">
              <div>
                <div className="text-xs text-[#737B87]">Predicted Sentiment</div>
                <div className="mt-1">
                  <SentimentBadge sentiment={result.predicted_sentiment} size="md" />
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-[#737B87]">Confidence Score</div>
                <div className="mt-0.5 text-xl font-semibold tabular-nums text-[#20242B]">
                  {(result.confidence * 100).toFixed(1)}%
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[#737B87]">
                Class Probability Distribution
              </h3>
              <div className="space-y-2.5">
                {(['Positive', 'Neutral', 'Negative'] as SentimentLabel[]).map((label) => {
                  const pct = (result.probabilities[label] || 0) * 100;
                  return (
                    <div key={label}>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="font-medium text-[#20242B]">{label}</span>
                        <span className="tabular-nums text-[#737B87]">
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#F0F2F5]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(pct, 1)}%`,
                            backgroundColor: BAR_COLORS[label],
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#737B87]">
                Important Influencing Terms
              </h3>
              {result.important_words.length === 0 ? (
                <p className="text-xs text-[#737B87]">
                  No vocabulary terms exceeded the feature threshold for attribution.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {result.important_words.map((item) => (
                    <span
                      key={item.term}
                      className="inline-flex items-center gap-1.5 rounded border border-[#E4E7EC] bg-[#F7F8FA] px-2 py-1 text-xs text-[#20242B]"
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: BAR_COLORS[item.contribution] }}
                      />
                      <span className="font-medium">{item.term}</span>
                      <span className="tabular-nums text-[#737B87]">
                        {item.weight.toFixed(3)}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-[#E4E7EC] pt-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#737B87]">
                Text Preprocessing Details
              </h3>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                <div>
                  <dt className="text-[#737B87]">Raw Tokens</dt>
                  <dd className="font-medium tabular-nums text-[#20242B]">
                    {result.preprocessing.token_count}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#737B87]">Retained Tokens</dt>
                  <dd className="font-medium tabular-nums text-[#20242B]">
                    {result.preprocessing.filtered_token_count}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#737B87]">Stop-words Removed</dt>
                  <dd className="font-medium tabular-nums text-[#20242B]">
                    {result.preprocessing.removed_stopwords_count}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#737B87]">Active Classifier</dt>
                  <dd className="font-medium text-[#20242B]">{result.model_name}</dd>
                </div>
              </dl>
              <div className="mt-3">
                <div className="text-xs text-[#737B87]">Cleaned &amp; Lemmatised Text</div>
                <div className="mt-1 rounded border border-[#E4E7EC] bg-[#F7F8FA] p-2.5 font-mono text-xs text-[#20242B]">
                  {result.preprocessing.cleaned_text}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
