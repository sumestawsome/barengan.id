import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { BrowserRouter } from 'react-router-dom';
import AppRoutes from '@/AppRoutes';
import { AuthProvider } from '@/context/AuthContext';
import { CountdownProvider } from '@/context/CountdownContext';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

/**
 * [SHARED-LOCKED] Root provider integrator aplikasi Barengan.id.
 */
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <CountdownProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 3500,
              className:
                'rounded-lg border border-slate-200 bg-white text-slate-900 shadow-sm text-sm font-medium font-sans',
            }}
          />
        </AuthProvider>
      </CountdownProvider>
    </QueryClientProvider>
  );
}
