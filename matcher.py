"""Explainable product matching for marketplace listings. No third-party dependencies."""

import hashlib
import json
import re
import unicodedata
from collections import Counter
from dataclasses import dataclass
from decimal import Decimal
from math import comb

COLUMNS = ("id", "seller", "brand", "category", "title", "details", "price")


def normalize(value):
    value = unicodedata.normalize("NFKC", value).casefold()
    return " ".join(re.sub(r"[^\w.]|(?<!\d)\.|\.(?!\d)", " ", value).split())


# Only remove known seller boilerplate. Unknown words may indicate a new variant.
PROMO = re.compile(
    r"\b(?:original sealed pack|100 genuine|asli product sealed|latest \d{4} model|"
    r"with \d+ years? warranty|bill warranty|fast delivery|best price)\b"
)
PACK = re.compile(r"\b(?:pack|(?:combo )?set) of (\d+)\b")
CONDITION = re.compile(r"\b(?:(?:certified )?renewed|refurbished|new|used)\b")


@dataclass(frozen=True)
class Rule:
    model: str
    description: str
    attributes: tuple


# Match a whole model token, including suffixes. Numbers are read from the listing.
RULES = {
    "mobiles": [
        Rule(
            r"(?:[a-z]+\d+[a-z]*|note \d+)(?: pro)?",
            r"(?:5g )?smartpho(?:ne|en)",
            ("memory", "colour"),
        ),
    ],
    "mobile accessories": [
        Rule(
            r"(?:nexa|zentro) (?:[a-z]+\d+[a-z]*|note \d+)(?: pro)?",
            "silicone case compatible with",
            ("colour", "shockproof cover"),
        ),
    ],
    "wearables": [
        Rule(r"fit \d+(?: max)?", "smartwatch", ("mm", "colour")),
        Rule(r"band \d+", "fitness band", ("colour",)),
    ],
    "audio": [
        Rule(r"buds \d+(?: lite)?", "wireless earbudss?", ("colour",)),
        Rule(r"bass \d+", "bluetooth headphones", ("colour",)),
    ],
    "electronics": [
        Rule(r"m\d+", "wireless mouse", ("colour",)),
        Rule(r"vision \d+", "led tv", ()),
        Rule("smartbulb", "wifi led bulb", ("watts",)),
        Rule("powergo(?: slim)?", "power bank", ("mah", "colour")),
    ],
    "kitchen": [
        Rule("quickboil(?: steel)?", "electric kettle", ("ml",)),
        Rule("mixie (?:lite|pro)", "mixer grinder", ("jars", "watts")),
        Rule("inducook", "induction cooktop", ("watts",)),
        Rule("crisp", "air fryer", ("ml", "colour")),
    ],
    "home": [
        Rule("steel", "insulated water bot{1,2}le", ("ml", "colour")),
        Rule("cotton classic", "bedsheet", ("covers", "size", "colour")),
    ],
    "footwear": [Rule(r"(?:runner|trail) \d+", "running shoes? for men", ("uk", "colour"))],
    "bags": [Rule(r"voyager \d+", "laptop backpack", ("colour",))],
}

# Equivalences are scoped to a brand. Keep the literal shade for auditing.
SHADES = {
    "nexa": {"midnight black": "black", "ocean blue": "blue"},
    "zentro": {"mint green": "green", "sky blue": "light blue"},
    "kairo": {"rose gold": "pink gold"},
    "hydra": {"matte black": "black"},
}
ATTRIBUTES = {
    "colour": r"midnight black|ocean blue|mint green|sky blue|light blue|rose gold|pink gold|"
    r"matte black|black|white|grey|navy|blue|silver|green|graphite|pink|teal|red|"
    r"lavender|indigo|maroon|olive|transparent",
    "memory": r"(\d+) *gb(?: ram)? (\d+) *gb(?: storage)?",
    "ml": r"(\d+(?:\.\d+)?) *(ml|l)",
    "mm": r"(\d+) *mm",
    "mah": r"(\d+) *mah",
    "watts": r"(\d+) *(?:w|watts?)",
    "uk": r"(?:size )?uk *(\d+)",
    "size": "king|double",
    "jars": r"(\d+) jars?",
    "covers": r"with (\d+) pillow covers?",
    "shockproof cover": "shockproof cover",
}


def extract(pattern, text):
    """Consume one match. Any contradictory or leftover tokens prevent auto-merging."""
    match = re.search(r"\b(?:" + pattern + r")\b", text)
    if not match:
        return None, text
    return match, " ".join((text[: match.start()] + " " + text[match.end() :]).split())


def attribute_value(name, match):
    if name == "memory":
        return f"{int(match[1])}GB RAM / {int(match[2])}GB storage"
    if name == "ml":
        ml = Decimal(match[1]) * (1000 if match[2] == "l" else 1)
        return format(ml.normalize(), "f")
    return match[1] if match.groups() else match[0]


