"""Semantic tag groups (docs/TAG_GROUPS.md): which kind of tag is `long_hair`, `thighhighs`, `cowgirl_position`?

A tag's group comes from, in order:
  1. app/data/tag_groups.json   explicit map, tag name -> group slug (drafted by scripts/seed_tag_groups.py, then hand-reviewed)
  2. RULES                      name patterns for the long tail
  3. "other"
"""

import json
import os
import re
from functools import lru_cache
from typing import Optional

# Section order on the post page. Slugs are stable, names can change.
GROUPS = [
    ("subject", "People"),
    ("hair", "Hair"),
    ("face", "Face and expression"),
    ("body", "Body, nudity and pose"),
    ("clothing", "Clothing"),
    ("accessories", "Accessories"),
    ("acts", "Acts and fluids"),
    ("presentation", "Setting and presentation"),
    ("meta", "Source and post"),
    ("other", "Other"),
]
SLUGS = [s for s, _ in GROUPS]

# Decisions made by hand where the Danbooru wiki pages disagree with us or do not cover the tag. Wins over the wiki pages.
_M = {
    "subject": """solo_focus male_focus multiple_boys multiple_girls office_lady fat_man old_man ugly_man faceless_male milf
        couple siblings mature_female 1other genderswap employee teacher nurse bride maid police policewoman elf
        ninja virtual_youtuber clone interracial interspecies vampire age_difference magical_girl race_queen
        manly FFM old hilichurl yuri""",
    "face": """looking_at_viewer ahegao teeth fangs heavy_breathing breath trembling facial_mark tongue lips red_lips forehead
        eyepatch ear_piercing""",
    "body": """breasts feet tail armpits bare_shoulders cleavage barefoot collarbone veins mole horns toned
        breasts_squeezed_together mole_under_eye muscle muscular tattoo animal_ear_fluff facial_hair beard
        mustache bald fat pregnant scar ass_focus pale_skin dark-skinned_male dark-skinned_female pubic_hair
        male_pubic_hair female_pubic_hair clitoris breasts_out areola_slip no_bra topless urethra
        clothed_female_nude_male pubic_tattoo penis erection anus testicles veiny_penis large_penis uterus bulge
        covered_nipples nipple_piercing nipple_rings nipple_bar on_side legs_up bent_over sleeping
        partially_submerged lifted_by_self facing_away pole_dancing""",
    "clothing": """bikini swimsuit panties bra latex off_shoulder garter_belt detached_sleeves collared_shirt sash underwear
        uniform evening_gown microkini highleg see-through thighhighs pantyhose shoulder_armor leather
        bikini_top_lift official_alternate_costume shirt_tucked_in plugsuit bikini_top_only hooters jersey
        single_thighhigh skin_tight strapless formal meme_attire elbow_pads pauldrons off-shoulder_sweater
        sweater corset turtleneck cape frills fur_trim suspenders ascot sailor_collar""",
    "accessories": """earrings glasses choker necklace necktie belt bow hat collar gloves elbow_gloves jewelry hair_ornament
        hair_ribbon hairband hair_flower halo black_belt black_nails red_nails interface_headset hairclip
        hair_bow scrunchie headband hair_stick hair_bobbles piercing blindfold necktie_between_breasts""",
    "acts": """sex vaginal anal fingering masturbation paizuri breast_sucking nursing_handjob footjob grabbing
        grabbing_another's_breast grabbing_own_breast ass_grab kiss french_kiss top-down_bottom-up folded orgasm
        female_orgasm milking butt_plug toys shared_bathing mixed-sex_bathing bound dildo vibrator rope
        guiding_hand leash hitachi_magic_wand chain red_rope dildo_riding arm_grab restrained sheet_grab
        after_kiss grabbing_another's_hair nipple_stimulation guided_breast_grab groping nipple_tweak hug
        holding_hands hand_on_another's_head ass-to-ass nipple-to-nipple fellatio_gesture leg_lock
        grabbing_own_ass spread_ass vibrator_on_nipple wet facial internal_cumshot female_ejaculation""",
    "presentation": """pillow curtains bed lamp sky desk phone window tree bar bed_sheet rock towel couch palm_tree gym chalkboard car
        grass steam cellphone sword sport scifi christmas workout recording military dungeon pov selfie""",
    "meta": """manhwa cel-ga video""",
}
# Custom tags with spaces in their names.
_M_SPACED = {
    "presentation": ["love hotel", "street corner", "boxing ring"],
    "body": ["sex tattoo"],
    "subject": ["arabian girl"],
    "meta": ["voting winner", "code geass style"],
}
MANUAL = {tag: group for group, tags in _M.items() for tag in tags.split()}
MANUAL.update({tag: group for group, tags in _M_SPACED.items() for tag in tags})

