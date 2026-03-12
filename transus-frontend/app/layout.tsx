import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "TransUs – Translate conflict into understanding",
  description:
    "TransUs is a neutral AI reflection companion that helps couples understand emotions, intentions, and misunderstandings during conflict.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}

