import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { FeedbackProvider } from "@/components/ui/feedback";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eceef5" },
    { media: "(prefers-color-scheme: dark)", color: "#07080e" },
  ],
};

export const metadata: Metadata = {
  title: "Evenly · Split and settle",
  description: "Split group expenses, run a shared fund, and settle up with GCash, Maya or QR Ph. No sign-ups.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Evenly",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
};

// Applies the saved theme before first paint, so dark mode never flashes white.
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={geist.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-sans antialiased">
        <FeedbackProvider>{children}</FeedbackProvider>
      </body>
    </html>
  );
}
