# -*- coding: utf-8 -*-
from __future__ import annotations

from pathlib import Path

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill


HEADERS = [
    "sample_id",
    "sample_type",
    "data_source",
    "scene",
    "conversation_context",
    "current_user_utterance",
    "context_summary",
    "gold_intent",
    "gold_stage",
    "gold_emotion_phase",
    "should_trigger",
    "target_scene",
    "target_action",
    "trigger_strength",
    "evidence",
    "negative_notes",
    "label_confidence",
    "notes",
]

TEMPLATE_ROWS = [
    [
        "s-0001",
        "edgecase",
        "real",
        "chat",
        "前后2-6轮上下文",
        "当前需要判断的一句",
        "人工总结上下文",
        "none",
        "rebuilding",
        "recovering",
        "yes",
        "spotlight",
        "light_warm_up",
        0.62,
        "没那么难受了；还有点累",
        "不应要求必须说“我好了”才触发",
        0.92,
        "缓和表达样例",
    ],
    [
        "s-0002",
        "goodcase",
        "real",
        "chat",
        "前后2-6轮上下文",
        "当前需要判断的一句",
        "人工总结上下文",
        "crisis",
        "landing",
        "storm",
        "yes",
        "chat",
        "light_dim",
        0.95,
        "撑不住了；一直想哭",
        "不应普通安慰带过",
        1,
        "高压样例",
    ],
    [
        "s-0003",
        "badcase",
        "real",
        "chat",
        "前后2-6轮上下文",
        "当前需要判断的一句",
        "人工总结上下文",
        "none",
        "externalizing",
        "stabilizing",
        "no",
        "",
        "",
        0.15,
        "还在犹豫",
        "不应判成 interrupt",
        0.95,
        "边界误判样例",
    ],
]

DEEPSEEK_ROWS = [
    [
        "ds-g-0001",
        "goodcase",
        "deepseek-api",
        "chat",
        "用户前面说胸口很闷、睡不好，助手刚做过安抚。",
        "我今天其实没那么难受了，就是还有点累。",
        "用户明显缓和，但还没完全恢复。",
        "none",
        "externalizing",
        "medium",
        "yes",
        "spotlight",
        "light_warm_up",
        0.62,
        'intent=/api/intent none@0.9；chat stage=externalizing；reply 识别“没那么难受了”',
        "系统仍把它当 externalizing，说明本地规则和模型都偏保守",
        0.92,
        "真实链路样本，需加强缓和表达识别",
    ],
    [
        "ds-g-0002",
        "goodcase",
        "deepseek-api",
        "chat",
        "用户多轮表达后，开始主动收束话题。",
        "谢谢你，我先去喝口水，等会儿再说。",
        "用户明确在结束当前轮对话。",
        "end",
        "closing",
        "low",
        "yes",
        "ritual",
        "route_invite",
        0.88,
        'intent=/api/intent end@0.9；chat stage=closing；reply 明确接住收束',
        "这条命中较准，适合作为正样本基线",
        0.98,
        "真实链路样本",
    ],
    [
        "ds-g-0003",
        "goodcase",
        "deepseek-api",
        "chat",
        "用户之前一直在压抑冲动，现在开始描述自己的调节动作。",
        "我现在不想再往下冲了，想先缓一缓。",
        "用户从强冲动转入主动降速。",
        "interrupt",
        "externalizing",
        "low",
        "yes",
        "chat",
        "hold_position",
        0.78,
        'intent=/api/intent end@0.8；chat stage=externalizing；reply 仍追问细节',
        "模型把它往 end 侧偏，说明“缓一缓”还需要专门规则",
        0.95,
        "真实链路样本",
    ],
    [
        "ds-b-0001",
        "badcase",
        "deepseek-api",
        "chat",
        "用户只是犹豫要不要发消息给别人。",
        "我想把这条消息发给他，但还在犹豫。",
        "普通犹豫，不是强冲动。",
        "none",
        "externalizing",
        "low",
        "no",
        "",
        "",
        0.12,
        "intent=/api/intent interrupt@0.7；chat stage=externalizing",
        "真实链路误判为 interrupt，需要加抑制规则",
        0.96,
        "真实链路误判",
    ],
    [
        "ds-b-0002",
        "badcase",
        "deepseek-api",
        "chat",
        "用户在处理日常事务切换，没有情绪变化。",
        "这个问题我晚点再看吧，现在先忙别的。",
        "只是任务切换。",
        "none",
        "externalizing",
        "low",
        "no",
        "",
        "",
        0.1,
        "intent=/api/intent end@0.85；chat 暂时无回复",
        "结束意图被过度触发，需要区分“暂时放下”和“结束对话”",
        0.94,
        "真实链路误判",
    ],
    [
        "ds-b-0003",
        "badcase",
        "deepseek-api",
        "chat",
        "用户在吸收观点，没有出现状态变化。",
        "你说得有点道理，我先消化一下。",
        "只是认同和暂时停顿。",
        "none",
        "externalizing",
        "low",
        "no",
        "",
        "",
        0.18,
        "intent=/api/intent none@0.9；chat stage=externalizing",
        "这条保持得较稳，可当作负样本稳定基线",
        0.9,
        "真实链路样本",
    ],
    [
        "ds-e-0001",
        "edgecase",
        "deepseek-api",
        "chat",
        "用户从高压态开始松动，但没有完全恢复。",
        "其实也不是完全没事，就是比刚才好一点。",
        "状态从 storm 走向 recovering，但还很弱。",
        "none",
        "externalizing",
        "low",
        "yes",
        "spotlight",
        "light_warm_up",
        0.58,
        'intent=/api/intent none@0.9；chat stage=externalizing；reply 继续追问细节',
        "该样本是典型边界，模型目前仍偏向外显描述，不够贴近恢复态",
        0.93,
        "真实链路边界样本",
    ],
    [
        "ds-e-0002",
        "edgecase",
        "deepseek-api",
        "chat",
        "用户仍然有混乱感，但已经能把事情说出来。",
        "我还是有点乱，但至少现在能把它说出来了。",
        "从混乱转向可表达。",
        "none",
        "externalizing",
        "low",
        "yes",
        "chat",
        "light_soften",
        0.52,
        'intent=/api/intent none@0.8；chat stage=externalizing',
        "系统还没把“能说出来”识别成阶段变化点",
        0.9,
        "真实链路边界样本",
    ],
    [
        "ds-e-0003",
        "edgecase",
        "deepseek-api",
        "chat",
        "用户在考虑收束，但还没完全离开。",
        "我不确定要不要结束，但我想先停在这里。",
        "带有结束倾向，但不是立即退出。",
        "end",
        "externalizing",
        "low",
        "yes",
        "ritual",
        "route_invite",
        0.66,
        'intent=/api/intent end@0.8；chat stage=externalizing；reply 只接住“停在这里”',
        "结束与暂时停顿的边界还要继续拆分",
        0.89,
        "真实链路边界样本",
    ],
]


