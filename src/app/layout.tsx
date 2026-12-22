import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AuthProvider } from "@descope/nextjs-sdk";
import { SiteHeader } from "@/components/site-header";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const description = "Turn simple garment photos into studio photoshoots on real models you hire by the day.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "NinePoses: AI apparel photoshoots",
  description,
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: SITE_URL, siteName: "NinePoses", title: "NinePoses", description, images: ["/showcase/result-front.webp"] },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <AuthProvider projectId={process.env.NEXT_PUBLIC_DESCOPE_PROJECT_ID ?? ""}>
      <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
        <body className="min-h-screen antialiased">
          <SiteHeader />
          {children}
        </body>
      </html>
    </AuthProvider>
  );
}
