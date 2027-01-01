#!/usr/bin/env python3
import os
import subprocess
import tempfile

OUT = "/home/guru/Projects/seatsetu/docs/video/assets"
os.makedirs(OUT, exist_ok=True)

SEATSETU_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none">
  <rect width="48" height="48" rx="13" fill="#0F766E"/>
  <path d="M10 31C10 21.5 16.3 15 24 15C31.7 15 38 21.5 38 31" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round"/>
  <path d="M10 31H38" stroke="#99F6E4" stroke-width="2.6" stroke-linecap="round"/>
  <circle cx="19" cy="24.5" r="3" fill="#FAF7F2"/>
  <circle cx="29" cy="24.5" r="3" fill="#FDE68A"/>
</svg>"""

GPSLABS_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none">
  <rect width="48" height="48" rx="12" fill="#115E59"/>
  <g transform="translate(24 24) scale(1.06) translate(-24 -24)">
    <circle cx="24" cy="24" r="12.5" stroke="#99F6E4" stroke-width="2.5" stroke-dasharray="6 4"/>
    <path d="M24 14L27.5 20.5L34 24L27.5 27.5L24 34L20.5 27.5L14 24L20.5 20.5L24 14Z" fill="#FAF7F2"/>
    <circle cx="34" cy="13.5" r="3" fill="#FDE68A"/>
  </g>
</svg>"""

SHOTS = [
    ("1", "01 · DASHBOARD", "Register chhodo!", "Library chalate hain, par seat ka hisaab ab bhi register me hai?"),
    ("2", "02 · SEAT MAP", "Poori Library Phone Par", "SeatSetu me poori library phone par dikhti hai —"),
    ("3", "02 · SHIFT DETAIL", "Subah & Shaam Ek Nazar Me", "subah kaun si seat khaali hai, shaam kaun si, ek nazar me."),
    ("4", "03 · FEES REMINDER", "1-Tap WhatsApp Remind", "Fees ka reminder WhatsApp par ek tap me,"),
    ("5", "03 · AUTO RECEIPT", "Payment Par Pakki Receipt", "aur payment hote hi receipt apne aap ban jati hai."),
    ("6", "04 · ADMISSION", "QR Join & Smart Seat Picker", "Student QR scan karke khud admission maang sakta hai,"),
    ("7", "04 · ATTENDANCE", "1-Tap Attendance & Hours", "aur attendance bhi ek tap me lag jati hai."),
]

COMMON_CSS = """
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    overflow: hidden;
    font-family: "Noto Sans", "Liberation Sans", sans-serif;
    color: #132A27;
  }
  .serif {
    font-family: "Liberation Serif", "DejaVu Serif", Georgia, serif;
  }
"""

def render_html(html: str, out_path: str, w: int, h: int, transparent: bool = False):
    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8") as f:
        f.write(html)
        tmp = f.name
    try:
        cmd = [
            "chromium",
            "--headless=new",
            "--disable-gpu",
            "--no-sandbox",
            "--hide-scrollbars",
            f"--window-size={w},{h}",
            f"--screenshot={out_path}",
            f"file://{tmp}",
        ]
        if transparent:
            cmd.insert(3, "--default-background-color=00000000")
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        print(f"Rendered {os.path.basename(out_path)} ({w}x{h})")
    finally:
        os.unlink(tmp)

def make_bg_vertical():
    # Phone slot: x=204, y=316, w=672, h=1344 (aspect 1:2, fits 1080x2160 cleanly!)
    html = f"""<!doctype html><html><head><style>{COMMON_CSS}
    body {{
      width: 1080px; height: 1920px;
      background:
        radial-gradient(circle at 15% 12%, rgba(15,118,110,0.12) 0%, rgba(250,247,242,0) 42%),
        radial-gradient(circle at 88% 82%, rgba(180,83,9,0.10) 0%, rgba(250,247,242,0) 40%),
        linear-gradient(180deg, #FAF7F2 0%, #F3EFE6 100%);
      position: relative;
    }}
    .bezel {{
      position: absolute;
      left: 186px; top: 298px;
      width: 708px; height: 1380px;
      border-radius: 54px;
      background: #0F2320;
      box-shadow: 0 36px 80px rgba(15,35,32,0.22), 0 8px 24px rgba(15,35,32,0.12);
      border: 3px solid rgba(255,255,255,0.25);
    }}
    .brand-bar {{
      position: absolute; left: 56px; top: 58px;
      display: flex; align-items: center; gap: 14px;
    }}
    .brand-bar svg {{ width: 42px; height: 42px; }}
    .brand-name {{ font-size: 28px; font-weight: 700; color: #0F766E; letter-spacing: -0.02em; }}
    .brand-tag {{
      position: absolute; right: 56px; top: 64px;
      font-size: 20px; font-weight: 600; color: #0F766E;
      background: rgba(15,118,110,0.10);
      padding: 8px 18px; border-radius: 999px;
      border: 1px solid rgba(15,118,110,0.22);
    }}
    .url-foot {{
      position: absolute; bottom: 36px; left: 0; right: 0;
      text-align: center; font-size: 20px; font-weight: 600;
      color: #5C6F6B; letter-spacing: 0.02em;
    }}
    </style></head><body>
      <div class="brand-bar">{SEATSETU_SVG}<span class="brand-name serif">SeatSetu</span></div>
      <div class="brand-tag">LIVE DEMO</div>
      <div class="bezel"></div>
      <div class="url-foot">seatsetu.vercel.app &nbsp;·&nbsp; by Gps Labs</div>
    </body></html>"""
    render_html(html, os.path.join(OUT, "bg_vertical.png"), 1080, 1920, transparent=False)

