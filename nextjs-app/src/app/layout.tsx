import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://ss-searchshop.replit.app"
  ),
  title: {
    default: "SearchShop - Find Your Perfect Vehicle",
    template: "%s | SearchShop",
  },
  description:
    "Multi-vertical vehicle marketplace for RVs, boats, motorcycles, ATVs, autos, and snowmobiles. Find great deals from top dealers nationwide.",
  keywords: [
    "RV for sale",
    "boats for sale",
    "motorcycles for sale",
    "ATV for sale",
    "used cars",
    "snowmobiles",
    "vehicle marketplace",
  ],
  authors: [{ name: "SearchShop" }],
  creator: "SearchShop",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://searchshop.com",
    siteName: "SearchShop",
    title: "SearchShop - Find Your Perfect Vehicle",
    description:
      "Multi-vertical vehicle marketplace for RVs, boats, motorcycles, ATVs, autos, and snowmobiles.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "SearchShop - Vehicle Marketplace",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "SearchShop - Find Your Perfect Vehicle",
    description:
      "Multi-vertical vehicle marketplace for RVs, boats, motorcycles, ATVs, autos, and snowmobiles.",
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Preconnect to external services for faster loading */}
        <link rel="preconnect" href="https://ik.imagekit.io" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://ik.imagekit.io" />
        {/* Note: Font preconnects removed - next/font handles font loading with display: swap */}
      </head>
      <body className={`${inter.variable} font-sans antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
