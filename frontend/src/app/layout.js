import './globals.css';
import { Toaster } from 'react-hot-toast';
import { CartProvider } from '@/context/CartContext';
import { AuthProvider } from '@/context/AuthContext';

export const metadata = {
  title: 'Well Connected Store — Good Food For Every Kitchen',
  description: 'Fresh foodstuffs and frozen foods delivered to your door across Ghana. Fast delivery, secure payments, and guest checkout.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <CartProvider>
            {children}
            <Toaster
              position="top-right"
              containerStyle={{ top: 88, right: 20 }}
              toastOptions={{
                style: {
                  background: '#4A210D',
                  color: '#FFF8EE',
                  border: '1px solid #6E3619',
                  borderRadius: '12px',
                  fontFamily: "var(--font-body)",
                  fontSize: '0.9rem',
                },
                success: {
                  iconTheme: { primary: '#F59E1B', secondary: '#4A210D' },
                },
                error: {
                  iconTheme: { primary: '#F87171', secondary: '#4A210D' },
                },
              }}
            />
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
