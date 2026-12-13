"""Calibrate the local focus suggestion from labeled catalogue features."""
import json
import sys
from pathlib import Path

import numpy as np
from sklearn import __version__ as version
from sklearn.linear_model import LogisticRegression
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler


def normalizer(features):
    scaler = StandardScaler().fit(features)
    scaler.scale_ = np.maximum(scaler.scale_, 0.12)
    return scaler


def emit(weights):
    return [float("%.6g" % value) for value in weights]


def fit(directory):
    rows = np.fromfile(directory / "group.bin", dtype=np.float32).reshape(-1, 141)
    if not np.all(np.isfinite(rows)):
        raise ValueError("Non-finite focus features")
    labels = rows[:, 1].astype("uint8")
    ids = rows[:, 0].astype("int32")
    x = rows[:, 2:].astype("float64")
    rng = np.random.default_rng(2477)
    print(version, np.__version__, x.shape, labels.sum(), flush=True)

    # Include hard negatives from each illustration. Dense grids would
    # otherwise overrepresent unambiguous patches of empty space.
    keep = (labels == 1) | (rng.random(len(x)) < 0.20)
    scaler = normalizer(x[keep])
    initial = LogisticRegression(C=0.035, max_iter=140).fit(
        scaler.transform(x[keep]), labels[keep]
    )
    z = initial.coef_[0] / scaler.scale_
    rank = x @ z + initial.intercept_[0] - z @ scaler.mean_
    for i in np.unique(ids):
        options = np.flatnonzero((ids == i) & (labels == 0) & (rank > -2.5))
        keep[options[np.argsort(rank[options])[-16:]]] = True
    x, labels = x[keep], labels[keep]
    scaler = normalizer(x)
    model = MLPClassifier(
        hidden_layer_sizes=(9,),
        alpha=0.75,
        random_state=56211,
        activation="relu",
        early_stopping=True,
        validation_fraction=0.125,
        max_iter=145,
        batch_size=512,
    )
    model.fit(scaler.transform(x), labels)
    # Fold normalization into the first projection so the browser needs
    # only dot products and ReLU. The final output is a relative logit.
    w = model.coefs_[0].T / scaler.scale_
    b = model.intercepts_[0] - w @ scaler.mean_
    print(x.shape, labels.sum(), model.n_iter_, flush=True)
    result = {
        "weights": [emit(row) for row in w],
        "bias": emit(b),
        "out": emit(model.coefs_[1][:, 0]),
        "base": float("%.6g" % model.intercepts_[1][0]),
    }
    with (directory / "focal-contrast.json").open("w", encoding="utf-8") as file:
        json.dump(result, file, separators=(",", ":"))


if __name__ == "__main__":
    fit(Path(sys.argv[1] if len(sys.argv) > 1 else "scratch/focus"))
