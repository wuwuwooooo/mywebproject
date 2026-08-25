#!/usr/bin/env python3
"""合成「AI 创建流水线」30 秒产品宣传短片。"""

from __future__ import annotations

import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

FFMPEG = (
    "/Users/wumaojia/Library/Python/3.9/lib/python/site-packages/"
    "imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1"
)
ROOT = Path(__file__).resolve().parent
OUT = ROOT / "AI创建流水线-30s-宣传.mp4"
WORK = ROOT / "_promo_work"
W, H = 1920, 1080
FPS = 30

FONT_BOLD = "/System/Library/Fonts/PingFang.ttc"
FONT_REG = "/System/Library/Fonts/STHeiti Light.ttc"
PRIMARY = "#1677ff"
BG = "#0b1220"
BG2 = "#111827"

SCREENSHOT_ENTRY = Path(
    "/Users/wumaojia/.cursor/projects/Users-wumaojia-Documents-myvbproject/assets/"
    "AI_______-71530f06-ba0d-4f0b-948e-c2b5f35465de.png"
)
SCREENSHOT_INPUT = Path(
    "/Users/wumaojia/.cursor/projects/Users-wumaojia-Documents-myvbproject/assets/"
    "AI_____-36830953-2f15-43f7-a465-c490039f2f13.png"
)
SOURCE_VIDEO = Path("/Users/wumaojia/Documents/Pipe/系统截图/AI/AI创建流水线.mp4")

# 目标成片总时长（秒）；录屏段自动按倍速压缩以完整纳入
TARGET_DURATION = 30.0
TITLE_DUR = 2.5
ENTRY_DUR = 3.0
INPUT_DUR = 2.5
END_DUR = 2.0


def run(cmd: list[str]) -> None:
    print(">", " ".join(cmd))
    subprocess.run(cmd, check=True)


def load_font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def gradient_bg(draw: ImageDraw.ImageDraw, top: str, bottom: str) -> None:
    tr, tg, tb = int(top[1:3], 16), int(top[3:5], 16), int(top[5:7], 16)
    br, bg, bb = int(bottom[1:3], 16), int(bottom[3:5], 16), int(bottom[5:7], 16)
    for y in range(H):
        t = y / (H - 1)
        r = int(tr * (1 - t) + br * t)
        g = int(tg * (1 - t) + bg * t)
        b = int(tb * (1 - t) + bb * t)
        draw.line([(0, y), (W, y)], fill=(r, g, b))


def draw_center_text(
    draw: ImageDraw.ImageDraw,
    text: str,
    y: int,
    font: ImageFont.FreeTypeFont,
    fill: str,
) -> None:
    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    draw.text(((W - tw) / 2, y), text, font=font, fill=fill)


def make_title_card(path: Path) -> None:
    img = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(img)
    gradient_bg(draw, "#0d1b3d", BG2)

    # 装饰光晕
    for i in range(3):
        alpha = 40 - i * 10
        r = 420 + i * 80
        cx, cy = W // 2, H // 2 - 40
        draw.ellipse(
            [cx - r, cy - r, cx + r, cy + r],
            fill=(22, 119, 255, alpha) if img.mode == "RGBA" else (22, 40, 80),
        )

    badge_font = load_font(FONT_REG, 34)
    title_font = load_font(FONT_BOLD, 92)
    sub_font = load_font(FONT_BOLD, 56)
    tag_font = load_font(FONT_REG, 30)

    draw_center_text(draw, "Gitee Pipe", 250, badge_font, "#94a3b8")
    draw_center_text(draw, "AI 创建流水线", 330, title_font, "#ffffff")
    draw_center_text(draw, "正式上线", 450, sub_font, PRIMARY)

    tag = "一句话描述 · 智能生成 YAML 编排"
    bbox = draw.textbbox((0, 0), tag, font=tag_font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    tx = (W - tw) / 2
    ty = 590
    draw.rounded_rectangle(
        [tx - 28, ty - 14, tx + tw + 28, ty + th + 14],
        radius=24,
        fill=(22, 119, 255, 30) if False else (22, 40, 72),
        outline=PRIMARY,
        width=2,
    )
    draw.text((tx, ty), tag, font=tag_font, fill="#cbd5e1")

    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, quality=95)


