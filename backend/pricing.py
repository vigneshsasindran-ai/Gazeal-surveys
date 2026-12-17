"""Pure versioned pricing rules. No environment, database or network access.

Source: Gazeal Surveys- Seller Marketing (1).pdf, page 2.
Keep frontend/src/lib/survey-pricing.js in step. Unversioned orders pre-date
this price list and MUST retain the legacy schedule; never infer from today.
"""
import math

LEGACY_PRICING_VERSION = "legacy-v1"
CURRENT_PRICING_VERSION = "seller-marketing-v2"
SCHEDULES = {
    LEGACY_PRICING_VERSION: {
        "matrix": ((776, 1006, 1374), (1006, 1235, 1604), (1235, 1466, 1834), (1718, 2063, 2408)),
        "quote_from": 2_500_000,
    },
    CURRENT_PRICING_VERSION: {
        "matrix": ((795, 995), (995, 1195), (1195, 1395)),
        "quote_from": 2_000_000,
    },
}
BEDROOMS = ("1 to 3", "4 to 5", "6+")
LISTED = {"N/A": 0, "Grade 2 or 2*": 200, "Grade 1": None}
BANDS = ("Up to £999,999", "£1,000,000 – £1,499,999",
         "£1,500,000 – £1,999,999", "£2,000,000 – £2,499,999")


def pricing_version_for(agreement: dict, lead: dict | None = None) -> str:
    return (agreement.get("pricing_version")
            or (lead or {}).get("pricing_version")
            or LEGACY_PRICING_VERSION)


def price_for(value, beds: str, listed: str, version: str) -> dict:
    if version not in SCHEDULES:
        raise ValueError("This order's price list is unavailable. Please contact Gazeal.")
    if (isinstance(value, bool) or not isinstance(value, (int, float))
            or not 0 < value <= 100_000_000 or not math.isfinite(value)
            or beds not in BEDROOMS or not isinstance(listed, str) or listed not in LISTED):
        raise ValueError("Please confirm a valid property value, bedroom count and listed status.")
    schedule = SCHEDULES[version]
    tier = 0 if value < 1_000_000 else 1 if value < 1_500_000 else 2 if value < 2_000_000 else 3
    bed_index = BEDROOMS.index(beds)
    band = (f"£{schedule['quote_from']:,} and above"
            if value >= schedule["quote_from"] else BANDS[tier])
    matrix = schedule["matrix"]
    if (value >= schedule["quote_from"] or LISTED[listed] is None
            or tier >= len(matrix) or bed_index >= len(matrix[tier])):
        return {"quote": True, "price": None, "band": band}
    return {"quote": False, "price": matrix[tier][bed_index] + LISTED[listed], "band": band}


def validate_pricing_snapshot(snapshot, version: str) -> dict | None:
    """Validate before acceptance writes or notifications; never silently reprice.

    The version comes from the order, not the client. Historical records are
    not rewritten. Legacy API clients may still omit the optional snapshot.
    """
    if snapshot is None and version == LEGACY_PRICING_VERSION:
        return None
    if not isinstance(snapshot, dict):
        raise ValueError("Please check and confirm the property details and survey fee.")
    result = price_for(snapshot.get("property_value"), snapshot.get("bedrooms"),
                       snapshot.get("listed_status"), version)
    if (snapshot.get("quote") is not result["quote"]
            or snapshot.get("price") != result["price"]
            or isinstance(snapshot.get("price"), bool)):
        raise ValueError("The survey fee does not match this order's price list. Reload the agreement and confirm the displayed fee.")
    if version == CURRENT_PRICING_VERSION and snapshot.get("details_confirmed") is not True:
        raise ValueError("Please confirm that the property details are correct.")
    return {
        "property_value": snapshot["property_value"],
        "bedrooms": snapshot["bedrooms"],
        "listed_status": snapshot["listed_status"],
        **result,
        "pricing_version": version,
        "details_confirmed": bool(snapshot.get("details_confirmed")),
    }