def identify(row, colour_aliases):
    brand, category = normalize(row["brand"]), normalize(row["category"])
    if not brand or category not in RULES:
        raise ValueError("Missing brand or unsupported category")
    text = normalize(row["title"] + " " + row["details"])
    text = PROMO.sub(" ", text)
    # The brand column also covers omitted brand names and a common trailing 'a' typo.
    text = re.sub(r"\b" + re.escape(brand) + r"a?\b", " ", text)
    packs = PACK.findall(text)
    conditions = {
        "renewed" if v.endswith("renewed") or v == "refurbished" else v
        for v in CONDITION.findall(text)
    }
    if len(packs) > 1 or (packs and int(packs[0]) < 1) or len(conditions) > 1:
        raise ValueError("Ambiguous quantity or condition")
    text = " ".join(CONDITION.sub(" ", PACK.sub(" ", text)).split())
    for rule in RULES[category]:
        description, rest = extract(rule.description, text)
        model, rest = extract(rule.model, rest)
        if not description or not model:
            continue
        key = dict(
            brand=brand,
            category=category,
            model=model[0],
            pack=int(packs[0]) if packs else 1,
            condition=next(iter(conditions), "new"),
        )
        if category == "mobiles":
            key["network"] = "5G" if description[0].startswith("5g ") else "unspecified"
        shade = ""
        for name in rule.attributes:
            match, rest = extract(ATTRIBUTES[name], rest)
            if not match:
                raise ValueError("Missing or unsupported " + name)
            key[name] = attribute_value(name, match)
            if name == "colour":
                shade = key[name]
                key[name] = colour_aliases.get(brand, {}).get(shade, shade)
        if rest:
            raise ValueError("Unrecognized or conflicting text: " + rest)
        return key, shade
    raise ValueError("Unsupported model or description")


def validate(rows):
    seen = set()
    if not rows:
        raise ValueError("No listings supplied")
    for number, row in enumerate(rows, 1):
        if not isinstance(row, dict) or not all(isinstance(row.get(k), str) for k in COLUMNS[:-1]):
            raise ValueError(f"Listing {number}: expected text columns {COLUMNS[:-1]}")
        if not row["id"].strip() or row["id"].strip() != row["id"] or row["id"] in seen:
            raise ValueError(f"Listing {number}: invalid or repeated id")
        seen.add(row["id"])
        if not re.fullmatch(r"[0-9]+", str(row.get("price"))) or int(row["price"]) <= 0:
            raise ValueError(f"Listing {number}: expected a positive whole-rupee price")


def group_id(key):
    serialized = json.dumps(key, sort_keys=True, separators=(",", ":"))
    return "G-" + hashlib.sha256(serialized.encode()).hexdigest()[:16]


def match_listings(rows, *, literal_colours=False):
    """Return assignments in input order, per-product evidence, and run statistics."""
    if not isinstance(rows, list):
        raise ValueError("Expected a list of listings")
    validate(rows)
    colour_aliases = {} if literal_colours else SHADES
    groups, assignments = {}, []
    for row in rows:
        reason = ""
        try:
            key, shade = identify(row, colour_aliases)
        except ValueError as exc:
            key, shade, reason = {"unresolved_id": row["id"]}, "", str(exc)
        gid = group_id(key)
        group = groups.setdefault(
            gid,
            dict(
                group_id=gid, key=key, ids=[], shades=Counter(), reasons=[reason] if reason else []
            ),
        )
        if group["key"] != key:
            raise RuntimeError("Group ID collision")
        group["ids"].append(row["id"])
        if shade:
            group["shades"][shade] += 1
        assignments.append({"id": row["id"], "group_id": gid})

    statuses, sizes = Counter(), Counter()
    review_singletons = 0
    alias_pairs = 0
    for group in groups.values():
        key, shades = group["key"], group["shades"]
        size = len(group["ids"])
        sizes[size] += 1
        if len(shades) > 1:
            group["reasons"].append("Colour equivalence: " + " / ".join(sorted(shades)))
            alias_pairs += comb(size, 2) - sum(comb(n, 2) for n in shades.values())
        # An explicit material may denote a separate model. Flag both sides of the split.
        if key.get("model") in ("quickboil", "quickboil steel"):
            other = "quickboil" if key["model"].endswith(" steel") else "quickboil steel"
            sibling = group_id(dict(key, model=other))
            if sibling in groups:
                group["reasons"].append("Check Steel edition against " + sibling)
        if "unresolved_id" in key:
            status = "unresolved"
        elif group["reasons"]:
            status = "review"
            review_singletons += size == 1
        elif size == 1:
            status = "singleton"
        else:
            status = "high"
        group["confidence"] = status
        statuses[status] += 1

    stats = dict(
        listings=len(rows),
        distinct_products=len(groups),
        multi_listing_groups=len(groups) - sizes[1],
        singletons=sizes[1],
        listings_in_multi_groups=len(rows) - sizes[1],
        duplicate_pairs=sum(comb(n, 2) * count for n, count in sizes.items()),
        pairs_relying_on_colour_alias=alias_pairs,
        confidence_groups={k: statuses[k] for k in ("high", "review", "singleton", "unresolved")},
        review_singletons=review_singletons,
        group_sizes=dict(sorted(sizes.items())),
    )
    return dict(summary=stats, assignments=assignments, groups=list(groups.values()))
