"""Style tag ids for each catalog product.

The ids are the same ones a member can save (style_tags.py). A product detail
page uses the overlap to recommend one product.
"""

PRODUCT_STYLES: dict[int, tuple[str, ...]] = {
    1: ("overfit", "street", "kpop", "minimal"),
    7: ("overfit", "kpop", "minimal", "sporty"),
    15: ("cargo", "street", "overfit", "hiphop"),
    16: ("crop", "sporty", "y2k", "hiphop"),
    17: ("cargo", "street", "allblack", "crop", "hiphop"),
    18: ("lovely", "girly", "sporty", "kpop"),
    19: ("lovely", "girly", "kpop", "y2k"),
    20: ("lovely", "girly", "kpop"),
    21: ("y2k", "street", "hiphop"),
    23: ("sporty", "kpop", "y2k", "hiphop"),
    24: ("cargo", "street", "minimal"),
    25: ("crop", "y2k", "sporty", "street"),
    26: ("cargo", "street", "hiphop"),
    27: ("sporty", "hiphop", "y2k", "street"),
    28: ("cargo", "girly", "lovely", "kpop"),
    29: ("street", "hiphop", "kpop", "overfit", "cargo"),
    30: ("street", "hiphop", "kpop", "overfit"),
    31: ("street", "hiphop", "kpop", "overfit", "cargo"),
    32: ("street", "hiphop", "kpop", "cargo", "overfit"),
}


def styles_for(product_id: int) -> list[str]:
    return list(PRODUCT_STYLES.get(product_id, ()))
