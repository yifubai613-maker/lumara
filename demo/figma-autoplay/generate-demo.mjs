import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
import { join } from "node:path";

const baseDir = dirname(fileURLToPath(import.meta.url));
const outDir = join(baseDir, "frames");
mkdirSync(outDir, { recursive: true });

const W = 390;
const H = 844;

const screens = [
  {
    id: "01",
    name: "home",
    label: "01_首页_深夜入口",
    eyebrow: "Lumara · 彼岸的光",
    title: ["夜深时，", "先把你接住。"],
    subtitle: ["不用解释完整。先选一个最接近的状态，", "或者直接说出最难受的一句话。"],
    mode: "home",
  },
  {
    id: "02",
    name: "wheel",
    label: "02_情绪轮盘",
    eyebrow: "",
    title: ["你现在，", "最像哪一种状态？"],
    subtitle: ["不用解释。先选一个最接近的就好。"],
    mode: "wheel",
  },
  {
    id: "03",
    name: "chat_input",
    label: "03_对话_第一句",
    eyebrow: "Lumara 对话中",
    title: ["快撑不住了"],
    subtitle: [],
    mode: "chatInput",
  },
  {
    id: "04",
    name: "chat_invite",
    label: "04_对话_AI承接",
    eyebrow: "Lumara 对话中",
    title: ["快撑不住了"],
    subtitle: [],
    mode: "chatInvite",
  },
  {
    id: "05",
    name: "spotlight_1",
    label: "05_探照灯_第一张",
    eyebrow: "优点探照灯",
    title: ["这些，", "是我们看见的你。"],
    subtitle: ["不急着证明什么。先把已经存在的力量照出来。"],
    mode: "spotlight",
    count: 1,
  },
  {
    id: "06",
    name: "spotlight_2",
    label: "06_探照灯_第二张",
    eyebrow: "优点探照灯",
    title: ["这些，", "是我们看见的你。"],
    subtitle: ["不急着证明什么。先把已经存在的力量照出来。"],
    mode: "spotlight",
    count: 2,
  },
  {
    id: "07",
    name: "spotlight_3",
    label: "07_探照灯_第三张",
    eyebrow: "优点探照灯",
    title: ["这些，", "是我们看见的你。"],
    subtitle: ["不急着证明什么。先把已经存在的力量照出来。"],
    mode: "spotlight",
    count: 3,
  },
  {
    id: "08",
    name: "ritual_input",
    label: "08_结束仪式_输入",
    eyebrow: "结束仪式",
    title: ["离开前，", "留下一句话。"],
    subtitle: ["它会落入河岸。你不需要现在解决所有事。"],
    mode: "ritualInput",
  },
  {
    id: "09",
    name: "ritual_done",
    label: "09_结束仪式_完成",
    eyebrow: "结束仪式",
    title: ["离开前，", "留下一句话。"],
    subtitle: ["它会落入河岸。你不需要现在解决所有事。"],
    mode: "ritualDone",
  },
];

const esc = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const text = (lines, x, y, size, color, weight = 400, anchor = "middle", family = "Noto Serif SC, STSong, serif", lineGap = 1.34) =>
  lines
    .map((line, index) => `<text x="${x}" y="${y + index * size * lineGap}" text-anchor="${anchor}" font-size="${size}" font-family="${family}" font-weight="${weight}" fill="${color}">${esc(line)}</text>`)
    .join("\n");

const button = (x, y, w, h, label, primary = false) => `
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${primary ? "rgba(255,185,70,0.16)" : "rgba(255,255,255,0.03)"}" stroke="${primary ? "rgba(255,185,70,0.48)" : "rgba(255,255,255,0.12)"}"/>
  <text x="${x + w / 2}" y="${y + h / 2 + 5}" text-anchor="middle" font-size="${primary ? 15 : 13}" font-family="Noto Sans SC, PingFang SC, sans-serif" fill="${primary ? "rgba(255,214,136,0.95)" : "rgba(205,205,225,0.58)"}">${esc(label)}</text>`;

