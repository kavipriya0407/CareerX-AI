import re
from typing import Dict, List, Optional, Tuple


VERIFIED_COLLEGES: List[Dict[str, str]] = [
    {"name": "Indian Institute of Technology Madras", "short": "IIT Madras", "city": "Chennai", "country": "India"},
    {"name": "Indian Institute of Technology Delhi", "short": "IIT Delhi", "city": "New Delhi", "country": "India"},
    {"name": "Indian Institute of Technology Bombay", "short": "IIT Bombay", "city": "Mumbai", "country": "India"},
    {"name": "Indian Institute of Technology Kanpur", "short": "IIT Kanpur", "city": "Kanpur", "country": "India"},
    {"name": "Indian Institute of Technology Kharagpur", "short": "IIT Kharagpur", "city": "Kharagpur", "country": "India"},
    {"name": "Indian Institute of Technology Roorkee", "short": "IIT Roorkee", "city": "Roorkee", "country": "India"},
    {"name": "Indian Institute of Technology Guwahati", "short": "IIT Guwahati", "city": "Guwahati", "country": "India"},
    {"name": "Indian Institute of Technology Hyderabad", "short": "IIT Hyderabad", "city": "Hyderabad", "country": "India"},
    {"name": "National Institute of Technology Tiruchirappalli", "short": "NIT Trichy", "city": "Tiruchirappalli", "country": "India"},
    {"name": "National Institute of Technology Karnataka", "short": "NIT Surathkal", "city": "Mangalore", "country": "India"},
    {"name": "National Institute of Technology Warangal", "short": "NIT Warangal", "city": "Warangal", "country": "India"},
    {"name": "National Institute of Technology Rourkela", "short": "NIT Rourkela", "city": "Rourkela", "country": "India"},
    {"name": "National Institute of Technology Calicut", "short": "NIT Calicut", "city": "Kozhikode", "country": "India"},
    {"name": "International Institute of Information Technology Hyderabad", "short": "IIIT Hyderabad", "city": "Hyderabad", "country": "India"},
    {"name": "International Institute of Information Technology Bangalore", "short": "IIIT Bangalore", "city": "Bengaluru", "country": "India"},
    {"name": "Birla Institute of Technology and Science, Pilani", "short": "BITS Pilani", "city": "Pilani", "country": "India"},
    {"name": "Anna University", "short": "CEG Anna University", "city": "Chennai", "country": "India"},
    {"name": "Madras Institute of Technology", "short": "MIT Anna University", "city": "Chennai", "country": "India"},
    {"name": "PSG College of Technology", "short": "PSG Tech", "city": "Coimbatore", "country": "India"},
    {"name": "VSB Engineering College", "short": "VSBEC", "city": "Karur", "country": "India"},
    {"name": "Coimbatore Institute of Technology", "short": "CIT Coimbatore", "city": "Coimbatore", "country": "India"},
    {"name": "Sri Sivasubramaniya Nadar College of Engineering", "short": "SSN College of Engineering", "city": "Chennai", "country": "India"},
    {"name": "Thiagarajar College of Engineering", "short": "TCE Madurai", "city": "Madurai", "country": "India"},
    {"name": "Vellore Institute of Technology", "short": "VIT Vellore", "city": "Vellore", "country": "India"},
    {"name": "SRM Institute of Science and Technology", "short": "SRMIST", "city": "Chennai", "country": "India"},
    {"name": "Amrita Vishwa Vidyapeetham", "short": "Amrita University", "city": "Coimbatore", "country": "India"},
    {"name": "Sathyabama Institute of Science and Technology", "short": "Sathyabama", "city": "Chennai", "country": "India"},
    {"name": "SASTRA Deemed University", "short": "SASTRA", "city": "Thanjavur", "country": "India"},
    {"name": "Kalasalingam Academy of Research and Education", "short": "KARE", "city": "Krishnankoil", "country": "India"},
    {"name": "Kumaraguru College of Technology", "short": "KCT Coimbatore", "city": "Coimbatore", "country": "India"},
    {"name": "Bannari Amman Institute of Technology", "short": "BIT Sathy", "city": "Sathyamangalam", "country": "India"},
    {"name": "Kongu Engineering College", "short": "KEC Erode", "city": "Erode", "country": "India"},
    {"name": "Jadavpur University", "short": "JU Kolkata", "city": "Kolkata", "country": "India"},
    {"name": "Delhi Technological University", "short": "DTU", "city": "New Delhi", "country": "India"},
    {"name": "Netaji Subhas University of Technology", "short": "NSUT", "city": "New Delhi", "country": "India"},
    {"name": "University of Delhi", "short": "DU", "city": "New Delhi", "country": "India"},
    {"name": "University of Mumbai", "short": "MU", "city": "Mumbai", "country": "India"},
    {"name": "COEP Technological University", "short": "COEP Pune", "city": "Pune", "country": "India"},
    {"name": "Veermata Jijabai Technological Institute", "short": "VJTI Mumbai", "city": "Mumbai", "country": "India"},
    {"name": "RV College of Engineering", "short": "RVCE", "city": "Bengaluru", "country": "India"},
    {"name": "BMS College of Engineering", "short": "BMSCE", "city": "Bengaluru", "country": "India"},
    {"name": "PES University", "short": "PESU", "city": "Bengaluru", "country": "India"},
    {"name": "Manipal Institute of Technology", "short": "MIT Manipal", "city": "Manipal", "country": "India"},
    {"name": "Thapar Institute of Engineering and Technology", "short": "TIET", "city": "Patiala", "country": "India"},
    {"name": "Visvesvaraya Technological University", "short": "VTU Belagavi", "city": "Belagavi", "country": "India"},
    {"name": "State Technical Institute", "short": "State Tech", "city": "National", "country": "India"},
    {"name": "Advanced Institute of Technology", "short": "AIT", "city": "National", "country": "India"},
    {"name": "Massachusetts Institute of Technology", "short": "MIT", "city": "Cambridge", "country": "USA"},
    {"name": "Stanford University", "short": "Stanford", "city": "Stanford", "country": "USA"},
    {"name": "Carnegie Mellon University", "short": "CMU", "city": "Pittsburgh", "country": "USA"},
    {"name": "University of California, Berkeley", "short": "UC Berkeley", "city": "Berkeley", "country": "USA"},
    {"name": "Georgia Institute of Technology", "short": "Georgia Tech", "city": "Atlanta", "country": "USA"},
    {"name": "University of Oxford", "short": "Oxford", "city": "Oxford", "country": "UK"},
    {"name": "University of Cambridge", "short": "Cambridge", "city": "Cambridge", "country": "UK"},
    {"name": "National University of Singapore", "short": "NUS", "city": "Singapore", "country": "Singapore"},
    {"name": "Nanyang Technological University", "short": "NTU Singapore", "city": "Singapore", "country": "Singapore"},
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


def search_colleges(query: str = "", limit: int = 12) -> List[Dict[str, object]]:
    """Search verified colleges by full name, short alias, or city."""
    q = (query or "").strip().lower()
    results: List[Dict[str, object]] = []
    for item in VERIFIED_COLLEGES:
        haystack = f"{item['name']} {item['short']} {item['city']} {item['country']}".lower()
        if not q or q in haystack:
            results.append({**item, "verified": True})
            if len(results) >= limit:
                break
    return results


def is_verified_college(name: str) -> bool:
    cleaned = (name or "").strip().lower()
    if not cleaned:
        return False
    for item in VERIFIED_COLLEGES:
        if cleaned == item["name"].lower() or cleaned == item["short"].lower():
            return True
    return False


def validate_college_name(name: Optional[str]) -> Tuple[Optional[str], Optional[str]]:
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

    # Reject repeated single-character spam like "aaaaaa" or "xxxxxx"
    alpha_only = re.sub(r"[^a-z]", "", cleaned.lower())
    if len(set(alpha_only)) <= 2 and len(alpha_only) >= 4:
        return None, "Please enter a genuine college or university name."

    low = cleaned.lower()
    if low in INVALID_SPAM_TOKENS:
        return None, "Please select or enter a specific, valid college or university name."

    # Reject gibberish digits+letters like "test123" or "college999"
    if re.search(r"\d{3,}", cleaned) and not is_verified_college(cleaned):
        return None, "College name cannot contain random number sequences."

    if is_verified_college(cleaned):
        return cleaned, None

    words = [w for w in re.split(r"[\s,.-]+", low) if w]
    has_academic_keyword = any(w in ACADEMIC_KEYWORDS for w in words)
    if len(words) < 2 and not has_academic_keyword:
        return (
            None,
            "Please select a verified college from the suggestions or enter a full institution name (e.g., 'Anna University').",
        )

    return cleaned, None
