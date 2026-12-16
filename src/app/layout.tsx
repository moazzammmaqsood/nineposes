import type { Metadata } from "next";
import { AuthProvider } from "@descope/nextjs-sdk";
import "./globals.css";

export const metadata: Metadata = {
  title: "PortfolAI: AI apparel photoshoots",
  description: "Turn simple garment photos into studio photoshoots on consistent AI models.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <AuthProvider projectId={process.env.NEXT_PUBLIC_DESCOPE_PROJECT_ID ?? ""}>
      <html lang="en">
        <body className="min-h-screen bg-neutral-50 text-neutral-900 antialiased">{children}</body>
      </html>
    </AuthProvider>
  );
}
