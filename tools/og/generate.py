#!/usr/bin/env python3
"""Generate 1200x630 social sharing images (og:image) for the site.

Each card is an HTML page rendered to PNG with headless Google Chrome.
Images are written to assets/images/og/<slug>.png.

Usage:
    python3 tools/og/generate.py            # every card
    python3 tools/og/generate.py the-imposter mistaken-identity

To add a card for a new essay, add an entry to CARDS (and, if you like,
a motif to MOTIFS), run the script, then point the page's og:image,
twitter:card and JSON-LD "image" at the new file.
"""

import html
import os
import subprocess
import sys
import tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "assets", "images", "og")
CHROME = os.environ.get(
    "CHROME", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
)

SERIES = "The Problems We Have Normalised"

CARDS = [
    {
        "slug": "the-imposter",
        "kicker": f"{SERIES} · Part 2 of 4",
        "series_part": 2,
        "title": "The Imposter",
        "lede": "Titles without growth, appointments won through connections, "
        "and the standards we excuse in ourselves.",
        "meta": "Dec 20, 2026 · 7 min read",
        "motif": "imposter",
    },
    {
        "slug": "mistaken-identity",
        "kicker": f"{SERIES} · Part 1 of 4",
        "series_part": 1,
        "title": "Mistaken Identity",
        "lede": "Graduates in the wrong jobs, people desperate for any work, "
        "and positions filled without the preparation to perform.",
        "meta": "Dec 20, 2026 · 6 min read",
        "motif": "loop",
    },
    {
        "slug": "lose-yourself",
        "kicker": "Essay",
        "title": "Lose Yourself: The Courage to Risk Everything",
        "lede": "What Eminem’s Lose Yourself teaches about risk, failure, "
        "and taking a chance on yourself.",
        "meta": "Oct 15, 2026 · 2 min read",
        "motif": "leap",
    },
    {
        "slug": "the-pain-of-unequal-love",
        "kicker": "Essay",
        "title": "The Pain of Unequal Love",
        "lede": "When you give your best and receive the bare minimum.",
        "meta": "Oct 9, 2026 · 14 min read",
        "motif": "hearts",
    },
    {
        "slug": "happy-international-boyfriend-day-i-guess",
        "kicker": "Essay",
        "title": "Happy International Boyfriend Day, I Guess",
        "lede": "The day passed with barely any buzz. What our reactions reveal "
        "about validation, double standards, and accountability.",
        "meta": "Oct 3, 2026 · 7 min read",
        "motif": "calendar",
    },
    {
        "slug": "the-choices-of-our-subconscious",
        "kicker": "Essay",
        "title": "The Choices of Our Subconscious",
        "lede": "A quiet taxi ride, two grieving strangers, and the small, "
        "repeated choices that slowly become who we are.",
        "meta": "Sep 28, 2026 · 5 min read",
        "motif": "road",
    },
    {
        "slug": "engineering-in-the-agentic-era",
        "kicker": "Essay",
        "title": "Engineering in the Agentic Era",
        "lede": "A question from Gabriel got me thinking about how quickly "
        "software development is changing.",
        "meta": "Sep 7, 2026 · 9 min read",
        "motif": "agents",
    },
    {
        "slug": "the-dream-they-promised-us",
        "kicker": "Essay",
        "title": "The Dream They Promised Us",
        "lede": "Study hard, earn the degree, get the job. For most of us, "
        "reality told a very different story.",
        "meta": "Sep 7, 2026 · 5 min read",
        "motif": "script",
    },
    {
        "slug": "writing",
        "kicker": "Writing",
        "title": "Essays &amp; notes",
        "raw_title": True,
        "lede": "On software, teaching, and building a life on your own terms.",
        "meta": "By Carlos S. Nah, Jr",
        "motif": "pages",
    },
    {
        "slug": "home",
        "kicker": "Software engineer · Instructor · Writer",
        "title": "Carlos S. Nah, Jr",
        "lede": "Building useful things and teaching others to do the same, "
        "from Monrovia, Liberia.",
        "meta": "MrHumble · ra9.github.io",
        "motif": "portrait",
    },
]

