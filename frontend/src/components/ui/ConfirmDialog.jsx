import { AlertTriangle } from 'lucide-react';
import Button from './Button';
import Modal from './Modal';

/**
 * Dialog konfirmasi aksi sensitif (hapus produk, batalkan grup, tolak bukti).
 */
export default function ConfirmDialog({
  isOpen = false,
  onClose,
  onConfirm,
  title = 'Konfirmasi Tindakan',
  description = 'Apakah Anda yakin ingin melanjutkan tindakan ini?',
  variant = 'danger',
  confirmLabel = 'Ya, Lanjutkan',
  cancelLabel = 'Batal',
  isLoading = false,
}) {
  const iconTone =
    variant === 'danger'
      ? 'bg-red-50 text-red-600'
      : variant === 'warning'
      ? 'bg-amber-50 text-amber-600'
      : 'bg-[#EBF3FE] text-[#023E8A]';

  const confirmVariant = variant === 'danger' ? 'danger' : 'primary';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            {cancelLabel}
          </Button>
          <Button variant={confirmVariant} onClick={onConfirm} isLoading={isLoading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3.5">
        <span className={`inline-flex items-center justify-center w-10 h-10 rounded-lg shrink-0 ${iconTone}`}>
          <AlertTriangle className="w-5 h-5" />
        </span>
        <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
      </div>
    </Modal>
  );
}
