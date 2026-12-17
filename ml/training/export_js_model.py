import json
import sys
from pathlib import Path
from typing import Any, Dict

import joblib
import numpy as np
from nltk.corpus import wordnet as wn
from nltk.stem import WordNetLemmatizer

sys.path.insert(0, str(Path(__file__).resolve().parent))
from preprocessing import ensure_nltk_resources, get_active_stopwords  # noqa: E402


ML_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_MODEL_DIR = ML_ROOT / "model"
DEFAULT_EVAL_DIR = ML_ROOT / "evaluation"


def _extract_coef_and_intercept(model: Any) -> tuple[np.ndarray, np.ndarray]:
    if hasattr(model, "coef_") and hasattr(model, "intercept_"):
        return np.asarray(model.coef_), np.asarray(model.intercept_)
    if hasattr(model, "calibrated_classifiers_") and model.calibrated_classifiers_:
        coefs = [clf.estimator.coef_ for clf in model.calibrated_classifiers_]
        intercepts = [clf.estimator.intercept_ for clf in model.calibrated_classifiers_]
        return np.mean(coefs, axis=0), np.mean(intercepts, axis=0)
    if hasattr(model, "feature_log_prob_") and hasattr(model, "class_log_prior_"):
        return np.asarray(model.feature_log_prob_), np.asarray(model.class_log_prior_)
    raise ValueError(f"Unsupported model type for weight export: {type(model).__name__}")


def _build_lemma_map(vocabulary: Dict[str, int]) -> Dict[str, str]:
    ensure_nltk_resources()
    lemmatizer = WordNetLemmatizer()
    lemma_map: Dict[str, str] = {}

    # Export WordNet noun lemmas for inflected forms whose lemma is in the model vocabulary
    vocab_unigrams = {term for term in vocabulary if " " not in term}
    for synset in wn.all_synsets("n"):
        for name in synset.lemma_names():
            word = name.lower()
            if "_" in word or not word.isalpha():
                continue
            plural_s = f"{word}s"
            plural_es = f"{word}es"
            for candidate in (plural_s, plural_es):
                lem = lemmatizer.lemmatize(candidate)
                if lem != candidate and lem in vocab_unigrams:
                    lemma_map[candidate] = lem
    return lemma_map


def export_model_weights(
    model_dir: Path = DEFAULT_MODEL_DIR,
    eval_dir: Path = DEFAULT_EVAL_DIR,
) -> Path:
    model_path = model_dir / "best_model.joblib"
    vec_path = model_dir / "tfidf_vectorizer.joblib"
    eval_path = eval_dir / "model_evaluation.json"

    if not model_path.exists() or not vec_path.exists():
        raise FileNotFoundError("Trained model artifacts not found in ml/model/. Run train.py first.")

    model = joblib.load(model_path)
    vectorizer = joblib.load(vec_path)

    model_name = type(model).__name__
    if eval_path.exists():
        with open(eval_path, "r", encoding="utf-8") as f:
            eval_data = json.load(f)
            model_name = eval_data.get("best_model", model_name)

    classes = [str(c) for c in model.classes_]
    coef_matrix, intercept_vec = _extract_coef_and_intercept(model)
    idf_vec = vectorizer.idf_
    vocab = vectorizer.vocabulary_

    # Store [idf, coef_class_0, coef_class_1, coef_class_2] per term
    weights_table: Dict[str, list[float]] = {}
    for term, idx in vocab.items():
        row = [round(float(idf_vec[idx]), 6)] + [
            round(float(coef_matrix[c_idx, idx]), 6) for c_idx in range(len(classes))
        ]
        weights_table[str(term)] = row

    stopwords_list = sorted(get_active_stopwords())
    lemma_map = _build_lemma_map(vocab)

    payload = {
        "model_name": model_name,
        "classes": classes,
        "intercept": [round(float(v), 6) for v in intercept_vec],
        "sublinear_tf": bool(getattr(vectorizer, "sublinear_tf", True)),
        "ngram_range": list(getattr(vectorizer, "ngram_range", (1, 2))),
        "stopwords": stopwords_list,
        "lemma_map": lemma_map,
        "vocabulary": weights_table,
    }

    output_path = model_dir / "model_weights.json"
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, separators=(",", ":"))

    print(f"Exported {len(weights_table)} vocabulary weights to {output_path}")
    return output_path


if __name__ == "__main__":
    export_model_weights()
