# SentiScope — Customer Sentiment & Review Intelligence

SentiScope is a full-stack Natural Language Processing (NLP) and Machine Learning web application designed for **single-platform deployment on Netlify**. It classifies customer feedback into **Positive**, **Negative**, and **Neutral** sentiment classes using trained scikit-learn model parameters executed in **Netlify Functions**, and persists analysed reviews in **Netlify Blobs**.

---

## Architecture & Platform Design

```text
┌──────────────────────────────┐        HTTPS / JSON        ┌──────────────────────────────┐
│   React + Vite + TypeScript  │ ◄────────────────────────► │      Netlify Functions       │
│   Tailwind CSS + Recharts    │  (/.netlify/functions/*)   │  Node.js Serverless Runtime  │
└──────────────────────────────┘                            └──────────────┬───────────────┘
                                                                           │
                                          ┌────────────────────────────────┴────────────────────────────────┐
                                          ▼                                                                 ▼
                         ┌─────────────────────────────────┐                               ┌─────────────────────────────────┐
                         │    JS ML Inference Engine       │                               │         Netlify Blobs           │
                         │  Exported scikit-learn weights  │                               │   Server-side persistent store  │
                         │  TF-IDF (1–2) + LogReg softmax  │                               │   (sentiscope-reviews store)    │
                         └─────────────────────────────────┘                               └─────────────────────────────────┘
```

### Why Python FastAPI Is Not Used in Production on Netlify
Netlify Functions execute in AWS Lambda Node.js/Go/Rust runtimes and do **not** support persistent Python ASGI servers (FastAPI/Uvicorn). Rather than splitting the backend onto another host or replacing the classifier with keyword rules, SentiScope:
1. **Trains and evaluates** Logistic Regression, Multinomial Naive Bayes, and Linear SVM in Python (`ml/training/train.py`) on a real, stratified public dataset.
2. **Exports the exact trained parameters** (`ml/model/model_weights.json`: 31,061 vocabulary terms, IDF weights, class intercepts, linear coefficients, NLTK stop-words, and WordNet lemma mappings).
3. **Executes exact TF-IDF + Logistic Regression inference** in Node.js (`netlify/functions/lib/inference.js`), producing identical predictions, class probabilities, and token-level attributions to scikit-learn.

### Project Structure

```text
Review Analysis/
├── frontend/
│   ├── src/
│   │   ├── api/client.ts          # Typed REST client calling /.netlify/functions/*
│   │   ├── components/            # Reusable layout & UI components
│   │   ├── pages/                 # Overview, Analyse, Explorer, Analytics, Model Performance, About
│   │   └── types/sentiment.ts     # Shared TypeScript interfaces
│   └── package.json
├── netlify/
│   └── functions/
│       ├── lib/
│       │   ├── http.js            # CORS, security headers, JSON/error helpers
│       │   ├── inference.js       # Exact JS TF-IDF + Logistic Regression inference
│       │   └── storage.js         # Netlify Blobs persistence (sentiscope-reviews)
│       ├── analyse.js             # POST /.netlify/functions/analyse
│       ├── reviews.js             # GET & DELETE /.netlify/functions/reviews
│       ├── analytics.js           # GET /.netlify/functions/analytics
│       ├── model-performance.js   # GET /.netlify/functions/model-performance
│       └── health.js              # GET /.netlify/functions/health
├── ml/
│   ├── training/
│   │   ├── preprocessing.py       # NLTK cleaning, negation-preserving stop-words, lemmatisation
│   │   ├── train.py               # Stratified split, 3-model training & evaluation
│   │   ├── export_js_model.py     # Exports trained scikit-learn parameters to JSON
│   │   └── requirements.txt
│   ├── model/
│   │   ├── best_model.joblib
│   │   ├── tfidf_vectorizer.joblib
│   │   └── model_weights.json     # Bundled into Netlify Functions
│   └── evaluation/
│       └── model_evaluation.json  # Bundled into Netlify Functions
├── docs/screenshots/
├── netlify.toml
├── package.json
├── .env.example
└── .gitignore
```

---

## Dataset & Model Evaluation

- **Dataset:** TweetEval Sentiment (SemEval-2017 Task 4 Subtask A) — https://huggingface.co/datasets/cardiffnlp/tweet_eval
- **Records:** 59,870 deduplicated records (59,868 usable after text cleaning)
- **Class Distribution:** Negative: `11,375` | Neutral: `27,459` | Positive: `21,034`
- **Split:** Stratified 80% Train (`47,894`) / 20% Test (`11,974`), `random_state=42`. TF-IDF vectorizer fitted strictly on training data.

| Model | Accuracy | Precision (Macro) | Recall (Macro) | F1-Score (Macro) | Train Time |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Logistic Regression** *(Active Best)* | 65.50% | 64.14% | 66.20% | **64.90%** | 6.22s |
| **Linear Support Vector Machine** | 65.96% | 66.60% | 62.04% | 63.53% | 7.76s |
| **Multinomial Naive Bayes** | 61.92% | 63.01% | 56.79% | 58.27% | 0.10s |

---

## 1. Local Installation

