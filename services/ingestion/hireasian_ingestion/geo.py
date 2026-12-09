"""Geographic intelligence — deterministic, provenance-aware, never invents HQ-as-location."""

from __future__ import annotations

import re
from dataclasses import dataclass

GEO_EXTRACTION_VERSION = "geo-1.3"

# Longer aliases first when matching substrings.
_COUNTRY_ALIASES: list[tuple[str, str, str]] = [
    ("united arab emirates", "United Arab Emirates", "AE"),
    ("saudi arabia", "Saudi Arabia", "SA"),
    ("united kingdom", "United Kingdom", "GB"),
    ("united states of america", "United States", "US"),
    ("united states", "United States", "US"),
    ("south korea", "South Korea", "KR"),
    ("hong kong", "Hong Kong", "HK"),
    ("sri lanka", "Sri Lanka", "LK"),
    ("new zealand", "New Zealand", "NZ"),
    ("philippines", "Philippines", "PH"),
    ("bangladesh", "Bangladesh", "BD"),
    ("singapore", "Singapore", "SG"),
    ("malaysia", "Malaysia", "MY"),
    ("indonesia", "Indonesia", "ID"),
    ("pakistan", "Pakistan", "PK"),
    ("thailand", "Thailand", "TH"),
    ("vietnam", "Vietnam", "VN"),
    ("australia", "Australia", "AU"),
    ("germany", "Germany", "DE"),
    ("france", "France", "FR"),
    ("canada", "Canada", "CA"),
    ("ireland", "Ireland", "IE"),
    ("netherlands", "Netherlands", "NL"),
    ("bahrain", "Bahrain", "BH"),
    ("kuwait", "Kuwait", "KW"),
    ("qatar", "Qatar", "QA"),
    ("oman", "Oman", "OM"),
    ("india", "India", "IN"),
    ("japan", "Japan", "JP"),
    ("china", "China", "CN"),
    ("nigeria", "Nigeria", "NG"),
    ("kenya", "Kenya", "KE"),
    ("egypt", "Egypt", "EG"),
    ("turkey", "Turkey", "TR"),
    ("uae", "United Arab Emirates", "AE"),
    ("ksa", "Saudi Arabia", "SA"),
    ("usa", "United States", "US"),
    ("u.s.", "United States", "US"),
    ("u.s.a.", "United States", "US"),
    ("uk", "United Kingdom", "GB"),
]

# City → (country_name, code) — only unambiguous cities used as location evidence.
_CITY_ALIASES: dict[str, tuple[str, str]] = {
    "dubai": ("United Arab Emirates", "AE"),
    "abu dhabi": ("United Arab Emirates", "AE"),
    "sharjah": ("United Arab Emirates", "AE"),
    "riyadh": ("Saudi Arabia", "SA"),
    "jeddah": ("Saudi Arabia", "SA"),
    "dammam": ("Saudi Arabia", "SA"),
    "doha": ("Qatar", "QA"),
    "manama": ("Bahrain", "BH"),
    "kuwait city": ("Kuwait", "KW"),
    "muscat": ("Oman", "OM"),
    "karachi": ("Pakistan", "PK"),
    "lahore": ("Pakistan", "PK"),
    "islamabad": ("Pakistan", "PK"),
    "rawalpindi": ("Pakistan", "PK"),
    "singapore": ("Singapore", "SG"),
    "kuala lumpur": ("Malaysia", "MY"),
    "penang": ("Malaysia", "MY"),
    "manila": ("Philippines", "PH"),
    "cebu": ("Philippines", "PH"),
    "bengaluru": ("India", "IN"),
    "bangalore": ("India", "IN"),
    "mumbai": ("India", "IN"),
    "hyderabad": ("India", "IN"),
    "chennai": ("India", "IN"),
    "delhi": ("India", "IN"),
    "new delhi": ("India", "IN"),
    "gurugram": ("India", "IN"),
    "gurgaon": ("India", "IN"),
    "pune": ("India", "IN"),
    "dhaka": ("Bangladesh", "BD"),
    "tokyo": ("Japan", "JP"),
    "osaka": ("Japan", "JP"),
    "london": ("United Kingdom", "GB"),
    "dublin": ("Ireland", "IE"),
    "toronto": ("Canada", "CA"),
    "vancouver": ("Canada", "CA"),
    "san francisco": ("United States", "US"),
    "new york": ("United States", "US"),
    "seattle": ("United States", "US"),
    "austin": ("United States", "US"),
    "chicago": ("United States", "US"),
    "boston": ("United States", "US"),
    "los angeles": ("United States", "US"),
}

_ISO2 = {code for _, _, code in _COUNTRY_ALIASES} | {c for _, c in _CITY_ALIASES.values()}

# US state / territory abbreviations — must NOT be treated as ISO country codes
# (e.g. "San Francisco, CA" is California, not Canada; "Indianapolis, IN" is not India).
_US_STATE_ABBREVS = {
    "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "HI", "ID", "IL",
    "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT",
    "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI",
    "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY", "DC",
}

