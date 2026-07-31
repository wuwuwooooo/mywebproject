#!/usr/bin/env python3
"""向 Gitee Pipe 产品介绍 PPT 追加 / 刷新 3 页 AI 能力页，风格与现有内容页一致。"""

from __future__ import annotations

from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Pt

PPT_PATH = Path(
    "/Users/wumaojia/Documents/myvbproject/docs/"
    "Gitee Pipe企业级持续集成&持续交付平台20260609v1.pptx"
)
ASSET = Path("/Users/wumaojia/Documents/myvbproject/docs/assets/ppt-ai")

TITLE_COLOR = RGBColor(0x41, 0x47, 0x72)
BODY_COLOR = RGBColor(0x33, 0x33, 0x33)
ACCENT_BLUE = RGBColor(0x2F, 0x55, 0x97)
ACCENT_GREEN = RGBColor(0x42, 0xB7, 0x86)
CARD_BG = RGBColor(0xF5, 0xF7, 0xFA)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
MUTED = RGBColor(0x71, 0x8C, 0xAC)
FOOTER_BG = RGBColor(0xE8, 0xF0, 0xFE)

TITLE_LEFT = 320040
TITLE_TOP = 220980
TITLE_W = 11000000
TITLE_H = 381635

AI_TITLES = (
    "Gitee Pipe — AI 智能创建流水线 / 插件",
    "Gitee Pipe — AI 智能排错",
    "Gitee Pipe — AI 能力演进规划",
)


def set_run_font(run, *, name="微软雅黑", size_pt=14, bold=False, color=BODY_COLOR):
    run.font.name = name
    run.font.size = Pt(size_pt)
    run.font.bold = bold
    run.font.color.rgb = color
    rPr = run._r.get_or_add_rPr()
    ea = rPr.find(qn("a:ea"))
    if ea is None:
        ea = rPr.makeelement(qn("a:ea"), {})
        rPr.append(ea)
    ea.set("typeface", name)


def add_title(slide, text: str):
    box = slide.shapes.add_textbox(TITLE_LEFT, TITLE_TOP, TITLE_W, TITLE_H)
    tf = box.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    run = p.add_run()
    run.text = text
    set_run_font(run, name="Arial", size_pt=24, bold=True, color=TITLE_COLOR)


def add_body_textbox(slide, left, top, width, height, paragraphs, *, line_spacing=1.3):
    box = slide.shapes.add_textbox(left, top, width, height)
    tf = box.text_frame
    tf.word_wrap = True
    for i, item in enumerate(paragraphs):
        text, size_pt, bold = item[0], item[1], item[2]
        color = item[3] if len(item) > 3 else BODY_COLOR
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.line_spacing = line_spacing
        run = p.add_run()
        run.text = text
        set_run_font(run, size_pt=size_pt, bold=bold, color=color)
    return box


def fit_picture(slide, path: Path, left, top, max_w, max_h):
    from PIL import Image

    with Image.open(path) as im:
        iw, ih = im.size
    scale = min(max_w / iw, max_h / ih)
    w = int(iw * scale)
    h = int(ih * scale)
    x = left + (max_w - w) // 2
    y = top + (max_h - h) // 2
    return slide.shapes.add_picture(str(path), x, y, w, h)


def add_rounded_card(slide, left, top, width, height, fill_rgb):
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, height)
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill_rgb
    shape.line.fill.background()
    try:
        shape.adjustments[0] = 0.08
    except Exception:
        pass
    return shape


def build_slide_create(slide):
    add_title(slide, AI_TITLES[0])

    left_paras = [
        ("自然语言一句话生成", 16, True, TITLE_COLOR),
        ("描述构建、测试、部署场景，自动识别技术栈并生成可运行 YAML / 插件配置骨架。", 12, False),
        ("", 6, False),
        ("所见即所得，开箱可改", 16, True, TITLE_COLOR),
        ("工程分析、任务预览、待填参数与优化建议一体呈现，一键应用到编排 / 开发工作台。", 12, False),
        ("", 6, False),
        ("流水线 + 插件双链路覆盖", 16, True, TITLE_COLOR),
        ("列表「AI 创建」与工作台「AI 助手」同源能力，支持多轮对话增量修改。", 12, False),
        ("", 6, False),
        ("价值", 14, True, ACCENT_GREEN),
        ("从「手写 YAML / 表单」到「对话生成」，让更多研发场景快速落地。", 12, False),
    ]
    add_body_textbox(slide, 320040, 760000, 3600000, 5400000, left_paras, line_spacing=1.25)

    # 右上：对话入口；右下：生成详情
    fit_picture(slide, ASSET / "ai-create-entrance.png", 4100000, 760000, 7700000, 2100000)
    fit_picture(slide, ASSET / "ai-create-detail-crop.png", 4100000, 3000000, 7700000, 3200000)


def build_slide_troubleshoot(slide):
    add_title(slide, AI_TITLES[1])

    left_paras = [
        ("失败即分析，不用翻日志大海", 16, True, TITLE_COLOR),
        ("任务失败时一键唤起 AI，结合执行日志与流水线知识库输出结构化诊断。", 12, False),
        ("", 6, False),
        ("关键日志 → 解读 → 根因", 16, True, TITLE_COLOR),
        ("自动提取关键错误行，用自然语言说明含义，定位配置偏差或环境问题等根因。", 12, False),
        ("", 6, False),
        ("反馈闭环，沉淀团队经验", 16, True, TITLE_COLOR),
        ("支持「已解决 / 未解决 / 更好方案」反馈与知识贡献，审核后反哺同类排错。", 12, False),
        ("", 6, False),
        ("价值", 14, True, ACCENT_GREEN),
        ("缩短故障定位时间，将隐性排错经验显性化，成为可信赖的排障助手。", 12, False),
    ]
    add_body_textbox(slide, 320040, 760000, 3600000, 5400000, left_paras, line_spacing=1.25)

    fit_picture(slide, ASSET / "ai-troubleshoot.png", 4100000, 900000, 7700000, 5000000)


