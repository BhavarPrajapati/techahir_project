"""Batch entry point and offline reports."""

import argparse
import csv
import json
from pathlib import Path

from matcher import COLUMNS, match_listings


def read_listings(path):
    with path.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source)
        header = reader.fieldnames or []
        if len(header) != len(set(header)) or not set(COLUMNS).issubset(header):
            raise ValueError(f"Expected unique headers including {', '.join(COLUMNS)}")
        rows = list(reader)
        if any(None in row for row in rows):
            raise ValueError("Too many CSV fields. Check quoting")
        return rows


def write_csv(path, fields, rows):
    with path.open("w", encoding="utf-8", newline="") as dest:
        writer = csv.DictWriter(dest, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)


def write_results(out, rows, result):
    by_id = {r["id"]: r for r in rows}
    products = []
    for g in result["groups"]:
        members = [by_id[i] for i in g["ids"]]
        prices = [int(row["price"]) for row in members]
        key = g["key"]
        variants = {k: v for k, v in key.items() if k not in ("brand", "category", "model")}
        products.append(
            dict(
                group_id=g["group_id"],
                category=members[0]["category"],
                brand=members[0]["brand"],
                model=key.get("model", "unresolved"),
                variant=" | ".join(f"{k}={v}" for k, v in variants.items()),
                listings=len(members),
                sellers=len({row["seller"] for row in members}),
                min_inr=min(prices),
                max_inr=max(prices),
                confidence=g["confidence"],
                review_reason=" | ".join(g["reasons"]),
                ids=" ".join(g["ids"]),
            )
        )
    template = Path(__file__).with_name("report.html.in").read_text(encoding="utf-8")
    for asset in ("styles.css", "icons.js", "dashboard.js", "dots.js", "wave.js"):
        source = Path(__file__).with_name("ui") / asset
        template = template.replace("{{" + asset + "}}", source.read_text(encoding="utf-8"))
    payload = json.dumps(dict(**result, rows=rows), ensure_ascii=False).replace("<", "\\u003c")
    out.mkdir(exist_ok=True, parents=True)
    write_csv(out / "groups.csv", ["id", "group_id"], result["assignments"])
    write_csv(out / "products.csv", list(products[0]), products)
    write_csv(out / "review.csv", list(products[0]), (p for p in products if p["review_reason"]))
    (out / "summary.json").write_text(
        json.dumps(result["summary"], indent=2) + "\n", encoding="utf-8"
    )
    (out / "report.html").write_text(template.replace("{{DATA}}", payload), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", nargs="?", type=Path, default=Path("listings.csv"))
    parser.add_argument("--out", type=Path, default=Path("."))
    parser.add_argument(
        "--literal-colours",
        action="store_true",
        help="Keep colour names distinct to measure the effect of aliases",
    )
    args = parser.parse_args()
    try:
        if args.input.resolve() in {
            (args.out / f).resolve()
            for f in ("groups.csv", "products.csv", "review.csv", "summary.json", "report.html")
        }:
            raise ValueError("Choose a separate output directory to preserve the input")
        rows = read_listings(args.input)
        result = match_listings(rows, literal_colours=args.literal_colours)
        write_results(args.out, rows, result)
    except (ValueError, OSError, csv.Error) as exc:
        parser.error(str(exc))
    print(json.dumps(result["summary"], indent=2))


if __name__ == "__main__":
    main()
