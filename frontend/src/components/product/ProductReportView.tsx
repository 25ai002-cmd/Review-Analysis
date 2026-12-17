import { Download, ExternalLink, ShieldAlert } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ProductAnalysisReport, RecommendationLabel, SentimentLabel } from '../../types/sentiment';
import { downloadProductPdfReport } from '../../utils/pdfReport';

interface ProductReportViewProps {
  report: ProductAnalysisReport;
}

const REC_STYLES: Record<RecommendationLabel, string> = {
  'WORTH BUYING': 'border-[#23865B]/30 bg-[#23865B]/10 text-[#23865B]',
  'CONSIDER ALTERNATIVES': 'border-[#A47B32]/30 bg-[#A47B32]/10 text-[#A47B32]',
  'NOT RECOMMENDED': 'border-[#D14B4B]/30 bg-[#D14B4B]/10 text-[#D14B4B]',
  'INSUFFICIENT DATA': 'border-[#737B87]/30 bg-[#737B87]/10 text-[#737B87]',
};

const REC_PLAIN_ANSWER: Record<RecommendationLabel, string> = {
  'WORTH BUYING': 'Yes — This product is worth buying',
  'CONSIDER ALTERNATIVES': 'Maybe — Consider alternatives first',
  'NOT RECOMMENDED': 'No — Not recommended based on reviews',
  'INSUFFICIENT DATA': 'Not enough reviews to decide',
};

const SENTIMENT_COLORS: Record<SentimentLabel, string> = {
  Positive: '#23865B',
  Negative: '#D14B4B',
  Neutral: '#A47B32',
};

