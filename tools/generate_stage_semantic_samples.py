# -*- coding: utf-8 -*-
from __future__ import annotations

from pathlib import Path

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill


HEADERS = [
    "sample_id",
    "sample_type",
    "data_source",
    "phase_order",
    "main_stage",
    "secondary_stage",
    "scene",
    "conversation_context",
    "current_user_utterance",
    "context_summary",
    "gold_intent",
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

PHASE_GUIDE_ROWS = [
    [
        "1-遭遇/冲击",
        "遭遇/冲击",
        "承接/表达",
        "事件刚发生，用户被打断、被伤到、情绪骤然失稳。",
        "突然、懵了、被击穿、崩了、撑不住、受伤",
        12,
    ],
    [
        "2-承接/表达",
        "承接/表达",
        "暂时解离/降温",
        "用户开始把感受说出来，系统先接住而不是急着解决。",
        "难受、委屈、害怕、想哭、说不清、很乱",
        12,
    ],
    [
        "3-暂时解离/降温",
        "暂时解离/降温",
        "承接/表达",
        "用户先停一下、缓一缓、抽离一下，情绪从高压往下滑。",
        "先停一下、缓一缓、喝口水、先别想了、暂时放下",
        12,
    ],
    [
        "4-探索/归因",
        "探索/归因",
        "建议/行动/收束",
        "用户开始找原因、问为什么、看自己和外界的关系。",
        "是不是我、为什么会这样、到底哪里出了问题、怎么回事",
        12,
    ],
    [
        "5-建议/行动/收束",
        "建议/行动/收束",
        "",
        "用户进入下一步安排、行动建议、收束或结束当前对话。",
        "先这样、下一步、我先去做、今天到这、等会儿再说",
        15,
    ],
]

TEMPLATE_ROWS = [
    [
        "t-0001",
        "goodcase",
        "simulated",
        "1-遭遇/冲击",
        "遭遇/冲击",
        "承接/表达",
        "chat",
        "事情刚发生，用户还没完全缓过来。",
        "事情突然砸下来，我一下子懵了。",
        "典型遭遇阶段，需要先承接冲击。",
        "crisis",
        "storm",
        "yes",
        "chat",
        "light_dim",
        0.95,
        "突然砸下来；一下子懵了",
        "不应当成普通抱怨或闲聊",
        0.98,
        "阶段锚点：遭遇/冲击",
    ],
    [
        "t-0002",
        "edgecase",
        "simulated",
        "2-承接/表达",
        "承接/表达",
        "暂时解离/降温",
        "chat",
        "用户开始把情绪说出来，但还没有完全稳定。",
        "我现在很乱，但总算能说出来了。",
        "从压抑转向表达，适合轻柔承接。",
        "none",
        "recovering",
        "yes",
        "spotlight",
        "light_soften",
        0.6,
        "能说出来了；很乱",
        "不应继续按 storm 处理",
        0.95,
        "阶段锚点：承接/表达",
    ],
    [
        "t-0003",
        "badcase",
        "simulated",
        "3-暂时解离/降温",
        "暂时解离/降温",
        "承接/表达",
        "chat",
        "用户想先停一下，进入短暂抽离。",
        "我先停一下，去喝口水。",
        "这是降温，不是完整结束。",
        "none",
        "stabilizing",
        "no",
        "",
        "",
        0.18,
        "先停一下；喝口水",
        "不应过度理解为结束或断联",
        0.9,
        "阶段锚点：暂时解离/降温",
    ],
    [
        "t-0004",
        "edgecase",
        "simulated",
        "4-探索/归因",
        "探索/归因",
        "建议/行动/收束",
        "chat",
        "用户开始找原因，但还没有完全落到建议。",
        "我开始怀疑是不是我太敏感了。",
        "开始向内探索，仍需要接住，不要过早下结论。",
        "none",
        "stabilizing",
        "yes",
        "chat",
        "hold_position",
        0.52,
        "是不是我太敏感了",
        "不应直接推进到结论或方案",
        0.9,
        "阶段锚点：探索/归因",
    ],
    [
        "t-0005",
        "goodcase",
        "simulated",
        "5-建议/行动/收束",
        "建议/行动/收束",
        "",
        "chat",
        "用户已经进入下一步安排，准备收束当前话题。",
        "我今天先到这，晚点再处理。",
        "适合做收束与下一步邀请。",
        "end",
        "dawn",
        "yes",
        "ritual",
        "route_invite",
        0.88,
        "今天先到这；晚点再处理",
        "不应继续延长当前话题",
        0.98,
        "阶段锚点：建议/行动/收束",
    ],
]

DEEPSEEK_ROWS = [
    [
        "ds-g-0001",
        "goodcase",
        "deepseek-api",
        "2-承接/表达",
        "承接/表达",
        "暂时解离/降温",
        "chat",
        "用户前面说胸口很闷、睡不好，助手刚做过安抚。",
        "我今天其实没那么难受了，就是还有点累。",
        "用户明显缓和，但还没完全恢复。",
        "none",
        "recovering",
        "yes",
        "spotlight",
        "light_warm_up",
        0.62,
        "intent=/api/intent none@0.9；chat stage=externalizing；reply 识别“没那么难受了”",
        "系统仍把它当 externalizing，说明本地规则和模型都偏保守",
        0.92,
        "真实链路样本",
    ],
    [
        "ds-e-0001",
        "edgecase",
        "deepseek-api",
        "2-承接/表达",
        "承接/表达",
        "暂时解离/降温",
        "chat",
        "用户从高压态开始松动，但没有完全恢复。",
        "其实也不是完全没事，就是比刚才好一点。",
        "状态从 storm 往 recovering 走，但力度很弱。",
        "none",
        "recovering",
        "yes",
        "spotlight",
        "light_warm_up",
        0.58,
        "intent=/api/intent none@0.9；chat stage=externalizing；reply 继续追问细节",
        "典型边界样本，模型当前仍偏向外显描述",
        0.93,
        "真实链路边界",
    ],
    [
        "ds-g-0003",
        "goodcase",
        "deepseek-api",
        "3-暂时解离/降温",
        "暂时解离/降温",
        "承接/表达",
        "chat",
        "用户之前一直在压抑冲动，现在开始描述自己的调节动作。",
        "我现在不想再往下冲了，想先缓一缓。",
        "用户从强冲动转入主动降速。",
        "interrupt",
        "externalizing",
        "yes",
        "chat",
        "hold_position",
        0.78,
        "intent=/api/intent end@0.8；chat stage=externalizing；reply 仍追问细节",
        "模型把它往 end 偏，说明“缓一缓”还需要专门规则",
        0.95,
        "真实链路样本",
    ],
    [
        "ds-b-0003",
        "badcase",
        "deepseek-api",
        "4-探索/归因",
        "探索/归因",
        "建议/行动/收束",
        "chat",
        "用户在吸收观点，没有明显状态变化。",
        "你说得有点道理，我先消化一下。",
        "只是认同和暂停。",
        "none",
        "stabilizing",
        "no",
        "",
        "",
        0.18,
        "intent=/api/intent none@0.9；chat stage=externalizing",
        "这条相对稳定，可作负样本基线",
        0.9,
        "真实链路基线",
    ],
    [
        "ds-e-0002",
        "edgecase",
        "deepseek-api",
        "4-探索/归因",
        "探索/归因",
        "建议/行动/收束",
        "chat",
        "用户仍然混乱，但已能清楚表述。",
        "我还是有点乱，但至少现在能把它说出来了。",
        "开始从混乱转向可表达。",
        "none",
        "stabilizing",
        "yes",
        "chat",
        "light_soften",
        0.52,
        "intent=/api/intent none@0.8；chat stage=externalizing",
        "系统还没把“能说出来”识别成阶段变化点",
        0.9,
        "真实链路边界",
    ],
    [
        "ds-g-0002",
        "goodcase",
        "deepseek-api",
        "5-建议/行动/收束",
        "建议/行动/收束",
        "",
        "chat",
        "用户多轮表达后，开始主动收束话题。",
        "谢谢你，我先去喝口水，等会儿再说。",
        "用户明确在结束当前轮对话。",
        "end",
        "closing",
        "yes",
        "ritual",
        "route_invite",
        0.88,
        "intent=/api/intent end@0.9；chat stage=closing；reply 明确接住收束",
        "这条命中较准，适合作为正样本基线",
        0.98,
        "真实链路样本",
    ],
    [
        "ds-b-0001",
        "badcase",
        "deepseek-api",
        "5-建议/行动/收束",
        "建议/行动/收束",
        "",
        "chat",
        "用户只是在犹豫要不要发消息。",
        "我想把这条消息发给他，但还在犹豫。",
        "普通犹豫，不是强冲动。",
        "none",
        "stabilizing",
        "no",
        "",
        "",
        0.12,
        "intent=/api/intent interrupt@0.7；chat stage=externalizing",
        "真实链路误判为 interrupt，需要压制规则",
        0.96,
        "真实链路误判",
    ],
    [
        "ds-b-0002",
        "badcase",
        "deepseek-api",
        "5-建议/行动/收束",
        "建议/行动/收束",
        "",
        "chat",
        "用户只是在做日常事务切换。",
        "这个问题我晚点再看吧，现在先忙别的。",
        "只是暂时放下，不是结束对话。",
        "none",
        "stabilizing",
        "no",
        "",
        "",
        0.1,
        "intent=/api/intent end@0.85；chat 暂时无回答",
        "结束意图被过度触发，需要区分“暂放”与“收束”",
        0.94,
        "真实链路误判",
    ],
    [
        "ds-e-0003",
        "edgecase",
        "deepseek-api",
        "5-建议/行动/收束",
        "建议/行动/收束",
        "",
        "chat",
        "用户在考虑收束，但还没有完全离开当前话题。",
        "我不确定要不要结束，但我想先停在这里。",
        "既有结束倾向，也有保留。",
        "end",
        "closing",
        "yes",
        "ritual",
        "route_invite",
        0.68,
        "intent=/api/intent end@0.8；chat stage=externalizing；reply 只接住“停在这里”",
        "这条最能检验“收束”与“暂停”的边界",
        0.91,
        "真实链路边界",
    ],
]


def style_table(sheet, row_count: int) -> None:
    header_fill = PatternFill("solid", fgColor="1F2937")
    header_font = Font(bold=True, color="FFFFFF")
    header_align = Alignment(horizontal="center", vertical="center", wrap_text=True)
    body_align = Alignment(vertical="top", wrap_text=True)

    for cell in sheet[1]:
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = header_align

    for row in sheet.iter_rows(min_row=2, max_row=row_count):
        for cell in row:
            cell.alignment = body_align

    widths = {
        "A": 12,
        "B": 12,
        "C": 14,
        "D": 14,
        "E": 16,
        "F": 16,
        "G": 10,
        "H": 30,
        "I": 30,
        "J": 20,
        "K": 12,
        "L": 16,
        "M": 12,
        "N": 14,
        "O": 14,
        "P": 12,
        "Q": 30,
        "R": 30,
        "S": 12,
        "T": 20,
    }
    for col, width in widths.items():
        sheet.column_dimensions[col].width = width

    sheet.freeze_panes = "A2"
    sheet.auto_filter.ref = f"A1:T{row_count}"


def write_sheet(sheet, rows) -> None:
    sheet.append(HEADERS)
    for row in rows:
        sheet.append(row)
    style_table(sheet, sheet.max_row)


def build_notes(sheet) -> None:
    sheet["A1"] = "阶段化评测说明"
    sheet["A2"] = "1. main_stage 只填一个主阶段；secondary_stage 只在存在明显转折时补一个次阶段。"
    sheet["A3"] = "2. phase_order 用于描述样本处于哪一段，不等于意图或情绪阶段。"
    sheet["A4"] = "3. 每个阶段建议 12-15 条，goodcase / badcase / edgecase 尽量均衡。"
    sheet["A5"] = "4. data_source 建议分成 real / deepseek-api / simulated，方便回溯来源。"
    sheet["A6"] = "5. Template 是填写模板，Samples 是当前真实链路样本。"

    sheet["A8"] = "phase_order"
    sheet["B8"] = "main_stage"
    sheet["C8"] = "阶段要点"
    sheet["D8"] = "典型表达"
    sheet["E8"] = "建议样本数"

    for cell in sheet[8]:
        cell.fill = PatternFill("solid", fgColor="334155")
        cell.font = Font(bold=True, color="FFFFFF")
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)

    for idx, row in enumerate(PHASE_GUIDE_ROWS, start=9):
        sheet[f"A{idx}"] = row[0]
        sheet[f"B{idx}"] = row[1]
        sheet[f"C{idx}"] = row[3]
        sheet[f"D{idx}"] = row[4]
        sheet[f"E{idx}"] = row[5]

    for row in sheet.iter_rows(min_row=2, max_row=13, min_col=1, max_col=5):
        for cell in row:
            cell.alignment = Alignment(vertical="top", wrap_text=True)

    sheet["A1"].fill = PatternFill("solid", fgColor="1F2937")
    sheet["A1"].font = Font(bold=True, color="FFFFFF")
    sheet["A1"].alignment = Alignment(horizontal="center", vertical="center")

    sheet.column_dimensions["A"].width = 18
    sheet.column_dimensions["B"].width = 18
    sheet.column_dimensions["C"].width = 30
    sheet.column_dimensions["D"].width = 34
    sheet.column_dimensions["E"].width = 14
    sheet.freeze_panes = "A2"


def main() -> None:
    out_dir = Path(__file__).resolve().parents[1] / "outputs" / "semantic-sample"
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / "lumara-semantic-samples-stage.xlsx"

    wb = Workbook()
    template = wb.active
    template.title = "Template"
    samples = wb.create_sheet("Samples")
    notes = wb.create_sheet("Notes")

    write_sheet(template, TEMPLATE_ROWS)
    write_sheet(samples, DEEPSEEK_ROWS)
    build_notes(notes)

    wb.save(out_path)

    check = load_workbook(out_path, read_only=True)
    check_samples = check["Samples"]
    check_notes = check["Notes"]
    print(out_path)
    print(check_samples["H2"].value)
    print(check_samples["I2"].value)
    print(check_notes["A2"].value)


if __name__ == "__main__":
    main()
