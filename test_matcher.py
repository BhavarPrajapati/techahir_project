"""Behavioural examples, edge cases and regression checks for the supplied batch."""

import csv
import json
import random
import tempfile
import unittest
from pathlib import Path

from main import read_listings, write_results
from matcher import match_listings


def assignments(result):
    return {row["id"]: row["group_id"] for row in result["assignments"]}


class CatalogueTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = read_listings(Path(__file__).with_name("listings.csv"))
        cls.result = match_listings(cls.rows)
        cls.mapping = assignments(cls.result)

    def check_pairs(self, examples, same):
        for a, b, explanation in examples:
            with self.subTest(pair=(a, b), reason=explanation):
                left, right = self.mapping[f"L-{a:03}"], self.mapping[f"L-{b:03}"]
                self.assertEqual(left == right, same)

    def test_should_match(self):
        self.check_pairs(
            [
                (1, 60, "earbudss typo and details"),
                (2, 175, "12 Watt vs 12W"),
                (3, 204, "Midnight Black vs Black"),
                (4, 401, "certified renewed vs renewed"),
                (6, 477, "missing title brand and phone typo"),
                (8, 389, "RAM and colour moved to details"),
                (13, 396, "brand omitted from backpack title"),
                (15, 122, "UK size, brand typo and reordering"),
                (16, 365, "identical case sold by different sellers"),
                (19, 84, "Sky Blue vs Light Blue"),
                (33, 460, "bottle typo, pack vs combo"),
                (40, 12, "capacity with and without space"),
                (45, 339, "two kettles"),
                (61, 283, "Mint Green vs Green"),
                (80, 186, "bulb pack and wattage in details"),
                (88, 294, "bedsheet size and shade reordered"),
                (93, 160, "earbuds pack and brand typo"),
                (95, 385, "renewed vs refurbished and colour alias"),
                (108, 217, "same capacity and shade in details"),
                (197, 278, "watch colour alias"),
                (419, 468, "Matte Black vs Black"),
            ],
            True,
        )

    def test_should_stay_separate(self):
        self.check_pairs(
            [
                (1, 148, "Buds 4 vs 3"),
                (2, 80, "single vs two bulbs"),
                (3, 4, "new vs renewed"),
                (3, 37, "P8 vs P7"),
                (3, 150, "memory configuration"),
                (5, 14, "mouse colour"),
                (6, 495, "Z5 vs Z5s"),
                (8, 9, "Note 11 vs Note 11 Pro"),
                (12, 458, "Slim vs standard"),
                (13, 255, "Voyager 45 vs 35"),
                (15, 18, "UK 10 vs UK 8"),
                (16, 64, "case target P7 vs P7 Pro"),
                (16, 311, "case vs actual phone"),
                (21, 285, "Bass 700 vs 500"),
                (29, 33, "single vs pair of bottles"),
                (29, 63, "750 ml vs 1 litre"),
                (50, 88, "Double vs King"),
                (52, 108, "4L vs 6L"),
                (70, 148, "Buds 3 Lite vs 3"),
                (78, 2, "9W vs 12W"),
                (121, 390, "1600W vs 2000W"),
                (133, 247, "750W vs 500W"),
                (159, 232, "explicit Steel variant"),
                (198, 413, "pillow count vs bedsheet pack count"),
                (227, 429, "Fit 2 Max vs Fit 2"),
            ],
            False,
        )

    def test_batch_regression(self):
        s = self.result["summary"]
        self.assertEqual(s["group_sizes"], {1: 42, 2: 32, 3: 35, 4: 31, 5: 15, 6: 15})
        self.assertEqual(s["distinct_products"], 170)
        self.assertEqual(s["multi_listing_groups"], 128)
        self.assertEqual(s["duplicate_pairs"], 698)
        self.assertEqual(s["pairs_relying_on_colour_alias"], 76)
        self.assertEqual(
            s["confidence_groups"], dict(high=102, review=29, singleton=39, unresolved=0)
        )
        self.assertEqual(s["review_singletons"], 3)

    def test_colour_sensitivity(self):
        strict = match_listings(self.rows, literal_colours=True)["summary"]
        default = self.result["summary"]
        self.assertEqual(strict["distinct_products"], 195)
        self.assertEqual(strict["pairs_relying_on_colour_alias"], 0)
        self.assertEqual(
            default["duplicate_pairs"] - strict["duplicate_pairs"],
            default["pairs_relying_on_colour_alias"],
        )

    def test_order_and_batch_independence(self):
        shuffled = list(self.rows)
        random.Random(27).shuffle(shuffled)
        self.assertEqual(assignments(match_listings(shuffled)), self.mapping)
        for listing_id, gid in assignments(match_listings(shuffled[:80])).items():
            self.assertEqual(gid, self.mapping[listing_id])

    def test_output_files(self):
        with tempfile.TemporaryDirectory() as folder:
            out = Path(folder)
            write_results(out, self.rows, self.result)
            with (out / "groups.csv").open(newline="", encoding="utf-8") as f:
                reader = csv.DictReader(f)
                self.assertEqual(reader.fieldnames, ["id", "group_id"])
                data = list(reader)
            self.assertEqual([r["id"] for r in data], [r["id"] for r in self.rows])
            self.assertEqual(len(set(r["id"] for r in data)), 500)
            self.assertTrue(all(r["group_id"] for r in data))
            with (out / "review.csv").open(newline="", encoding="utf-8") as f:
                self.assertEqual(len(list(csv.DictReader(f))), 29)
            self.assertEqual(json.loads((out / "summary.json").read_text())["listings"], 500)
            self.assertNotIn("{{DATA}}", (out / "report.html").read_text(encoding="utf-8"))


