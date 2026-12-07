import type { Metadata, Viewport } from "next";
import { Familjen_Grotesk, Inter } from "next/font/google";
import { UsageStats } from "@/components/usage-stats";
import "./globals.css";

// Fonts are downloaded at build time and served by the app itself,
// so users' browsers never contact Google Fonts.
const familjen = Familjen_Grotesk({
  variable: "--font-familjen",
  subsets: ["latin"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Sidequest", template: "%s · Sidequest" },
  description: "Deadlines and projects for freelance creatives.",
  applicationName: "Sidequest",
  appleWebApp: { capable: true, title: "Sidequest", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f6f3" },
    { media: "(prefers-color-scheme: dark)", color: "#141412" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${familjen.variable} ${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        {children}
        <UsageStats />
      </body>
    </html>
  );
}
