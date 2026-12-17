import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiClient } from '../api/client';
import type { ModelPerformanceResponse, SentimentLabel } from '../types/sentiment';

export function ModelPerformancePage() {
  const [data, setData] = useState<ModelPerformanceResponse | null>(null);
  const [selectedModelName, setSelectedModelName] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiClient
      .getModelPerformance()
      .then((res) => {
        if (active) {
          setData(res);
          setSelectedModelName(res.best_model);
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
        Loading model evaluation metrics...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-md border border-[#D14B4B]/30 bg-[#D14B4B]/5 p-5 text-sm text-[#D14B4B]">
        {error || 'Model evaluation data unavailable.'}
      </div>
    );
  }

  const activeModel =
    data.models.find((m) => m.name === selectedModelName) || data.models[0];

  const chartData = data.models.map((m) => ({
    name: m.name,
    Accuracy: Number((m.accuracy * 100).toFixed(2)),
    Precision: Number((m.precision_macro * 100).toFixed(2)),
    Recall: Number((m.recall_macro * 100).toFixed(2)),
    'F1-Score': Number((m.f1_macro * 100).toFixed(2)),
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-md border border-[#E4E7EC] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#20242B]">
            Training &amp; Evaluation Dataset
          </h2>
          <p className="mt-0.5 text-xs text-[#737B87]">
            Verified public benchmark used for supervised training and hold-out testing
          </p>

          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
            <div className="col-span-2">
              <dt className="text-[#737B87]">Dataset Name</dt>
              <dd className="mt-0.5 font-medium text-[#20242B]">{data.dataset.name}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[#737B87]">Source URL</dt>
              <dd className="mt-0.5 truncate">
                <a
                  href={data.dataset.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-[#455D7A] hover:underline"
                >
                  {data.dataset.source_url}
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-[#737B87]">Usable Records</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-[#20242B]">
                {data.dataset.usable_records.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-[#737B87]">Split Strategy</dt>
              <dd className="mt-0.5 font-medium text-[#20242B]">
                {data.dataset.split_ratio}
              </dd>
            </div>
            <div>
              <dt className="text-[#737B87]">Training Samples</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-[#20242B]">
                {data.dataset.train_size.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-[#737B87]">Test Samples</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-[#20242B]">
                {data.dataset.test_size.toLocaleString()}
              </dd>
            </div>
          </dl>

          <div className="mt-4 border-t border-[#E4E7EC] pt-3">
            <div className="mb-2 text-xs font-medium text-[#737B87]">
              Class Distribution
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              {(['Positive', 'Neutral', 'Negative'] as SentimentLabel[]).map((cls) => (
                <div key={cls} className="rounded border border-[#E4E7EC] bg-[#F7F8FA] py-2">
                  <div className="text-[#737B87]">{cls}</div>
                  <div className="mt-0.5 font-semibold tabular-nums text-[#20242B]">
                    {(data.dataset.class_distribution[cls] || 0).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-md border border-[#E4E7EC] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#20242B]">
            NLP Pipeline &amp; Leakage Prevention
          </h2>
          <p className="mt-0.5 text-xs text-[#737B87]">
            Preprocessing steps and TF-IDF feature extraction configuration
          </p>

          <div className="mt-4">
            <div className="text-xs font-medium text-[#737B87]">Preprocessing Stages</div>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#20242B]">
              {data.preprocessing.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          </div>

          <div className="mt-4 border-t border-[#E4E7EC] pt-3">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              <div>
                <dt className="text-[#737B87]">Vectorizer</dt>
                <dd className="font-medium text-[#20242B]">
                  {data.preprocessing.vectorization.method}
                </dd>
              </div>
              <div>
                <dt className="text-[#737B87]">N-gram Range</dt>
                <dd className="font-medium tabular-nums text-[#20242B]">
                  ({data.preprocessing.vectorization.ngram_range.join(', ')})
                </dd>
              </div>
              <div>
                <dt className="text-[#737B87]">Vocabulary Size</dt>
                <dd className="font-medium tabular-nums text-[#20242B]">
                  {data.preprocessing.vectorization.vocabulary_size.toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-[#737B87]">Sublinear TF</dt>
                <dd className="font-medium text-[#20242B]">
                  {data.preprocessing.vectorization.sublinear_tf ? 'Enabled' : 'Disabled'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[#737B87]">Data Leakage Guard</dt>
                <dd className="mt-0.5 font-medium text-[#23865B]">
                  {data.preprocessing.vectorization.leakage_prevention}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-md border border-[#E4E7EC] bg-white">
        <div className="border-b border-[#E4E7EC] px-5 py-4">
          <h2 className="text-sm font-semibold text-[#20242B]">
            Model Comparison (Hold-Out Test Set)
          </h2>
          <p className="text-xs text-[#737B87]">
            Selected production model: <span className="font-semibold text-[#20242B]">{data.best_model}</span> ({data.selection_criterion})
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E4E7EC] bg-[#F7F8FA] text-xs font-semibold uppercase tracking-wider text-[#737B87]">
                <th className="px-5 py-3">Model</th>
                <th className="px-5 py-3">Accuracy</th>
                <th className="px-5 py-3">Precision (Macro)</th>
                <th className="px-5 py-3">Recall (Macro)</th>
                <th className="px-5 py-3">F1-Score (Macro)</th>
                <th className="px-5 py-3">Train Time</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {data.models.map((m) => {
                const isBest = m.name === data.best_model;
                return (
                  <tr key={m.name} className={isBest ? 'bg-[#23865B]/[0.03]' : ''}>
                    <td className="px-5 py-3 font-medium text-[#20242B]">{m.name}</td>
                    <td className="px-5 py-3 tabular-nums">{(m.accuracy * 100).toFixed(2)}%</td>
                    <td className="px-5 py-3 tabular-nums">{(m.precision_macro * 100).toFixed(2)}%</td>
                    <td className="px-5 py-3 tabular-nums">{(m.recall_macro * 100).toFixed(2)}%</td>
                    <td className="px-5 py-3 font-semibold tabular-nums">{(m.f1_macro * 100).toFixed(2)}%</td>
                    <td className="px-5 py-3 tabular-nums text-[#737B87]">{m.training_time_seconds.toFixed(2)}s</td>
                    <td className="px-5 py-3">
                      {isBest ? (
                        <span className="inline-block whitespace-nowrap rounded border border-[#23865B]/30 bg-[#23865B]/10 px-2 py-0.5 text-xs font-medium text-[#23865B]">
                          Active Best
                        </span>
                      ) : (
                        <span className="text-xs text-[#737B87]">Evaluated</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-md border border-[#E4E7EC] bg-white p-5">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-[#20242B]">
            Metric Comparison Across Classifiers (%)
          </h2>
          <p className="text-xs text-[#737B87]">
            Accuracy and macro-averaged Precision, Recall, and F1-score
          </p>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#737B87' }} axisLine={{ stroke: '#E4E7EC' }} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#737B87' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E4E7EC',
                  borderRadius: '6px',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="Accuracy" fill="#455D7A" radius={[3, 3, 0, 0]} maxBarSize={32} />
              <Bar dataKey="Precision" fill="#23865B" radius={[3, 3, 0, 0]} maxBarSize={32} />
              <Bar dataKey="Recall" fill="#A47B32" radius={[3, 3, 0, 0]} maxBarSize={32} />
              <Bar dataKey="F1-Score" fill="#20242B" radius={[3, 3, 0, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="rounded-md border border-[#E4E7EC] bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] pb-4">
          <div>
            <h2 className="text-sm font-semibold text-[#20242B]">
              Confusion Matrix &amp; Classification Report
            </h2>
            <p className="text-xs text-[#737B87]">
              Inspect per-class performance and error distribution for each model
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {data.models.map((m) => (
              <button
                key={m.name}
                type="button"
                onClick={() => setSelectedModelName(m.name)}
                className={`rounded border px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeModel.name === m.name
                    ? 'border-[#455D7A] bg-[#455D7A] text-white'
                    : 'border-[#E4E7EC] bg-[#F7F8FA] text-[#20242B] hover:bg-[#EDF0F4]'
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#737B87]">
              Confusion Matrix (Rows = Actual, Columns = Predicted)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-center text-xs">
                <thead>
                  <tr>
                    <th className="border border-[#E4E7EC] bg-[#F7F8FA] px-3 py-2 text-left text-[#737B87]">
                      Actual \ Pred
                    </th>
                    {activeModel.confusion_matrix.labels.map((lbl) => (
                      <th
                        key={lbl}
                        className="border border-[#E4E7EC] bg-[#F7F8FA] px-3 py-2 font-semibold text-[#20242B]"
                      >
                        {lbl}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {activeModel.confusion_matrix.matrix.map((row, rowIdx) => (
                    <tr key={activeModel.confusion_matrix.labels[rowIdx]}>
                      <th className="border border-[#E4E7EC] bg-[#F7F8FA] px-3 py-2.5 text-left font-semibold text-[#20242B]">
                        {activeModel.confusion_matrix.labels[rowIdx]}
                      </th>
                      {row.map((val, colIdx) => {
                        const isDiag = rowIdx === colIdx;
                        return (
                          <td
                            key={colIdx}
                            className={`border border-[#E4E7EC] px-3 py-2.5 tabular-nums ${
                              isDiag
                                ? 'bg-[#23865B]/10 font-semibold text-[#23865B]'
                                : 'bg-white text-[#20242B]'
                            }`}
                          >
                            {val.toLocaleString()}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#737B87]">
              Per-Class Classification Report
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E4E7EC] bg-[#F7F8FA] text-[#737B87]">
                    <th className="px-3 py-2 font-semibold">Class</th>
                    <th className="px-3 py-2 font-semibold">Precision</th>
                    <th className="px-3 py-2 font-semibold">Recall</th>
                    <th className="px-3 py-2 font-semibold">F1-Score</th>
                    <th className="px-3 py-2 font-semibold">Support</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7EC]">
                  {(['Negative', 'Neutral', 'Positive'] as SentimentLabel[]).map((cls) => {
                    const row = activeModel.classification_report[cls];
                    return (
                      <tr key={cls}>
                        <td className="px-3 py-2.5 font-medium text-[#20242B]">{cls}</td>
                        <td className="px-3 py-2.5 tabular-nums">{(row.precision * 100).toFixed(2)}%</td>
                        <td className="px-3 py-2.5 tabular-nums">{(row.recall * 100).toFixed(2)}%</td>
                        <td className="px-3 py-2.5 font-semibold tabular-nums">{(row.f1_score * 100).toFixed(2)}%</td>
                        <td className="px-3 py-2.5 tabular-nums text-[#737B87]">{row.support.toLocaleString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