def build_slide_roadmap(slide):
    add_title(slide, AI_TITLES[2])

    add_body_textbox(
        slide,
        320040,
        700000,
        11500000,
        400000,
        [
            (
                "从 AI 辅助走向 AI 自治：让 75% 流水线场景可生成可用，持续降低交付成本与人工介入比例。",
                14,
                True,
                TITLE_COLOR,
            )
        ],
    )

    phases = [
        {
            "tag": "近期",
            "title": "深化辅助",
            "color": ACCENT_BLUE,
            "items": [
                "LLM 接入生成 / 排错内核",
                "企业规范与知识库 RAG",
                "修复指南、速查表完善",
            ],
        },
        {
            "tag": "中期",
            "title": "智能协同",
            "color": ACCENT_GREEN,
            "items": [
                "对话式追问与图形编排 AI",
                "知识贡献审核自动入库",
                "CLI / API 开放 AI 能力",
            ],
        },
        {
            "tag": "远期",
            "title": "走向自治",
            "color": TITLE_COLOR,
            "items": [
                "75% 场景 AI 生成并可用",
                "跨模块组合（插件→流水线）",
                "人工介入比例降低 50%",
            ],
        },
    ]

    card_w = 3400000
    card_h = 3100000
    gap = 280000
    start_x = 520000
    top = 1250000

    for i, phase in enumerate(phases):
        x = start_x + i * (card_w + gap)
        add_rounded_card(slide, x, top, card_w, card_h, CARD_BG)

        bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, x, top, card_w, 80000)
        bar.fill.solid()
        bar.fill.fore_color.rgb = phase["color"]
        bar.line.fill.background()

        tag = slide.shapes.add_shape(
            MSO_SHAPE.ROUNDED_RECTANGLE, x + 220000, top + 260000, 980000, 400000
        )
        tag.fill.solid()
        tag.fill.fore_color.rgb = phase["color"]
        tag.line.fill.background()
        try:
            tag.adjustments[0] = 0.25
        except Exception:
            pass
        tf = tag.text_frame
        tf.word_wrap = False
        tf.paragraphs[0].alignment = PP_ALIGN.CENTER
        run = tf.paragraphs[0].add_run()
        run.text = phase["tag"]
        set_run_font(run, size_pt=14, bold=True, color=WHITE)

        add_body_textbox(
            slide,
            x + 220000,
            top + 760000,
            card_w - 440000,
            480000,
            [(phase["title"], 22, True, phase["color"])],
        )

        item_paras = []
        for item in phase["items"]:
            item_paras.append((f"·  {item}", 14, False, BODY_COLOR))
            item_paras.append(("", 8, False))
        add_body_textbox(
            slide,
            x + 220000,
            top + 1400000,
            card_w - 440000,
            1500000,
            item_paras,
            line_spacing=1.2,
        )

        if i < len(phases) - 1:
            arrow = slide.shapes.add_shape(
                MSO_SHAPE.RIGHT_ARROW,
                x + card_w + 40000,
                top + card_h // 2 - 120000,
                200000,
                240000,
            )
            arrow.fill.solid()
            arrow.fill.fore_color.rgb = MUTED
            arrow.line.fill.background()

    add_rounded_card(slide, 520000, 4600000, 11100000, 1000000, FOOTER_BG)
    add_body_textbox(
        slide,
        720000,
        4850000,
        10700000,
        600000,
        [
            (
                "差异化方向：AI 自治能力（从辅助到自治） · 与插件体系、知识库、双形态编排深度融合",
                14,
                True,
                TITLE_COLOR,
            )
        ],
    )


def main():
    # 始终从干净原版复制，避免重复执行污染包结构
    source = Path("/Users/wumaojia/Documents/Pipe/Gitee Pipe企业级持续集成&持续交付平台20260609v1.pptx")
    if not source.exists():
        raise SystemExit(f"缺少原版 PPT：{source}")
    import shutil

    shutil.copy2(source, PPT_PATH)

    prs = Presentation(str(PPT_PATH))
    layout = prs.slide_layouts[3]  # 原始内容-箭头
    insert_at = 18  # 插件市场之后、客户案例之前

    for builder in (build_slide_create, build_slide_troubleshoot, build_slide_roadmap):
        slide = prs.slides.add_slide(layout)
        builder(slide)

    sldIdLst = prs.slides._sldIdLst
    slides = list(sldIdLst)
    new_els = slides[-3:]
    for el in new_els:
        sldIdLst.remove(el)
    for i, el in enumerate(new_els):
        sldIdLst.insert(insert_at + i, el)

    prs.save(str(PPT_PATH))
    print(f"Saved: {PPT_PATH}")
    print(f"Total slides: {len(prs.slides)}")
    for i, s in enumerate(prs.slides):
        for shape in s.shapes:
            if not shape.has_text_frame:
                continue
            t = shape.text_frame.text.strip()
            if t in AI_TITLES or t == "THANKS" or t.startswith("Gitee Pipe — 典型"):
                print(f"  Slide {i+1}: {t.splitlines()[0]}")
                break


if __name__ == "__main__":
    main()
