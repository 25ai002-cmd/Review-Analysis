import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRightLeft,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FileSpreadsheet,
  Link2,
  PackageSearch,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { apiClient } from '../api/client';
import { ProductReportView } from '../components/product/ProductReportView';
import type {
  DecisionWeights,
  ProductAnalysisReport,
  ProductComparisonResponse,
  ProductInfo,
  ProductLookupResponse,
  ReviewInputItem,
} from '../types/sentiment';
import { downloadProductPdfReport } from '../utils/pdfReport';

type SubTab = 'analyse' | 'saved' | 'compare';

const CATEGORIES = [
  'General',
  'Smartphones & Cameras',
  'Laptops & Computing',
  'Audio & Wearables',
  'Home & Appliances',
  'Apparel & Footwear',
];

const SAMPLE_DEMO_REVIEWS = [
  'Battery life easily lasts two full days and fast charging tops it up in under an hour. Build quality feels very solid.',
  'Camera photos look sharp in daylight, though low light performance is average. Display brightness is great outdoors.',
  'Customer support resolved my warranty question quickly. Good value for the price compared to other models.',
  'The hinge feels slightly loose after two weeks and the charger gets warm during heavy use.',
  'Sound quality is clear and comfortable for long calls, no disconnects so far.',
].join('\n');

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function ProductIntelligencePage() {
  const [subTab, setSubTab] = useState<SubTab>('analyse');

  // Primary URL input
  const [urlInput, setUrlInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupInfo, setLookupInfo] = useState<ProductLookupResponse | null>(null);

  // Progressive disclosure toggles to keep UI simple
  const [showManualForm, setShowManualForm] = useState(false);
  const [showExtraDetails, setShowExtraDetails] = useState(false);
  const [showWeights, setShowWeights] = useState(false);

  const [product, setProduct] = useState<ProductInfo>({
    name: '',
    brand: '',
    image_url: '',
    price: null,
    currency: 'USD',
    description: '',
    specifications: [],
    category: 'General',
    url: '',
    asin: '',
    marketplace: '',
    source: 'Manual Input',
  });
  const [specsText, setSpecsText] = useState('');
  const [priceText, setPriceText] = useState('');

  // Reviews input
  const [reviewsText, setReviewsText] = useState('');
  const [parsedCsvReviews, setParsedCsvReviews] = useState<ReviewInputItem[] | null>(null);
  const [csvFileName, setCsvFileName] = useState<string | null>(null);

  // Decision engine weights
  const [weights, setWeights] = useState<DecisionWeights>({
    sentiment: 0.3,
    aspect_quality: 0.25,
    evidence_quality: 0.2,
    value_for_money: 0.15,
    specifications: 0.1,
  });

  const [analysing, setAnalysing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<ProductAnalysisReport | null>(null);

  // Saved products & comparison
  const [savedProducts, setSavedProducts] = useState<ProductAnalysisReport[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [compareIdA, setCompareIdA] = useState('');
  const [compareIdB, setCompareIdB] = useState('');
  const [comparison, setComparison] = useState<ProductComparisonResponse | null>(null);
  const [comparing, setComparing] = useState(false);

  const loadSavedProducts = useCallback(async () => {
    setLoadingSaved(true);
    try {
      const res = await apiClient.getProducts();
      setSavedProducts(res.items);
      if (res.items.length >= 2 && !compareIdA && !compareIdB) {
        setCompareIdA(res.items[0].id);
        setCompareIdB(res.items[1].id);
      }
    } catch {
      // Ignore initial load error
    } finally {
      setLoadingSaved(false);
    }
  }, [compareIdA, compareIdB]);

  useEffect(() => {
    loadSavedProducts();
  }, [loadSavedProducts]);

  const applyLookupMetadata = (res: ProductLookupResponse, rawUrl: string) => {
    setLookupInfo(res);
    setProduct((prev) => ({
      ...prev,
      url: res.canonical_url || rawUrl,
      asin: res.asin || '',
      marketplace: res.marketplace || '',
      currency: res.currency || prev.currency,
      source: res.source || 'Live Web Extraction',
      retrieved_at: res.retrieved_at,
      ...(res.product
        ? {
            name: res.product.name || prev.name,
            brand: res.product.brand || prev.brand,
            image_url: res.product.image_url || prev.image_url,
            price: res.product.price ?? prev.price,
            description: res.product.description || prev.description,
            category: res.product.category || prev.category,
          }
        : {}),
    }));
    if (res.product?.price) {
      setPriceText(String(res.product.price));
    }
    if (res.product?.specifications && res.product.specifications.length > 0) {
      setSpecsText(res.product.specifications.join('\n'));
    }
    if (Array.isArray(res.reviews) && res.reviews.length > 0) {
      setParsedCsvReviews(res.reviews);
      setCsvFileName(`Fetched from URL (${res.reviews.length} reviews)`);
      setReviewsText(res.reviews.map((r) => r.text).join('\n'));
    }
  };

  const handleUrlAnalyse = async () => {
    if (!urlInput.trim()) {
      setError('Please paste a product URL to check if it is worth buying.');
      return;
    }
    setAnalysing(true);
    setLookupLoading(true);
    setError(null);
    try {
      const res = await apiClient.analyseProductUrl(urlInput.trim(), weights);
      applyLookupMetadata(res.lookup, urlInput.trim());
      if (res.status === 'analysed' && res.report) {
        setActiveReport(res.report);
        setShowManualForm(false);
        await loadSavedProducts();
      } else {
        setShowManualForm(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyse product URL.');
    } finally {
      setAnalysing(false);
      setLookupLoading(false);
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    try {
      const content = await file.text();
      const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        setError('CSV file must include a header row and at least one review row.');
        return;
      }

      const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
      const textIdx = headers.findIndex((h) =>
        ['review', 'text', 'review_text', 'comment', 'body', 'content'].includes(h)
      );
      if (textIdx === -1) {
        setError('CSV must contain a "review", "text", or "review_text" column.');
        return;
      }
      const ratingIdx = headers.findIndex((h) => ['rating', 'stars', 'score'].includes(h));
      const dateIdx = headers.findIndex((h) => ['date', 'created_at', 'timestamp'].includes(h));

      const items: ReviewInputItem[] = [];
      for (let i = 1; i < lines.length; i += 1) {
        const cols = parseCsvLine(lines[i]);
        const txt = cols[textIdx]?.trim();
        if (!txt) continue;
        const ratingVal =
          ratingIdx !== -1 && cols[ratingIdx] ? Number.parseFloat(cols[ratingIdx]) : null;
        const dateVal = dateIdx !== -1 && cols[dateIdx] ? cols[dateIdx].trim() : null;
        items.push({
          text: txt,
          rating: ratingVal && Number.isFinite(ratingVal) ? ratingVal : null,
          date: dateVal || null,
        });
      }

      if (items.length === 0) {
        setError('No valid review rows found in the uploaded CSV.');
        return;
      }

      setParsedCsvReviews(items);
      setCsvFileName(`${file.name} (${items.length} reviews)`);
      setReviewsText(items.map((it) => it.text).join('\n'));
    } catch {
      setError('Failed to parse CSV file.');
    }
  };

  const handleRunAnalysis = async () => {
    if (!product.name.trim()) {
      setError('Please enter the product name.');
      return;
    }

    const reviewItems: ReviewInputItem[] =
      parsedCsvReviews && parsedCsvReviews.length > 0
        ? parsedCsvReviews
        : reviewsText
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean)
            .map((text) => ({ text }));

    if (reviewItems.length === 0) {
      setError('Please paste customer reviews (one per line) or upload a CSV file.');
      return;
    }

    const parsedPrice = priceText.trim() ? Number.parseFloat(priceText.trim()) : null;
    const specsList = specsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    setAnalysing(true);
    setError(null);
    try {
      const report = await apiClient.analyseProduct({
        product: {
          ...product,
          price: parsedPrice && Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : null,
          specifications: specsList,
        },
        reviews: reviewItems,
        weights,
      });
      setActiveReport(report);
      setShowManualForm(false);
      await loadSavedProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Product analysis failed.');
    } finally {
      setAnalysing(false);
    }
  };

  const handleCompare = async () => {
    if (!compareIdA || !compareIdB) {
      setError('Please select two analysed products to compare.');
      return;
    }
    setComparing(true);
    setError(null);
    try {
      const res = await apiClient.compareProducts(compareIdA, compareIdB);
      setComparison(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Comparison failed.');
    } finally {
      setComparing(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await apiClient.deleteProduct(id);
      if (activeReport?.id === id) setActiveReport(null);
      await loadSavedProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete product analysis.');
    }
  };

  const reviewCount = reviewsText.trim()
    ? reviewsText.split(/\r?\n/).filter((l) => l.trim()).length
    : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Compact, mobile-friendly sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'analyse' as SubTab, label: 'Check Product' },
          { id: 'saved' as SubTab, label: `Saved (${savedProducts.length})` },
          { id: 'compare' as SubTab, label: 'Compare' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setSubTab(t.id);
              setError(null);
            }}
            className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors sm:py-1.5 ${
              subTab === t.id
                ? 'bg-[#455D7A] text-white'
                : 'border border-[#E4E7EC] bg-white text-[#20242B] hover:bg-[#F7F8FA]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-md border border-[#D14B4B]/30 bg-[#D14B4B]/5 px-3.5 py-3 text-xs text-[#D14B4B]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {subTab === 'analyse' && (
        <div className="space-y-5">
          {/* Primary Simple URL Card */}
          <section className="rounded-md border border-[#E4E7EC] bg-white p-4 sm:p-6">
            <h2 className="text-base font-semibold text-[#20242B]">
              Is This Product Worth Buying?
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#737B87]">
              Paste any product link below. We automatically fetch past customer reviews and feedback to tell you if it is worth buying.
            </p>

            <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737B87]" />
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleUrlAnalyse();
                    }
                  }}
                  placeholder="Paste product URL (Amazon, Flipkart, store link...)"
                  className="w-full rounded-md border border-[#D0D5DD] bg-white py-2.5 pl-9 pr-3 text-sm text-[#20242B] focus:border-[#455D7A] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleUrlAnalyse}
                disabled={analysing || lookupLoading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#455D7A] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#384C65] disabled:opacity-60 sm:w-auto"
              >
                <PackageSearch className="h-4 w-4" />
                {analysing ? 'Checking Reviews...' : 'Check Worth to Buy'}
              </button>
            </div>

            {lookupInfo && (
              <div
                className={`mt-3 rounded border px-3.5 py-2.5 text-xs ${
                  lookupInfo.reviews && lookupInfo.reviews.length > 0
                    ? 'border-[#23865B]/30 bg-[#23865B]/5 text-[#23865B]'
                    : 'border-[#A47B32]/30 bg-[#A47B32]/5 text-[#20242B]'
                }`}
              >
                <div className="font-medium">
                  {lookupInfo.marketplace || 'Web'} • {lookupInfo.source}
                  {typeof lookupInfo.reviews?.length === 'number' && lookupInfo.reviews.length > 0
                    ? ` • ${lookupInfo.reviews.length} reviews analysed`
                    : ''}
                </div>
                {lookupInfo.reason && <div className="mt-1 text-[#737B87]">{lookupInfo.reason}</div>}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E7EC] pt-3">
              <button
                type="button"
                onClick={() => setShowManualForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#455D7A] hover:underline"
              >
                {showManualForm ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" />
                    Hide manual input
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" />
                    Or enter product &amp; reviews manually / upload CSV
                  </>
                )}
              </button>

              {activeReport && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveReport(null);
                    setUrlInput('');
                    setLookupInfo(null);
                  }}
                  className="text-xs text-[#737B87] hover:text-[#20242B]"
                >
                  Clear result
                </button>
              )}
            </div>
          </section>

          {/* Collapsible Manual Input Form */}
          {showManualForm && (
            <section className="rounded-md border border-[#E4E7EC] bg-white p-4 sm:p-6">
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="space-y-3 text-xs lg:col-span-5">
                  <h3 className="text-sm font-semibold text-[#20242B]">Product Details</h3>
                  <div>
                    <label className="block font-medium text-[#20242B]">Product Name *</label>
                    <input
                      type="text"
                      value={product.name}
                      onChange={(e) => setProduct({ ...product, name: e.target.value })}
                      placeholder="e.g. Sony WH-1000XM5"
                      className="mt-1 w-full rounded border border-[#D0D5DD] px-3 py-2 text-sm text-[#20242B] focus:border-[#455D7A] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-medium text-[#20242B]">Price (optional)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={priceText}
                        onChange={(e) => setPriceText(e.target.value)}
                        placeholder="e.g. 299"
                        className="mt-1 w-full rounded border border-[#D0D5DD] px-3 py-2 text-sm text-[#20242B] focus:border-[#455D7A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-[#20242B]">Category</label>
                      <select
                        value={product.category}
                        onChange={(e) => setProduct({ ...product, category: e.target.value })}
                        className="mt-1 w-full rounded border border-[#D0D5DD] bg-white px-2.5 py-2 text-sm text-[#20242B] focus:border-[#455D7A] focus:outline-none"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowExtraDetails((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#455D7A] hover:underline"
                  >
                    {showExtraDetails ? 'Hide extra details' : '+ Add brand, currency & specs'}
                  </button>

                  {showExtraDetails && (
                    <div className="space-y-3 rounded border border-[#E4E7EC] bg-[#F7F8FA] p-3">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block font-medium text-[#20242B]">Brand</label>
                          <input
                            type="text"
                            value={product.brand}
                            onChange={(e) => setProduct({ ...product, brand: e.target.value })}
                            placeholder="e.g. Sony"
                            className="mt-1 w-full rounded border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-sm text-[#20242B]"
                          />
                        </div>
                        <div>
                          <label className="block font-medium text-[#20242B]">Currency</label>
                          <select
                            value={product.currency}
                            onChange={(e) => setProduct({ ...product, currency: e.target.value })}
                            className="mt-1 w-full rounded border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-sm text-[#20242B]"
                          >
                            {['USD', 'INR', 'GBP', 'EUR', 'CAD', 'AUD', 'JPY'].map((cur) => (
                              <option key={cur} value={cur}>
                                {cur}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block font-medium text-[#20242B]">
                          Key Specifications (one per line)
                        </label>
                        <textarea
                          rows={2}
                          value={specsText}
                          onChange={(e) => setSpecsText(e.target.value)}
                          placeholder="30-hour battery life&#10;Bluetooth 5.2"
                          className="mt-1 w-full rounded border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-sm text-[#20242B]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-3 lg:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#20242B]">
                      Customer Reviews ({reviewCount})
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#D0D5DD] bg-[#F7F8FA] px-2.5 py-1.5 text-xs font-medium text-[#20242B] hover:bg-[#EDF0F4]">
                        <FileSpreadsheet className="h-3.5 w-3.5 text-[#455D7A]" />
                        CSV
                        <input
                          type="file"
                          accept=".csv,text/csv"
                          onChange={handleCsvUpload}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setParsedCsvReviews(null);
                          setCsvFileName(null);
                          setReviewsText(SAMPLE_DEMO_REVIEWS);
                        }}
                        className="rounded border border-[#E4E7EC] bg-[#F7F8FA] px-2.5 py-1.5 text-xs font-medium text-[#20242B] hover:bg-[#EDF0F4]"
                      >
                        Demo Reviews
                      </button>
                    </div>
                  </div>

                  {csvFileName && (
                    <div className="flex items-center justify-between rounded border border-[#455D7A]/30 bg-[#455D7A]/5 px-3 py-1.5 text-xs text-[#20242B]">
                      <span className="truncate">{csvFileName}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setParsedCsvReviews(null);
                          setCsvFileName(null);
                        }}
                        className="ml-2 shrink-0 text-[#737B87] hover:text-[#20242B]"
                      >
                        Clear
                      </button>
                    </div>
                  )}

                  <textarea
                    rows={5}
                    value={reviewsText}
                    onChange={(e) => {
                      setReviewsText(e.target.value);
                      setParsedCsvReviews(null);
                      setCsvFileName(null);
                    }}
                    placeholder="Paste customer reviews here (one review per line)..."
                    className="w-full rounded-md border border-[#D0D5DD] p-3 text-sm leading-relaxed text-[#20242B] focus:border-[#455D7A] focus:outline-none"
                  />

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={() => setShowWeights((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-xs text-[#737B87] hover:text-[#20242B]"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      {showWeights ? 'Hide scoring weights' : 'Advanced scoring weights'}
                    </button>

                    <button
                      type="button"
                      onClick={handleRunAnalysis}
                      disabled={analysing}
                      className="w-full rounded-md bg-[#455D7A] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#384C65] disabled:opacity-60 sm:w-auto"
                    >
                      {analysing ? 'Analysing...' : 'Analyse & Get Verdict'}
                    </button>
                  </div>

                  {showWeights && (
                    <div className="grid grid-cols-2 gap-2.5 rounded border border-[#E4E7EC] bg-[#F7F8FA] p-3 text-xs sm:grid-cols-5">
                      {(
                        [
                          ['sentiment', 'Sentiment'],
                          ['aspect_quality', 'Aspects'],
                          ['evidence_quality', 'Quality'],
                          ['value_for_money', 'Value'],
                          ['specifications', 'Specs'],
                        ] as const
                      ).map(([key, label]) => (
                        <div key={key}>
                          <label className="block text-[#737B87]">{label}</label>
                          <input
                            type="number"
                            min="0"
                            max="1"
                            step="0.05"
                            value={weights[key]}
                            onChange={(e) =>
                              setWeights({
                                ...weights,
                                [key]: Number.parseFloat(e.target.value) || 0,
                              })
                            }
                            className="mt-1 w-full rounded border border-[#D0D5DD] bg-white px-2 py-1 tabular-nums text-[#20242B]"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Report Result */}
          {activeReport && <ProductReportView report={activeReport} />}
        </div>
      )}

      {subTab === 'compare' && (
        <div className="space-y-5">
          <section className="rounded-md border border-[#E4E7EC] bg-white p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-[#20242B]">Compare Two Products</h2>
            <p className="mt-0.5 text-xs text-[#737B87]">
              Select two analysed products to compare scores, sentiment, and value.
            </p>

            {savedProducts.length < 2 ? (
              <p className="mt-4 text-xs text-[#737B87]">
                Analyse at least two products first so they appear here for side-by-side comparison.
              </p>
            ) : (
              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-[#737B87]">Product A</label>
                  <select
                    value={compareIdA}
                    onChange={(e) => setCompareIdA(e.target.value)}
                    className="mt-1 w-full rounded border border-[#D0D5DD] bg-white px-3 py-2 text-sm text-[#20242B]"
                  >
                    <option value="">Select product A...</option>
                    {savedProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.product.name} ({p.review_summary.total_reviews} reviews)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex-1">
                  <label className="block text-xs font-medium text-[#737B87]">Product B</label>
                  <select
                    value={compareIdB}
                    onChange={(e) => setCompareIdB(e.target.value)}
                    className="mt-1 w-full rounded border border-[#D0D5DD] bg-white px-3 py-2 text-sm text-[#20242B]"
                  >
                    <option value="">Select product B...</option>
                    {savedProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.product.name} ({p.review_summary.total_reviews} reviews)
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleCompare}
                  disabled={comparing}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#455D7A] px-4 py-2 text-sm font-medium text-white hover:bg-[#384C65] disabled:opacity-60 sm:w-auto"
                >
                  <ArrowRightLeft className="h-4 w-4" />
                  {comparing ? 'Comparing...' : 'Compare'}
                </button>
              </div>
            )}
          </section>

          {comparison && (
            <div className="space-y-5">
              <section className="rounded-md border border-[#E4E7EC] bg-white p-4 sm:p-5">
                <h3 className="text-sm font-semibold text-[#20242B]">Comparison Verdict</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#20242B]">{comparison.verdict}</p>
              </section>

              <section className="overflow-hidden rounded-md border border-[#E4E7EC] bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E4E7EC] bg-[#F7F8FA] font-semibold text-[#737B87]">
                        <th className="px-4 py-3 sm:px-5">Metric</th>
                        <th className="px-4 py-3 text-[#20242B] sm:px-5">{comparison.product_a.name}</th>
                        <th className="px-4 py-3 text-[#20242B] sm:px-5">{comparison.product_b.name}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E7EC]">
                      <tr>
                        <td className="px-4 py-3 font-medium text-[#737B87] sm:px-5">Recommendation</td>
                        <td className="px-4 py-3 font-semibold sm:px-5">{comparison.product_a.recommendation}</td>
                        <td className="px-4 py-3 font-semibold sm:px-5">{comparison.product_b.recommendation}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 font-medium text-[#737B87] sm:px-5">Overall Score</td>
                        <td className="px-4 py-3 tabular-nums sm:px-5">
                          {comparison.product_a.overall_score !== null
                            ? `${comparison.product_a.overall_score}/100`
                            : 'Insufficient Data'}
                        </td>
                        <td className="px-4 py-3 tabular-nums sm:px-5">
                          {comparison.product_b.overall_score !== null
                            ? `${comparison.product_b.overall_score}/100`
                            : 'Insufficient Data'}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 font-medium text-[#737B87] sm:px-5">Price</td>
                        <td className="px-4 py-3 sm:px-5">
                          {comparison.product_a.price !== null
                            ? `${comparison.product_a.currency} ${comparison.product_a.price.toLocaleString()}`
                            : 'Unavailable'}
                        </td>
                        <td className="px-4 py-3 sm:px-5">
                          {comparison.product_b.price !== null
                            ? `${comparison.product_b.currency} ${comparison.product_b.price.toLocaleString()}`
                            : 'Unavailable'}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 font-medium text-[#737B87] sm:px-5">Positive / Negative %</td>
                        <td className="px-4 py-3 tabular-nums sm:px-5">
                          {comparison.product_a.positive_pct}% / {comparison.product_a.negative_pct}%
                        </td>
                        <td className="px-4 py-3 tabular-nums sm:px-5">
                          {comparison.product_b.positive_pct}% / {comparison.product_b.negative_pct}%
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 font-medium text-[#737B87] sm:px-5">Value Score</td>
                        <td className="px-4 py-3 tabular-nums sm:px-5">
                          {comparison.product_a.value_score !== null
                            ? `${comparison.product_a.value_score}/100`
                            : 'N/A'}
                        </td>
                        <td className="px-4 py-3 tabular-nums sm:px-5">
                          {comparison.product_b.value_score !== null
                            ? `${comparison.product_b.value_score}/100`
                            : 'N/A'}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 font-medium text-[#737B87] sm:px-5">Positive Features</td>
                        <td className="px-4 py-3 sm:px-5">
                          {comparison.product_a.positive_features.join(', ') || 'None'}
                        </td>
                        <td className="px-4 py-3 sm:px-5">
                          {comparison.product_b.positive_features.join(', ') || 'None'}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 font-medium text-[#737B87] sm:px-5">Common Complaints</td>
                        <td className="px-4 py-3 sm:px-5">
                          {comparison.product_a.complaints.join(', ') || 'None'}
                        </td>
                        <td className="px-4 py-3 sm:px-5">
                          {comparison.product_b.complaints.join(', ') || 'None'}
                        </td>
                      </tr>
                      {comparison.aspect_comparison.map((row) => (
                        <tr key={row.aspect}>
                          <td className="px-4 py-3 font-medium text-[#737B87] sm:px-5">
                            Aspect: {row.aspect}
                          </td>
                          <td className="px-4 py-3 sm:px-5">
                            {row.product_a
                              ? `${row.product_a.sentiment} (${row.product_a.positive_pct}% pos, ${row.product_a.mentions} mentions)`
                              : 'Not mentioned'}
                          </td>
                          <td className="px-4 py-3 sm:px-5">
                            {row.product_b
                              ? `${row.product_b.sentiment} (${row.product_b.positive_pct}% pos, ${row.product_b.mentions} mentions)`
                              : 'Not mentioned'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </div>
      )}

      {subTab === 'saved' && (
        <section className="overflow-hidden rounded-md border border-[#E4E7EC] bg-white">
          <div className="border-b border-[#E4E7EC] px-4 py-4 sm:px-5">
            <h2 className="text-sm font-semibold text-[#20242B]">Saved Product Checks</h2>
            <p className="text-xs text-[#737B87]">Previously analysed products and verdicts</p>
          </div>

          {loadingSaved ? (
            <div className="p-5 text-xs text-[#737B87]">Loading saved product reports...</div>
          ) : savedProducts.length === 0 ? (
            <div className="p-5 text-xs text-[#737B87]">
              No product analyses stored yet. Paste a product URL on the Check Product tab.
            </div>
          ) : (
            <>
              {/* Mobile card list */}
              <div className="divide-y divide-[#E4E7EC] md:hidden">
                {savedProducts.map((item) => (
                  <div key={item.id} className="space-y-2 p-4 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-medium text-[#20242B]">{item.product.name}</div>
                      <span className="shrink-0 font-semibold tabular-nums text-[#20242B]">
                        {item.decision.overall_score !== null
                          ? `${item.decision.overall_score}/100`
                          : 'N/A'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[#737B87]">
                      <span className="font-medium text-[#20242B]">
                        {item.decision.recommendation}
                      </span>
                      <span>• {item.review_summary.total_reviews} reviews</span>
                      <span>• {new Date(item.created_at).toLocaleDateString()}</span>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveReport(item);
                          setSubTab('analyse');
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-[#D0D5DD] px-2.5 py-1.5 font-medium text-[#20242B] hover:bg-[#F7F8FA]"
                      >
                        <Eye className="h-3.5 w-3.5 text-[#455D7A]" />
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadProductPdfReport(item)}
                        className="inline-flex items-center justify-center gap-1 rounded border border-[#D0D5DD] px-2.5 py-1.5 font-medium text-[#20242B] hover:bg-[#F7F8FA]"
                        aria-label="Download PDF"
                      >
                        <Download className="h-3.5 w-3.5 text-[#455D7A]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(item.id)}
                        className="inline-flex items-center justify-center rounded border border-[#E4E7EC] p-1.5 text-[#737B87] hover:text-[#D14B4B]"
                        aria-label="Delete report"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E4E7EC] bg-[#F7F8FA] font-semibold uppercase tracking-wider text-[#737B87]">
                      <th className="px-5 py-3">Product</th>
                      <th className="px-5 py-3">Reviews</th>
                      <th className="px-5 py-3">Score</th>
                      <th className="px-5 py-3">Recommendation</th>
                      <th className="px-5 py-3">Analysed</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E7EC]">
                    {savedProducts.map((item) => (
                      <tr key={item.id}>
                        <td className="px-5 py-3 font-medium text-[#20242B]">
                          {item.product.name}
                        </td>
                        <td className="px-5 py-3 tabular-nums">
                          {item.review_summary.total_reviews}
                        </td>
                        <td className="px-5 py-3 tabular-nums">
                          {item.decision.overall_score !== null
                            ? `${item.decision.overall_score}/100`
                            : 'N/A'}
                        </td>
                        <td className="px-5 py-3 font-medium">
                          {item.decision.recommendation}
                        </td>
                        <td className="px-5 py-3 text-[#737B87]">
                          {new Date(item.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveReport(item);
                                setSubTab('analyse');
                              }}
                              className="inline-flex items-center gap-1 rounded border border-[#D0D5DD] px-2 py-1 text-[#20242B] hover:bg-[#F7F8FA]"
                            >
                              <Eye className="h-3 w-3 text-[#455D7A]" />
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadProductPdfReport(item)}
                              className="inline-flex items-center gap-1 rounded border border-[#D0D5DD] px-2 py-1 text-[#20242B] hover:bg-[#F7F8FA]"
                            >
                              <Download className="h-3 w-3 text-[#455D7A]" />
                              PDF
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(item.id)}
                              className="rounded border border-[#E4E7EC] p-1 text-[#737B87] hover:text-[#D14B4B]"
                              aria-label="Delete report"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
