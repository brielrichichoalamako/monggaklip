import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "./globals.css";
import { AppTransition } from "@/components/ui/app-transition";
import { getLandingContent } from "@/services/siteContent";

// Judul dan deskripsi situs diatur admin (Admin > Konten landing).
export async function generateMetadata(): Promise<Metadata> {
  const { brand, seo } = await getLandingContent();
  return {
    title: { default: seo.title, template: `%s | ${brand.name}` },
    description: seo.description,
    robots: { index: true, follow: true },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#2563eb",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="font-sans">
        <AppTransition>
          {children}
          <Toaster richColors position="top-center" />
        </AppTransition>
      </body>
    </html>
  );
}
