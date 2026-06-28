import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: "Market Multiverse",
  description:
    "An AI-native financial-intelligence platform where multimodal AI worlds collaborate, challenge each other and produce an explainable market-intelligence report.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable} dark`}>
      <body className="font-sans antialiased text-slate-200 min-h-screen overflow-hidden">
        {children}
      </body>
    </html>
  );
}