# Each motif is the inside of a 400x400 SVG.
HEART = (
    "M24 42 C24 42 2 28 2 15 A11 11 0 0 1 24 10 "
    "A11 11 0 0 1 46 15 C46 28 24 42 24 42 Z"
)


def pills(names, cx, cy, rx, ry, faded=()):
    import math

    out = []
    for i, name in enumerate(names):
        a = -math.pi / 2 + i * 2 * math.pi / len(names)
        x = cx + rx * math.cos(a)
        y = cy + ry * math.sin(a)
        w = len(name) * 9.4 + 34
        op = 0.35 if i in faded else 1
        out.append(
            f'<g transform="translate({x:.1f} {y:.1f})" opacity="{op}">'
            f'<rect x="{-w / 2:.1f}" y="-19" width="{w:.1f}" height="38" rx="19" '
            f'fill="#1f2937" stroke="#818cf8" stroke-width="2"/>'
            f'<text y="6" text-anchor="middle" class="m">{name}</text></g>'
        )
    return "".join(out)


MOTIFS = {
    "loop": """
        <ellipse cx="200" cy="200" rx="176" ry="128" fill="none" stroke="#fb7185"
            stroke-width="5" stroke-dasharray="2 14" stroke-linecap="round"/>
        <line x1="200" y1="72" x2="200" y2="328" stroke="#34d399" stroke-width="4"
            stroke-dasharray="10 10"/>
        <circle cx="200" cy="200" r="62" fill="#0f2a26" stroke="#34d399" stroke-width="3"/>
        <text x="200" y="194" text-anchor="middle" class="m b">Root</text>
        <text x="200" y="220" text-anchor="middle" class="m b">cause</text>
        <circle cx="200" cy="72" r="13" fill="#1f2937" stroke="#fb7185" stroke-width="3"/>
        <circle cx="376" cy="200" r="13" fill="#1f2937" stroke="#fb7185" stroke-width="3"/>
        <circle cx="24" cy="200" r="13" fill="#1f2937" stroke="#fb7185" stroke-width="3"/>
        <circle cx="200" cy="328" r="16" fill="#0f2a26" stroke="#34d399" stroke-width="3"/>
        <circle cx="325" cy="110" r="9" fill="#fff" filter="url(#glow)"/>
    """,
    "imposter": """
        <circle cx="200" cy="200" r="170" fill="url(#spot)"/>
        <circle cx="200" cy="160" r="34" fill="#cbd5e1"/>
        <rect x="158" y="204" width="84" height="96" rx="36" fill="#cbd5e1"/>
    """
    + pills(
        ["Scholar", "Revolutionary", "Speaker", "Journalist", "Artist", "DJ"],
        200,
        205,
        118,
        168,
        faded=(2, 4),
    ),
    "leap": """
        <rect x="0" y="270" width="130" height="130" rx="6" fill="#1f2937"/>
        <rect x="270" y="200" width="130" height="200" rx="6" fill="#1f2937"/>
        <path d="M118 262 Q205 0 292 194" fill="none" stroke="#818cf8"
            stroke-width="4" stroke-dasharray="3 12" stroke-linecap="round"/>
        <g transform="translate(205 120) rotate(18)">
            <circle cy="-30" r="14" fill="#cbd5e1"/>
            <rect x="-11" y="-12" width="22" height="42" rx="10" fill="#cbd5e1"/>
        </g>
        <text x="200" y="352" text-anchor="middle" class="m" style="font-size:54px;fill:#334155">?</text>
        <circle cx="330" cy="60" r="4" fill="#fbbf24"/>
        <circle cx="360" cy="96" r="3" fill="#fbbf24"/>
        <circle cx="300" cy="40" r="2.5" fill="#fbbf24"/>
    """,
    "hearts": "".join(
        f'<g transform="translate(70 {300 - i * 52})"><path d="{HEART}" fill="#818cf8" '
        f'opacity="{1 - i * 0.08:.2f}"/></g>'
        for i in range(6)
    )
    + f"""
        <g transform="translate(270 300)"><path d="{HEART}" fill="none"
            stroke="#fb7185" stroke-width="3"/></g>
        <line x1="40" y1="362" x2="360" y2="362" stroke="#334155" stroke-width="3"/>
        <text x="94" y="392" text-anchor="middle" class="mono">GIVEN</text>
        <text x="294" y="392" text-anchor="middle" class="mono">RECEIVED</text>
    """,
    "calendar": f"""
        <rect x="80" y="60" width="240" height="260" rx="22" fill="#111827"
            stroke="#334155" stroke-width="3"/>
        <path d="M80 82 Q80 60 102 60 H298 Q320 60 320 82 V116 H80 Z" fill="rgba(251,113,133,0.3)"/>
        <text x="200" y="98" text-anchor="middle" class="mono" style="fill:#fecdd3">OCTOBER</text>
        <text x="200" y="236" text-anchor="middle" class="m b" style="font-size:110px">3</text>
        <g transform="translate(176 258)"><path d="{HEART}" fill="none" stroke="#fb7185" stroke-width="3"/></g>
        <rect x="250" y="300" width="120" height="58" rx="18" fill="#1f2937" stroke="#334155" stroke-width="2"/>
        <circle cx="286" cy="329" r="5" fill="#7d8b9f"/>
        <circle cx="310" cy="329" r="5" fill="#7d8b9f"/>
        <circle cx="334" cy="329" r="5" fill="#7d8b9f"/>
    """,
    "road": """
        <path id="road" d="M20 380 C120 380 80 250 200 240 S300 120 380 30"
            fill="none" stroke="#1f2937" stroke-width="44" stroke-linecap="round"/>
        <path d="M20 380 C120 380 80 250 200 240 S300 120 380 30" fill="none"
            stroke="#818cf8" stroke-width="5" stroke-linecap="round"
            stroke-dasharray="1 22 1 16 1 11 1 7 1 4 1 2 400"/>
        <g transform="translate(196 236) rotate(-28)">
            <rect x="-30" y="-16" width="60" height="32" rx="9" fill="#fbbf24"/>
            <rect x="-14" y="-12" width="22" height="24" rx="4" fill="#0b1120" opacity="0.55"/>
        </g>
    """,
    "agents": """
        <rect x="20" y="70" width="290" height="230" rx="16" fill="#111827"
            stroke="#334155" stroke-width="3"/>
        <circle cx="46" cy="96" r="6" fill="#fb7185"/>
        <circle cx="66" cy="96" r="6" fill="#fbbf24"/>
        <circle cx="86" cy="96" r="6" fill="#34d399"/>
        <text x="44" y="150" class="mono" style="font-size:22px;fill:#818cf8">&gt;</text>
        <rect x="70" y="136" width="150" height="14" rx="7" fill="#818cf8"/>
        <rect x="70" y="168" width="200" height="14" rx="7" fill="#334155"/>
        <rect x="70" y="200" width="120" height="14" rx="7" fill="#334155"/>
        <rect x="70" y="232" width="170" height="14" rx="7" fill="#34d399" opacity="0.7"/>
        <rect x="70" y="262" width="12" height="20" fill="#cbd5e1"/>
        <line x1="310" y1="140" x2="352" y2="70" stroke="#818cf8" stroke-width="2.5"/>
        <line x1="310" y1="200" x2="370" y2="210" stroke="#818cf8" stroke-width="2.5"/>
        <line x1="290" y1="300" x2="330" y2="350" stroke="#818cf8" stroke-width="2.5"/>
        <line x1="352" y1="70" x2="370" y2="210" stroke="#334155" stroke-width="2" stroke-dasharray="4 6"/>
        <line x1="370" y1="210" x2="330" y2="350" stroke="#334155" stroke-width="2" stroke-dasharray="4 6"/>
        <circle cx="352" cy="70" r="20" fill="#0b1120" stroke="#818cf8" stroke-width="4"/>
        <circle cx="370" cy="210" r="20" fill="#0b1120" stroke="#818cf8" stroke-width="4"/>
        <circle cx="330" cy="350" r="20" fill="#0b1120" stroke="#818cf8" stroke-width="4"/>
    """,
    "script": """
        <g transform="translate(60 210)">
            <path d="M-44 -6 L0 -28 L44 -6 L0 16 Z" fill="#cbd5e1"/>
            <path d="M-24 6 V26 Q0 40 24 26 V6 L0 18 Z" fill="#94a3b8"/>
            <line x1="38" y1="-4" x2="38" y2="24" stroke="#fbbf24" stroke-width="3"/>
        </g>
        <path d="M110 190 L350 70" fill="none" stroke="#818cf8" stroke-width="4"
            stroke-dasharray="10 10"/>
        <g transform="translate(350 70)">
            <path d="M-26 0 L0 -24 L26 0 V30 H-26 Z" fill="#1f2937" stroke="#818cf8" stroke-width="3"/>
        </g>
        <path d="M110 225 C150 300 170 200 205 270 S250 330 270 260 S320 340 350 330"
            fill="none" stroke="#fb7185" stroke-width="4" stroke-linecap="round"/>
        <text x="350" y="380" text-anchor="middle" class="m b" style="fill:#fb7185;font-size:34px">?</text>
        <text x="236" y="112" text-anchor="middle" class="mono" transform="rotate(-26 236 112)">THE SCRIPT</text>
        <text x="214" y="372" text-anchor="middle" class="mono" style="fill:#fb7185">REALITY</text>
    """,
    "pages": """
        <g transform="rotate(-8 200 200)">
            <rect x="70" y="80" width="250" height="290" rx="16" fill="#111827" stroke="#334155" stroke-width="3"/>
        </g>
        <g transform="rotate(4 200 200)">
            <rect x="80" y="60" width="250" height="290" rx="16" fill="#111827" stroke="#334155" stroke-width="3"/>
        </g>
        <rect x="90" y="50" width="250" height="290" rx="16" fill="#1f2937" stroke="#818cf8" stroke-width="3"/>
        <text x="118" y="96" class="mono" style="fill:#818cf8">01</text>
        <rect x="118" y="118" width="190" height="18" rx="9" fill="#cbd5e1"/>
        <rect x="118" y="148" width="150" height="18" rx="9" fill="#cbd5e1"/>
        <rect x="118" y="192" width="194" height="10" rx="5" fill="#475569"/>
        <rect x="118" y="214" width="180" height="10" rx="5" fill="#475569"/>
        <rect x="118" y="236" width="194" height="10" rx="5" fill="#475569"/>
        <rect x="118" y="258" width="120" height="10" rx="5" fill="#475569"/>
        <text x="118" y="310" class="mono" style="fill:#818cf8">READ →</text>
    """,
}

