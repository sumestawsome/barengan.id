import { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, Trash2, UploadCloud } from 'lucide-react';
import { cn } from '@/lib/cn';

function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Area unggah berkas drag-and-drop & klik dengan preview gambar dan info ukuran.
 */
export default function FileUpload({
  file = null,
  onChange,
  accept = 'image/*,.pdf',
  maxSizeLabel = 'Maksimal 2 MB (JPG, PNG, WEBP, PDF)',
  error = '',
  className = '',
}) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const previewUrl = useMemo(() => {
    if (!file || !file.type?.startsWith('image/')) {
      return '';
    }
    return URL.createObjectURL(file);
  }, [file]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleSelect = (selectedFile) => {
    if (selectedFile && onChange) {
      onChange(selectedFile);
    }
  };

  const handleClear = () => {
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    if (onChange) {
      onChange(null);
    }
  };

  return (
    <div className={cn('space-y-2', className)}>
      {!file ? (
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleSelect(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            'rounded-xl border border-dashed p-6 text-center cursor-pointer transition-colors duration-150',
            isDragging
              ? 'border-[#023E8A] bg-[#EBF3FE]/60'
              : error
              ? 'border-red-400 bg-red-50/40'
              : 'border-slate-300 bg-slate-50/70 hover:border-[#023E8A] hover:bg-[#EBF3FE]/40'
          )}
        >
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#EBF3FE] text-[#023E8A] mb-2.5">
            <UploadCloud className="w-5 h-5" />
          </span>
          <p className="text-sm font-semibold text-slate-800">
            Klik atau seret berkas ke sini
          </p>
          <p className="text-xs text-slate-500 mt-1">{maxSizeLabel}</p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={file.name}
                className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <span className="w-12 h-12 rounded-lg bg-[#EBF3FE] text-[#023E8A] flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </span>
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">{file.name}</p>
              <p className="text-xs text-slate-500 tabular-nums">{formatBytes(file.size)}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClear}
            aria-label="Hapus berkas terpilih"
            className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors duration-150 cursor-pointer shrink-0"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={(e) => handleSelect(e.target.files?.[0] || null)}
        className="hidden"
      />
      {error ? <p className="text-xs text-red-600 font-medium">{error}</p> : null}
    </div>
  );
}
