import json
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import MultinomialNB
from sklearn.svm import LinearSVC

sys.path.insert(0, str(Path(__file__).resolve().parent))
from preprocessing import clean_and_tokenize, ensure_nltk_resources  # noqa: E402
from export_js_model import export_model_weights  # noqa: E402


ML_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DATA_DIR = ML_ROOT / "data"
DEFAULT_MODEL_DIR = ML_ROOT / "model"
DEFAULT_EVAL_DIR = ML_ROOT / "evaluation"

DATASET_NAME = "TweetEval Sentiment (SemEval-2017 Task 4A)"
DATASET_SOURCE_URL = "https://huggingface.co/datasets/cardiffnlp/tweet_eval"
PARQUET_SPLITS = {
    "train": "https://huggingface.co/datasets/cardiffnlp/tweet_eval/resolve/refs%2Fconvert%2Fparquet/sentiment/train/0000.parquet",
    "validation": "https://huggingface.co/datasets/cardiffnlp/tweet_eval/resolve/refs%2Fconvert%2Fparquet/sentiment/validation/0000.parquet",
    "test": "https://huggingface.co/datasets/cardiffnlp/tweet_eval/resolve/refs%2Fconvert%2Fparquet/sentiment/test/0000.parquet",
}
LABEL_MAP = {0: "Negative", 1: "Neutral", 2: "Positive"}
CLASSES = ["Negative", "Neutral", "Positive"]


def download_dataset(data_dir: Path) -> Path:
    data_dir.mkdir(parents=True, exist_ok=True)
    combined_path = data_dir / "tweet_eval_sentiment.parquet"
    if combined_path.exists():
        return combined_path

    frames: List[pd.DataFrame] = []
    for split_name, url in PARQUET_SPLITS.items():
        local_split = data_dir / f"tweet_eval_{split_name}.parquet"
        if not local_split.exists():
            try:
                print(f"Downloading {split_name} split from {url}...")
                urllib.request.urlretrieve(url, local_split)
            except Exception as exc:
                raise RuntimeError(
                    f"Failed to download dataset split '{split_name}' from {url}. "
                    f"Please check your internet connection or place the parquet files in {data_dir}. "
                    f"Original error: {exc}"
                ) from exc
        frames.append(pd.read_parquet(local_split))

    combined = pd.concat(frames, ignore_index=True)
    combined.to_parquet(combined_path, index=False)
    return combined_path


def evaluate_model(
    name: str,
    model: Any,
    X_train_vec: Any,
    y_train: List[str],
    X_test_vec: Any,
    y_test: List[str],
) -> Dict[str, Any]:
    start_time = time.perf_counter()
    model.fit(X_train_vec, y_train)
    train_seconds = round(time.perf_counter() - start_time, 3)

    y_pred = model.predict(X_test_vec)
    cm = confusion_matrix(y_test, y_pred, labels=CLASSES)
    report = classification_report(
        y_test, y_pred, labels=CLASSES, output_dict=True, zero_division=0
    )

    per_class_report = {}
    for label in CLASSES:
        cls_metrics = report[label]
        per_class_report[label] = {
            "precision": round(float(cls_metrics["precision"]), 4),
            "recall": round(float(cls_metrics["recall"]), 4),
            "f1_score": round(float(cls_metrics["f1-score"]), 4),
            "support": int(cls_metrics["support"]),
        }

    return {
        "name": name,
        "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "precision_macro": round(
            float(precision_score(y_test, y_pred, average="macro", zero_division=0)), 4
        ),
        "recall_macro": round(
            float(recall_score(y_test, y_pred, average="macro", zero_division=0)), 4
        ),
        "f1_macro": round(
            float(f1_score(y_test, y_pred, average="macro", zero_division=0)), 4
        ),
        "precision_weighted": round(
            float(precision_score(y_test, y_pred, average="weighted", zero_division=0)), 4
        ),
        "recall_weighted": round(
            float(recall_score(y_test, y_pred, average="weighted", zero_division=0)), 4
        ),
        "f1_weighted": round(
            float(f1_score(y_test, y_pred, average="weighted", zero_division=0)), 4
        ),
        "training_time_seconds": train_seconds,
        "confusion_matrix": {
            "labels": CLASSES,
            "matrix": cm.tolist(),
        },
        "classification_report": per_class_report,
    }


