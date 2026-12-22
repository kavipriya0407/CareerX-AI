import re
from typing import Dict, List, Optional, Tuple
from sqlalchemy import or_
from sqlalchemy.orm import Session


VERIFIED_COLLEGES: List[Dict[str, str]] = [
    # --- India: IITs ---
    {"name": "Indian Institute of Technology Madras", "short": "IIT Madras", "city": "Chennai", "state": "Tamil Nadu", "country": "India", "type": "IIT"},
    {"name": "Indian Institute of Technology Delhi", "short": "IIT Delhi", "city": "New Delhi", "state": "Delhi", "country": "India", "type": "IIT"},
    {"name": "Indian Institute of Technology Bombay", "short": "IIT Bombay", "city": "Mumbai", "state": "Maharashtra", "country": "India", "type": "IIT"},
    {"name": "Indian Institute of Technology Kanpur", "short": "IIT Kanpur", "city": "Kanpur", "state": "Uttar Pradesh", "country": "India", "type": "IIT"},
    {"name": "Indian Institute of Technology Kharagpur", "short": "IIT Kharagpur", "city": "Kharagpur", "state": "West Bengal", "country": "India", "type": "IIT"},
    {"name": "Indian Institute of Technology Roorkee", "short": "IIT Roorkee", "city": "Roorkee", "state": "Uttarakhand", "country": "India", "type": "IIT"},
    {"name": "Indian Institute of Technology Guwahati", "short": "IIT Guwahati", "city": "Guwahati", "state": "Assam", "country": "India", "type": "IIT"},
    {"name": "Indian Institute of Technology Hyderabad", "short": "IIT Hyderabad", "city": "Hyderabad", "state": "Telangana", "country": "India", "type": "IIT"},
    {"name": "Indian Institute of Technology Indore", "short": "IIT Indore", "city": "Indore", "state": "Madhya Pradesh", "country": "India", "type": "IIT"},
    {"name": "Indian Institute of Technology (BHU) Varanasi", "short": "IIT BHU", "city": "Varanasi", "state": "Uttar Pradesh", "country": "India", "type": "IIT"},
    {"name": "Indian Institute of Technology Gandhinagar", "short": "IIT Gandhinagar", "city": "Gandhinagar", "state": "Gujarat", "country": "India", "type": "IIT"},
    {"name": "Indian Institute of Technology Patna", "short": "IIT Patna", "city": "Patna", "state": "Bihar", "country": "India", "type": "IIT"},
    {"name": "Indian Institute of Technology Ropar", "short": "IIT Ropar", "city": "Rupnagar", "state": "Punjab", "country": "India", "type": "IIT"},
    {"name": "Indian Institute of Technology Bhubaneswar", "short": "IIT Bhubaneswar", "city": "Bhubaneswar", "state": "Odisha", "country": "India", "type": "IIT"},
    {"name": "Indian Institute of Technology Mandi", "short": "IIT Mandi", "city": "Mandi", "state": "Himachal Pradesh", "country": "India", "type": "IIT"},
    {"name": "Indian Institute of Technology Tirupati", "short": "IIT Tirupati", "city": "Tirupati", "state": "Andhra Pradesh", "country": "India", "type": "IIT"},
    {"name": "Indian Institute of Technology Palakkad", "short": "IIT Palakkad", "city": "Palakkad", "state": "Kerala", "country": "India", "type": "IIT"},

    # --- India: NITs & IIITs ---
    {"name": "National Institute of Technology Tiruchirappalli", "short": "NIT Trichy", "city": "Tiruchirappalli", "state": "Tamil Nadu", "country": "India", "type": "NIT"},
    {"name": "National Institute of Technology Karnataka", "short": "NIT Surathkal", "city": "Mangalore", "state": "Karnataka", "country": "India", "type": "NIT"},
    {"name": "National Institute of Technology Warangal", "short": "NIT Warangal", "city": "Warangal", "state": "Telangana", "country": "India", "type": "NIT"},
    {"name": "National Institute of Technology Rourkela", "short": "NIT Rourkela", "city": "Rourkela", "state": "Odisha", "country": "India", "type": "NIT"},
    {"name": "National Institute of Technology Calicut", "short": "NIT Calicut", "city": "Kozhikode", "state": "Kerala", "country": "India", "type": "NIT"},
    {"name": "Motilal Nehru National Institute of Technology Allahabad", "short": "MNNIT Allahabad", "city": "Prayagraj", "state": "Uttar Pradesh", "country": "India", "type": "NIT"},
    {"name": "Malaviya National Institute of Technology Jaipur", "short": "MNIT Jaipur", "city": "Jaipur", "state": "Rajasthan", "country": "India", "type": "NIT"},
    {"name": "Visvesvaraya National Institute of Technology Nagpur", "short": "VNIT Nagpur", "city": "Nagpur", "state": "Maharashtra", "country": "India", "type": "NIT"},
    {"name": "National Institute of Technology Kurukshetra", "short": "NIT Kurukshetra", "city": "Kurukshetra", "state": "Haryana", "country": "India", "type": "NIT"},
    {"name": "National Institute of Technology Durgapur", "short": "NIT Durgapur", "city": "Durgapur", "state": "West Bengal", "country": "India", "type": "NIT"},
    {"name": "National Institute of Technology Silchar", "short": "NIT Silchar", "city": "Silchar", "state": "Assam", "country": "India", "type": "NIT"},
    {"name": "International Institute of Information Technology Hyderabad", "short": "IIIT Hyderabad", "city": "Hyderabad", "state": "Telangana", "country": "India", "type": "IIIT"},
    {"name": "International Institute of Information Technology Bangalore", "short": "IIIT Bangalore", "city": "Bengaluru", "state": "Karnataka", "country": "India", "type": "IIIT"},
    {"name": "Indraprastha Institute of Information Technology Delhi", "short": "IIIT Delhi", "city": "New Delhi", "state": "Delhi", "country": "India", "type": "IIIT"},
    {"name": "Indian Institute of Information Technology Allahabad", "short": "IIIT Allahabad", "city": "Prayagraj", "state": "Uttar Pradesh", "country": "India", "type": "IIIT"},
    {"name": "Indian Institute of Information Technology Design and Manufacturing Kancheepuram", "short": "IIITDM Kancheepuram", "city": "Chennai", "state": "Tamil Nadu", "country": "India", "type": "IIIT"},

    # --- India: Tamil Nadu & Anna University Affiliated ---
    {"name": "Anna University", "short": "CEG Anna University", "city": "Chennai", "state": "Tamil Nadu", "country": "India", "type": "State University"},
    {"name": "Madras Institute of Technology", "short": "MIT Anna University", "city": "Chennai", "state": "Tamil Nadu", "country": "India", "type": "State University"},
    {"name": "PSG College of Technology", "short": "PSG Tech", "city": "Coimbatore", "state": "Tamil Nadu", "country": "India", "type": "Autonomous Engineering"},
    {"name": "VSB Engineering College", "short": "VSBEC", "city": "Karur", "state": "Tamil Nadu", "country": "India", "type": "Engineering College"},
    {"name": "Coimbatore Institute of Technology", "short": "CIT Coimbatore", "city": "Coimbatore", "state": "Tamil Nadu", "country": "India", "type": "Autonomous Engineering"},
    {"name": "Sri Sivasubramaniya Nadar College of Engineering", "short": "SSN College of Engineering", "city": "Chennai", "state": "Tamil Nadu", "country": "India", "type": "Autonomous Engineering"},
    {"name": "Thiagarajar College of Engineering", "short": "TCE Madurai", "city": "Madurai", "state": "Tamil Nadu", "country": "India", "type": "Autonomous Engineering"},
    {"name": "Kumaraguru College of Technology", "short": "KCT Coimbatore", "city": "Coimbatore", "state": "Tamil Nadu", "country": "India", "type": "Autonomous Engineering"},
    {"name": "Bannari Amman Institute of Technology", "short": "BIT Sathy", "city": "Sathyamangalam", "state": "Tamil Nadu", "country": "India", "type": "Autonomous Engineering"},
    {"name": "Kongu Engineering College", "short": "KEC Erode", "city": "Erode", "state": "Tamil Nadu", "country": "India", "type": "Autonomous Engineering"},
    {"name": "Sri Krishna College of Engineering and Technology", "short": "SKCET", "city": "Coimbatore", "state": "Tamil Nadu", "country": "India", "type": "Autonomous Engineering"},
    {"name": "Rajalakshmi Engineering College", "short": "REC Chennai", "city": "Chennai", "state": "Tamil Nadu", "country": "India", "type": "Autonomous Engineering"},
    {"name": "St. Joseph's College of Engineering", "short": "SJCE Chennai", "city": "Chennai", "state": "Tamil Nadu", "country": "India", "type": "Engineering College"},
    {"name": "Panimalar Engineering College", "short": "PEC Chennai", "city": "Chennai", "state": "Tamil Nadu", "country": "India", "type": "Engineering College"},
    {"name": "Mepco Schlenk Engineering College", "short": "MSEC Sivakasi", "city": "Sivakasi", "state": "Tamil Nadu", "country": "India", "type": "Autonomous Engineering"},
    {"name": "Velammal Engineering College", "short": "VEC Chennai", "city": "Chennai", "state": "Tamil Nadu", "country": "India", "type": "Engineering College"},
    {"name": "Government College of Technology, Coimbatore", "short": "GCT Coimbatore", "city": "Coimbatore", "state": "Tamil Nadu", "country": "India", "type": "Government Engineering"},

    # --- India: Deemed, Private & State Premier Universities ---
    {"name": "Birla Institute of Technology and Science, Pilani", "short": "BITS Pilani", "city": "Pilani", "state": "Rajasthan", "country": "India", "type": "Deemed University"},
    {"name": "BITS Pilani, Hyderabad Campus", "short": "BITS Hyderabad", "city": "Hyderabad", "state": "Telangana", "country": "India", "type": "Deemed University"},
    {"name": "BITS Pilani, K K Birla Goa Campus", "short": "BITS Goa", "city": "Zuarinagar", "state": "Goa", "country": "India", "type": "Deemed University"},
    {"name": "Vellore Institute of Technology", "short": "VIT Vellore", "city": "Vellore", "state": "Tamil Nadu", "country": "India", "type": "Deemed University"},
    {"name": "VIT Chennai", "short": "VITC", "city": "Chennai", "state": "Tamil Nadu", "country": "India", "type": "Deemed University"},
    {"name": "SRM Institute of Science and Technology", "short": "SRMIST", "city": "Chennai", "state": "Tamil Nadu", "country": "India", "type": "Deemed University"},
    {"name": "Amrita Vishwa Vidyapeetham", "short": "Amrita University", "city": "Coimbatore", "state": "Tamil Nadu", "country": "India", "type": "Deemed University"},
    {"name": "Sathyabama Institute of Science and Technology", "short": "Sathyabama", "city": "Chennai", "state": "Tamil Nadu", "country": "India", "type": "Deemed University"},
    {"name": "SASTRA Deemed University", "short": "SASTRA", "city": "Thanjavur", "state": "Tamil Nadu", "country": "India", "type": "Deemed University"},
    {"name": "Kalasalingam Academy of Research and Education", "short": "KARE", "city": "Krishnankoil", "state": "Tamil Nadu", "country": "India", "type": "Deemed University"},
    {"name": "Hindustan Institute of Technology and Science", "short": "HITS Chennai", "city": "Chennai", "state": "Tamil Nadu", "country": "India", "type": "Deemed University"},
    {"name": "Saveetha Engineering College", "short": "SEC Chennai", "city": "Chennai", "state": "Tamil Nadu", "country": "India", "type": "Engineering College"},
    {"name": "Karunya Institute of Technology and Sciences", "short": "Karunya University", "city": "Coimbatore", "state": "Tamil Nadu", "country": "India", "type": "Deemed University"},
    {"name": "Jadavpur University", "short": "JU Kolkata", "city": "Kolkata", "state": "West Bengal", "country": "India", "type": "State University"},
    {"name": "Delhi Technological University", "short": "DTU", "city": "New Delhi", "state": "Delhi", "country": "India", "type": "State University"},
    {"name": "Netaji Subhas University of Technology", "short": "NSUT", "city": "New Delhi", "state": "Delhi", "country": "India", "type": "State University"},
    {"name": "University of Delhi", "short": "DU", "city": "New Delhi", "state": "Delhi", "country": "India", "type": "Central University"},
    {"name": "University of Mumbai", "short": "MU", "city": "Mumbai", "state": "Maharashtra", "country": "India", "type": "State University"},
    {"name": "COEP Technological University", "short": "COEP Pune", "city": "Pune", "state": "Maharashtra", "country": "India", "type": "State University"},
    {"name": "Veermata Jijabai Technological Institute", "short": "VJTI Mumbai", "city": "Mumbai", "state": "Maharashtra", "country": "India", "type": "Autonomous Engineering"},
    {"name": "Pune Institute of Computer Technology", "short": "PICT Pune", "city": "Pune", "state": "Maharashtra", "country": "India", "type": "Engineering College"},
    {"name": "RV College of Engineering", "short": "RVCE", "city": "Bengaluru", "state": "Karnataka", "country": "India", "type": "Autonomous Engineering"},
    {"name": "BMS College of Engineering", "short": "BMSCE", "city": "Bengaluru", "state": "Karnataka", "country": "India", "type": "Autonomous Engineering"},
    {"name": "MS Ramaiah Institute of Technology", "short": "MSRIT", "city": "Bengaluru", "state": "Karnataka", "country": "India", "type": "Autonomous Engineering"},
    {"name": "PES University", "short": "PESU", "city": "Bengaluru", "state": "Karnataka", "country": "India", "type": "Private University"},
    {"name": "Manipal Institute of Technology", "short": "MIT Manipal", "city": "Manipal", "state": "Karnataka", "country": "India", "type": "Deemed University"},
    {"name": "Visvesvaraya Technological University", "short": "VTU Belagavi", "city": "Belagavi", "state": "Karnataka", "country": "India", "type": "State University"},
    {"name": "Thapar Institute of Engineering and Technology", "short": "TIET", "city": "Patiala", "state": "Punjab", "country": "India", "type": "Deemed University"},
    {"name": "Chandigarh University", "short": "CU Mohali", "city": "Mohali", "state": "Punjab", "country": "India", "type": "Private University"},
    {"name": "Lovely Professional University", "short": "LPU", "city": "Phagwara", "state": "Punjab", "country": "India", "type": "Private University"},
    {"name": "Kalinga Institute of Industrial Technology", "short": "KIIT Bhubaneswar", "city": "Bhubaneswar", "state": "Odisha", "country": "India", "type": "Deemed University"},
    {"name": "Siksha 'O' Anusandhan", "short": "SOA University", "city": "Bhubaneswar", "state": "Odisha", "country": "India", "type": "Deemed University"},
    {"name": "Amity University", "short": "Amity Noida", "city": "Noida", "state": "Uttar Pradesh", "country": "India", "type": "Private University"},
    {"name": "Nirma University", "short": "Nirma", "city": "Ahmedabad", "state": "Gujarat", "country": "India", "type": "Private University"},
    {"name": "Dhirubhai Ambani Institute of Information and Communication Technology", "short": "DA-IICT", "city": "Gandhinagar", "state": "Gujarat", "country": "India", "type": "Private University"},
    {"name": "College of Engineering Trivandrum", "short": "CET Trivandrum", "city": "Thiruvananthapuram", "state": "Kerala", "country": "India", "type": "Government Engineering"},
    {"name": "Cochin University of Science and Technology", "short": "CUSAT", "city": "Kochi", "state": "Kerala", "country": "India", "type": "State University"},
    {"name": "Osmania University", "short": "OU Hyderabad", "city": "Hyderabad", "state": "Telangana", "country": "India", "type": "State University"},
    {"name": "Jawaharlal Nehru Technological University Hyderabad", "short": "JNTUH", "city": "Hyderabad", "state": "Telangana", "country": "India", "type": "State University"},
    {"name": "State Technical Institute", "short": "State Tech", "city": "National", "state": "India", "country": "India", "type": "Technical Institute"},
    {"name": "Advanced Institute of Technology", "short": "AIT", "city": "National", "state": "India", "country": "India", "type": "Technical Institute"},

    # --- International Universities ---
    {"name": "Massachusetts Institute of Technology", "short": "MIT", "city": "Cambridge", "state": "MA", "country": "USA", "type": "International University"},
    {"name": "Stanford University", "short": "Stanford", "city": "Stanford", "state": "CA", "country": "USA", "type": "International University"},
    {"name": "Carnegie Mellon University", "short": "CMU", "city": "Pittsburgh", "state": "PA", "country": "USA", "type": "International University"},
    {"name": "University of California, Berkeley", "short": "UC Berkeley", "city": "Berkeley", "state": "CA", "country": "USA", "type": "International University"},
    {"name": "Harvard University", "short": "Harvard", "city": "Cambridge", "state": "MA", "country": "USA", "type": "International University"},
    {"name": "Georgia Institute of Technology", "short": "Georgia Tech", "city": "Atlanta", "state": "GA", "country": "USA", "type": "International University"},
    {"name": "University of Illinois Urbana-Champaign", "short": "UIUC", "city": "Champaign", "state": "IL", "country": "USA", "type": "International University"},
    {"name": "University of Michigan", "short": "UMich", "city": "Ann Arbor", "state": "MI", "country": "USA", "type": "International University"},
    {"name": "University of Texas at Austin", "short": "UT Austin", "city": "Austin", "state": "TX", "country": "USA", "type": "International University"},
    {"name": "University of Washington", "short": "UW Seattle", "city": "Seattle", "state": "WA", "country": "USA", "type": "International University"},
    {"name": "University of Oxford", "short": "Oxford", "city": "Oxford", "state": "Oxfordshire", "country": "UK", "type": "International University"},
    {"name": "University of Cambridge", "short": "Cambridge", "city": "Cambridge", "state": "Cambridgeshire", "country": "UK", "type": "International University"},
    {"name": "Imperial College London", "short": "Imperial London", "city": "London", "state": "Greater London", "country": "UK", "type": "International University"},
    {"name": "University College London", "short": "UCL", "city": "London", "state": "Greater London", "country": "UK", "type": "International University"},
    {"name": "University of Edinburgh", "short": "Edinburgh", "city": "Edinburgh", "state": "Scotland", "country": "UK", "type": "International University"},
    {"name": "University of Toronto", "short": "U of T", "city": "Toronto", "state": "ON", "country": "Canada", "type": "International University"},
    {"name": "University of Waterloo", "short": "Waterloo", "city": "Waterloo", "state": "ON", "country": "Canada", "type": "International University"},
    {"name": "University of British Columbia", "short": "UBC", "city": "Vancouver", "state": "BC", "country": "Canada", "type": "International University"},
    {"name": "National University of Singapore", "short": "NUS", "city": "Singapore", "state": "Singapore", "country": "Singapore", "type": "International University"},
    {"name": "Nanyang Technological University", "short": "NTU Singapore", "city": "Singapore", "state": "Singapore", "country": "Singapore", "type": "International University"},
    {"name": "ETH Zurich", "short": "ETHZ", "city": "Zurich", "state": "Zurich", "country": "Switzerland", "type": "International University"},
    {"name": "Technical University of Munich", "short": "TUM", "city": "Munich", "state": "Bavaria", "country": "Germany", "type": "International University"},
    {"name": "University of Melbourne", "short": "UniMelb", "city": "Melbourne", "state": "VIC", "country": "Australia", "type": "International University"},
    {"name": "University of Sydney", "short": "USyd", "city": "Sydney", "state": "NSW", "country": "Australia", "type": "International University"},
    {"name": "University of Tokyo", "short": "UTokyo", "city": "Tokyo", "state": "Tokyo", "country": "Japan", "type": "International University"},
]

