import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GPS Call Prep",
  description: "Geek Powered Studios — Call Prep Dashboard",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
