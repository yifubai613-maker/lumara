import Link from "next/link";

/*
  首页（移动端 Landing）说明：
  1. 这是用户首次进入看到的“产品入口页”，不再强制重定向。
  2. 保持手机壳比例和更完整视觉，提升第一眼质感。
  3. 你想改文案时，改下面 h1 / p / 按钮文本即可。
*/
export default function HomePage() {
  return (
    <main className="mobile-shell">
      <section className="lumara-screen">
        <div className="lumara-content">
          <p className="small muted" style={{ margin: 0, textAlign: "center" }}>Lumara · 彼岸的光</p>
          <h1 className="lumara-title" style={{ marginTop: 24, textAlign: "center" }}>
            夜深时，
            <br />
            先把你接住。
          </h1>
          <p className="lumara-subtitle" style={{ textAlign: "center" }}>
            不需要解释。先选一个最接近的状态，
            <br />
            或者直接说出最难受的一句话。
          </p>

          <div className="lumara-orbit" style={{ display: "grid", placeItems: "center" }}>
            <div className="lumara-card" style={{ width: 214, padding: 18 }}>
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 14,
                  display: "grid",
                  placeItems: "center",
                  background: "rgba(181, 123, 238, 0.12)",
                  fontFamily: "'Noto Serif SC', serif",
                  fontSize: 24,
                }}
              >
                光
              </div>
              <p style={{ margin: "18px 0 0", color: "var(--text-soft)", lineHeight: 1.7 }}>
                从一个状态开始，
                <br />
                慢慢把这一刻稳住。
              </p>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 42 }}>
            <Link
              href="/wheel"
              className="lumara-button lumara-button-primary"
              style={{
                height: 46,
                display: "grid",
                placeItems: "center",
                fontWeight: 600,
              }}
            >
              开始体验
            </Link>
            <Link
              href="/chat"
              className="lumara-button"
              style={{
                height: 44,
                display: "grid",
                placeItems: "center",
              }}
            >
              直接进入对话
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
