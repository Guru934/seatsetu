#!/usr/bin/env python3
import os
import subprocess
from PIL import Image, ImageDraw

RAW = "/home/guru/Projects/seatsetu/docs/video/raw"
ASSETS = "/home/guru/Projects/seatsetu/docs/video/assets"
NORM = os.path.join(ASSETS, "norm")
OUT_DIR = "/home/guru/Projects/seatsetu/docs/video"
SEG_V = os.path.join(ASSETS, "seg_v")
SEG_W = os.path.join(ASSETS, "seg_w")
for d in (NORM, SEG_V, SEG_W):
    os.makedirs(d, exist_ok=True)

VOICE = os.path.join(ASSETS, "voiceover.m4a")


def make_round_mask(path, w, h, radius):
    im = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(im)
    draw.rounded_rectangle([(0, 0), (w - 1, h - 1)], radius=radius, fill=255)
    im.save(path)


def run(cmd):
    subprocess.run(cmd, check=True)


def normalize_clip(src_path, dst_path, crop, start_s=0.0, dur_s=None):
    """
    Re-encode raw VFR adb screenrecord MP4 into a strict CFR 30fps stream
    starting cleanly at PTS=0.000 so overlay/alphamerge NEVER emits blank frames.
    """
    vf = [f"fps=30", f"crop={crop}", "setpts=PTS-STARTPTS", "format=yuv420p"]
    cmd = ["ffmpeg", "-y"]
    if start_s > 0:
        cmd += ["-ss", f"{start_s:.3f}"]
    cmd += ["-i", src_path]
    if dur_s is not None:
        cmd += ["-t", f"{dur_s:.3f}"]
    # Pad tail safely with cloned last frame if source is slightly shorter than dur_s
    if dur_s is not None:
        vf = ["fps=30", f"crop={crop}", "tpad=stop_mode=clone:stop_duration=4.0", "setpts=PTS-STARTPTS", "format=yuv420p"]
    cmd += [
        "-vf", ",".join(vf),
        "-r", "30",
        "-fps_mode", "cfr",
        "-c:v", "libx264", "-preset", "fast", "-crf", "16",
        "-an",
        dst_path,
    ]
    run(cmd)


# Exact voiceover-synced segments (matches docs/video-30s-script.md & silencedetect)
# Total = 4.55 + 3.45 + 4.05 + 2.80 + 3.30 + 3.55 + 2.85 + 10.15 = 34.70s
SEGMENTS = [
    # (idx, norm_or_img, is_image, crop_if_img, dur_s)
    ("1", f"{NORM}/seg1_dashboard.mp4", False, None, 4.55),
    ("2", f"{NORM}/seg2_seatmap.mp4",   False, None, 3.45),
    ("3", f"{NORM}/seg3_seatdetail.mp4",False, None, 4.05),
    ("4", f"{NORM}/seg4_remind.mp4",    False, None, 2.80),
    ("5", f"{NORM}/seg5_receipt.mp4",   False, None, 3.30),
    ("6", f"{NORM}/seg6_join.mp4",      False, None, 3.55),
    ("7", f"{RAW}/s4_attendance.png",   True,  "1080:2154:0:246", 2.85),
]

ENDCARD_DUR = 10.15


def prepare_normalized_clips():
    # clip1_dashboard.mp4: 0.00 -> 4.55s (starts cleanly on top of Dashboard, scrolls to KPIs)
    normalize_clip(f"{RAW}/clip1_dashboard.mp4", f"{NORM}/seg1_dashboard.mp4", "1080:2154:0:246", start_s=0.0, dur_s=4.55)
    # clip2_seats.mp4: 0.00 -> 3.45s (All shifts -> Morning switch, Table 1 & Table 2 visible)
    normalize_clip(f"{RAW}/clip2_seats.mp4", f"{NORM}/seg2_seatmap.mp4", "1080:2292:0:108", start_s=0.0, dur_s=3.45)
    # clip2_seats.mp4: first normalize whole clip so frame-accurate trim has zero VFR seek glitches
    full_c2 = f"{NORM}/clip2_full.mp4"
    normalize_clip(f"{RAW}/clip2_seats.mp4", full_c2, "1080:2292:0:108", start_s=0.0, dur_s=8.0)
    run([
        "ffmpeg", "-y", "-i", full_c2,
        "-vf", "trim=start=3.10:duration=4.05,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=1.0,format=yuv420p",
        "-t", "4.05", "-r", "30", "-fps_mode", "cfr",
        "-c:v", "libx264", "-preset", "fast", "-crf", "16", "-an",
        f"{NORM}/seg3_seatdetail.mp4",
    ])
    # clip3a_remind.mp4 (1.72s raw, padded cleanly to 2.80s holding preview modal)
    normalize_clip(f"{RAW}/clip3a_remind.mp4", f"{NORM}/seg4_remind.mp4", "1080:2292:0:108", start_s=0.0, dur_s=2.80)
    # clip3b_receipt.mp4 (Mark Paid -> auto Receipt SS-2026-030)
    normalize_clip(f"{RAW}/clip3b_receipt.mp4", f"{NORM}/seg5_receipt.mp4", "1080:2292:0:108", start_s=0.0, dur_s=3.30)
    # clip4a_join.mp4 (Join Request approve + visual seat picker)
    normalize_clip(f"{RAW}/clip4a_join.mp4", f"{NORM}/seg6_join.mp4", "1080:2292:0:108", start_s=0.0, dur_s=3.55)
    print("All raw clips normalized to strict CFR 30fps.")


