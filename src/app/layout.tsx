import type { Metadata } from "next";
import CustomFont from "next/font/local";
import "./globals.css";
import { GoogleAnalytics } from "@next/third-parties/google";
import Providers from "./providers";
import Footer from "@/components/Footer";
import DisplayHeader from "@/components/catalog/DisplayHeader";
import { HeaderSlotsProvider } from "@/components/catalog/HeaderSlots";
import "./display.css";
import "@/components/footer.css";
import "@/components/back-to-top.css";

const geistSans = CustomFont({
  src: "../../public/fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = CustomFont({
  src: "../../public/fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "YaleClubs",
  description: "With Yale Clubs, finding clubs has never been easier",
  icons: {
    icon: "assets/logo.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased site-shell`}>
        <Providers>
          <HeaderSlotsProvider>
            {/* The header and footer frame every page, so no page has to remember to include them. */}
            <div className="club-display site-header">
              <DisplayHeader />
            </div>
            <div className="site-content">{children}</div>
            <Footer />
          </HeaderSlotsProvider>
        </Providers>
      </body>
      <GoogleAnalytics gaId="G-XCG2T9LY5T" />
    </html>
  );
}