**Prerequisites:** Node.js 18+ and npm (plus Python 3.11+ only if retraining the ML models).

```bash
# Install root dependencies (@netlify/blobs, netlify-cli)
npm install

# Install frontend dependencies
npm --prefix frontend install
```

---

## 2. Environment Variable Setup

Copy `.env.example` to `.env` if you need custom overrides (never commit `.env` to Git):

```bash
cp .env.example .env
```

Available variables:
- `ALLOWED_ORIGIN` *(optional, server-side)*: Restricts CORS `Access-Control-Allow-Origin` on Netlify Functions (defaults to `*` for same-origin Netlify hosting).
- `VITE_API_BASE_URL` *(optional, build-time)*: Overrides the frontend API base path (defaults to `/.netlify/functions`).

No database credentials or API secrets are exposed to the frontend; Netlify Blobs authentication is managed automatically by Netlify's serverless runtime.

---

## 3. ML Model Training (Optional — Pre-trained Artifacts Included)

Trained artifacts (`ml/model/model_weights.json` and `ml/evaluation/model_evaluation.json`) are already included. To retrain from scratch:

```bash
python -m venv .venv
# Activate venv, then:
pip install -r ml/training/requirements.txt
python ml/training/train.py
```

`train.py` downloads the TweetEval parquet splits into `ml/data/`, runs NLTK preprocessing, trains and evaluates all 3 models, saves the `.joblib` files and `model_evaluation.json`, and invokes `export_js_model.py` to regenerate `ml/model/model_weights.json`.

---

## 4. Netlify Functions Setup

All serverless endpoints live in `netlify/functions/` and are configured in `netlify.toml`:

- `node_bundler = "esbuild"`
- `included_files = ["ml/model/model_weights.json", "ml/evaluation/model_evaluation.json"]`
- Persistent storage uses `@netlify/blobs` (`getStore("sentiscope-reviews")`).

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/.netlify/functions/analyse` | Validate text, run TF-IDF + LogReg inference, persist to Netlify Blobs |
| `GET` | `/.netlify/functions/reviews` | Search, filter, sort (`created_at`, `confidence`), and paginate reviews |
| `DELETE` | `/.netlify/functions/reviews?id=<id>` | Delete a stored review from Netlify Blobs |
| `GET` | `/.netlify/functions/analytics` | Compute live distribution, daily trends, and frequent terms |
| `GET` | `/.netlify/functions/model-performance` | Return test-set evaluation metrics, confusion matrices, and reports |
| `GET` | `/.netlify/functions/health` | Check model weights and Netlify Blobs availability |

---

## 5. Netlify CLI Local Testing

Run the entire stack (Vite frontend + Netlify Functions + local Netlify Blobs sandbox) on `http://localhost:8888`:

```bash
npx netlify dev --offline
```

To test production build locally:

```bash
npm run build
```

---

## 6. GitHub Connection

1. Initialize and push the repository to GitHub (`.gitignore` excludes `node_modules/`, `.venv/`, `.env`, `.netlify/`, `frontend/dist/`, and `ml/data/`):
   ```bash
   git init
   git add .
   git commit -m "Initial SentiScope Netlify deployment"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```

---

## 7. Netlify Deployment

1. Log in to [Netlify](https://app.netlify.com/) and click **Add new site → Import an existing project**.
2. Connect your GitHub repository.
3. Netlify automatically detects `netlify.toml`:
   - **Build command:** `npm --prefix frontend run build`
   - **Publish directory:** `frontend/dist`
   - **Functions directory:** `netlify/functions`
4. Click **Deploy site**. Netlify Blobs is automatically provisioned for the site.

*(Alternatively, deploy directly from CLI with `npx netlify deploy --build --prod`.)*

---

## 8. Troubleshooting

- **Blank page or MIME type error in `netlify dev`:** Ensure `[dev]` in `netlify.toml` includes `framework = "#custom"` and `--host 127.0.0.1 --port 5173` so Netlify Dev proxies Vite module scripts cleanly.
- **`Could not locate model artifact` in Netlify Functions:** Verify `included_files` in `netlify.toml` lists both `ml/model/model_weights.json` and `ml/evaluation/model_evaluation.json`.
- **Netlify Blobs error in local dev:** Run via `npx netlify dev --offline` (not `vite` alone) so the Netlify Blobs local sandbox is active.

---

## 9. Production Testing

After deployment, verify your live site (`https://<your-site>.netlify.app`):

1. **Health Check:** Open `https://<your-site>.netlify.app/.netlify/functions/health` and confirm `{"status":"ok","model_loaded":true,"active_model":"Logistic Regression","database_connected":true}`.
2. **Analyse & Persistence:** Submit a review on **Analyse Text**, refresh **Overview** and **Analytics**, and confirm the stored review persists across page reloads.
3. **Explorer & Delete:** Inspect and delete a record in **Review Explorer** and confirm counts update immediately.
4. **Model Performance:** Confirm all 3 classifiers, confusion matrices, and classification reports render on **Model Performance**.

---

## Screenshots

![SentiScope UI](docs/screenshots/sentiscope-ui.png)
