"""Seed data for migration 0002: deterministic and fictional (every name, address and note
is invented). Frozen once released: add a new seed module and migration instead."""

import random
from datetime import date, datetime, time, timedelta, timezone

PATIENT_COUNT = 120
CLINIC_TZ = timezone(timedelta(hours=-8), "PST")  # notes fall in Oregon clinic hours

FIRST_NAMES = """Ava Liam Olivia Noah Emma Elijah Charlotte James Amelia Benjamin Sophia Lucas Mia
Henry Harper Theodore Evelyn Jack Abigail Levi Ella Owen Grace Samuel Nora Caleb Hazel Isaac Ruth
Wyatt Iris Ezra Clara Silas Naomi Micah Lydia Asher Esther Jonah""".split()

LAST_NAMES = """Anderson Bennett Carter Delgado Ellis Foster Garcia Hayes Iverson Jensen Kim Larsen
Morales Nguyen Olsen Patel Quinn Ramirez Sato Thompson Underwood Vasquez Walsh Young Zimmerman
Brooks Coleman Dawson Fischer Grant Holloway Ibarra Jacobs Kowalski Lindqvist Moreau Nakamura
Ortega Price Reyes""".split()

TOWNS = [
    ("Sweet Home", "97386"),
    ("Lebanon", "97355"),
    ("Albany", "97321"),
    ("Corvallis", "97330"),
    ("Brownsville", "97327"),
    ("Eugene", "97401"),
    ("Salem", "97301"),
]
STREETS = [
    "Main St",
    "Long St",
    "Oak Ter",
    "Elm St",
    "Mountain View Rd",
    "Ames Creek Rd",
    "Grant St",
]
BLOOD_TYPES = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"]
BLOOD_WEIGHTS = [38, 7, 34, 6, 9, 2, 3, 1]
ALLERGIES = ["Penicillin", "Sulfa drugs", "Latex", "Peanuts", "Shellfish", "Ibuprofen", "Codeine"]

CONDITION_NOTES = {
    "Hypertension": [
        "BP {bp} today. Continuing lisinopril 10 mg daily; reviewed low-sodium diet.",
        "Home BP log averages {bp}. Tolerating medication without dizziness.",
    ],
    "Type 2 diabetes": [
        "A1c {a1c}%. Metformin tolerated well. Foot exam normal.",
        "Reviewed glucose log; fasting readings mostly under 130. Reinforced daily checks.",
    ],
    "Asthma": [
        "Two nighttime awakenings this month. Refilled albuterol; reviewed inhaler technique.",
        "No rescue inhaler use in four weeks. Continue current controller dose.",
    ],
    "Low back pain": [
        "Lumbar pain {pain}/10, worse after yard work. Started home stretching program.",
        "Back pain improved to {pain}/10 with stretching. Cleared to resume light lifting.",
    ],
    "Hyperlipidemia": [
        "LDL {ldl} mg/dL. Continue atorvastatin 20 mg; recheck lipids in six months.",
    ],
    "Migraine": [
        "Two migraines since last visit, both relieved by sumatriptan. Keeping a headache diary.",
    ],
    "Hypothyroidism": [
        "TSH {tsh} on current levothyroxine dose. No changes; recheck in six months.",
    ],
    "Osteoarthritis": [
        "Right knee stiffness in the mornings that eases with activity. Continue PT exercises.",
    ],
    "GERD": [
        "Heartburn controlled on omeprazole 20 mg. Advised avoiding late meals.",
    ],
}
GENERAL_NOTES = [
    "Annual wellness exam. Vitals within normal limits. Immunizations updated.",
    "Seasonal flu vaccine administered. No adverse reaction observed.",
    "Phone follow-up: doing well, no new concerns.",
    "Reviewed recent lab results with patient; all within normal range.",
]