def make_end_card(path: Path) -> None:
    img = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(img)
    gradient_bg(draw, BG2, "#0d1b3d")

    title_font = load_font(FONT_BOLD, 78)
    sub_font = load_font(FONT_REG, 40)
    cta_font = load_font(FONT_BOLD, 34)

    draw_center_text(draw, "一句话，生成流水线", 360, title_font, "#ffffff")
    draw_center_text(draw, "自然语言 · 工程分析 · 自动编排", 470, sub_font, "#94a3b8")

    cta = "立即体验  AI 创建流水线"
    bbox = draw.textbbox((0, 0), cta, font=cta_font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    tx = (W - tw) / 2
    ty = 620
    draw.rounded_rectangle(
        [tx - 36, ty - 18, tx + tw + 36, ty + th + 18],
        radius=30,
        fill=PRIMARY,
    )
    draw.text((tx, ty), cta, font=cta_font, fill="#ffffff")

    img.save(path, quality=95)


def fit_cover(img: Image.Image, target_w: int, target_h: int) -> Image.Image:
    sw, sh = img.size
    scale = max(target_w / sw, target_h / sh)
    nw, nh = int(sw * scale), int(sh * scale)
    resized = img.resize((nw, nh), Image.Resampling.LANCZOS)
    left = (nw - target_w) // 2
    top = (nh - target_h) // 2
    return resized.crop((left, top, left + target_w, top + target_h))


def make_screenshot_card(
    src: Path,
    path: Path,
    caption: str,
    subcaption: str,
    *,
    focus_x: float = 0.5,
    focus_y: float = 0.5,
) -> None:
    base = Image.open(src).convert("RGB")
    # 先放大再裁切，使 Ken Burns 起点略偏焦点
    sw, sh = base.size
    scale = max(W / sw, H / sh) * 1.08
    nw, nh = int(sw * scale), int(sh * scale)
    enlarged = base.resize((nw, nh), Image.Resampling.LANCZOS)
    cx = int(nw * focus_x)
    cy = int(nh * focus_y)
    left = max(0, min(cx - W // 2, nw - W))
    top = max(0, min(cy - H // 2, nh - H))
    frame = enlarged.crop((left, top, left + W, top + H))

    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)
    odraw.rectangle([0, H - 180, W, H], fill=(11, 18, 32, 210))
    frame = frame.convert("RGBA")
    frame.alpha_composite(overlay)

    draw = ImageDraw.Draw(frame)
    cap_font = load_font(FONT_BOLD, 44)
    sub_font = load_font(FONT_REG, 28)
    draw.text((72, H - 130), caption, font=cap_font, fill="#ffffff")
    draw.text((72, H - 72), subcaption, font=sub_font, fill="#94a3b8")

    frame.convert("RGB").save(path, quality=95)


def image_to_video(
    image: Path,
    output: Path,
    duration: float,
    *,
    zoom_to: float = 1.08,
    focus_x: float = 0.5,
    focus_y: float = 0.5,
) -> None:
    frames = max(1, int(duration * FPS))
    # zoompan: 从 1.0 缓慢放大到 zoom_to，焦点可调
    z_expr = f"1+({zoom_to}-1)*on/{frames}"
    x_expr = f"iw*{focus_x}-iw/zoom/2"
    y_expr = f"ih*{focus_y}-ih/zoom/2"
    vf = (
        f"scale={W}:{H}:force_original_aspect_ratio=increase,"
        f"crop={W}:{H},"
        f"zoompan=z='{z_expr}':x='{x_expr}':y='{y_expr}':"
        f"d={frames}:s={W}x{H}:fps={FPS},format=yuv420p"
    )
    run(
        [
            FFMPEG,
            "-y",
            "-loop",
            "1",
            "-i",
            str(image),
            "-vf",
            vf,
            "-t",
            str(duration),
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            str(output),
        ]
    )


def probe_duration(src: Path) -> float:
    info = subprocess.run([FFMPEG, "-i", str(src)], capture_output=True, text=True)
    for line in info.stderr.splitlines():
        if "Duration:" in line:
            t = line.split("Duration:")[1].split(",")[0].strip()
            h, m, s = t.split(":")
            return int(h) * 3600 + int(m) * 60 + float(s)
    raise RuntimeError(f"无法读取时长: {src}")


def speed_full_video(src: Path, output: Path, speed: float) -> None:
    """完整纳入录屏素材，通过 setpts 倍速压缩。"""
    vf = (
        f"setpts=PTS/{speed},"
        f"scale={W}:{H}:force_original_aspect_ratio=decrease,"
        f"pad={W}:{H}:(ow-iw)/2:(oh-ih)/2,format=yuv420p"
    )
    run(
        [
            FFMPEG,
            "-y",
            "-i",
            str(src),
            "-vf",
            vf,
            "-an",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            str(output),
        ]
    )


def concat_simple(segments: list[Path], output: Path) -> None:
    list_file = WORK / "concat.txt"
    with list_file.open("w") as f:
        for seg in segments:
            f.write(f"file '{seg}'\n")
    run(
        [
            FFMPEG,
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(list_file),
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            str(output),
        ]
    )


def main() -> None:
    WORK.mkdir(parents=True, exist_ok=True)

    title_png = WORK / "01_title.png"
    end_png = WORK / "06_end.png"
    shot1_png = WORK / "02_entry.png"
    shot2_png = WORK / "03_input.png"

    make_title_card(title_png)
    make_end_card(end_png)
    make_screenshot_card(
        SCREENSHOT_ENTRY,
        shot1_png,
        "流水线列表 · 一键进入",
        "点击「AI 创建流水线」，开启智能编排",
        focus_x=0.78,
        focus_y=0.18,
    )
    make_screenshot_card(
        SCREENSHOT_INPUT,
        shot2_png,
        "自然语言描述需求",
        "选择代码库与分支，一句话说明构建目标",
        focus_x=0.5,
        focus_y=0.42,
    )

    seg1 = WORK / "seg01_title.mp4"
    seg2 = WORK / "seg02_entry.mp4"
    seg3 = WORK / "seg03_input.mp4"
    seg4 = WORK / "seg04_demo_full.mp4"
    seg6 = WORK / "seg06_end.mp4"

    image_to_video(title_png, seg1, TITLE_DUR, zoom_to=1.03, focus_x=0.5, focus_y=0.5)
    image_to_video(shot1_png, seg2, ENTRY_DUR, zoom_to=1.1, focus_x=0.78, focus_y=0.18)
    image_to_video(shot2_png, seg3, INPUT_DUR, zoom_to=1.08, focus_x=0.5, focus_y=0.42)

    source_dur = probe_duration(SOURCE_VIDEO)
    cards_dur = TITLE_DUR + ENTRY_DUR + INPUT_DUR + END_DUR
    demo_slot = TARGET_DURATION - cards_dur
    speed = source_dur / demo_slot
    print(f"录屏原时长 {source_dur:.1f}s → 完整放入 {demo_slot:.1f}s，倍速 {speed:.2f}x")

    speed_full_video(SOURCE_VIDEO, seg4, speed)

    image_to_video(end_png, seg6, END_DUR, zoom_to=1.04, focus_x=0.5, focus_y=0.5)

    rough = WORK / "rough.mp4"
    concat_simple([seg1, seg2, seg3, seg4, seg6], rough)

    run(
        [
            FFMPEG,
            "-y",
            "-i",
            str(rough),
            "-t",
            str(TARGET_DURATION),
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            str(OUT),
        ]
    )

    out_dur = probe_duration(OUT)
    print(f"输出时长: {out_dur:.2f}s（录屏 {speed:.2f}x）")
    print(f"已生成: {OUT}")


if __name__ == "__main__":
    main()
