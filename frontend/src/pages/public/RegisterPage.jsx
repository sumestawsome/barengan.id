import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Button, FormField, Input, PasswordInput } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useGuestCheckoutStore } from '@/store/useGuestCheckoutStore';
import apiClient, { TOKEN_STORAGE_KEY } from '@/lib/apiClient';

function resolveRegisterErrorMessage(err) {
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
      'Akun atau data pendaftaran sudah terdaftar. Silakan gunakan email lain atau masuk ke akun Anda.'
    );
  }

  if (status === 403) {
    return (
      data?.message ||
      'Pendaftaran saat ini dibatasi atau ditolak oleh server.'
    );
  }

  return (
    data?.message ||
    err?.message ||
    'Pendaftaran gagal. Silakan periksa kembali data kamu.'
  );
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const { refreshMe } = useAuth();
  const returnUrl = useGuestCheckoutStore((s) => s.returnUrl);

  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleRedirectAfterAuth = (userData) => {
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

    if (password !== passwordConfirmation) {
      setErrorMessage('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await apiClient.post('/auth/register', {
        name,
        email,
        password,
        phone: whatsapp,
      });

      const payload = response.data?.data || {};
      const token = payload.token || response.data?.token;
      if (token) {
        localStorage.setItem(TOKEN_STORAGE_KEY, token);
      }

      const refreshedUser = await refreshMe();
      handleRedirectAfterAuth(refreshedUser ?? payload.user ?? null);
    } catch (err) {
      const msg = resolveRegisterErrorMessage(err);
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-900">Buat Akun Barengan.id</h1>
        <p className="mt-1 text-sm text-slate-600">
          Daftar untuk mulai bergabung atau membuat grup patungan langganan.
        </p>
      </div>

      {errorMessage ? (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {errorMessage}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField label="Nama Lengkap" htmlFor="register-name">
          <Input
            id="register-name"
            type="text"
            placeholder="Nama lengkap kamu"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </FormField>

        <FormField label="Nomor WhatsApp" htmlFor="register-whatsapp">
          <Input
            id="register-whatsapp"
            type="tel"
            placeholder="08xxxxxxxxxx"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
          />
        </FormField>

        <FormField label="Email" htmlFor="register-email">
          <Input
            id="register-email"
            type="email"
            placeholder="nama@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </FormField>

        <FormField label="Kata Sandi" htmlFor="register-password">
          <PasswordInput
            id="register-password"
            placeholder="Minimal 8 karakter"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </FormField>

        <FormField label="Konfirmasi Kata Sandi" htmlFor="register-password-confirmation">
          <PasswordInput
            id="register-password-confirmation"
            placeholder="Ulangi kata sandi"
            value={passwordConfirmation}
            onChange={(e) => setPasswordConfirmation(e.target.value)}
            required
          />
        </FormField>

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Mendaftarkan...' : 'Daftar Akun'}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        Sudah punya akun?{' '}
        <Link to="/login" className="font-medium text-[#023E8A] hover:underline">
          Masuk di sini
        </Link>
      </p>
    </div>
  );
}