def build_phone_segment(mode, idx, src, is_image, crop, dur_s):
    if mode == "v":
        bg = f"{ASSETS}/bg_vertical.png"
        ov = f"{ASSETS}/ov_v_{idx}.png"
        mask = f"{ASSETS}/mask_v.png"
        pw, ph, px, py = 672, 1344, 204, 316
        out = f"{SEG_V}/seg_{idx}.mp4"
    else:
        bg = f"{ASSETS}/bg_wide.png"
        ov = f"{ASSETS}/ov_w_{idx}.png"
        mask = f"{ASSETS}/mask_w.png"
        pw, ph, px, py = 468, 936, 1220, 58
        out = f"{SEG_W}/seg_{idx}.mp4"

    frames = int(round(dur_s * 30))
    if is_image:
        in_args = ["-loop", "1", "-framerate", "30", "-t", f"{dur_s:.3f}", "-i", src]
        phone_fx = (
            f"[0:v]crop={crop},scale={pw*2}:{ph*2}:force_original_aspect_ratio=increase,"
            f"crop={pw*2}:{ph*2},"
            f"zoompan=z='min(1.0+0.0010*on,1.07)':x='iw/2-(iw/zoom/2)':y='ih*0.30-(ih/zoom*0.30)':d={frames}:s={pw}x{ph}:fps=30,"
            f"setpts=PTS-STARTPTS,format=rgba[phraw]"
        )
    else:
        in_args = ["-i", src]
        phone_fx = (
            f"[0:v]fps=30,setpts=PTS-STARTPTS,"
            f"scale={pw}:{ph}:force_original_aspect_ratio=increase,crop={pw}:{ph},"
            f"tpad=stop_mode=clone:stop_duration=1.0,"
            f"format=rgba[phraw]"
        )

    fc = (
        f"{phone_fx};"
        f"[2:v]format=gray[msk];"
        f"[phraw][msk]alphamerge[ph];"
        f"[1:v]format=rgba[bg];"
        f"[bg][ph]overlay={px}:{py}:eof_action=repeat:shortest=0[mid];"
        f"[3:v]format=rgba[ov];"
        f"[mid][ov]overlay=0:0:eof_action=repeat:shortest=0,format=yuv420p[vout]"
    )

    cmd = [
        "ffmpeg", "-y",
        *in_args,
        "-loop", "1", "-framerate", "30", "-t", f"{dur_s:.3f}", "-i", bg,
        "-loop", "1", "-framerate", "30", "-t", f"{dur_s:.3f}", "-i", mask,
        "-loop", "1", "-framerate", "30", "-t", f"{dur_s:.3f}", "-i", ov,
        "-filter_complex", fc,
        "-map", "[vout]",
        "-frames:v", str(frames),
        "-r", "30",
        "-fps_mode", "cfr",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18",
        "-pix_fmt", "yuv420p",
        out,
    ]
    run(cmd)
    print(f"Built {mode} segment {idx} ({dur_s:.2f}s, {frames} frames)")
    return out


def build_endcard(mode):
    if mode == "v":
        src = f"{ASSETS}/endcard_vertical.png"
        ow, oh = 1080, 1920
        out = f"{SEG_V}/seg_8.mp4"
    else:
        src = f"{ASSETS}/endcard_wide.png"
        ow, oh = 1920, 1080
        out = f"{SEG_W}/seg_8.mp4"

    frames = int(round(ENDCARD_DUR * 30))
    # Gentle smooth zoom-in, clean fade-in from cream, NO fade-to-black tail
    fc = (
        f"[0:v]scale={ow*2}:{oh*2},"
        f"zoompan=z='min(1.0+0.00016*on,1.045)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={ow}x{oh}:fps=30,"
        f"fade=t=in:st=0:d=0.30:color=#FAF7F2,"
        f"format=yuv420p[vout]"
    )
    cmd = [
        "ffmpeg", "-y",
        "-loop", "1", "-framerate", "30", "-t", f"{ENDCARD_DUR:.3f}", "-i", src,
        "-filter_complex", fc,
        "-map", "[vout]",
        "-frames:v", str(frames),
        "-r", "30",
        "-fps_mode", "cfr",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18",
        "-pix_fmt", "yuv420p",
        out,
    ]
    run(cmd)
    print(f"Built {mode} endcard ({ENDCARD_DUR:.2f}s, {frames} frames)")
    return out


def concat_and_mux(mode, seg_paths, out_mp4):
    lst_path = f"{ASSETS}/concat_{mode}.txt"
    with open(lst_path, "w") as f:
        for p in seg_paths:
            f.write(f"file '{p}'\n")

    cmd = [
        "ffmpeg", "-y",
        "-f", "concat", "-safe", "0", "-i", lst_path,
        "-i", VOICE,
        "-c:v", "libx264", "-preset", "medium", "-crf", "20",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-shortest",
        "-movflags", "+faststart",
        out_mp4,
    ]
    run(cmd)
    print(f"DONE: {out_mp4}")


if __name__ == "__main__":
    make_round_mask(f"{ASSETS}/mask_v.png", 672, 1344, 42)
    make_round_mask(f"{ASSETS}/mask_w.png", 468, 936, 32)
    prepare_normalized_clips()

    for mode, out_name in [("v", "seatsetu-30s.mp4"), ("w", "seatsetu-30s-wide.mp4")]:
        paths = []
        for s in SEGMENTS:
            paths.append(build_phone_segment(mode, *s))
        paths.append(build_endcard(mode))
        concat_and_mux(mode, paths, os.path.join(OUT_DIR, out_name))