TEMPLATE = """<!doctype html>
<html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500&family=JetBrains+Mono:wght@500&display=block" rel="stylesheet">
<style>
  * {{ box-sizing: border-box; margin: 0; }}
  html, body {{ width: 1200px; height: 630px; }}
  body {{
    position: relative; overflow: hidden; background: #0b1120;
    font-family: Inter, sans-serif; color: #e2e8f0;
    background-image:
      linear-gradient(rgba(226,232,240,0.035) 1px, transparent 1px),
      linear-gradient(90deg, rgba(226,232,240,0.035) 1px, transparent 1px);
    background-size: 40px 40px;
  }}
  .glow {{
    position: absolute; right: -120px; top: -80px; width: 760px; height: 760px;
    background: radial-gradient(circle, rgba(129,140,248,0.20), rgba(129,140,248,0) 62%);
  }}
  .left {{
    position: absolute; left: 72px; top: 60px; bottom: 56px; width: {left_width}px;
    display: flex; flex-direction: column;
  }}
  .brand {{ display: flex; align-items: center; gap: 14px; }}
  .mark {{
    width: 46px; height: 46px; display: grid; place-items: center;
    background: #818cf8; color: #0b1120; border-radius: 8px;
    font: 700 15px 'JetBrains Mono', monospace; letter-spacing: 0.04em;
  }}
  .name {{ font: 600 21px 'Space Grotesk', sans-serif; color: #e2e8f0; }}
  .body {{ margin: auto 0; }}
  .kicker {{
    font: 500 17px 'JetBrains Mono', monospace; letter-spacing: 0.12em;
    text-transform: uppercase; color: #818cf8; margin-bottom: 22px;
  }}
  .parts {{ display: flex; gap: 8px; margin-bottom: 24px; }}
  .parts i {{ width: 64px; height: 5px; border-radius: 3px; background: #334155; }}
  .parts i.on {{ background: #818cf8; }}
  h1 {{
    font: 600 {title_size}px/1.04 'Space Grotesk', sans-serif;
    letter-spacing: -0.035em; color: #f1f5f9; text-wrap: balance;
  }}
  .lede {{
    margin-top: 24px; font-size: 25px; line-height: 1.45; color: #94a3b8;
    display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
  }}
  .meta, .site {{
    font: 500 17px 'JetBrains Mono', monospace; letter-spacing: 0.12em;
    text-transform: uppercase; color: #7d8b9f;
  }}
  .site {{ position: absolute; right: 72px; bottom: 56px; }}
  .motif {{ position: absolute; right: 64px; top: 92px; width: 400px; height: 400px; }}
  .motif .m {{ font: 500 17px Inter, sans-serif; fill: #e2e8f0; }}
  .motif .b {{ font-family: 'Space Grotesk', sans-serif; font-weight: 600; font-size: 22px; }}
  .motif .mono {{ font: 500 15px 'JetBrains Mono', monospace; letter-spacing: 0.12em; fill: #7d8b9f; }}
  .portrait {{
    position: absolute; right: 0; top: 0; width: 440px; height: 630px;
    background: url('{portrait}') center 18% / cover no-repeat;
  }}
  .portrait::before {{
    content: ""; position: absolute; inset: 0;
    background: linear-gradient(90deg, #0b1120 0%, rgba(11,17,32,0.35) 38%, rgba(11,17,32,0) 70%);
  }}
  .bar {{ position: absolute; left: 0; right: 0; bottom: 0; height: 6px; background: #818cf8; }}
</style></head>
<body>
  <div class="glow"></div>
  {art}
  <div class="left">
    <div class="brand"><span class="mark">CSN</span><span class="name">Carlos S. Nah, Jr</span></div>
    <div class="body">
      <p class="kicker">{kicker}</p>
      {parts}
      <h1>{title}</h1>
      <p class="lede">{lede}</p>
    </div>
    <p class="meta">{meta}</p>
  </div>
  {site}
  <div class="bar"></div>
</body></html>
"""

