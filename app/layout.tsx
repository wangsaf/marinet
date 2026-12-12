import type { Metadata } from "next";
import { DM_Mono, Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

const dmMono = DM_Mono({ subsets: ["latin"], weight: ["400","500"], variable: "--f-mono", display: "swap" });
const inter  = Inter({ subsets: ["latin"], variable: "--f-sans", display: "swap" });
const space  = Space_Grotesk({ subsets: ["latin"], variable: "--f-display", display: "swap" });

export const metadata: Metadata = {
  title: "MARINET — Kendali Dokumen Kru Kapal",
  description: "Sistem monitoring masa berlaku surat pelaut",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`h-full ${dmMono.variable} ${inter.variable} ${space.variable}`}>
      <body className="h-full antialiased">
        {children}
      </body>
    </html>
  );
}
