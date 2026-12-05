import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { AppShell } from "@/components/AppShell";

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
      <body className="min-h-full bg-[#FFFBF5] text-[#1C1917] relative selection:bg-[#FFEDD5] selection:text-[#C2410C]">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
