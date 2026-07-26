import type { Metadata, Viewport } from "next";
import { Lora, Karla } from "next/font/google";
import "./globals.css";
import { SessionProvider } from "@/lib/store";
import { Shell } from "@/components/Shell";

const lora = Lora({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--display",
});
const karla = Karla({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--body",
});

export const metadata: Metadata = {
  title: "Recourse: they said no. Say it back, better.",
  description:
    "Upload your denial letter, see whether the money is winnable, and take the call with an AI coach in your corner, in your own language and your own voice.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fff8f3",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${lora.variable} ${karla.variable}`}>
        <SessionProvider>
          <Shell>{children}</Shell>
        </SessionProvider>
      </body>
    </html>
  );
}
