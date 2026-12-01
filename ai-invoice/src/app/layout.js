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
        <DocumentViewerHost />
        <DemoBadge />
        <OnboardingTour />
      </body>
    </html>
  );
}