def make_overlay_vertical(idx, pill, title, sub):
    html = f"""<!doctype html><html><head><style>{COMMON_CSS}
    html, body {{ width: 1080px; height: 1920px; background: transparent; position: relative; }}
    .top {{
      position: absolute; top: 128px; left: 48px; right: 48px;
      text-align: center;
    }}
    .pill {{
      display: inline-block;
      background: #0F766E; color: #FAF7F2;
      font-size: 19px; font-weight: 700; letter-spacing: 0.12em;
      padding: 7px 20px; border-radius: 999px;
      margin-bottom: 12px;
      box-shadow: 0 6px 18px rgba(15,118,110,0.22);
    }}
    .title {{
      font-size: 56px; font-weight: 700; line-height: 1.08;
      color: #112A27; letter-spacing: -0.02em;
    }}
    .sub-wrap {{
      position: absolute; top: 1706px; left: 52px; right: 52px;
      display: flex; justify-content: center;
    }}
    .sub {{
      background: #0F2320;
      color: #FAF7F2;
      font-size: 29px; font-weight: 600; line-height: 1.28;
      padding: 18px 32px; border-radius: 22px;
      text-align: center;
      box-shadow: 0 14px 32px rgba(15,35,32,0.20);
      border: 1.5px solid rgba(153,246,228,0.32);
    }}
    </style></head><body>
      <div class="top">
        <div class="pill">{pill}</div>
        <div class="title serif">{title}</div>
      </div>
      <div class="sub-wrap">
        <div class="sub">{sub}</div>
      </div>
    </body></html>"""
    render_html(html, os.path.join(OUT, f"ov_v_{idx}.png"), 1080, 1920, transparent=True)

def make_bg_wide():
    # Phone slot right side: x=1220, y=58, w=468, h=936 (aspect 1:2!)
    html = f"""<!doctype html><html><head><style>{COMMON_CSS}
    body {{
      width: 1920px; height: 1080px;
      background:
        radial-gradient(circle at 12% 18%, rgba(15,118,110,0.13) 0%, rgba(250,247,242,0) 44%),
        radial-gradient(circle at 82% 85%, rgba(180,83,9,0.10) 0%, rgba(250,247,242,0) 40%),
        linear-gradient(135deg, #FAF7F2 0%, #F1ECE1 100%);
      position: relative;
    }}
    .brand-bar {{
      position: absolute; left: 112px; top: 94px;
      display: flex; align-items: center; gap: 18px;
    }}
    .brand-bar svg {{ width: 58px; height: 58px; }}
    .brand-name {{ font-size: 40px; font-weight: 700; color: #0F766E; letter-spacing: -0.02em; }}
    .bezel {{
      position: absolute;
      left: 1204px; top: 42px;
      width: 500px; height: 968px;
      border-radius: 44px;
      background: #0F2320;
      box-shadow: 0 36px 80px rgba(15,35,32,0.24), 0 8px 24px rgba(15,35,32,0.12);
      border: 3px solid rgba(255,255,255,0.28);
    }}
    .foot {{
      position: absolute; left: 112px; bottom: 86px;
      font-size: 26px; font-weight: 600; color: #4A605C;
      display: flex; align-items: center; gap: 14px;
    }}
    .dot {{ width: 8px; height: 8px; border-radius: 50%; background: #0F766E; }}
    </style></head><body>
      <div class="brand-bar">{SEATSETU_SVG}<span class="brand-name serif">SeatSetu</span></div>
      <div class="bezel"></div>
      <div class="foot"><span>seatsetu.vercel.app</span><span class="dot"></span><span>14 din FREE try</span><span class="dot"></span><span>by Gps Labs</span></div>
    </body></html>"""
    render_html(html, os.path.join(OUT, "bg_wide.png"), 1920, 1080, transparent=False)

