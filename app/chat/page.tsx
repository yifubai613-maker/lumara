import { ChatInterface } from "@/components/ChatInterface";

/*
  /chat 页面说明：
  - 承载整个对话流程与分流逻辑。
*/
export default function ChatPage() {
  return (
    <main className="mobile-shell" style={{ padding: 0, maxWidth: 520 }}>
      <ChatInterface />
    </main>
  );
}
