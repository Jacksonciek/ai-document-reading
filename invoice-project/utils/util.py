def clean_value_to_float(value_str: str) -> float:
    """Convert a numeric string to ``float`` after removing any ``-`` sign."""

    try:
        cleaned = value_str.replace("-", "").strip()
        return float(cleaned)
    except (ValueError, TypeError):
        return 0.0


def value_to_float_keep_sign(value_str: str) -> float:
    """Convert a numeric string to ``float`` while preserving the sign."""

    try:
        cleaned = value_str.strip()
        return float(cleaned)
    except (ValueError, TypeError):
        return 0.0


def parse_company_names(arg_values) -> list[str]:
    """Parse comma separated or repeated company_name query parameters.

    The ``arg_values`` parameter can be a single string or a list of strings
    (as returned by ``request.args.getlist``). Each value may itself contain
    comma separated company names. The function returns a list of cleaned
    company name strings without empty entries.
    """

    if not arg_values:
        return []

    # Ensure arg_values is a list for unified processing
    if isinstance(arg_values, str):
        arg_values = [arg_values]

    results: list[str] = []
    for value in arg_values:
        if not value:
            continue
        parts = [p.strip() for p in value.split(",")]
        results.extend([p for p in parts if p])

    return results
