import type { Metadata, Viewport } from "next";
import { Barlow_Semi_Condensed, Open_Sans } from "next/font/google";
import { RegistrarServiceWorker } from "@/components/registrar-service-worker";
import "./globals.css";

const openSans = Open_Sans({
  variable: "--font-open-sans",
  subsets: ["latin"],
});

const barlow = Barlow_Semi_Condensed({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "Método T.A.P.I.",
    template: "%s · Método T.A.P.I.",
  },
  description:
    "Treinamento de Alta Performance Integral, da Academia Movimento e Saúde Integrada.",
  applicationName: "Método T.A.P.I.",
  appleWebApp: {
    capable: true,
    title: "T.A.P.I.",
    statusBarStyle: "black",
  },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${openSans.variable} ${barlow.variable} h-full antialiased`}
    >
      <body className="tema-escuro flex min-h-full flex-col">
        {children}
        <RegistrarServiceWorker />
      </body>
    </html>
  );
}