const card = (x, y, w, h, body, opts = {}) => `
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${opts.rx ?? 16}" fill="${opts.fill ?? "rgba(20,18,40,0.82)"}" stroke="${opts.stroke ?? "rgba(255,255,255,0.1)"}"/>
  ${opts.leftLine ? `<rect x="${x}" y="${y}" width="3" height="${h}" rx="1.5" fill="rgba(255,185,80,0.66)"/>` : ""}
  ${text(Array.isArray(body) ? body : [body], x + (opts.anchor === "middle" ? w / 2 : 16), y + 28, opts.size ?? 14, opts.color ?? "rgba(236,231,218,0.9)", 400, opts.anchor ?? "start", "Noto Sans SC, PingFang SC, sans-serif", 1.5)}`;

const base = (screen, body) => `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="warm" cx="55%" cy="75%" r="72%">
      <stop offset="0%" stop-color="#ffc763" stop-opacity="0.2"/>
      <stop offset="48%" stop-color="#6b5be8" stop-opacity="0.09"/>
      <stop offset="100%" stop-color="#07070f" stop-opacity="1"/>
    </radialGradient>
    <linearGradient id="river" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#152044"/>
      <stop offset="55%" stop-color="#0b0c19"/>
      <stop offset="100%" stop-color="#21152e"/>
    </linearGradient>
    <filter id="blur"><feGaussianBlur stdDeviation="22"/></filter>
  </defs>
  <rect width="${W}" height="${H}" fill="#07070f"/>
  <rect width="${W}" height="${H}" fill="url(#warm)"/>
  <circle cx="286" cy="716" r="128" fill="#ffc763" opacity="0.08" filter="url(#blur)"/>
  <circle cx="80" cy="190" r="112" fill="#7ec8ff" opacity="0.06" filter="url(#blur)"/>
  <text x="20" y="30" font-size="10" font-family="Noto Sans SC, PingFang SC, sans-serif" fill="rgba(255,255,255,0.24)">${esc(screen.label)}</text>
  ${body}
</svg>`;

function renderHome(screen) {
  return base(
    screen,
    `
  <line x1="195" y1="92" x2="195" y2="610" stroke="rgba(255,205,105,0.16)" stroke-width="42" stroke-linecap="round"/>
  <circle cx="195" cy="596" r="58" fill="rgba(255,205,105,0.13)" filter="url(#blur)"/>
  ${text([screen.eyebrow], 195, 134, 13, "rgba(215,212,225,0.56)", 400, "middle", "Noto Sans SC, PingFang SC, sans-serif")}
  ${text(screen.title, 195, 252, 34, "rgba(244,239,225,0.95)", 700)}
  <line x1="172" y1="342" x2="218" y2="342" stroke="rgba(255,205,105,0.48)"/>
  ${text(screen.subtitle, 195, 382, 14, "rgba(214,211,224,0.68)", 300, "middle", "Noto Sans SC, PingFang SC, sans-serif", 1.7)}
  ${button(95, 672, 200, 48, "开始体验", true)}
  ${button(95, 734, 200, 40, "直接进入对话", false)}
`,
  );
}

