import { Link } from 'react-router-dom';

/**
 * Footer bersih informatif untuk Frontpage Barengan.id.
 */
export default function Footer() {
  const showDevUiLink = import.meta.env.DEV;

  return (
    <footer className="bg-white border-t border-slate-200 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-center sm:text-left">
          <span className="font-semibold text-slate-800">
            Barengan.id — Proyek Akademik Teknologi Web.
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-4">
          {showDevUiLink ? (
            <Link to="/dev/ui" className="hover:text-[#023E8A] transition-colors duration-150">
              Design System (/dev/ui)
            </Link>
          ) : null}
          <span>Mode Demo Akademik UAS (Akun &amp; Transaksi Simulasi)</span>
        </div>
      </div>
    </footer>
  );
}
