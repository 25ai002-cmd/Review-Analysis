import os
import re
from dataclasses import dataclass
from typing import List, Set

import nltk
from nltk.corpus import stopwords
from nltk.stem import WordNetLemmatizer
from nltk.tokenize import word_tokenize


NEGATION_WORDS: Set[str] = {
    "no",
    "not",
    "nor",
    "never",
    "neither",
    "none",
    "nothing",
    "nowhere",
    "hardly",
    "scarcely",
    "barely",
    "don't",
    "doesn't",
    "didn't",
    "won't",
    "wouldn't",
    "couldn't",
    "shouldn't",
    "isn't",
    "aren't",
    "wasn't",
    "weren't",
    "haven't",
    "hasn't",
    "hadn't",
    "can't",
    "dont",
    "doesnt",
    "didnt",
    "wont",
    "wouldnt",
    "couldnt",
    "shouldnt",
    "isnt",
    "arent",
    "cant",
}

_NLTK_READY = False
_STOPWORDS: Set[str] = set()
_LEMMATIZER = WordNetLemmatizer()


def ensure_nltk_resources() -> None:
    global _NLTK_READY, _STOPWORDS
    if _NLTK_READY:
        return

    os.environ.setdefault("NLTK_ALLOW_PROXIED_URLOPEN", "1")
    if hasattr(nltk, "pathsec"):
        nltk.pathsec.ALLOW_PROXIED_FETCH = True

    resources = [
        ("tokenizers/punkt_tab", "punkt_tab"),
        ("tokenizers/punkt", "punkt"),
        ("corpora/stopwords", "stopwords"),
        ("corpora/wordnet", "wordnet"),
    ]
    for path, name in resources:
        try:
            nltk.data.find(path)
        except LookupError:
            nltk.download(name, quiet=True)

    base_stopwords = set(stopwords.words("english"))
    _STOPWORDS = base_stopwords - NEGATION_WORDS
    _NLTK_READY = True


def get_active_stopwords() -> Set[str]:
    ensure_nltk_resources()
    return _STOPWORDS


@dataclass
class PreprocessedText:
    original_text: str
    cleaned_text: str
    tokens_raw: List[str]
    tokens_filtered: List[str]
    removed_stopwords_count: int


URL_PATTERN = re.compile(r"https?://\S+|www\.\S+", re.IGNORECASE)
MENTION_PATTERN = re.compile(r"@\w+")
HTML_PATTERN = re.compile(r"<[^>]+>")
NON_ALPHA_PATTERN = re.compile(r"[^a-z\s']")
MULTI_SPACE_PATTERN = re.compile(r"\s+")


def clean_and_tokenize(text: str) -> PreprocessedText:
    ensure_nltk_resources()

    normalized = text.lower().strip()
    normalized = URL_PATTERN.sub(" ", normalized)
    normalized = MENTION_PATTERN.sub(" ", normalized)
    normalized = HTML_PATTERN.sub(" ", normalized)
    normalized = normalized.replace("’", "'")
    normalized = NON_ALPHA_PATTERN.sub(" ", normalized)
    normalized = MULTI_SPACE_PATTERN.sub(" ", normalized).strip()

    if not normalized:
        return PreprocessedText(
            original_text=text,
            cleaned_text="",
            tokens_raw=[],
            tokens_filtered=[],
            removed_stopwords_count=0,
        )

    raw_tokens = word_tokenize(normalized)
    alpha_tokens = [tok.strip("'") for tok in raw_tokens if any(ch.isalpha() for ch in tok)]
    alpha_tokens = [tok for tok in alpha_tokens if len(tok) > 1 or tok in {"i"}]

    filtered_tokens: List[str] = []
    removed_count = 0
    for tok in alpha_tokens:
        if tok in _STOPWORDS:
            removed_count += 1
            continue
        lemma = _LEMMATIZER.lemmatize(tok)
        if len(lemma) > 1:
            filtered_tokens.append(lemma)

    cleaned = " ".join(filtered_tokens)
    return PreprocessedText(
        original_text=text,
        cleaned_text=cleaned,
        tokens_raw=alpha_tokens,
        tokens_filtered=filtered_tokens,
        removed_stopwords_count=removed_count,
    )
