import { useState } from 'react';
import { ChevronDown, ChevronUp, Download, ExternalLink, ShieldAlert } from 'lucide-react';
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
  const [showDetails, setShowDetails] = useState(false);
  const { product, review_summary, aspects, quality_analysis, value_analysis, decision } = report;

  const distChartData = (['Positive', 'Neutral', 'Negative'] as SentimentLabel[]).map((s) => ({
    sentiment: s,
    count: review_summary.distribution[s],
  }));

  const posPct = review_summary.percentages.Positive;
  const neuPct = review_summary.percentages.Neutral;
  const negPct = review_summary.percentages.Negative;

  return (
    <div className="space-y-4">
      {/* Main Simple Verdict Card */}
      <section className="rounded-md border border-[#E4E7EC] bg-white p-4 sm:p-6">
        {/* Product Header */}
        <div className="flex flex-col gap-3 border-b border-[#E4E7EC] pb-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            {product.image_url && (
              <img
                src={product.image_url}
                alt={product.name}
                className="h-14 w-14 shrink-0 rounded border border-[#E4E7EC] bg-white object-contain p-1"
              />
            )}
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-[#20242B]">{product.name}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#737B87]">
                {product.price !== null && (
                  <span className="font-medium text-[#20242B]">
                    {product.currency} {product.price.toLocaleString()}
                  </span>
                )}
                {product.aggregate_rating ? (
                  <span className="font-medium text-[#20242B]">
                    {product.aggregate_rating.rating_value}★ ({product.aggregate_rating.review_count.toLocaleString()} total ratings)
                  </span>
                ) : null}
                <span>{review_summary.total_reviews} review text(s) analysed</span>
                {product.url && (
                  <a
                    href={product.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#455D7A] hover:underline"
                  >
                    Open Product
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => downloadProductPdfReport(report)}
            className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-md border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-medium text-[#20242B] transition-colors hover:bg-[#F7F8FA] sm:w-auto"
          >
            <Download className="h-3.5 w-3.5 text-[#455D7A]" />
            Download PDF Report
          </button>
        </div>

        {/* Verdict + Score */}
        <div className="mt-4 rounded-md border border-[#E4E7EC] bg-[#F7F8FA] p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#737B87]">
                Worth Buying Verdict
              </div>
              <div className="mt-1 text-base font-semibold text-[#20242B]">
                {REC_PLAIN_ANSWER[decision.recommendation]}
              </div>
              {decision.reasons[0] && (
                <p className="mt-1 text-xs text-[#737B87]">{decision.reasons[0]}</p>
              )}
            </div>

            <div className="flex items-center gap-3 self-start sm:self-center">
              <span
                className={`rounded border px-3 py-1 text-xs font-semibold ${
                  REC_STYLES[decision.recommendation]
                }`}
              >
                {decision.recommendation}
              </span>
              {decision.overall_score !== null && (
                <span className="text-2xl font-semibold tabular-nums text-[#20242B]">
                  {decision.overall_score}
                  <span className="text-xs font-normal text-[#737B87]">/100</span>
                </span>
              )}
            </div>
          </div>

          {/* Clean Visual Sentiment Bar */}
          <div className="mt-4">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#E4E7EC]">
              {posPct > 0 && (
                <div style={{ width: `${posPct}%` }} className="bg-[#23865B]" />
              )}
              {neuPct > 0 && (
                <div style={{ width: `${neuPct}%` }} className="bg-[#A47B32]" />
              )}
              {negPct > 0 && (
                <div style={{ width: `${negPct}%` }} className="bg-[#D14B4B]" />
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap justify-between gap-2 text-[11px] text-[#737B87]">
              <span className="text-[#23865B] font-medium">Positive {posPct}%</span>
              <span className="text-[#A47B32] font-medium">Neutral {neuPct}%</span>
              <span className="text-[#D14B4B] font-medium">Negative {negPct}%</span>
            </div>
          </div>
        </div>

        {/* Simple 3-Stat Strip */}
        <div className="mt-4 grid grid-cols-3 gap-2.5 text-center sm:gap-4">
          <div className="rounded border border-[#E4E7EC] p-2.5 sm:p-3">
            <div className="text-[11px] text-[#737B87]">
              {product.aggregate_rating ? 'Total Ratings' : 'Reviews'}
            </div>
            <div className="mt-0.5 text-sm font-semibold tabular-nums text-[#20242B] sm:text-base">
              {product.aggregate_rating
                ? product.aggregate_rating.review_count.toLocaleString()
                : review_summary.total_reviews}
            </div>
            {product.aggregate_rating && (
              <div className="text-[10px] text-[#737B87]">
                {product.aggregate_rating.rating_value}★ • {review_summary.total_reviews} analysed
              </div>
            )}
          </div>
          <div className="rounded border border-[#E4E7EC] p-2.5 sm:p-3">
            <div className="text-[11px] text-[#737B87]">Trust Score</div>
            <div className="mt-0.5 text-sm font-semibold tabular-nums text-[#20242B] sm:text-base">
              {quality_analysis.quality_score}/100
            </div>
          </div>
          <div className="rounded border border-[#E4E7EC] p-2.5 sm:p-3">
            <div className="text-[11px] text-[#737B87]">Value Score</div>
            <div className="mt-0.5 text-sm font-semibold tabular-nums text-[#20242B] sm:text-base">
              {value_analysis.available && value_analysis.value_score !== null
                ? `${value_analysis.value_score}/100`
                : 'N/A'}
            </div>
          </div>
        </div>

        {/* Clean Pros & Cons */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-md border border-[#E4E7EC] p-3.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#23865B]">
              Pros
            </h3>
            {decision.positive_factors.length === 0 ? (
              <p className="mt-2 text-xs text-[#737B87]">No strong positive highlights yet.</p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-xs text-[#20242B]">
                {decision.positive_factors.slice(0, 4).map((f, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#23865B]" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-md border border-[#E4E7EC] p-3.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D14B4B]">
              Cons &amp; Risks
            </h3>
            {decision.negative_factors.length === 0 ? (
              <p className="mt-2 text-xs text-[#737B87]">No major complaints detected.</p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-xs text-[#20242B]">
                {decision.negative_factors.slice(0, 4).map((f, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D14B4B]" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Toggle for Detailed Breakdown */}
        <div className="mt-4 border-t border-[#E4E7EC] pt-3">
          <button
            type="button"
            onClick={() => setShowDetails((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#455D7A] hover:underline"
          >
            {showDetails ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Hide detailed charts &amp; aspect breakdown
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Show detailed charts, aspect breakdown &amp; review quality
              </>
            )}
          </button>
        </div>
      </section>

      {/* Collapsible Detailed Breakdown */}
      {showDetails && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="rounded-md border border-[#E4E7EC] bg-white p-4 sm:p-5">
              <h3 className="text-sm font-semibold text-[#20242B]">
                Review Sentiment Chart
              </h3>
              <div className="mt-3 h-44">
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

            <section className="rounded-md border border-[#E4E7EC] bg-white p-4 sm:p-5">
              <h3 className="text-sm font-semibold text-[#20242B]">Top Keywords</h3>
              <div className="mt-3 space-y-3">
                <div>
                  <div className="mb-1 text-xs font-medium text-[#23865B]">Positive Words</div>
                  <div className="flex flex-wrap gap-1.5">
                    {review_summary.common_positive_words.slice(0, 6).map((w) => (
                      <span key={w.term} className="rounded border border-[#23865B]/25 bg-[#23865B]/5 px-2 py-0.5 text-xs">
                        {w.term} ({w.count})
                      </span>
                    ))}
                    {review_summary.common_positive_words.length === 0 && (
                      <span className="text-xs text-[#737B87]">None</span>
                    )}
                  </div>
                </div>
                <div>
                  <div className="mb-1 text-xs font-medium text-[#D14B4B]">Complaints</div>
                  <div className="flex flex-wrap gap-1.5">
                    {review_summary.common_complaints.slice(0, 6).map((w) => (
                      <span key={w.term} className="rounded border border-[#D14B4B]/25 bg-[#D14B4B]/5 px-2 py-0.5 text-xs">
                        {w.term} ({w.count})
                      </span>
                    ))}
                    {review_summary.common_complaints.length === 0 && (
                      <span className="text-xs text-[#737B87]">None</span>
                    )}
                  </div>
                </div>
              </div>
            </section>
          </div>

          {aspects.length > 0 && (
            <section className="overflow-hidden rounded-md border border-[#E4E7EC] bg-white">
              <div className="border-b border-[#E4E7EC] px-4 py-3 sm:px-5">
                <h3 className="text-sm font-semibold text-[#20242B]">Aspect Breakdown</h3>
              </div>
              <div className="divide-y divide-[#E4E7EC]">
                {aspects.map((asp) => (
                  <div key={asp.aspect} className="flex flex-col gap-1.5 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-5">
                    <div>
                      <span className="font-medium text-[#20242B]">{asp.aspect}</span>
                      <span className="ml-2 text-[#737B87]">({asp.mentions} mentions)</span>
                      {asp.evidence[0]?.quote && (
                        <p className="mt-0.5 text-[#737B87]">"{asp.evidence[0].quote}"</p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-[#23865B] tabular-nums">{asp.positive_pct}% pos</span>
                      <span className="text-[#D14B4B] tabular-nums">{asp.negative_pct}% neg</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-md border border-[#E4E7EC] bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#455D7A]" />
                <h3 className="text-sm font-semibold text-[#20242B]">Review Quality Signals</h3>
              </div>
              <span className="text-xs font-medium text-[#20242B]">
                {quality_analysis.quality_score}/100 ({quality_analysis.suspiciousness_level} risk)
              </span>
            </div>
            {quality_analysis.signals.length === 0 ? (
              <p className="mt-2 text-xs text-[#737B87]">
                No duplicate reviews, repeated phrases, or rating skew signals detected.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {quality_analysis.signals.map((sig, i) => (
                  <div key={i} className="rounded border border-[#E4E7EC] bg-[#F7F8FA] px-3 py-2 text-xs">
                    <span className="font-semibold text-[#20242B]">{sig.type}:</span>{' '}
                    <span className="text-[#737B87]">{sig.description}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {report.analysed_reviews && report.analysed_reviews.length > 0 && (
            <section className="overflow-hidden rounded-md border border-[#E4E7EC] bg-white">
              <div className="border-b border-[#E4E7EC] px-4 py-3 sm:px-5">
                <h3 className="text-sm font-semibold text-[#20242B]">
                  Analysed Customer Reviews &amp; Feedbacks ({report.analysed_reviews.length})
                </h3>
              </div>
              <div className="max-h-96 divide-y divide-[#E4E7EC] overflow-y-auto">
                {report.analysed_reviews.map((rev, idx) => (
                  <div key={idx} className="space-y-1.5 px-4 py-3 text-xs sm:px-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                            rev.predicted_sentiment === 'Positive'
                              ? 'border-[#23865B]/25 bg-[#23865B]/10 text-[#23865B]'
                              : rev.predicted_sentiment === 'Negative'
                                ? 'border-[#D14B4B]/25 bg-[#D14B4B]/10 text-[#D14B4B]'
                                : 'border-[#A47B32]/25 bg-[#A47B32]/10 text-[#A47B32]'
                          }`}
                        >
                          {rev.predicted_sentiment}
                        </span>
                        {rev.rating !== null && (
                          <span className="font-medium text-[#20242B]">{rev.rating}★</span>
                        )}
                      </div>
                      <span className="text-[11px] tabular-nums text-[#737B87]">
                        {Math.round(rev.confidence * 100)}% confidence
                      </span>
                    </div>
                    <p className="leading-relaxed text-[#20242B]">{rev.text}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