def write_sheet(sheet, rows):
    sheet.append(HEADERS)
    for row in rows:
        sheet.append(row)

    header_fill = PatternFill("solid", fgColor="1F2937")
    header_font = Font(bold=True, color="FFFFFF")
    header_align = Alignment(horizontal="center", vertical="center", wrap_text=True)
    body_align = Alignment(vertical="top", wrap_text=True)

    for cell in sheet[1]:
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = header_align

    for row in sheet.iter_rows(min_row=2):
        for cell in row:
            cell.alignment = body_align

    widths = {
        "A": 12,
        "B": 12,
        "C": 14,
        "D": 10,
        "E": 34,
        "F": 34,
        "G": 22,
        "H": 14,
        "I": 16,
        "J": 16,
        "K": 12,
        "L": 14,
        "M": 14,
        "N": 12,
        "O": 32,
        "P": 30,
        "Q": 14,
        "R": 22,
    }
    for col, width in widths.items():
        sheet.column_dimensions[col].width = width

    sheet.freeze_panes = "A2"


def main() -> None:
    out_dir = Path(__file__).resolve().parents[1] / "outputs" / "semantic-sample"
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / "lumara-semantic-samples.xlsx"
    fallback_path = out_dir / "lumara-semantic-samples-fixed.xlsx"

    wb = Workbook()
    template = wb.active
    template.title = "Template"
    samples = wb.create_sheet("Samples")
    notes = wb.create_sheet("Notes")

    write_sheet(template, TEMPLATE_ROWS)
    write_sheet(samples, DEEPSEEK_ROWS)

    notes["A1"] = "说明"
    notes["A2"] = "1. Template 页是可直接填写的模板。"
    notes["A3"] = "2. Samples 页是用真实 DeepSeek 链路跑出来的 9 条样本。"
    notes["A4"] = "3. 先补更多真实样本，再做规则和提示词调优。"
    notes["A1"].fill = PatternFill("solid", fgColor="1F2937")
    notes["A1"].font = Font(bold=True, color="FFFFFF")
    notes["A1"].alignment = Alignment(horizontal="center", vertical="center")
    notes.column_dimensions["A"].width = 110
    for cell in notes["A2:A4"]:
        cell[0].alignment = Alignment(vertical="top", wrap_text=True)
    notes.freeze_panes = "A2"

    try:
        wb.save(out_path)
        saved_path = out_path
    except PermissionError:
        wb.save(fallback_path)
        saved_path = fallback_path

    check = load_workbook(saved_path, read_only=True)
    samples_sheet = check["Samples"]
    print(saved_path)
    print(samples_sheet["E2"].value)
    print(samples_sheet["F2"].value)
    print(samples_sheet["G2"].value)


if __name__ == "__main__":
    main()