function renderWheel(screen) {
  const items = [
    [125, 238, "胸口像压着巨石", "#c8a96e"],
    [219, 336, "麻木，什么都感觉不到", "#7ec8e3"],
    [31, 336, "想发疯但发不出来", "#b57bee"],
    [125, 434, "快撑不住了", "#e87ea1"],
  ];
  return base(
    screen,
    `
  ${text(screen.title, 195, 112, 26, "rgba(244,239,225,0.96)", 700)}
  ${text(screen.subtitle, 195, 188, 14, "rgba(214,211,224,0.58)", 300, "middle", "Noto Sans SC, PingFang SC, sans-serif")}
  <circle cx="195" cy="392" r="164" fill="rgba(16,13,31,0.82)" stroke="rgba(255,255,255,0.07)"/>
  ${items.map(([x, y, label, color]) => `
    <rect x="${x}" y="${y}" width="140" height="92" rx="16" fill="rgba(16,13,31,0.86)" stroke="${color}" stroke-opacity="${label === "快撑不住了" ? 0.72 : 0.22}"/>
    <circle cx="${x + 30}" cy="${y + 28}" r="12" fill="${color}" opacity="0.22"/>
    <text x="${x + 16}" y="${y + 66}" font-size="13" font-family="Noto Sans SC, PingFang SC, sans-serif" fill="rgba(230,226,238,0.88)">${esc(label)}</text>
  `).join("")}
  <text x="195" y="675" text-anchor="middle" font-size="12" font-family="Noto Sans SC, PingFang SC, sans-serif" fill="rgba(190,186,205,0.46)">不知道选哪个也没关系，直接进入聊天也可以。</text>
  <rect x="45" y="699" width="300" height="48" rx="14" fill="rgba(255,255,255,0.035)" stroke="rgba(255,255,255,0.08)"/>
  <text x="61" y="729" font-size="14" font-family="Noto Sans SC, PingFang SC, sans-serif" fill="rgba(180,176,205,0.45)">直接说出来也行</text>
`,
  );
}

const chatChrome = (screen) => `
  <rect x="18" y="52" width="354" height="740" rx="24" fill="rgba(9,11,22,0.84)" stroke="rgba(255,255,255,0.08)"/>
  <text x="48" y="92" font-size="12" font-family="Noto Sans SC, PingFang SC, sans-serif" fill="rgba(200,200,220,0.5)">${screen.eyebrow}</text>
  <text x="48" y="120" font-size="18" font-family="Noto Serif SC, STSong, serif" font-weight="700" fill="rgba(240,238,232,0.92)">${esc(screen.title[0])}</text>
  <line x1="18" y1="144" x2="372" y2="144" stroke="rgba(255,255,255,0.08)"/>
`;

function renderChatInput(screen) {
  return base(
    screen,
    `
  ${chatChrome(screen)}
  ${card(42, 178, 258, 76, ["我在这里。你可以从刚刚", "最难受的一刻说起。"], { fill: "rgba(22,26,52,0.9)", stroke: "rgba(100,88,198,0.32)" })}
  <rect x="42" y="690" width="254" height="46" rx="23" fill="rgba(255,255,255,0.045)" stroke="rgba(255,255,255,0.1)"/>
  <text x="62" y="719" font-size="13" font-family="Noto Sans SC, PingFang SC, sans-serif" fill="rgba(236,231,218,0.9)">我觉得是不是我真的很糟...</text>
  <circle cx="326" cy="713" r="22" fill="rgba(255,185,70,0.18)" stroke="rgba(255,185,70,0.55)"/>
  <path d="M326 724V704M318 712L326 704L334 712" stroke="rgba(255,214,136,0.92)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
`,
  );
}

function renderChatInvite(screen) {
  return base(
    screen,
    `
  ${chatChrome(screen)}
  ${card(92, 176, 250, 88, ["我觉得是不是我真的很糟，", "所有关系最后都会变成这样。"], { fill: "rgba(35,45,90,0.56)", stroke: "rgba(126,198,255,0.3)" })}
  ${card(42, 286, 292, 116, ["听起来你不是单纯难过，而是把很多失望都压回了自己身上。", "我们先不急着证明你哪里不好，先把这一刻稳住。"], { fill: "rgba(22,26,52,0.9)", stroke: "rgba(100,88,198,0.32)", size: 13 })}
  <rect x="34" y="480" width="322" height="204" rx="18" fill="rgba(15,13,29,0.96)" stroke="rgba(255,185,80,0.22)"/>
  <text x="56" y="520" font-size="13" font-family="Noto Sans SC, PingFang SC, sans-serif" fill="rgba(200,200,220,0.54)">照一照你已经有的力量</text>
  ${text(["我听见你又把问题转回了“是不是我不够好”。", "要不要让我帮你照一照，刚才这些话里", "其实已经出现了哪些力量？"], 56, 555, 14, "rgba(236,231,218,0.88)", 400, "start", "Noto Sans SC, PingFang SC, sans-serif", 1.65)}
  ${button(56, 630, 118, 38, "先继续聊", false)}
  ${button(186, 630, 132, 38, "打开探照灯", true)}
`,
  );
}

