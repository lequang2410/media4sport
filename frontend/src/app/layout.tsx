import type { Metadata, Viewport } from "next";
import { ToastProvider } from "@/components/ui/ToastProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Media4Sport.com — Ảnh Thể thao AI (Nhận diện Khuôn mặt & Số Bib)",
  description:
    "Tìm kiếm và tải ảnh thi đấu thể thao chất lượng cao bằng số Bib hoặc khuôn mặt Selfie AI (Pickleball, Hyrox, Chạy bộ, Trail).",
  icons: {
    icon: "/logo-media4sport.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1E3A5F",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen font-sans antialiased selection:bg-brand-amber/20 selection:text-brand-navy">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
