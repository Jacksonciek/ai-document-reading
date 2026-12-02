import "./globals.css";
import DemoBadge from "@/components/demo/DemoBadge";
import DocumentViewerHost from "@/components/demo/DocumentViewer";
import OnboardingTour from "@/components/demo/OnboardingTour";

export const metadata = {
  title: "AI Document Reading | Jacksonciek",
  description:
    "Static demo of an AI document reading app for accounting: guided scenarios with pre-computed results. The original version uses the OpenAI API.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased text-white">
        {children}
        <footer className="relative z-10 px-4 pt-6 pb-16 sm:pb-6 text-center text-xs text-white/50 font-sans">
          © 2026 Jackson Lawrence. All rights reserved. Licensed for viewing only. No use without written permission.
        </footer>
        <DocumentViewerHost />
        <DemoBadge />
        <OnboardingTour />
      </body>
    </html>
  );
}
