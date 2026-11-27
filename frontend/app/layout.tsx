import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "AI Financial Research | Stock & Mutual Fund Reports",
  description: "AI-assisted stock market and mutual fund research reports in PDF format.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
