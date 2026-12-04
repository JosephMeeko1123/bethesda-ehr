"""Clinical terms the clinic briefing may name when it describes the practice to Claude.

Chart allergies and conditions are free text, so any label can hold a name or a contact detail.
Only labels that match this list (case-insensitively) leave the server; everything else stays
local to the dashboard. Extend the list deliberately, one reviewed term at a time.
"""

CONDITIONS = {
    "Anxiety",
    "Asthma",
    "Atrial fibrillation",
    "Chronic kidney disease",
    "COPD",
    "Coronary artery disease",
    "Depression",
    "GERD",
    "Heart failure",
    "Hyperlipidemia",
    "Hypertension",
    "Hypothyroidism",
    "Low back pain",
    "Migraine",
    "Obesity",
    "Osteoarthritis",
    "Osteoporosis",
    "Sleep apnea",
    "Type 1 diabetes",
    "Type 2 diabetes",
}

ALLERGIES = {
    "Aspirin",
    "Bee stings",
    "Codeine",
    "Eggs",
    "Ibuprofen",
    "Latex",
    "Milk",
    "Penicillin",
    "Peanuts",
    "Pollen",
    "Shellfish",
    "Soy",
    "Sulfa drugs",
    "Tree nuts",
    "Wheat",
}


def approved(label: str, terms: set[str]) -> bool:
    return label.strip().casefold() in {t.casefold() for t in terms}