const points = [
  "你在很痛的时候，依然在认真表达感受。",
  "你没有把情绪压成沉默，而是选择说出来。",
  "你在混乱里仍然在寻找清晰，这本身就是力量。",
];

function renderSpotlight(screen) {
  const cards = points
    .slice(0, screen.count)
    .map((point, index) => card(55, 346 + index * 102, 280, 78, point, { leftLine: true, fill: "rgba(20,18,40,0.78)", stroke: "rgba(255,185,80,0.18)", size: 14 }))
    .join("");
  return base(
    screen,
    `
  <polygon points="-20,-20 305,155 300,430 -20,240" fill="rgba(255,185,80,0.11)" filter="url(#blur)"/>
  ${text([screen.eyebrow], 195, 104, 13, "rgba(214,211,224,0.54)", 400, "middle", "Noto Sans SC, PingFang SC, sans-serif")}
  ${text(screen.title, 195, 150, 30, "rgba(244,239,225,0.96)", 700)}
  ${text(screen.subtitle, 195, 250, 14, "rgba(214,211,224,0.62)", 300, "middle", "Noto Sans SC, PingFang SC, sans-serif", 1.7)}
  ${cards}
  ${screen.count >= 3 ? `<text x="195" y="676" text-anchor="middle" font-size="13" font-family="Noto Sans SC, PingFang SC, sans-serif" fill="rgba(255,206,126,0.7)">这些，是你一直都有的。</text>${button(103, 720, 184, 42, "结束仪式", true)}` : ""}
`,
  );
}

function renderRitualInput(screen) {
  return base(
    screen,
    `
  <rect x="0" y="520" width="${W}" height="324" fill="url(#river)" opacity="0.72"/>
  ${text([screen.eyebrow], 195, 118, 13, "rgba(214,211,224,0.54)", 400, "middle", "Noto Sans SC, PingFang SC, sans-serif")}
  ${text(screen.title, 195, 188, 32, "rgba(244,239,225,0.96)", 700)}
  ${text(screen.subtitle, 195, 302, 14, "rgba(214,211,224,0.62)", 300, "middle", "Noto Sans SC, PingFang SC, sans-serif", 1.7)}
  <rect x="32" y="666" width="238" height="48" rx="14" fill="rgba(255,255,255,0.045)" stroke="rgba(255,255,255,0.1)"/>
  <text x="48" y="696" font-size="13" font-family="Noto Sans SC, PingFang SC, sans-serif" fill="rgba(236,231,218,0.9)">今晚先不做决定...</text>
  ${button(282, 666, 76, 48, "留下", true)}
`,
  );
}

function renderRitualDone(screen) {
  return base(
    screen,
    `
  <rect x="0" y="500" width="${W}" height="344" fill="url(#river)" opacity="0.86"/>
  ${text([screen.eyebrow], 195, 104, 13, "rgba(214,211,224,0.54)", 400, "middle", "Noto Sans SC, PingFang SC, sans-serif")}
  ${text(screen.title, 195, 174, 32, "rgba(244,239,225,0.96)", 700)}
  <rect x="74" y="462" width="242" height="40" rx="20" fill="rgba(12,10,24,0.88)" stroke="rgba(255,255,255,0.14)"/>
  <text x="195" y="487" text-anchor="middle" font-size="13" font-family="Noto Sans SC, PingFang SC, sans-serif" fill="rgba(236,231,218,0.88)">今晚先不做决定，我已经撑过这一刻了。</text>
  <ellipse cx="195" cy="604" rx="106" ry="30" stroke="rgba(180,225,245,0.32)" fill="none"/>
  <ellipse cx="195" cy="604" rx="66" ry="18" stroke="rgba(180,225,245,0.28)" fill="none"/>
  <text x="195" y="682" text-anchor="middle" font-size="15" font-family="Noto Sans SC, PingFang SC, sans-serif" fill="rgba(240,238,232,0.76)">它留在河岸了。你随时可以回来。</text>
  ${button(95, 730, 200, 42, "回到岸上", false)}
`,
  );
}

