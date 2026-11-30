import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "UnityTrack | Railway Operations Decision Platform",
  description: "AI-powered decision-support platform for Indian Railways maintenance planning",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased font-sans">
      <body className="min-h-full flex flex-col bg-[#030712] text-slate-100 relative selection:bg-cyan-500/30 selection:text-cyan-100">
        {/* Ambient Glassmorphism Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
        >
          <div className="absolute inset-0 bg-rail-grid opacity-80" />
          <div className="absolute -top-40 -left-32 h-[32rem] w-[32rem] rounded-full bg-blue-600/20 blur-[130px]" />
          <div className="absolute top-1/4 -right-32 h-[28rem] w-[28rem] rounded-full bg-cyan-500/15 blur-[130px]" />
          <div className="absolute -bottom-40 left-1/3 h-[30rem] w-[30rem] rounded-full bg-indigo-600/15 blur-[140px]" />
          <div className="absolute bottom-10 right-1/4 h-[20rem] w-[20rem] rounded-full bg-emerald-500/10 blur-[120px]" />
        </div>

        <Providers>
          <Navbar />
          <div className="flex-1 relative z-0">{children}</div>
        </Providers>
      </body>
    </html>
  );
}
