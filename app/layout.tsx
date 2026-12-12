import type { Metadata } from "next";
import Link from "next/link";
import { Oswald, Inter } from "next/font/google";
import "./globals.css";

const oswald = Oswald({ subsets: ["latin"], variable: "--font-oswald", weight: ["400","500","600","700"] });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = { title: "Rootwa", description: "Keep foreign SSW workers through year one." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${oswald.variable} ${inter.variable} font-sans`}>
        <div className="min-h-screen flex flex-col">
          <header className="sticky top-0 z-10 bg-white/80 backdrop-blur border-b">
            <div className="mx-auto max-w-6xl px-4 h-12 flex items-center justify-between">
              <Link href="/" className="font-oswald font-bold tracking-widest text-sm">ROOTWA</Link>
              <span className="text-xs text-[#5C5C5C]">Demo data · fictional</span>
            </div>
          </header>
          <main className="flex-1">{children}</main>
          <footer className="border-t bg-white/60 py-3 text-center text-xs text-[#5C5C5C]">
            Demo data · fictional &#8212; Rootwa prototype
          </footer>
        </div>
      </body>
    </html>
  );
}