class EdgeTests(unittest.TestCase):
    base = dict(
        id="x",
        brand="Hydra",
        category="Home",
        seller="Seller",
        title="Hydra Steel 1L Insulated Water Bottle",
        details="Black",
        price="999",
    )

    def test_normalization_and_price_independence(self):
        other = dict(
            self.base,
            id="y",
            title="STEEL 1000 ml insulated water bottle (BLACK)",
            details="",
            price=3500,
            seller="Another",
        )
        self.assertEqual(match_listings([self.base, other])["summary"]["distinct_products"], 1)

    def test_brand_and_condition_are_part_of_identity(self):
        rows = [
            self.base,
            dict(self.base, id="y", brand="Other", title="Steel 1L Insulated Water Bottle"),
            dict(self.base, id="z", details="Black used"),
        ]
        result = match_listings(rows)
        self.assertEqual(result["summary"]["distinct_products"], 3)
        self.assertEqual(result["summary"]["confidence_groups"]["unresolved"], 0)

    def test_missing_conflicting_and_unknown_variants_are_isolated(self):
        for changes in (
            dict(details=""),
            dict(details="Black Teal"),
            dict(details="Black 2L"),
            dict(details="Black Plus"),
            dict(details="Black New Renewed"),
            dict(category="Unknown"),
            dict(brand=""),
            dict(title="Mystery item"),
        ):
            with self.subTest(changes=changes):
                unknown = dict(self.base, **changes)
                result = match_listings([unknown, dict(unknown, id="y")])
                self.assertEqual(result["summary"]["distinct_products"], 2)
                self.assertEqual(result["summary"]["confidence_groups"]["unresolved"], 2)
                self.assertTrue(all(g["reasons"] for g in result["groups"]))

    def test_invalid_input(self):
        for rows in (
            [],
            {},
            [self.base, self.base],
            [dict(self.base, id="")],
            [dict(self.base, price=-1)],
            [dict(self.base, details=None)],
        ):
            with self.subTest(rows=rows), self.assertRaises(ValueError):
                match_listings(rows)


if __name__ == "__main__":
    unittest.main()