ACADEMIC_KEYWORDS = {
    "university", "institute", "college", "school", "academy", "polytechnic",
    "engineering", "technology", "technical", "vidyapeetham", "vidyalaya",
    "campus", "iit", "nit", "iiit", "mit", "bits", "vit", "srm", "psg", "tech",
}

INVALID_SPAM_TOKENS = {
    "test", "testing", "asdf", "qwerty", "abc", "xyz", "none", "null", "na", "n/a",
    "demo", "sample", "fake", "unknown", "college", "university", "school",
}


def seed_college_directory(db: Session) -> int:
    """Seed verified India & international colleges into CollegeDirectory if missing."""
    from app.models.admin import CollegeDirectory

    existing_names = {
        row[0].strip().lower()
        for row in db.query(CollegeDirectory.name).all()
        if row[0]
    }
    added = 0
    for item in VERIFIED_COLLEGES:
        if item["name"].strip().lower() not in existing_names:
            db.add(CollegeDirectory(
                name=item["name"],
                short_name=item.get("short"),
                city=item.get("city"),
                state=item.get("state"),
                country=item.get("country", "India"),
                institution_type=item.get("type", "University / College"),
                is_verified=True,
            ))
            existing_names.add(item["name"].strip().lower())
            added += 1
    if added > 0:
        db.commit()
    return added


