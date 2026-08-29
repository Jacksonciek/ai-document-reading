import "./globals.css";

export const metadata = {
  title: "AI Document Reading",
  description: "Your intelligent document management system",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased text-white">
        {children}
      </body>
    </html>
  );
}