export function ProductReportView({ report }: ProductReportViewProps) {
  const { product, review_summary, aspects, quality_analysis, value_analysis, decision } = report;

  const distChartData = (['Positive', 'Neutral', 'Negative'] as SentimentLabel[]).map((s) => ({
    sentiment: s,
    count: review_summary.distribution[s],
  }));

  return (
    <div className="space-y-6">
      {/* Decision Banner & PDF Action */}
      <section className="rounded-md border border-[#E4E7EC] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E7EC] pb-4">
          <div className="flex items-start gap-4">
            {product.image_url && (
              <img
                src={product.image_url}
                alt={product.name}
                className="h-16 w-16 rounded border border-[#E4E7EC] object-contain bg-white p-1"
              />
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-[#20242B]">{product.name}</h2>
                {product.asin && (
                  <span className="rounded border border-[#E4E7EC] bg-[#F7F8FA] px-2 py-0.5 font-mono text-xs text-[#737B87]">
                    ASIN: {product.asin}
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#737B87]">
                {product.brand && <span>Brand: {product.brand}</span>}
                <span>Category: {product.category}</span>
                {product.price !== null ? (
                  <span className="font-medium text-[#20242B]">
                    Price: {product.currency} {product.price.toLocaleString()}
                  </span>
                ) : (
                  <span>Price: Not available</span>
                )}
                {product.url && (
                  <a
                    href={product.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#455D7A] hover:underline"
                  >
                    Product Link
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <div className="mt-1 text-[11px] text-[#737B87]">
                Source: {product.source || 'Manual Input'} | Retrieved:{' '}
                {product.retrieved_at
                  ? new Date(product.retrieved_at).toLocaleString()
                  : new Date(report.created_at).toLocaleString()}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => downloadProductPdfReport(report)}
            className="inline-flex items-center gap-2 rounded-md border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#20242B] transition-colors hover:bg-[#F7F8FA]"
          >
            <Download className="h-3.5 w-3.5 text-[#455D7A]" />
            Download PDF Report
          </button>
        </div>

        {/* Purchase Decision Engine Summary */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-md border border-[#E4E7EC] bg-[#F7F8FA] p-4 lg:col-span-5">
            <div className="text-xs font-medium uppercase tracking-wider text-[#737B87]">
              Worth Buying Verdict
            </div>
            <div className="mt-1.5 text-sm font-semibold text-[#20242B]">
              {REC_PLAIN_ANSWER[decision.recommendation]}
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-3">
              <span
                className={`rounded border px-3 py-1 text-sm font-semibold ${
                  REC_STYLES[decision.recommendation]
                }`}
              >
                {decision.recommendation}
              </span>
              {decision.overall_score !== null && (
                <span className="text-2xl font-semibold tabular-nums text-[#20242B]">
                  {decision.overall_score}
                  <span className="text-sm font-normal text-[#737B87]">/100</span>
                </span>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-[#737B87]">Model Confidence</div>
                <div className="mt-0.5 font-semibold tabular-nums text-[#20242B]">
                  {decision.model_confidence}%
                </div>
              </div>
              <div>
                <div className="text-[#737B87]">Evidence Coverage</div>
                <div className="mt-0.5 font-semibold tabular-nums text-[#20242B]">
                  {decision.evidence_coverage}%
                </div>
              </div>
            </div>

            {decision.reasons.length > 0 && (
              <ul className="mt-3 space-y-1 border-t border-[#E4E7EC] pt-3 text-xs text-[#20242B]">
                {decision.reasons.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
            <div className="rounded-md border border-[#E4E7EC] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#23865B]">
                Positive Factors
              </h3>
              {decision.positive_factors.length === 0 ? (
                <p className="mt-2 text-xs text-[#737B87]">No strong positive factors identified.</p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-xs text-[#20242B]">
                  {decision.positive_factors.map((f, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#23865B]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-md border border-[#E4E7EC] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D14B4B]">
                Negative Factors &amp; Gaps
              </h3>
              {decision.negative_factors.length === 0 ? (
                <p className="mt-2 text-xs text-[#737B87]">No major negative factors detected.</p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-xs text-[#20242B]">
                  {decision.negative_factors.map((f, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D14B4B]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Review Summary, Distribution & Value */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-md border border-[#E4E7EC] bg-white p-5">
          <h3 className="text-sm font-semibold text-[#20242B]">
            Review Sentiment Distribution
          </h3>
          <p className="text-xs text-[#737B87]">
            {review_summary.total_reviews} reviews analysed | Polarity index:{' '}
            {review_summary.average_sentiment_score}
          </p>
          <div className="mt-3 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
                <XAxis dataKey="sentiment" tick={{ fontSize: 11, fill: '#737B87' }} axisLine={{ stroke: '#E4E7EC' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#737B87' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: '12px', borderRadius: '6px' }} />
                <Bar dataKey="count" radius={[3, 3, 0, 0]} maxBarSize={44}>
                  {distChartData.map((entry) => (
                    <Cell key={entry.sentiment} fill={SENTIMENT_COLORS[entry.sentiment]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-md border border-[#E4E7EC] bg-white p-5">
          <h3 className="text-sm font-semibold text-[#20242B]">
            Positive Terms &amp; Complaints
          </h3>
          <p className="text-xs text-[#737B87]">Top vocabulary extracted from customer reviews</p>

          <div className="mt-4 space-y-4">
            <div>
              <div className="mb-1.5 text-xs font-medium text-[#23865B]">Common Positive Words</div>
              {review_summary.common_positive_words.length === 0 ? (
                <p className="text-xs text-[#737B87]">None recorded.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {review_summary.common_positive_words.slice(0, 7).map((w) => (
                    <span key={w.term} className="rounded border border-[#23865B]/25 bg-[#23865B]/5 px-2 py-0.5 text-xs">
                      {w.term} ({w.count})
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-[#D14B4B]">Common Complaints</div>
              {review_summary.common_complaints.length === 0 ? (
                <p className="text-xs text-[#737B87]">None recorded.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {review_summary.common_complaints.slice(0, 7).map((w) => (
                    <span key={w.term} className="rounded border border-[#D14B4B]/25 bg-[#D14B4B]/5 px-2 py-0.5 text-xs">
                      {w.term} ({w.count})
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="rounded-md border border-[#E4E7EC] bg-white p-5">
          <h3 className="text-sm font-semibold text-[#20242B]">Value-for-Money Assessment</h3>
          <p className="text-xs text-[#737B87]">Evaluated against price, specs, and complaint rate</p>

          <div className="mt-4 rounded border border-[#E4E7EC] bg-[#F7F8FA] p-4">
            <div className="text-xs text-[#737B87]">Value Score</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tabular-nums text-[#20242B]">
                {value_analysis.available && value_analysis.value_score !== null
                  ? `${value_analysis.value_score}/100`
                  : 'N/A'}
              </span>
              <span className="text-xs font-medium text-[#455D7A]">{value_analysis.status}</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#737B87]">{value_analysis.summary}</p>
          </div>

          {product.specifications.length > 0 && (
            <div className="mt-3">
              <div className="text-xs font-medium text-[#737B87]">Documented Specifications</div>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs text-[#20242B]">
                {product.specifications.slice(0, 5).map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* Aspect-Based Sentiment Analysis */}
      <section className="overflow-hidden rounded-md border border-[#E4E7EC] bg-white">
        <div className="border-b border-[#E4E7EC] px-5 py-4">
          <h3 className="text-sm font-semibold text-[#20242B]">
            Aspect-Based Sentiment Analysis ({product.category})
          </h3>
          <p className="text-xs text-[#737B87]">
            Automatic aspect extraction and sentence-level sentiment classification
          </p>
        </div>

        {aspects.length === 0 ? (
          <div className="p-5 text-xs text-[#737B87]">
            No specific product aspects were matched in the provided review text.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F7F8FA] font-semibold uppercase tracking-wider text-[#737B87]">
                  <th className="px-5 py-3">Aspect</th>
                  <th className="px-5 py-3">Sentiment</th>
                  <th className="px-5 py-3">Mentions</th>
                  <th className="px-5 py-3">Positive %</th>
                  <th className="px-5 py-3">Negative %</th>
                  <th className="px-5 py-3">Representative Evidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {aspects.map((asp) => (
                  <tr key={asp.aspect}>
                    <td className="px-5 py-3 font-medium text-[#20242B]">{asp.aspect}</td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 font-medium ${
                          asp.sentiment === 'Positive'
                            ? 'border-[#23865B]/25 bg-[#23865B]/10 text-[#23865B]'
                            : asp.sentiment === 'Negative'
                              ? 'border-[#D14B4B]/25 bg-[#D14B4B]/10 text-[#D14B4B]'
                              : 'border-[#A47B32]/25 bg-[#A47B32]/10 text-[#A47B32]'
                        }`}
                      >
                        {asp.sentiment}
                      </span>
                    </td>
                    <td className="px-5 py-3 tabular-nums">{asp.mentions}</td>
                    <td className="px-5 py-3 tabular-nums text-[#23865B]">{asp.positive_pct}%</td>
                    <td className="px-5 py-3 tabular-nums text-[#D14B4B]">{asp.negative_pct}%</td>
                    <td className="max-w-md px-5 py-3 text-[#737B87]">
                      {asp.evidence[0]?.quote || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Suspicious Review Quality Analysis */}
      <section className="rounded-md border border-[#E4E7EC] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] pb-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#455D7A]" />
            <div>
              <h3 className="text-sm font-semibold text-[#20242B]">
                Review Quality &amp; Suspicious Pattern Analysis
              </h3>
              <p className="text-xs text-[#737B87]">{quality_analysis.disclaimer}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span>
              Quality Score:{' '}
              <strong className="tabular-nums text-[#20242B]">
                {quality_analysis.quality_score}/100
              </strong>
            </span>
            <span
              className={`rounded border px-2 py-0.5 font-medium ${
                quality_analysis.suspiciousness_level === 'Low'
                  ? 'border-[#23865B]/25 bg-[#23865B]/10 text-[#23865B]'
                  : quality_analysis.suspiciousness_level === 'Moderate'
                    ? 'border-[#A47B32]/25 bg-[#A47B32]/10 text-[#A47B32]'
                    : 'border-[#D14B4B]/25 bg-[#D14B4B]/10 text-[#D14B4B]'
              }`}
            >
              {quality_analysis.suspiciousness_level} Suspiciousness
            </span>
          </div>
        </div>

        {quality_analysis.signals.length === 0 ? (
          <p className="mt-3 text-xs text-[#737B87]">
            No duplicate reviews, repeated n-gram phrases, promotional bursts, or rating skew signals were detected.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {quality_analysis.signals.map((sig, i) => (
              <div
                key={i}
                className="flex items-start justify-between gap-3 rounded border border-[#E4E7EC] bg-[#F7F8FA] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-semibold text-[#20242B]">{sig.type}</div>
                  <div className="mt-0.5 text-[#737B87]">{sig.description}</div>
                </div>
                <span className="shrink-0 rounded border border-[#E4E7EC] bg-white px-2 py-0.5 text-[11px] font-medium text-[#20242B]">
                  {sig.severity}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