def make_overlay_wide(idx, pill, title, sub):
    html = f"""<!doctype html><html><head><style>{COMMON_CSS}
    html, body {{ width: 1920px; height: 1080px; background: transparent; position: relative; }}
    .col {{
      position: absolute; left: 112px; top: 280px; width: 960px;
    }}
    .pill {{
      display: inline-block;
      background: #0F766E; color: #FAF7F2;
      font-size: 22px; font-weight: 700; letter-spacing: 0.14em;
      padding: 10px 26px; border-radius: 999px;
      margin-bottom: 30px;
      box-shadow: 0 8px 20px rgba(15,118,110,0.22);
    }}
    .title {{
      font-size: 86px; font-weight: 700; line-height: 1.06;
      color: #112A27; letter-spacing: -0.025em;
      margin-bottom: 32px;
    }}
    .sub {{
      display: inline-block;
      background: #0F2320;
      color: #FAF7F2;
      font-size: 34px; font-weight: 500; line-height: 1.35;
      padding: 22px 34px; border-radius: 22px;
      max-width: 920px;
      box-shadow: 0 16px 36px rgba(15,35,32,0.18);
      border-left: 6px solid #99F6E4;
    }}
    </style></head><body>
      <div class="col">
        <div class="pill">{pill}</div>
        <div class="title serif">{title}</div>
        <div class="sub">{sub}</div>
      </div>
    </body></html>"""
    render_html(html, os.path.join(OUT, f"ov_w_{idx}.png"), 1920, 1080, transparent=True)

def make_endcard_vertical():
    html = f"""<!doctype html><html><head><style>{COMMON_CSS}
    body {{
      width: 1080px; height: 1920px;
      background:
        radial-gradient(circle at 50% 24%, rgba(15,118,110,0.14) 0%, rgba(250,247,242,0) 48%),
        radial-gradient(circle at 50% 85%, rgba(180,83,9,0.10) 0%, rgba(250,247,242,0) 42%),
        linear-gradient(180deg, #FAF7F2 0%, #EFE9DC 100%);
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      padding: 88px 68px; text-align: center; position: relative;
    }}
    .border-frame {{
      position: absolute; inset: 40px;
      border: 2px solid rgba(15,118,110,0.20);
      border-radius: 44px;
      pointer-events: none;
    }}
    .logo-wrap {{
      width: 184px; height: 184px;
      box-shadow: 0 24px 60px rgba(15,118,110,0.28);
      border-radius: 48px; margin-bottom: 34px;
    }}
    .logo-wrap svg {{ width: 100%; height: 100%; display: block; }}
    .wordmark {{
      font-size: 98px; font-weight: 700; color: #0F766E;
      letter-spacing: -0.025em; line-height: 1.02; margin-bottom: 24px;
    }}
    .tagline {{
      font-size: 52px; font-weight: 700; color: #132A27;
      line-height: 1.22; max-width: 860px; margin-bottom: 58px;
    }}
    .offer-card {{
      width: 100%; max-width: 860px;
      background: #0F766E;
      color: #FAF7F2;
      border-radius: 38px;
      padding: 50px 44px;
      box-shadow: 0 28px 64px rgba(15,118,110,0.26);
      margin-bottom: 44px;
      border: 2px solid rgba(153,246,228,0.35);
    }}
    .offer-badge {{
      display: inline-block;
      background: #FDE68A; color: #112A27;
      font-size: 24px; font-weight: 800; letter-spacing: 0.12em;
      padding: 10px 26px; border-radius: 999px;
      margin-bottom: 20px; text-transform: uppercase;
    }}
    .offer-price {{
      font-size: 74px; font-weight: 700; line-height: 1.1; margin-bottom: 14px;
      color: #FFFFFF;
    }}
    .offer-sub {{
      font-size: 38px; font-weight: 700; color: #99F6E4;
    }}
    .cta-pill {{
      background: #FFFFFF;
      color: #0F766E;
      border: 2.5px solid #0F766E;
      border-radius: 999px;
      padding: 22px 54px;
      font-size: 40px; font-weight: 800;
      letter-spacing: -0.01em;
      box-shadow: 0 12px 28px rgba(15,35,32,0.08);
      margin-bottom: 72px;
    }}
    .byline {{
      display: flex; align-items: center; gap: 16px;
      font-size: 30px; font-weight: 600; color: #4A605C;
    }}
    .byline svg {{ width: 46px; height: 46px; border-radius: 11px; }}
    </style></head><body>
      <div class="border-frame"></div>
      <div class="logo-wrap">{SEATSETU_SVG}</div>
      <div class="wordmark serif">SeatSetu</div>
      <div class="tagline serif">Register chhodo,<br/>library phone se chalao</div>
      <div class="offer-card">
        <div class="offer-badge">Launch Offer</div>
        <div class="offer-price serif">Sirf &#8377;499<span style="font-size:40px;font-weight:500;">/month</span></div>
        <div class="offer-sub">14 din FREE try karein</div>
      </div>
      <div class="cta-pill">seatsetu.vercel.app</div>
      <div class="byline">{GPSLABS_SVG}<span>by <strong>Gps Labs</strong></span></div>
    </body></html>"""
    render_html(html, os.path.join(OUT, "endcard_vertical.png"), 1080, 1920, transparent=False)

