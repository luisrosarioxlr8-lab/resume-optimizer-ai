import type { Metadata } from "next";
import "./globals.css";
import { ConstellationCanvas } from "@/components/constellation";

export const metadata: Metadata = {
  title: "Resume Optimizer AI - Transparent job match scoring",
  description:
    "Upload a resume and a job description to get a transparent match score, honest optimization suggestions, and a tailored cover letter. Bring your own Claude API key. Open source and free.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Archivo:ital,wght@0,400;0,500;0,600;1,400&display=swap"
        />
      </head>
      <body style={{ minHeight: "100vh", margin: 0, padding: 0 }}>
        <canvas id="constellation" aria-hidden="true" />
        <ConstellationCanvas />
        {children}
      </body>
    </html>
  );
}
