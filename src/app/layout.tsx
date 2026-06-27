import type { Metadata } from "next";
import { Space_Grotesk, Archivo } from "next/font/google";
import "./globals.css";
import { ConstellationCanvas } from "@/components/constellation";

const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const body = Archivo({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  title: "Resume Optimizer AI - Transparent job match scoring",
  description:
    "Upload a resume and a job description to get a transparent match score, honest optimization suggestions, and a tailored cover letter. Bring your own Claude API key. Open source and free.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body style={{ minHeight: "100vh", margin: 0, padding: 0 }}>
        <canvas id="constellation" aria-hidden="true" />
        <ConstellationCanvas />
        {children}
      </body>
    </html>
  );
}
