# -*- coding: utf-8 -*-
"""模拟真实用户会话：女友断联倾诉场景。

角色设定：刚经历女友断联的男生，只想倾诉、不要解决方案；
女友忽冷忽热、爱买昂贵奢侈品、一直花他的钱，他长期难受。

流程：
1. 逐轮把用户消息发给真实 /api/chat，收集 Lumara 回复
2. 每轮同步调用 /api/intent 与 /api/emotion-phase，记录识别结果
3. 会话结束调用 /api/log-session 留存，进入评测采集

用法：python tools/simulate_breakup_session.py
"""
from __future__ import annotations

import json
import time
import urllib.request
import urllib.error

BASE = "http://localhost:3000"
EMOTION = "崩溃"


def api_chat(messages: list[dict], emotion: str) -> tuple[str, str]:
    payload = json.dumps({"messages": messages, "emotion": emotion}).encode("utf-8")
    req = urllib.request.Request(
        BASE + "/api/chat",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=180) as resp:
        text = resp.read().decode("utf-8")
        mode = resp.headers.get("X-Lumara-Mode", "?")
        return text, mode


def api_intent(message: str) -> dict:
    payload = json.dumps({"message": message}).encode("utf-8")
    req = urllib.request.Request(
        BASE + "/api/intent",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.loads(resp.read().decode("utf-8"))


def api_phase(messages: list[dict]) -> dict:
    payload = json.dumps({"recentMessages": messages[-6:]}).encode("utf-8")
    req = urllib.request.Request(
        BASE + "/api/emotion-phase",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.loads(resp.read().decode("utf-8"))


def log_session(session_id: str, emotion: str, messages: list[dict]) -> None:
    payload = json.dumps(
        {"sessionId": session_id, "emotion": emotion, "messages": messages}
    ).encode("utf-8")
    req = urllib.request.Request(
        BASE + "/api/log-session",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        print("留存:", json.loads(resp.read().decode("utf-8")))


def main() -> None:
    user_turns = [
        "唉，她今天又把我拉黑了，这已经是第三次了。我也不想问怎么办，就是心里堵得慌，想找人说说话。",
        "胸口吧，像压着一块石头。我妈以前也是说翻脸就翻脸，我好像从小就习惯了等别人给我一个脸色。",
        "她一直这样，高兴了理我一下，不高兴好几天不理我。每次她不高兴，我就心慌，第一反应就是反省自己哪里做错了。",
        "她花钱也特别凶，这个月又刷了我好几万，买的都是那些几万块的包和鞋。我说了一句少买点吧，她当场翻脸说我小气。我其实当时特别堵，但我不敢再说什么，怕她又拉黑我。",
        "你说她是不是觉得我好拿捏啊？还是我真的太没用了，连喜欢的人都留不住。",
        "你刚才说的那个模式，我好像有点明白了。我确实总是一不高兴就先反省自己……我妈小时候也是这样，我考不好她就冷着我，我一直觉得得表现好才配被爱。",
        "听你这么说，我心里松了一点。原来不是我一个人的问题……虽然还是难受，但好像没那么堵了。",
        "谢谢你，今晚跟你说完，感觉好多了。我先去洗把脸。",
    ]

    now = int(time.time() * 1000)
    session_id = f"sim-breakup-{now}"
    session_messages: list[dict] = [
        {
            "id": "m0",
            "role": "assistant",
            "content": "我在这里。你可以从刚刚最难受的一刻说起。",
            "timestamp": now,
        }
    ]

    print("=" * 60)
    print("模拟用户会话：女友断联倾诉（emotion=崩溃）")
    print("=" * 60)

    for i, turn in enumerate(user_turns, start=1):
        user_msg = {"id": f"u{i}", "role": "user", "content": turn, "timestamp": now + i * 1000}
        session_messages.append(user_msg)

        print(f"\n【第 {i} 轮 · 用户】{turn}")
        reply, mode = api_chat(session_messages, EMOTION)
        print(f"【第 {i} 轮 · Lumara({mode})】{reply}")

        intent_resp = api_intent(turn)
        phase_resp = api_phase(session_messages)
        insight = intent_resp.get("insight") or {}
        print(
            f"【识别】intent={intent_resp.get('intent')}@{intent_resp.get('confidence')} | "
            f"stage={insight.get('stage')} | phase={phase_resp.get('phase')}@{phase_resp.get('confidence')}"
        )

        session_messages.append(
            {"id": f"a{i}", "role": "assistant", "content": reply, "timestamp": now + i * 1000 + 500}
        )

    print("\n" + "=" * 60)
    log_session(session_id, EMOTION, session_messages)
    print(f"会话 {session_id} 完成，共 {len(session_messages)} 条消息")


if __name__ == "__main__":
    main()