def search_colleges(
    query: str = "",
    limit: int = 15,
    country: Optional[str] = None,
    db: Optional[Session] = None,
) -> List[Dict[str, object]]:
    """Search colleges by name, short code, city, state, or country."""
    q = (query or "").strip()
    country_filter = (country or "").strip().lower()

    if db is not None and hasattr(db, "query"):
        from app.models.admin import CollegeDirectory

        stmt = db.query(CollegeDirectory)
        if country_filter == "india":
            stmt = stmt.filter(CollegeDirectory.country.ilike("India"))
        elif country_filter == "international":
            stmt = stmt.filter(~CollegeDirectory.country.ilike("India"))
        elif country_filter and country_filter != "all":
            stmt = stmt.filter(CollegeDirectory.country.ilike(f"%{country_filter}%"))

        if q:
            like_q = f"%{q}%"
            stmt = stmt.filter(
                or_(
                    CollegeDirectory.name.ilike(like_q),
                    CollegeDirectory.short_name.ilike(like_q),
                    CollegeDirectory.city.ilike(like_q),
                    CollegeDirectory.state.ilike(like_q),
                    CollegeDirectory.country.ilike(like_q),
                )
            )

        rows = (
            stmt.order_by(CollegeDirectory.is_verified.desc(), CollegeDirectory.name.asc())
            .limit(limit)
            .all()
        )
        if rows:
            return [
                {
                    "id": r.id,
                    "name": r.name,
                    "short": r.short_name or "",
                    "city": r.city or "",
                    "state": r.state or "",
                    "country": r.country or "India",
                    "type": r.institution_type or "University / College",
                    "verified": bool(r.is_verified),
                }
                for r in rows
            ]

    q_low = q.lower()
    results: List[Dict[str, object]] = []
    for item in VERIFIED_COLLEGES:
        item_country = (item.get("country") or "India").lower()
        if country_filter == "india" and item_country != "india":
            continue
        if country_filter == "international" and item_country == "india":
            continue
        haystack = f"{item['name']} {item.get('short', '')} {item.get('city', '')} {item.get('state', '')} {item.get('country', '')}".lower()
        if not q_low or q_low in haystack:
            results.append({**item, "verified": True})
            if len(results) >= limit:
                break
    return results