_REMOTE_WORLD = re.compile(
    r"\b(remote\s*[-–—]?\s*(worldwide|anywhere|global)|work from anywhere|fully remote worldwide)\b",
    re.I,
)
_REMOTE_COUNTRY_LIST = re.compile(
    r"\bremote(?:\s+(?:in|within|only))?\s*[:\-]?\s*([A-Za-z ,/|&+]{2,80})",
    re.I,
)
_WORKPLACE = [
    ("remote", re.compile(r"\b(remote|work from home|wfh|distributed|work-from-home)\b", re.I)),
    ("hybrid", re.compile(r"\bhybrid\b", re.I)),
    ("onsite", re.compile(r"\b(on[- ]?site|in[- ]?office|office[- ]based|in office)\b", re.I)),
]


@dataclass(frozen=True)
class GeoResult:
    country: str | None
    country_code: str | None
    city: str | None
    region: str | None
    workplace_type: str | None
    remote_scope: str | None
    eligible_countries: list[str] | None
    location_confidence: int
    location_provenance: str
    extraction_version: str


def _country_from_code(code: str) -> tuple[str | None, str | None, str | None]:
    code = code.upper()
    for _, cname, c in _COUNTRY_ALIASES:
        if c == code:
            return cname, code, f"iso2:{code}"
    for cname, c in _CITY_ALIASES.values():
        if c == code:
            return cname, code, f"iso2:{code}"
    return None, None, None


def _match_country(text: str) -> tuple[str | None, str | None, str | None]:
    """Return (country, code, provenance_token). Never treats US state codes as countries."""
    raw = text.strip()
    lower = raw.lower()

    # Whole-string ISO-2 only (e.g. location="PK") — never scan free-form tokens
    if len(raw) == 2 and raw.upper() in _ISO2 and raw.upper() not in _US_STATE_ABBREVS:
        return _country_from_code(raw)

    # ATS pattern: "City, ST" or "City, ST, USA" where ST is a US state
    parts = [p.strip() for p in raw.split(",") if p.strip()]
    if len(parts) >= 2:
        maybe_state = parts[1].upper()
        # Strip ZIP: "CA 94107" → CA
        maybe_state = re.split(r"\s+", maybe_state)[0]
        if maybe_state in _US_STATE_ABBREVS:
            # Unless a later segment clearly names another country
            tail = " ".join(parts[2:]).lower() if len(parts) > 2 else ""
            other = None
            if tail:
                for alias, cname, code in sorted(_COUNTRY_ALIASES, key=lambda x: -len(x[0])):
                    if alias in tail or (len(alias) == 2 and alias.upper() == tail.upper()):
                        if code != "US":
                            other = (cname, code, f"country_alias:{alias}")
                            break
            if other:
                return other
            return "United States", "US", f"us_state:{maybe_state}"

    for alias, cname, code in sorted(_COUNTRY_ALIASES, key=lambda x: -len(x[0])):
        if alias == lower or re.search(rf"(?<![a-z]){re.escape(alias)}(?![a-z])", lower):
            return cname, code, f"country_alias:{alias}"

    for city, (cname, code) in sorted(_CITY_ALIASES.items(), key=lambda x: -len(x[0])):
        if re.search(rf"(?<![a-z]){re.escape(city)}(?![a-z])", lower):
            return cname, code, f"city_alias:{city}"
    return None, None, None


def _parse_city_region(location: str, country_code: str | None) -> tuple[str | None, str | None]:
    parts = [p.strip() for p in location.split(",") if p.strip()]
    if not parts:
        return None, None
    city = parts[0]
    # Drop if city token is actually the country name
    if country_code and city.lower() in {a for a, _, c in _COUNTRY_ALIASES if c == country_code}:
        city = parts[0] if len(parts) == 1 else None
    region = parts[1] if len(parts) >= 2 else None
    # If first part is a known city alias, prefer canonical casing later by caller
    return city, region


# ponytail: Europe as the job posts mean it (EU + EEA + UK, CH and the rest of geographic Europe).
_EUROPE = [
    "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV",
    "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO", "GB", "CH",
    "AL", "BA", "ME", "MK", "RS", "MD", "UA",
]
_US_CITIZEN = re.compile(
    r"\b(?:u\.?s\.?|united states)\s+citizen(?:ship)?\b[^.]{0,40}?\b(?:required|only|must)\b"
    r"|\bmust\s+be\s+(?:an?\s+)?(?:u\.?s\.?|united states)\s+citizen",
    re.I,
)
_AUTHORIZED_IN = re.compile(
    r"\b(?:must|need to|required to)\s+be\s+(?:legally\s+)?(?:authori[sz]ed|eligible|permitted)\s+to\s+work\s+"
    r"in\s+(?:the\s+)?([A-Za-z][A-Za-z .]{1,30}?)(?=\s*(?:[,;:()]|\.(?:\s|$)|\swithout\b|\sand\b|$))",
    re.I,
)
_REMOTE_PAREN = re.compile(r"\bremote\s*\(\s*([A-Za-z][A-Za-z .,/&]{1,40}?)\s*(?:only\s*)?\)", re.I)
_EUROPE_ONLY = re.compile(
    r"\b(?:anywhere|based|located|reside|living)\s+(?:in|within|across)\s+(?:the\s+)?(?:europe|eu|eea|european union)\b"
    r"|\bremote\s*(?:\(|[-–—,:]|\bin\b|\bwithin\b|\bacross\b)?\s*(?:the\s+)?(?:europe|eu|eea)\b",
    re.I,
)


