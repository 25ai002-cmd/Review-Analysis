import { jsPDF } from 'jspdf';
import type { ProductAnalysisReport } from '../types/sentiment';

export function downloadProductPdfReport(report: ProductAnalysisReport) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 48;

  const ensureSpace = (needed = 40) => {
    if (y + needed > 790) {
      doc.addPage();
      y = 48;
    }
  };

  const addHeading = (text: string) => {
    ensureSpace(32);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(32, 36, 43);
    doc.text(text, margin, y);
    y += 8;
    doc.setDrawColor(228, 231, 236);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  };

  const addLine = (text: string, bold = false, color: [number, number, number] = [32, 36, 43]) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...color);
    const wrapped = doc.splitTextToSize(text, maxWidth);
    ensureSpace(wrapped.length * 14 + 6);
    doc.text(wrapped, margin, y);
    y += wrapped.length * 14 + 2;
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(32, 36, 43);
  doc.text('SentiScope 2.0 — Product Intelligence Report', margin, y);
  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(115, 123, 135);
  doc.text(`Generated: ${new Date(report.created_at).toLocaleString()} | Report ID: ${report.id}`, margin, y);
  y += 22;

  // 1. Product Information
  addHeading('1. Product Information');
  addLine(`Product Name: ${report.product.name}`, true);
  if (report.product.brand) addLine(`Brand: ${report.product.brand}`);
  addLine(`Category: ${report.product.category}`);
  if (report.product.price !== null) {
    addLine(`Current Price: ${report.product.currency} ${report.product.price.toLocaleString()}`);
  } else {
    addLine('Current Price: Not available');
  }
  if (report.product.asin) addLine(`ASIN: ${report.product.asin} (${report.product.marketplace || 'Amazon'})`);
  if (report.product.url) addLine(`Product URL: ${report.product.url}`);
  addLine(`Data Source: ${report.product.source || 'Manual Input'}`);
  if (report.product.specifications.length > 0) {
    addLine(`Specifications: ${report.product.specifications.join(' | ')}`);
  }
  y += 8;

  // 2. Purchase Decision
  addHeading('2. Purchase Decision & Recommendation');
  addLine(
    `Recommendation: ${report.decision.recommendation}${
      report.decision.overall_score !== null ? ` (Score: ${report.decision.overall_score}/100)` : ''
    }`,
    true
  );
  addLine(
    `Model Confidence: ${report.decision.model_confidence}% | Evidence Coverage: ${report.decision.evidence_coverage}%`
  );
  if (report.decision.reasons.length > 0) {
    report.decision.reasons.forEach((r) => addLine(`- ${r}`));
  }
  if (report.decision.positive_factors.length > 0) {
    addLine('Positive Factors:', true, [35, 134, 91]);
    report.decision.positive_factors.forEach((f) => addLine(`  + ${f}`));
  }
  if (report.decision.negative_factors.length > 0) {
    addLine('Negative Factors:', true, [209, 75, 75]);
    report.decision.negative_factors.forEach((f) => addLine(`  - ${f}`));
  }
  y += 8;

  // 3. Review Sentiment Summary
  addHeading('3. Customer Review Sentiment Analysis');
  addLine(
    `Total Reviews Analysed: ${report.review_summary.total_reviews} | Positive: ${report.review_summary.percentages.Positive}% | Neutral: ${report.review_summary.percentages.Neutral}% | Negative: ${report.review_summary.percentages.Negative}%`
  );
  addLine(
    `Average Polarity Index: ${report.review_summary.average_sentiment_score} | Average Model Confidence: ${(
      report.review_summary.average_model_confidence * 100
    ).toFixed(1)}%`
  );
  if (report.review_summary.common_positive_words.length > 0) {
    addLine(
      `Common Positive Terms: ${report.review_summary.common_positive_words
        .slice(0, 6)
        .map((w) => `${w.term} (${w.count})`)
        .join(', ')}`
    );
  }
  if (report.review_summary.common_complaints.length > 0) {
    addLine(
      `Common Complaints: ${report.review_summary.common_complaints
        .slice(0, 6)
        .map((w) => `${w.term} (${w.count})`)
        .join(', ')}`
    );
  }
  y += 8;

  // 4. Aspect-Based Sentiment
  addHeading('4. Aspect-Based Sentiment Analysis');
  if (report.aspects.length === 0) {
    addLine('No specific product aspects detected in the provided reviews.');
  } else {
    report.aspects.forEach((asp) => {
      addLine(
        `${asp.aspect}: ${asp.sentiment} (${asp.mentions} mentions — ${asp.positive_pct}% pos / ${asp.negative_pct}% neg)`
      );
    });
  }
  y += 8;

  // 5. Suspicious Review Indicators
  addHeading('5. Review Quality & Suspiciousness Assessment');
  addLine(
    `Quality Score: ${report.quality_analysis.quality_score}/100 | Suspiciousness Level: ${report.quality_analysis.suspiciousness_level} | Flagged Reviews: ${report.quality_analysis.flagged_count}`
  );
  if (report.quality_analysis.signals.length === 0) {
    addLine('No statistical duplication, promotional, or rating skew signals detected.');
  } else {
    report.quality_analysis.signals.forEach((sig) => {
      addLine(`- [${sig.severity}] ${sig.type}: ${sig.description}`);
    });
  }
  addLine(report.quality_analysis.disclaimer, false, [115, 123, 135]);
  y += 8;

  // 6. Value for Money
  addHeading('6. Value-for-Money Assessment');
  addLine(
    report.value_analysis.available
      ? `Value Score: ${report.value_analysis.value_score}/100 (${report.value_analysis.status}) — ${report.value_analysis.summary}`
      : `${report.value_analysis.status}: ${report.value_analysis.summary}`
  );

  const safeSlug = (report.product.asin || report.product.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  doc.save(`sentiscope-report-${safeSlug || 'product'}.pdf`);
}
