import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MARINET — Kendali Dokumen Kru Kapal",
  description: "Sistem monitoring masa berlaku surat pelaut",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className="h-full">
      <body className="h-full bg-[#0d0d0f] text-[#e2e2e6] antialiased">
        {children}
      </body>
    </html>
  );
}
