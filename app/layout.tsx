import type { Metadata } from "next";
import "./globals.css";

/*
  根布局说明：
  1. metadata 是页面标题和描述，后续 SEO 可继续扩展。
  2. body 上不再写复杂类名，统一由 globals.css 管控。
*/
export const metadata: Metadata = {
  title: "Lumara | 彼岸的光",
  description: "Lumara 情绪陪伴 H5 MVP",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