def is_verified_college(name: str, db: Optional[Session] = None) -> bool:
    cleaned = (name or "").strip().lower()
    if not cleaned:
        return False
    if db is not None and hasattr(db, "query"):
        from app.models.admin import CollegeDirectory

        found = (
            db.query(CollegeDirectory)
            .filter(
                or_(
                    CollegeDirectory.name.ilike(cleaned),
                    CollegeDirectory.short_name.ilike(cleaned),
                )
            )
            .first()
        )
        if found:
            return True
    for item in VERIFIED_COLLEGES:
        if cleaned == item["name"].lower() or cleaned == item["short"].lower():
            return True
    return False


def validate_college_name(
    name: Optional[str],
    db: Optional[Session] = None,
) -> Tuple[Optional[str], Optional[str]]:
    """
    Validate a college/university name.
    Returns (normalized_name, error_message).
    """
    if name is None:
        return None, None

    cleaned = re.sub(r"\s+", " ", name).strip()
    if not cleaned:
        return None, None

    if len(cleaned) < 3:
        return None, "College/University name must be at least 3 characters."

    if not re.search(r"[A-Za-z]{2,}", cleaned):
        return None, "Please enter a valid college or university name (letters required)."

    alpha_only = re.sub(r"[^a-z]", "", cleaned.lower())
    if len(set(alpha_only)) <= 2 and len(alpha_only) >= 4:
        return None, "Please enter a genuine college or university name."

    low = cleaned.lower()
    if low in INVALID_SPAM_TOKENS:
        return None, "Please select or enter a specific, valid college or university name."

    if re.search(r"\d{3,}", cleaned) and not is_verified_college(cleaned, db=db):
        return None, "College name cannot contain random number sequences."

    if is_verified_college(cleaned, db=db):
        return cleaned, None

    words = [w for w in re.split(r"[\s,.-]+", low) if w]
    has_academic_keyword = any(w in ACADEMIC_KEYWORDS for w in words)
    if len(words) < 2 and not has_academic_keyword:
        return (
            None,
            "Please select a verified college from the suggestions or enter a full institution name (e.g., 'Anna University').",
        )

    return cleaned, None
