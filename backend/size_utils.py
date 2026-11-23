ALLOWED_SIZES = ("XS", "S", "M", "L", "XL")
SIZE_ORDER = list(ALLOWED_SIZES)


def normalize_usual_size(value: str | None) -> str | None:
    if value is None:
        return None
    size = value.strip().upper()
    if not size:
        return None
    if size not in ALLOWED_SIZES:
        raise ValueError("usual_size must be one of XS, S, M, L, XL")
    return size


def recommend_product_size(
    usual_size: str | None,
    *,
    size_up: bool,
    available: list[str],
) -> str | None:
    if not available:
        return None
    if "FREE" in available:
        return "FREE"
    if not usual_size:
        return available[0]

    pick = usual_size
    if size_up and usual_size in SIZE_ORDER:
        idx = SIZE_ORDER.index(usual_size)
        pick = SIZE_ORDER[min(idx + 1, len(SIZE_ORDER) - 1)]

    if pick in available:
        return pick

    # nearest available size in catalog order
    if pick in SIZE_ORDER:
        pick_idx = SIZE_ORDER.index(pick)
        ranked = sorted(
            [s for s in available if s in SIZE_ORDER],
            key=lambda s: abs(SIZE_ORDER.index(s) - pick_idx),
        )
        if ranked:
            return ranked[0]

    return available[0]