def _codes(chunk: str) -> list[str]:
    codes: list[str] = []
    for piece in re.split(r"[,/|&+]| and ", chunk):
        piece = piece.strip()
        if not piece or len(piece) > 40:
            continue
        _, code, _ = _match_country(piece)
        if code and code not in codes:
            codes.append(code)
    return codes


def _hard_limit(text: str) -> list[str] | None:
    """Explicit 'only these countries' statements. They beat any 'work from anywhere' line."""
    if _US_CITIZEN.search(text):
        return ["US"]
    for pattern in (_AUTHORIZED_IN, _REMOTE_PAREN):
        for m in pattern.finditer(text):
            codes = _codes(m.group(1))
            if codes:
                return codes
    m = _EUROPE_ONLY.search(text)
    if m:
        # "anywhere in Europe, the USA, and Canada": keep the rest of that sentence's list too.
        tail = re.split(r"[.;!?]\s", text[m.end(): m.end() + 80], maxsplit=1)[0]
        return list(dict.fromkeys(_EUROPE + _codes(tail)))
    return None


def extract_remote_eligibility(text: str) -> tuple[str | None, list[str] | None]:
    """Return (remote_scope, eligible_country_codes). Never invents countries."""
    limited = _hard_limit(text)
    if limited:
        return "country_list", limited
    if _REMOTE_WORLD.search(text):
        return "worldwide", None
    m = _REMOTE_COUNTRY_LIST.search(text)
    codes = _codes(m.group(1)) if m else []
    if codes:
        return "country_list", codes
    if re.search(r"\bremote\b", text, re.I):
        return "unspecified", None
    return None, None


def classify_workplace(blob: str) -> str | None:
    for label, pattern in _WORKPLACE:
        if pattern.search(blob):
            return label
    return None


def enrich_geography(
    *,
    location: str | None,
    title: str = "",
    description: str | None = None,
) -> GeoResult:
    """Enrich from job location/title/description only — not employer HQ."""
    loc = (location or "").strip()
    blob = f"{title} {loc} {description or ''}"
    workplace = classify_workplace(blob)
    remote_scope, eligible = extract_remote_eligibility(blob)

    country = country_code = city = region = None
    provenance_parts: list[str] = []
    confidence = 0

    if loc:
        # Prefer last comma segment for country (common ATS pattern: City, Region, Country)
        parts = [p.strip() for p in loc.split(",") if p.strip()]
        if parts:
            cname, code, prov = _match_country(parts[-1])
            if code:
                country, country_code = cname, code
                provenance_parts.append(prov or "location_tail")
                confidence += 55
            else:
                cname, code, prov = _match_country(loc)
                if code:
                    country, country_code = cname, code
                    provenance_parts.append(prov or "location_full")
                    confidence += 45
            city, region = _parse_city_region(loc, country_code)
            if city:
                confidence += 10
                provenance_parts.append("city_from_location")
            # If still no country, try city alias on first segment
            if not country_code and parts:
                cname, code, prov = _match_country(parts[0])
                if code and parts[0].lower() in _CITY_ALIASES:
                    country, country_code = cname, code
                    city = parts[0]
                    provenance_parts.append(prov or "city_head")
                    confidence += 50

    # Remote-only listings with no physical city: country may stay unknown
    if workplace == "remote" and not country_code:
        provenance_parts.append("remote_no_physical_location")
        confidence = max(confidence, 20)

    if eligible:
        provenance_parts.append("remote_eligibility_list")
        confidence = min(100, confidence + 10)

    if workplace:
        confidence = min(100, confidence + 5)

    # Cap: unknown is valid
    if not country_code:
        confidence = min(confidence, 35)

    return GeoResult(
        country=country,
        country_code=country_code,
        city=city,
        region=region,
        workplace_type=workplace,
        remote_scope=remote_scope if workplace == "remote" else remote_scope,
        eligible_countries=eligible,
        location_confidence=min(100, confidence),
        location_provenance=",".join(provenance_parts) if provenance_parts else "unknown",
        extraction_version=GEO_EXTRACTION_VERSION,
    )
