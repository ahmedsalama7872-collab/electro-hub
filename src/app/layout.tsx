import type { Metadata } from "next";
import { Inter, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { ThemeProvider } from "@/components/theme-provider";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { ChatWidget } from "@/components/chat-widget";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { AddedToast } from "@/components/added-toast";

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const display = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-display",
  display: "swap",
});

// Runs before anything is painted: picks the saved theme, otherwise the
// operating system's, and writes it on <html> so there is no flash.
const themeScript = `(function(){try{var t=localStorage.getItem("electro-theme");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme="light";}})();`;

export const metadata: Metadata = {
  title: "Electro Hub | Thoughtfully chosen technology",
  description:
    "Electro Hub is a curated store for computers, audio, cameras and everyday tech — chosen with care.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      dir="ltr"
      suppressHydrationWarning
      className={`${sans.variable} ${display.variable}`}
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <ThemeProvider>
          <Providers>
            <Navbar />
            {children}
            <Footer />
            <ChatWidget />
            <SignInPrompt />
            <AddedToast />
          </Providers>
        </ThemeProvider>
      </body>
    </html>
  );
}
