export function AboutPage() {
  return (
    <div className="max-w-4xl space-y-6">
      <section className="rounded-md border border-[#E4E7EC] bg-white p-6">
        <h2 className="text-base font-semibold text-[#20242B]">
          About SentiScope
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#737B87]">
          SentiScope is an end-to-end Natural Language Processing and Machine Learning
          application deployed on Netlify. It classifies customer feedback into Positive,
          Negative, and Neutral sentiment classes using trained scikit-learn model
          parameters executed in Netlify Functions, and persists analysed reviews in
          Netlify Blobs.
        </p>
      </section>

      <section className="rounded-md border border-[#E4E7EC] bg-white p-6">
        <h2 className="text-sm font-semibold text-[#20242B]">System Architecture</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded border border-[#E4E7EC] bg-[#F7F8FA] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#455D7A]">
              Frontend Layer
            </h3>
            <ul className="mt-2 space-y-1 text-xs text-[#20242B]">
              <li>React 18 + TypeScript + Vite</li>
              <li>Tailwind CSS with neutral editorial palette</li>
              <li>Recharts for distributions, trends, and model metrics</li>
              <li>Typed REST client calling Netlify Functions</li>
            </ul>
          </div>

          <div className="rounded border border-[#E4E7EC] bg-[#F7F8FA] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#455D7A]">
              Serverless Backend &amp; Storage
            </h3>
            <ul className="mt-2 space-y-1 text-xs text-[#20242B]">
              <li>Netlify Functions (Node.js serverless endpoints)</li>
              <li>Netlify Blobs for persistent server-side review storage</li>
              <li>Input validation, CORS, and security headers</li>
              <li>Real-time analytics computed from stored records</li>
            </ul>
          </div>

          <div className="rounded border border-[#E4E7EC] bg-[#F7F8FA] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#455D7A]">
              NLP Preprocessing
            </h3>
            <ul className="mt-2 space-y-1 text-xs text-[#20242B]">
              <li>Lowercase normalization and URL/mention/HTML stripping</li>
              <li>NLTK-matched tokenisation and WordNet lemma lookup</li>
              <li>Stop-word removal preserving negation terms (not, no, never)</li>
              <li>TF-IDF Vectorizer (1–2 n-grams, L2-normalised, sublinear TF)</li>
            </ul>
          </div>

          <div className="rounded border border-[#E4E7EC] bg-[#F7F8FA] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#455D7A]">
              Machine Learning Models
            </h3>
            <ul className="mt-2 space-y-1 text-xs text-[#20242B]">
              <li>Trained in Python (scikit-learn) on TweetEval Sentiment</li>
              <li>Logistic Regression, Multinomial Naive Bayes, Linear SVM</li>
              <li>Stratified 80/20 split with zero test-set leakage</li>
              <li>Exported IDF + linear weights for exact JS inference</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="rounded-md border border-[#E4E7EC] bg-white p-6">
        <h2 className="text-sm font-semibold text-[#20242B]">Netlify Function Endpoints</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E4E7EC] text-[#737B87]">
                <th className="py-2 pr-4 font-semibold">Method</th>
                <th className="py-2 pr-4 font-semibold">Endpoint</th>
                <th className="py-2 font-semibold">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC] text-[#20242B]">
              <tr>
                <td className="py-2 pr-4 font-mono">POST</td>
                <td className="py-2 pr-4 font-mono">/.netlify/functions/analyse</td>
                <td className="py-2">Classify review text, return probabilities &amp; tokens, store in Netlify Blobs</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-mono">GET</td>
                <td className="py-2 pr-4 font-mono">/.netlify/functions/reviews</td>
                <td className="py-2">Search, filter, sort, and paginate stored review analyses</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-mono">DELETE</td>
                <td className="py-2 pr-4 font-mono">/.netlify/functions/reviews</td>
                <td className="py-2">Delete an individual review record from Netlify Blobs</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-mono">GET</td>
                <td className="py-2 pr-4 font-mono">/.netlify/functions/analytics</td>
                <td className="py-2">Compute distribution, daily trends, and term frequencies</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-mono">GET</td>
                <td className="py-2 pr-4 font-mono">/.netlify/functions/model-performance</td>
                <td className="py-2">Return evaluation metrics, confusion matrices, and dataset metadata</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-mono">GET</td>
                <td className="py-2 pr-4 font-mono">/.netlify/functions/health</td>
                <td className="py-2">Verify Netlify Blobs connectivity and loaded ML weights status</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
