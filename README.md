# Duplicate Listing Finder

**Matchflow** groups marketplace offers for the same product variant so a buyer can compare sellers and prices. It reads a CSV, assigns every listing a stable group ID, and explains the decisions that need a second look.

| Input listings | Predicted products | Groups with duplicates | Single-listing groups | Groups to review |
| ---: | ---: | ---: | ---: | ---: |
| 500 | 170 | 128 | 42 | 29 |

[Group assignments](groups.csv) · [Summary](summary.json) · [Review queue](review.csv) · [How matching works](#how-matching-works) · [Scaling design](#scaling-design) · [Hinglish walkthrough](EXPLANATION.md)

![Matchflow dashboard showing product groups, listing counts, price ranges and confidence](docs/dashboard.png)

## Review the submission

**No setup is needed to inspect the results.** On GitHub, open [groups.csv](groups.csv) to check the required two-column output. For the interactive dashboard, [download the repository ZIP](https://github.com/BhavarPrajapati/techahir_project/archive/refs/heads/main.zip), extract it and open `report.html` in a browser. The charts and search run offline. Keep the CSV files next to the HTML file for **Export CSV**.

Try these three checks in the dashboard. Search by one ID at a time and click the matching row.

| Search | What to expect | Why it matters |
| --- | --- | --- |
| `L-001` | Four lavender Auralis Buds 4 offers from ₹1,859 to ₹2,149 | A typo in “Earbudss” and a colour in the details field still allow a ₹290 price comparison. |
| `L-003`, then `L-004` | Two different Nexa P8 groups | One phone is new and the other is renewed, despite matching memory and colour. |
| `L-159`, then `L-232` | Two 1.2 L kettle groups in **Review queue** | “Steel” could identify a different edition. Each review reason names the other group ID. |

<details>
<summary>See the four offers for L-001</summary>

![Four sellers sorted by price, with a ₹290 gap and the original titles](docs/price-comparison.png)

</details>

## Reproduce the results

Use **Python 3.10+**. The matcher, report generator, API and tests use the Python standard library. The dashboard uses plain JavaScript and CSS.

```bash
git clone https://github.com/BhavarPrajapati/techahir_project.git
cd techahir_project
python3 main.py listings.csv --out results
python3 -m unittest -v
```

The command prints the summary and writes five files to `results/`. Open `results/report.html` to inspect that run. On Windows, use `py -3` in place of `python3`. Running `python3 main.py` without arguments regenerates the files in the current directory.

| File | Contents |
| --- | --- |
| [groups.csv](groups.csv) | Exactly `id,group_id`, one row for every input listing in its original order |
| [products.csv](products.csv) | One row per product with attributes, member IDs, seller count, minimum and maximum prices, and confidence |
| [review.csv](review.csv) | Groups flagged for human review and the reason for each flag |
| [summary.json](summary.json) | Counts, group sizes and confidence breakdown |
| [report.html](report.html) | Generated dashboard with **Overview**, **Analytics**, **Review queue** and a seller comparison panel |

**Input contract.** [listings.csv](listings.csv) is UTF-8 with the header `id,seller,brand,category,title,details,price`. IDs must be unique and nonblank. The details field may be empty. Prices are positive whole rupees. Invalid IDs, headers or prices stop the batch before it writes results.

## How matching works

The dataset contains 489 distinct titles for 500 listings, and 123 rows have extra details. A title can omit the shoe size, while one letter can distinguish a Z5 from a Z5s. The matcher therefore compares explicit product attributes. The supplied data has no labelled training pairs.

1. **Combine title and details.** Normalize Unicode, letter case and punctuation. Preserve decimals such as `1.2L`. Remove known promotions and accept common typos in generic product words.
2. **Identify the variant.** Use the structured brand and category, the full model including suffixes such as Pro or Lite, and the required attributes for that family. Phones use RAM, storage, network and colour. Shoes use UK size and colour. Cases use the compatible model.
3. **Preserve buying conditions.** Treat “Combo Set of 2” and “Pack of 2” as two units. Treat “Refurbished” and “Certified Renewed” as renewed. The defaults are one unit and new condition. Seller and price remain available for comparison and do not determine identity.
4. **Assign a group ID.** Serialize the normalized key in a fixed order and use the first 16 hexadecimal characters of its SHA-256 digest. Compare full keys to detect a collision within a batch. IDs stay stable when rows are shuffled or prices change under the same rules.
5. **Isolate incomplete records.** Missing required attributes, contradictory values or unfamiliar text produce a separate group with a review reason. All 500 supplied records yielded complete keys.

For example, `L-008` carries the memory and colour in its title. `L-389` puts them in details. Both resolve to a new silver Nexa Note 11 5G with 8 GB RAM and 256 GB storage. `L-009` stays separate because its model is Note 11 **Pro**.

With fixed rules and bounded text lengths, dictionary grouping takes expected **O(n)** time and **O(n)** memory. It avoids comparing all 124,750 possible listing pairs. The dashboard sorts offers within each group separately.

## Results and confidence

The 128 groups with duplicates contain 458 listings. The other 42 listings each have their own group. All 500 IDs remain in the output. A group of size *n* contributes *n(n − 1)/2* pairs, giving **698 predicted duplicate pairs** in total.

| Confidence | Groups | Evidence |
| --- | ---: | --- |
| High | 102 | Multiple complete matching keys with no mixed colour names or flagged edition ambiguity |
| Review | 29 | 25 groups depend on colour aliases and four are involved in possible QuickBoil edition splits |
| Singleton | 39 | One complete listing without a review flag |
| Unresolved | 0 | Insufficient or conflicting information to assign a shared key |

Three of the 29 review groups contain just one offer. That accounts for the difference between 39 unflagged singletons and 42 single-listing groups. Review covers **92 listings**.

**What changes if colour names must match literally?** The default rules allow brand-specific equivalences such as Nexa’s “Midnight Black” and “Black”. To measure their impact, run the same batch with aliases disabled.

```bash
python3 main.py listings.csv --literal-colours --out literal
```

| Colour policy | Products | Groups with duplicates | Single-listing groups | Predicted pairs |
| --- | ---: | ---: | ---: | ---: |
| Brand-specific aliases | 170 | 128 | 42 | 698 |
| Literal names | 195 | 129 | 66 | 622 |

The difference is **76 pairs**. Manufacturer colour codes and part numbers would help resolve these decisions. The confidence labels describe rule evidence. Measuring accuracy, precision and recall requires independently verified product IDs.

<details>
<summary>View category totals for all nine categories</summary>

| Category | Listings | Products | Multiple listings | Single listing | Review |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobiles | 163 | 54 | 43 | 11 | 22 |
| Electronics | 76 | 22 | 20 | 2 | 0 |
| Footwear | 67 | 24 | 17 | 7 | 0 |
| Home | 46 | 14 | 13 | 1 | 1 |
| Wearables | 42 | 17 | 8 | 9 | 2 |
| Kitchen | 40 | 15 | 9 | 6 | 4 |
| Audio | 39 | 15 | 11 | 4 | 0 |
| Bags | 20 | 6 | 5 | 1 | 0 |
| Mobile Accessories | 7 | 3 | 2 | 1 | 0 |
| **Total** | **500** | **170** | **128** | **42** | **29** |

</details>

## Code and tests

| Entry point | What to inspect |
| --- | --- |
| [matcher.py](matcher.py) | Category patterns, colour aliases, normalization, grouping and confidence in `match_listings()` |
| [main.py](main.py) | CSV reader, command-line options and report generation |
| [server.py](server.py) | Local HTTP interface to the same matcher |
| [report.html.in](report.html.in) and [ui/](ui/) | Dashboard template, charts, filters, illustrations and animations. Edit these sources and regenerate the report. |
| [test_matcher.py](test_matcher.py) | Ten tests including 21 expected matches, 25 expected separations, input validation, stable IDs, output coverage and colour sensitivity |

The example pairs test the stated policy. New product families require extraction rules and examples of both matches and near misses. Incorrect brand fields or undisclosed conditions can still lead to errors.

## Local API

Start the optional service in one terminal.

```bash
python3 server.py --port 8000
```

In another terminal, send a JSON array to `POST /match`. This example uses the first two listings in the Buds 4 group.

```bash
curl -sS http://127.0.0.1:8000/match \
  -H 'Content-Type: application/json' \
  --data '[
    {"id":"L-001","seller":"Gupta Electronics","brand":"Auralis","category":"Audio","title":"Auralis Buds 4 Wireless Earbuds | Original | Sealed Pack","details":"Lavender","price":1859},
    {"id":"L-060","seller":"StepUp Footwear","brand":"Auralis","category":"Audio","title":"AURALIS Buds 4 Wireless Earbudss","details":"Lavender","price":1979}
  ]'
```

Both IDs should receive `G-37e3707b260212fa`. The response contains `summary`, `assignments` and `groups`. Each request is independent. The loopback service accepts up to 5,000,000 bytes per request. Invalid records return HTTP 400 and an unsupported content type returns 415.

## Scaling design

For **20 million existing listings and 100,000 new listings per day**, the proposed production design has six parts.

- **Backfill the catalogue once.** Partition by category and brand, run extraction in parallel, and store the raw records, parsed evidence and rule version so decisions can be replayed.
- **Index complete variants.** Store full normalized keys with durable product IDs. Use transactional upserts and a listing-to-product index to prevent concurrent workers creating duplicate products.
- **Process changes incrementally.** Consume creates, edits and deletions from a durable queue. Deduplicate by listing ID and source version. The daily intake averages 1.16 new listings per second. Size workers using measured bursts and queue lag.
- **Bound the candidate search.** Retrieve a small shortlist for incomplete records using category, brand aliases, model tokens and character n-grams. Reject conflicts in size, condition and pack quantity before scoring.
- **Use reviewer feedback.** Label likely duplicates, plausible misses and difficult variants. Evaluate on held-out product families, calibrate thresholds and check each proposed addition against the entire group.
- **Monitor and recover.** Track audited precision and recall, unresolved rates, unusually large groups and processing latency. Record merges and splits, compare rule versions side by side and replay affected partitions when a rollback is needed.
