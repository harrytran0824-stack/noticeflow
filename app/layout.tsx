import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NoticeFlow — tax notice triage",
  description:
    "AI-native triage for inbound tax notices. The model extracts, the rules decide, the human responds.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen text-ink antialiased">{children}</body>
    </html>
  );
}
