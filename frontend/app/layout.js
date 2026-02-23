import './globals.css';
import { AuthProvider } from '../lib/auth';

export const metadata = {
  title: 'RestaurantOS — Automate Your Restaurant',
  description: 'Multi-tenant restaurant automation SaaS powered by Supabase',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="bg-gray-50 text-gray-900 antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
