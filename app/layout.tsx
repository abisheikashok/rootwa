import type { Metadata } from "next";
import Link from "next/link";
import { Oswald, Inter } from "next/font/google";
import "./globals.css";
import AuthHeader from "@/components/AuthHeader";

const oswald = Oswald({ subsets: ["latin"], variable: "--font-oswald", weight: ["400","500","600","700"] });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = { title: "Rootwa", description: "Keep foreign SSW workers through year one." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${oswald.variable} ${inter.variable} font-sans`}>
        <div className="min-h-screen flex flex-col">
          <header className="sticky top-0 z-10 bg-white/80 backdrop-blur border-b">
            <div className="mx-auto max-w-6xl px-4 h-12 flex items-center justify-between gap-2">
              <Link href="/" className="shrink-0 flex items-center gap-2">
                <img src="/logo.png" alt="Rootwa logo" className="h-7 w-auto" style={{ height: '1.75rem' }} />
                <span className="sr-only">Rootwa — home</span>
              </Link>
              <span className="text-xs text-[#5C5C5C] hidden sm:inline">Demo data · fictional</span>
              <AuthHeader />
            </div>
          </header>
          <main className="flex-1">{children}</main>
          <footer className="border-t bg-white/60 py-3 text-center text-xs text-[#5C5C5C]">
            Demo data · fictional — Rootwa prototype
          </footer>
        </div>
      </body>
    </html>
  );
}
