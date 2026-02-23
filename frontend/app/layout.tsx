import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Deao Studios Social Audit',
  description: 'Social media audit and content planning',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
