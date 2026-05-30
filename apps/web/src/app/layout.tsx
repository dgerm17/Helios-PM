import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Helios PM",
  description: "Sun Devil Motorsports project management",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-helios-base text-helios-text">
        <div className="flex min-h-screen">{children}</div>
      </body>
    </html>
  );
}
