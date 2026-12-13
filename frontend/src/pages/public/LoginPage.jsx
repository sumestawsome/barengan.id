import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Button, FormField, Input, PasswordInput } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useGuestCheckoutStore } from '@/store/useGuestCheckoutStore';

function resolveLoginErrorMessage(err) {
  const status = err?.response?.status;
  const data = err?.response?.data;

  if (status === 422 && data?.errors && typeof data.errors === 'object') {
    const firstFieldErrors = Object.values(data.errors).flat().filter(Boolean);
    if (firstFieldErrors.length > 0) {
      return String(firstFieldErrors[0]);
    }
  }

  if (status === 409) {
    return (
      data?.message ||
      'Terjadi konflik sesi atau status akun. Silakan muat ulang halaman lalu coba masuk kembali.'
    );
  }

  if (status === 403) {
    return (
      data?.message ||
      'Akses masuk ditolak. Periksa status akun atau izin akses kamu.'
    );
  }

  return (
    data?.message ||
    err?.message ||
    'Gagal masuk. Periksa kembali email dan kata sandi kamu.'
  );
}

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const returnUrl = useGuestCheckoutStore((s) => s.returnUrl);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleRedirectAfterLogin = (userData) => {
    const role = userData?.role || userData?.user?.role;
    if (role === 'admin') {
      navigate('/admin', { replace: true });
      return;
    }
    if (returnUrl) {
      navigate(returnUrl, { replace: true });
      return;
    }
    navigate('/', { replace: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const response = await login({ email, password });
      handleRedirectAfterLogin(response);
    } catch (err) {
      const msg = resolveLoginErrorMessage(err);
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-900">Masuk ke Barengan.id</h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola patungan langganan digital, saldo dompet, dan akses akunmu.
        </p>
      </div>

      {errorMessage ? (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {errorMessage}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField label="Email" htmlFor="login-email">
          <Input
            id="login-email"
            type="email"
            placeholder="nama@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </FormField>

        <FormField label="Kata Sandi" htmlFor="login-password">
          <PasswordInput
            id="login-password"
            placeholder="Masukkan kata sandi"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </FormField>

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Memproses...' : 'Masuk'}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        Belum punya akun?{' '}
        <Link to="/register" className="font-medium text-[#023E8A] hover:underline">
          Daftar sekarang
        </Link>
      </p>
    </div>
  );
}