def train_and_evaluate(
    data_dir: Path = DEFAULT_DATA_DIR,
    model_dir: Path = DEFAULT_MODEL_DIR,
    eval_dir: Path = DEFAULT_EVAL_DIR,
) -> Dict[str, Any]:
    model_dir.mkdir(parents=True, exist_ok=True)
    eval_dir.mkdir(parents=True, exist_ok=True)

    ensure_nltk_resources()
    dataset_path = download_dataset(data_dir)
    df = pd.read_parquet(dataset_path)

    df["sentiment"] = df["label"].map(LABEL_MAP)
    df = df.dropna(subset=["text", "sentiment"]).copy()
    df["text"] = df["text"].astype(str)
    df = df.drop_duplicates(subset=["text"]).reset_index(drop=True)

    raw_total_records = int(len(df))
    print(f"Preprocessing {raw_total_records} records...")
    df["cleaned_text"] = df["text"].apply(lambda t: clean_and_tokenize(t).cleaned_text)
    df = df[df["cleaned_text"].str.len() > 0].reset_index(drop=True)

    usable_records = int(len(df))
    class_counts = df["sentiment"].value_counts().to_dict()
    class_distribution = {label: int(class_counts.get(label, 0)) for label in CLASSES}

    X_train, X_test, y_train, y_test = train_test_split(
        df["cleaned_text"].tolist(),
        df["sentiment"].tolist(),
        test_size=0.2,
        random_state=42,
        stratify=df["sentiment"].tolist(),
    )

    vectorizer = TfidfVectorizer(
        ngram_range=(1, 2),
        max_features=35000,
        min_df=3,
        max_df=0.9,
        sublinear_tf=True,
    )
    X_train_vec = vectorizer.fit_transform(X_train)
    X_test_vec = vectorizer.transform(X_test)

    candidate_models = {
        "Logistic Regression": LogisticRegression(
            max_iter=1000,
            C=1.5,
            class_weight="balanced",
            random_state=42,
        ),
        "Multinomial Naive Bayes": MultinomialNB(alpha=0.5),
        "Linear Support Vector Machine": CalibratedClassifierCV(
            estimator=LinearSVC(C=0.5, class_weight="balanced", random_state=42),
            cv=3,
            method="sigmoid",
        ),
    }

    results: List[Dict[str, Any]] = []
    trained_objects: Dict[str, Any] = {}

    for model_name, estimator in candidate_models.items():
        print(f"Training and evaluating {model_name}...")
        metrics = evaluate_model(
            model_name,
            estimator,
            X_train_vec,
            y_train,
            X_test_vec,
            y_test,
        )
        results.append(metrics)
        trained_objects[model_name] = estimator

    results.sort(key=lambda item: item["f1_macro"], reverse=True)
    best_model_name = results[0]["name"]
    best_model = trained_objects[best_model_name]

    joblib.dump(best_model, model_dir / "best_model.joblib")
    joblib.dump(vectorizer, model_dir / "tfidf_vectorizer.joblib")

    evaluation_payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "best_model": best_model_name,
        "selection_criterion": "Macro F1-score on stratified hold-out test set",
        "dataset": {
            "name": DATASET_NAME,
            "source_url": DATASET_SOURCE_URL,
            "raw_records_after_dedup": raw_total_records,
            "usable_records": usable_records,
            "train_size": int(len(X_train)),
            "test_size": int(len(X_test)),
            "split_ratio": "80% Train / 20% Test (Stratified, random_state=42)",
            "class_distribution": class_distribution,
        },
        "preprocessing": {
            "steps": [
                "Lowercase conversion",
                "URL, @mention, and HTML tag removal",
                "Non-alphabetic character stripping",
                "NLTK word_tokenize tokenisation",
                "Stop-word removal preserving negation terms (no, not, never, etc.)",
                "WordNet lemmatisation",
            ],
            "vectorization": {
                "method": "TF-IDF Vectorizer",
                "ngram_range": [1, 2],
                "max_features": 35000,
                "min_df": 3,
                "max_df": 0.9,
                "sublinear_tf": True,
                "vocabulary_size": int(len(vectorizer.vocabulary_)),
                "leakage_prevention": "Fitted exclusively on training split; test split transformed only.",
            },
        },
        "models": results,
    }

    with open(eval_dir / "model_evaluation.json", "w", encoding="utf-8") as f:
        json.dump(evaluation_payload, f, indent=2)

    export_model_weights(model_dir=model_dir, eval_dir=eval_dir)
    print(f"Training & JS export complete. Best model: {best_model_name} (Macro F1: {results[0]['f1_macro']})")
    return evaluation_payload


if __name__ == "__main__":
    train_and_evaluate()