def make_endcard_wide():
    html = f"""<!doctype html><html><head><style>{COMMON_CSS}
    body {{
      width: 1920px; height: 1080px;
      background:
        radial-gradient(circle at 22% 32%, rgba(15,118,110,0.14) 0%, rgba(250,247,242,0) 48%),
        radial-gradient(circle at 84% 78%, rgba(180,83,9,0.11) 0%, rgba(250,247,242,0) 42%),
        linear-gradient(135deg, #FAF7F2 0%, #EFE9DC 100%);
      display: flex; align-items: center; justify-content: space-between;
      padding: 96px 132px; position: relative;
    }}
    .border-frame {{
      position: absolute; inset: 38px;
      border: 2px solid rgba(15,118,110,0.20);
      border-radius: 38px; pointer-events: none;
    }}
    .left {{ max-width: 820px; }}
    .brand-row {{ display: flex; align-items: center; gap: 28px; margin-bottom: 36px; }}
    .logo-wrap {{ width: 120px; height: 120px; border-radius: 32px; box-shadow: 0 20px 46px rgba(15,118,110,0.26); }}
    .logo-wrap svg {{ width: 100%; height: 100%; display: block; }}
    .wordmark {{ font-size: 92px; font-weight: 700; color: #0F766E; letter-spacing: -0.025em; }}
    .tagline {{
      font-size: 62px; font-weight: 700; color: #132A27;
      line-height: 1.18; margin-bottom: 48px;
    }}
    .byline {{
      display: flex; align-items: center; gap: 16px;
      font-size: 28px; font-weight: 600; color: #4A605C;
    }}
    .byline svg {{ width: 44px; height: 44px; border-radius: 10px; }}
    .right {{
      width: 680px; text-align: center;
      background: #0F766E; color: #FAF7F2;
      border-radius: 40px; padding: 62px 52px;
      box-shadow: 0 32px 72px rgba(15,118,110,0.28);
      border: 2px solid rgba(153,246,228,0.35);
    }}
    .offer-badge {{
      display: inline-block;
      background: #FDE68A; color: #112A27;
      font-size: 22px; font-weight: 800; letter-spacing: 0.14em;
      padding: 10px 26px; border-radius: 999px;
      margin-bottom: 24px; text-transform: uppercase;
    }}
    .offer-price {{ font-size: 78px; font-weight: 700; line-height: 1.08; margin-bottom: 14px; color: #FFF; }}
    .offer-sub {{ font-size: 38px; font-weight: 700; color: #99F6E4; margin-bottom: 42px; }}
    .cta-pill {{
      display: inline-block;
      background: #FFFFFF; color: #0F766E;
      border-radius: 999px; padding: 20px 46px;
      font-size: 36px; font-weight: 800;
      box-shadow: 0 12px 28px rgba(0,0,0,0.14);
    }}
    </style></head><body>
      <div class="border-frame"></div>
      <div class="left">
        <div class="brand-row">
          <div class="logo-wrap">{SEATSETU_SVG}</div>
          <div class="wordmark serif">SeatSetu</div>
        </div>
        <div class="tagline serif">Register chhodo,<br/>library phone se chalao</div>
        <div class="byline">{GPSLABS_SVG}<span>by <strong>Gps Labs</strong></span></div>
      </div>
      <div class="right">
        <div class="offer-badge">Launch Offer</div>
        <div class="offer-price serif">Sirf &#8377;499<span style="font-size:40px;font-weight:500;">/mo</span></div>
        <div class="offer-sub">14 din FREE try karein</div>
        <div class="cta-pill">seatsetu.vercel.app</div>
      </div>
    </body></html>"""
    render_html(html, os.path.join(OUT, "endcard_wide.png"), 1920, 1080, transparent=False)

if __name__ == "__main__":
    make_bg_vertical()
    make_bg_wide()
    make_endcard_vertical()
    make_endcard_wide()
    for idx, pill, title, sub in SHOTS:
        make_overlay_vertical(idx, pill, title, sub)
        make_overlay_wide(idx, pill, title, sub)
    print("ALL CARDS RENDERED!")
