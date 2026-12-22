import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Media4Sport.com — Ảnh & Video Thể thao AI",
  description:
    "Tìm kiếm và tải ảnh thi đấu thể thao chất lượng cao bằng số Bib hoặc khuôn mặt (Pickleball, Hyrox, Chạy bộ, Trail).",
  icons: {
    icon: "/logo-media4sport.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