const renderers = {
  home: renderHome,
  wheel: renderWheel,
  chatInput: renderChatInput,
  chatInvite: renderChatInvite,
  spotlight: renderSpotlight,
  ritualInput: renderRitualInput,
  ritualDone: renderRitualDone,
};

for (const screen of screens) {
  const svg = renderers[screen.mode](screen);
  writeFileSync(join(outDir, `${screen.id}_${screen.name}.svg`), svg, "utf8");
}

const stripSvgShell = (svg) =>
  svg
    .replace(/<\?xml[^>]*>\s*/u, "")
    .replace(/<svg[^>]*>/u, "")
    .replace(/<\/svg>\s*$/u, "");

const combined = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${W * 3 + 80}" height="${H * 3 + 80}" viewBox="0 0 ${W * 3 + 80} ${H * 3 + 80}" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#111118"/>
  ${screens
    .map((screen, index) => {
      const col = index % 3;
      const row = Math.floor(index / 3);
      const x = 20 + col * (W + 20);
      const y = 20 + row * (H + 20);
      return `<g id="${screen.label}" transform="translate(${x} ${y})">${stripSvgShell(renderers[screen.mode](screen))}</g>`;
    })
    .join("\n  ")}
</svg>`;

writeFileSync(join(baseDir, "lumara-figma-demo.svg"), combined, "utf8");

const preview = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Lumara 自动播放演示</title>
  <style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #05050a; font-family: system-ui, sans-serif; }
    .phone { width: min(390px, 100vw); aspect-ratio: 390 / 844; position: relative; overflow: hidden; box-shadow: 0 20px 80px rgba(0,0,0,.45); }
    img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .55s ease; }
    img.active { opacity: 1; }
    .bar { position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%); display: flex; gap: 8px; }
    button { border: 1px solid rgba(255,255,255,.16); background: rgba(255,255,255,.06); color: rgba(255,255,255,.8); border-radius: 999px; padding: 8px 13px; cursor: pointer; }
  </style>
</head>
<body>
  <div class="phone">
    ${screens.map((s, i) => `<img class="${i === 0 ? "active" : ""}" src="frames/${s.id}_${s.name}.svg" alt="${s.label}">`).join("\n    ")}
  </div>
  <div class="bar"><button id="prev">上一页</button><button id="play">暂停</button><button id="next">下一页</button></div>
  <script>
    const slides = [...document.querySelectorAll("img")];
    const delays = [1500, 1600, 1800, 2600, 900, 900, 1700, 1700, 2600];
    let index = 0, playing = true, timer;
    function show(next) {
      slides[index].classList.remove("active");
      index = (next + slides.length) % slides.length;
      slides[index].classList.add("active");
      schedule();
    }
    function schedule() {
      clearTimeout(timer);
      if (playing) timer = setTimeout(() => show(index + 1), delays[index]);
    }
    document.getElementById("prev").onclick = () => show(index - 1);
    document.getElementById("next").onclick = () => show(index + 1);
    document.getElementById("play").onclick = (event) => {
      playing = !playing;
      event.currentTarget.textContent = playing ? "暂停" : "播放";
      schedule();
    };
    schedule();
  </script>
</body>
</html>`;

writeFileSync(join(baseDir, "preview.html"), preview, "utf8");