DEFS = """
  <defs>
    <radialGradient id="spot"><stop offset="0" stop-color="#818cf8" stop-opacity="0.45"/>
      <stop offset="1" stop-color="#818cf8" stop-opacity="0"/></radialGradient>
    <filter id="glow"><feGaussianBlur stdDeviation="3" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
"""


def render_html(card):
    title = card["title"] if card.get("raw_title") else html.escape(card["title"])
    plain = html.unescape(card["title"])
    portrait = card["motif"] == "portrait"
    if portrait:
        art = '<div class="portrait"></div>'
    else:
        art = (
            '<svg class="motif" viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg">'
            + DEFS
            + MOTIFS[card["motif"]]
            + "</svg>"
        )
    part = card.get("series_part")
    parts = (
        '<div class="parts">'
        + "".join(f'<i class="{"on" if n <= part else ""}"></i>' for n in range(1, 5))
        + "</div>"
        if part
        else ""
    )
    if len(plain) > 34:
        size = 58
    elif len(plain) > 22:
        size = 68
    else:
        size = 84
    return TEMPLATE.format(
        left_width=640 if not portrait else 620,
        site="" if portrait else '<p class="site">ra9.github.io</p>',
        title_size=size,
        portrait="file://" + os.path.join(ROOT, "assets", "images", "carlos2.jpg"),
        art=art,
        kicker=html.escape(card["kicker"]),
        parts=parts,
        title=title,
        lede=html.escape(card["lede"]),
        meta=html.escape(card["meta"]),
    )


def main(only):
    os.makedirs(OUT, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for card in CARDS:
            if only and card["slug"] not in only:
                continue
            page = os.path.join(tmp, card["slug"] + ".html")
            with open(page, "w") as f:
                f.write(render_html(card))
            png = os.path.join(OUT, card["slug"] + ".png")
            subprocess.run(
                [
                    CHROME,
                    "--headless=new",
                    "--disable-gpu",
                    "--hide-scrollbars",
                    "--allow-file-access-from-files",
                    "--window-size=1200,630",
                    "--virtual-time-budget=4000",
                    "--screenshot=" + png,
                    "file://" + page,
                ],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            print("wrote", os.path.relpath(png, ROOT))


if __name__ == "__main__":
    main(set(sys.argv[1:]))
