import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'FOOT7 Admin Dashboard — لوحة إدارة الدوري',
  description: 'لوحة التحكم الرسمية لإدارة الأندية واللاعبين والمباريات المباشرة والأخبار على Supabase'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap"
        />
      </head>
      <body className="min-h-screen bg-black text-white antialiased">{children}</body>
    </html>
  );
}