AUTHORED = [
    {
        "first_name": "Margaret",
        "last_name": "Ellison",
        "dob": date(1951, 3, 14),
        "blood_type": "A-",
        "status": "critical",
        "allergies": ["Penicillin", "Latex"],
        "conditions": ["Type 2 diabetes", "Hypertension", "Chronic kidney disease"],
        "notes": [
            (180, "Routine follow-up. A1c 7.4%. BP 142/88. Increased lisinopril to 20 mg daily."),
            (90, "BP improved to 134/82. Creatinine up slightly from prior; ordered repeat panel."),
            (45, "Repeat labs show eGFR 41, down from 48. Referred to nephrology."),
            (12, "Reports ankle swelling for one week. Mild pitting edema. Started furosemide."),
            (2, "Swelling reduced. Weight down 3 lb. Nephrology visit scheduled next week."),
        ],
    },
    {
        "first_name": "Daniel",
        "last_name": "Okafor",
        "dob": date(1994, 8, 2),
        "blood_type": None,
        "status": "active",
        "allergies": [],
        "conditions": [],
        "notes": [],
    },
    {
        "first_name": "Rosa",
        "last_name": "Whitaker",
        "dob": date(1987, 11, 23),
        "blood_type": "O+",
        "status": "active",
        "allergies": ["Sulfa drugs"],
        "conditions": ["Asthma"],
        "notes": [
            (60, "Asthma flare after wildfire smoke exposure. Short prednisone course prescribed."),
            (30, "Breathing back to baseline. Discussed air purifier and smoke-day action plan."),
        ],
    },
]


def _note_time(today: date, days_ago: int, rng: random.Random) -> datetime:
    return datetime.combine(today - timedelta(days=days_ago), time(rng.randint(8, 16)), CLINIC_TZ)


def _fill(text: str, rng: random.Random) -> str:
    return text.format(
        bp=f"{rng.randint(118, 152)}/{rng.randint(72, 94)}",
        a1c=round(rng.uniform(6.2, 8.4), 1),
        pain=rng.randint(2, 7),
        ldl=rng.randint(95, 175),
        tsh=round(rng.uniform(0.8, 4.2), 1),
    )


def _contact(first: str, last: str, rng: random.Random) -> dict:
    town, postal_code = rng.choice(TOWNS)
    return {
        "email": f"{first}.{last}@example.com".lower(),
        "phone": f"(541) 555-01{rng.randint(0, 99):02d}",
        "address_line": f"{rng.randint(100, 9999)} {rng.choice(STREETS)}",
        "city": town,
        "state": "OR",
        "postal_code": postal_code,
    }


def _record(base: dict, notes: list[tuple[datetime, str]], rng: random.Random) -> dict:
    notes.sort()
    return {
        **base,
        **_contact(base["first_name"], base["last_name"], rng),
        "last_visit": notes[-1][0].date() if notes else None,
        "notes": [{"taken_at": at, "body": body} for at, body in notes],
    }


def generate(today: date) -> list[dict]:
    rng = random.Random(2026)
    records = [
        _record(
            {k: v for k, v in p.items() if k != "notes"},
            [(_note_time(today, days, rng), body) for days, body in p["notes"]],
            rng,
        )
        for p in AUTHORED
    ]
    used = {(p["first_name"], p["last_name"]) for p in AUTHORED}

    while len(records) < PATIENT_COUNT:
        name = (rng.choice(FIRST_NAMES), rng.choice(LAST_NAMES))
        if name in used:
            continue
        used.add(name)
        status = rng.choices(["active", "inactive", "critical"], weights=[70, 20, 10])[0]
        conditions = rng.sample(sorted(CONDITION_NOTES), rng.choice([0, 1, 1, 2, 2, 3]))
        oldest = 900 if status == "inactive" else 400
        newest = 400 if status == "inactive" else 1
        notes = [
            (
                _note_time(today, rng.randint(newest, oldest), rng),
                _fill(
                    rng.choice(
                        CONDITION_NOTES[rng.choice(conditions)] if conditions else GENERAL_NOTES
                    ),
                    rng,
                ),
            )
            for _ in range(rng.randint(0, 4))
        ]
        base = {
            "first_name": name[0],
            "last_name": name[1],
            "dob": today - timedelta(days=rng.randint(3 * 365, 92 * 365)),
            "blood_type": rng.choices(BLOOD_TYPES, weights=BLOOD_WEIGHTS)[0],
            "status": status,
            "allergies": rng.sample(ALLERGIES, rng.choice([0, 0, 0, 1, 1, 2])),
            "conditions": conditions,
        }
        records.append(_record(base, notes, rng))
    return records
