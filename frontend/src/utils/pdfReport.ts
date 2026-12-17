import { jsPDF } from 'jspdf';
import type { ProductAnalysisReport, RecommendationLabel } from '../types/sentiment';

const VERDICT_META: Record<
  RecommendationLabel,
  { headline: string; color: [number, number, number]; bg: [number, number, number] }
> = {
  'WORTH BUYING': {
    headline: 'YES — WORTH BUYING',
    color: [35, 134, 91],
    bg: [236, 248, 242],
  },
  'CONSIDER ALTERNATIVES': {
    headline: 'MAYBE — CONSIDER ALTERNATIVES',
    color: [164, 123, 50],
    bg: [252, 247, 236],
  },
  'NOT RECOMMENDED': {
    headline: 'NO — NOT RECOMMENDED',
    color: [209, 75, 75],
    bg: [253, 240, 240],
  },
  'INSUFFICIENT DATA': {
    headline: 'INSUFFICIENT DATA',
    color: [115, 123, 135],
    bg: [244, 245, 247],
  },
};

export function downloadProductPdfReport(report: ProductAnalysisReport) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const contentWidth = pageWidth - margin * 2;
  const { product, review_summary, aspects, quality_analysis, value_analysis, decision } = report;
  const meta = VERDICT_META[decision.recommendation];

  // 1. Top Brand Header Banner
  doc.setFillColor(69, 93, 122); // #455D7A
  doc.rect(0, 0, pageWidth, 84, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(214, 224, 235);
  doc.text('SENTISCOPE PRODUCT WORTH REPORT', margin, 28);

  doc.setFontSize(15);
  doc.setTextColor(255, 255, 255);
  const titleLines = doc.splitTextToSize(product.name || 'Product Analysis', contentWidth - 110);
  doc.text(titleLines.slice(0, 2), margin, 48);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(225, 232, 240);
  const priceLabel =
    product.price !== null
      ? `${product.currency} ${product.price.toLocaleString()}`
      : 'Price N/A';
  doc.text(
    `${product.category || 'General'}  |  ${priceLabel}  |  ${new Date(report.created_at).toLocaleDateString()}`,
    margin,
    72
  );

  let y = 104;

  // 2. Verdict Highlight Card
  const verdictBoxHeight = 82;
  doc.setFillColor(...meta.bg);
  doc.setDrawColor(...meta.color);
  doc.roundedRect(margin, y, contentWidth, verdictBoxHeight, 6, 6, 'FD');

  // Left accent bar
  doc.setFillColor(...meta.color);
  doc.rect(margin, y, 6, verdictBoxHeight, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...meta.color);
  doc.text(meta.headline, margin + 18, y + 26);

  // Score pill on right
  if (decision.overall_score !== null) {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...meta.color);
    doc.roundedRect(pageWidth - margin - 86, y + 14, 72, 40, 5, 5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(32, 36, 43);
    doc.text(`${decision.overall_score}`, pageWidth - margin - 68, y + 39);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(115, 123, 135);
    doc.text('/100', pageWidth - margin - 43, y + 39);
  }

  // Short reason
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(55, 62, 74);
  const summaryText =
    decision.reasons[0] ||
    `Analysed ${review_summary.total_reviews} customer reviews (${review_summary.percentages.Positive}% positive).`;
  const wrappedSummary = doc.splitTextToSize(summaryText, contentWidth - 115);
  doc.text(wrappedSummary.slice(0, 2), margin + 18, y + 48);

  y += verdictBoxHeight + 18;

  // 3. Key Metrics Strip (3 clean boxes)
  const boxGap = 12;
  const boxW = (contentWidth - boxGap * 2) / 3;
  const metrics = [
    {
      label: product.aggregate_rating ? 'TOTAL RATINGS' : 'REVIEWS ANALYSED',
      value: product.aggregate_rating
        ? `${product.aggregate_rating.review_count.toLocaleString()}`
        : `${review_summary.total_reviews}`,
      sub: product.aggregate_rating
        ? `${product.aggregate_rating.rating_value}/5 stars (${review_summary.total_reviews} analysed)`
        : `${review_summary.percentages.Positive}% positive`,
    },
    {
      label: 'REVIEW QUALITY',
      value: `${quality_analysis.quality_score}/100`,
      sub: `${quality_analysis.suspiciousness_level} risk`,
    },
    {
      label: 'VALUE FOR MONEY',
      value:
        value_analysis.available && value_analysis.value_score !== null
          ? `${value_analysis.value_score}/100`
          : 'N/A',
      sub: value_analysis.status || 'Price unavailable',
    },
  ];

  metrics.forEach((m, idx) => {
    const bx = margin + idx * (boxW + boxGap);
    doc.setFillColor(247, 248, 250);
    doc.setDrawColor(228, 231, 236);
    doc.roundedRect(bx, y, boxW, 56, 4, 4, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(115, 123, 135);
    doc.text(m.label, bx + 12, y + 16);

    doc.setFontSize(14);
    doc.setTextColor(32, 36, 43);
    doc.text(m.value, bx + 12, y + 35);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(115, 123, 135);
    doc.text(m.sub.slice(0, 26), bx + 12, y + 48);
  });

  y += 74;

  // 4. Visual Sentiment Stacked Bar
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(32, 36, 43);
  doc.text('Customer Sentiment Breakdown', margin, y);
  y += 10;

  const posPct = Math.max(0, Math.min(100, review_summary.percentages.Positive));
  const neuPct = Math.max(0, Math.min(100, review_summary.percentages.Neutral));
  const negPct = Math.max(0, 100 - posPct - neuPct);

  const barH = 14;
  const posW = (contentWidth * posPct) / 100;
  const neuW = (contentWidth * neuPct) / 100;
  const negW = Math.max(0, contentWidth - posW - neuW);

  if (posW > 0) {
    doc.setFillColor(35, 134, 91);
    doc.rect(margin, y, posW, barH, 'F');
  }
  if (neuW > 0) {
    doc.setFillColor(164, 123, 50);
    doc.rect(margin + posW, y, neuW, barH, 'F');
  }
  if (negW > 0) {
    doc.setFillColor(209, 75, 75);
    doc.rect(margin + posW + neuW, y, negW, barH, 'F');
  }

  y += barH + 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(35, 134, 91);
  doc.text(`Positive: ${posPct}% (${review_summary.distribution.Positive})`, margin, y);
  doc.setTextColor(164, 123, 50);
  doc.text(`Neutral: ${neuPct}% (${review_summary.distribution.Neutral})`, margin + 150, y);
  doc.setTextColor(209, 75, 75);
  doc.text(`Negative: ${negPct}% (${review_summary.distribution.Negative})`, margin + 290, y);

  y += 22;

  // 5. Two-Column Pros & Cons
  const colW = (contentWidth - 14) / 2;
  const pros = decision.positive_factors.slice(0, 4);
  const cons = decision.negative_factors.slice(0, 4);

  const drawListCard = (
    x: number,
    title: string,
    items: string[],
    emptyMsg: string,
    accent: [number, number, number]
  ) => {
    const startY = y;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...accent);
    doc.text(title, x + 12, startY + 18);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(55, 62, 74);

    let itemY = startY + 34;
    if (items.length === 0) {
      doc.text(emptyMsg, x + 12, itemY);
      itemY += 14;
    } else {
      items.forEach((item) => {
        const lines = doc.splitTextToSize(`• ${item}`, colW - 24);
        doc.text(lines.slice(0, 3), x + 12, itemY);
        itemY += Math.min(3, lines.length) * 11 + 5;
      });
    }
    return itemY - startY + 8;
  };

  // Measure height first by drawing on a clean pass
  const cardTop = y;
  const prosHeight = drawListCard(
    margin,
    'WHY BUY (PROS)',
    pros,
    'No strong positive factors found.',
    [35, 134, 91]
  );
  const consHeight = drawListCard(
    margin + colW + 14,
    'WATCH OUT FOR (CONS)',
    cons,
    'No major complaints detected.',
    [209, 75, 75]
  );
  const cardH = Math.max(prosHeight, consHeight, 70);

  doc.setDrawColor(228, 231, 236);
  doc.roundedRect(margin, cardTop, colW, cardH, 4, 4, 'S');
  doc.roundedRect(margin + colW + 14, cardTop, colW, cardH, 4, 4, 'S');

  y = cardTop + cardH + 20;

  // 6. Aspect Performance Bars (Top 6)
  if (aspects.length > 0 && y + 110 < pageHeight - 50) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(32, 36, 43);
    doc.text('Top Product Aspects', margin, y);
    y += 14;

    const topAspects = aspects.slice(0, 6);
    topAspects.forEach((asp) => {
      if (y > pageHeight - 55) return;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(32, 36, 43);
      doc.text(`${asp.aspect}`, margin, y + 9);

      // Bar background
      const barX = margin + 115;
      const trackW = contentWidth - 215;
      doc.setFillColor(238, 240, 244);
      doc.roundedRect(barX, y + 2, trackW, 8, 2, 2, 'F');

      // Positive fill
      const fillW = Math.max(2, (trackW * asp.positive_pct) / 100);
      const barColor: [number, number, number] =
        asp.sentiment === 'Positive'
          ? [35, 134, 91]
          : asp.sentiment === 'Negative'
            ? [209, 75, 75]
            : [164, 123, 50];
      doc.setFillColor(...barColor);
      doc.roundedRect(barX, y + 2, fillW, 8, 2, 2, 'F');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(115, 123, 135);
      doc.text(`${asp.positive_pct}% pos (${asp.mentions})`, barX + trackW + 10, y + 9);

      y += 18;
    });
  }

  // Footer
  doc.setDrawColor(228, 231, 236);
  doc.line(margin, pageHeight - 36, pageWidth - margin, pageHeight - 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(115, 123, 135);
  const footerUrl = product.url ? `Source: ${product.url.slice(0, 75)}` : 'SentiScope Review Intelligence';
  doc.text(footerUrl, margin, pageHeight - 20);
  doc.text(`ID: ${report.id}`, pageWidth - margin - 120, pageHeight - 20);

  const safeSlug = (product.asin || product.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  doc.save(`sentiscope-report-${safeSlug || 'product'}.pdf`);
}