# Tags that always go to this group, whatever the wiki says (`cum_on_hair` is on the hair page, but it is a fluid).
OVERRIDES = [
    (
        r"^from_(above|below|behind|side)$|^pov|^female_pov|^upper_body$|^cowboy_shot|^dutch_angle|^close-up|"
        r"^head_out_of_frame|^motion_lines|^blurry|^x-ray$|^cross-section$|^out-of-frame_censoring$",
        "presentation",
    ),
    (
        r"_(aside|lift|pull)$|^open_(?!mouth|door|eyes|window)|^naked_|cutout$|outfit$|^sleeveless|^unzipped|^midriff|"
        r"^strap_slip|^side_slit|^center_opening|^undressing|^hip_vent|^underwear_only|^sweater",
        "clothing",
    ),
    (r"^cum($|_)|_cum$|^cumdrip|^cumshot|^precum|saliva|^sweat(?!er)|_juice$|^drool|^ejaculation|^lactation|^breast_milk|^squirting", "acts"),
]

# (pattern, group), first match wins. Applied to tags the explicit map does not have.
RULES = [
    (r"nipple|^nude|_nude$|_censor|^censor|^uncensored|pubic_hair|^no_(bra|panties)$|^topless|^bottomless", "body"),
    (r"^\dgirls?$|^\dboys?$|^multiple_(girls|boys|views|others)|^solo$|^hetero$|^yuri|^yaoi|^1other", "subject"),
    (
        r"_sex$|^sex_|_position$|job$|^fellatio|^licking|^grabbing|_penetration$|^anal|^vaginal|^oral|^penis_(on|between|in)|^kiss|"
        r"^sex_toy|^masturbat",
        "acts",
    ),
    (r"dildo|vibrator|magic_wand|butt_plug|(^|_)rope$|^leash|bondage|^bdsm|^restrain", "acts"),
    (r"girl$|^beastgirl|^monster_girl", "subject"),
    (r"_tattoo$|^tattoo", "body"),
    (r"^(arm|leg|chest|body|armpit)_hair$|^hairy$|(^|_)moles?($|_)|^freckles|^scar|piercing", "body"),
    (r"hairband|hairpin|hair_(ornament|bow|ribbon|flower|clip|stick|tie)|scrunchie|_mask$|_veil$", "accessories"),
    (r"(^|_)hair($|_)|bangs$|braid|ponytail|twintails|ahoge|sidelocks|^hair", "hair"),
    (r"_eyes$|^eyes_|eyebrows|_pupils$|^tongue|_mouth$|_lips$|^lips$|^blush|smile|^looking_|^open_mouth|expression", "face"),
    (
        r"sailor_collar|_tank_top$|camisole|corset|cloak|capelet|hakama|garter|bowtie|buruma|armor|pauldron|gauntlet|undershirt|_(dress|shirt|skirt|pants|shorts|jacket|coat|bra|panties|bikini|swimsuit|leotard|uniform|socks|"
        r"thighhighs|pantyhose|kimono|sweater|hoodie|apron|bodysuit|legwear|clothes|clothing|lingerie|stockings|vest|cape)$|"
        r"^torn_|^open_(?!mouth|door|eyes|window)|^clothes_|^wet_clothes",
        "clothing",
    ),
    (r"_nails$|nail_polish|_belt$|_necktie$", "accessories"),
    (r"_(glasses|earrings|necklace|choker|hat|ribbon|bow|collar|bracelet|ring|scarf|headband|jewelry|gloves|headwear|footwear)$", "accessories"),
    (r"^from_|_view$|^pov|^upper_body|^cowboy_shot|^dutch_angle|^close-up|^head_out_of_frame|^motion_lines|^blurry|^x-ray|^out-of-frame", "presentation"),
    (r"^on_(back|side|stomach)|_legs$|^spread_|^lying|^sitting|^standing|^kneeling|^all_fours", "body"),
    (r"^holding_|_flower$|^plant|^potted_plant|^bush$|^sand$|^candle|_towel$", "presentation"),
    (r"^on_(bed|couch)|^indoors$|^outdoors$|_(room|bed|house|beach|window|sky|chair|door|wall|floor|table|desk)$|^night$|^day$|^chair$", "presentation"),
    (r"_breasts$|_skin$|^navel|^thighs|^ass$|_ass$|_(arms|legs|thighs|hands)$|_tail$|^tail$|_ears$|^horns$|_horns$", "body"),
]
_COMPILED = [(re.compile(p), g) for p, g in RULES]


def by_override(name: str) -> Optional[str]:
    for pattern, group in OVERRIDES:
        if re.search(pattern, name):
            return group
    return None


def by_rule(name: str) -> Optional[str]:
    for pattern, group in _COMPILED:
        if pattern.search(name):
            return group
    return None


@lru_cache(maxsize=1)
def explicit_map() -> dict:
    path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "tag_groups.json")
    if not os.path.exists(path):
        return dict(MANUAL)
    with open(path) as f:
        return json.load(f)


def group_of(name: str) -> str:
    return explicit_map().get(name) or by_override(name) or by_rule(name) or "other"


def group_list() -> list:
    """The groups in section order, for the client."""
    return [{"slug": slug, "name": name} for slug, name in GROUPS]
