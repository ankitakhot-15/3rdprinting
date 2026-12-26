import { useState } from 'react';
import { Upload, X } from 'lucide-react';
import { adminApi, extractErrorMessage } from '../services/api';
import { useStore } from '../context/StoreContext';
import { compressImageForUpload } from '../utils/compressImage';
import { SafeImage } from './SafeImage';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  endpoint?: string;
  previewClassName?: string;
  placeholder?: string;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  endpoint = '/uploads/product-image',
  previewClassName = 'w-20 h-16',
  placeholder = 'Paste image URL or upload file',
}: ImageUploadFieldProps) {
  const { showToast } = useStore();
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      showToast('Image must be smaller than 12 MB.', 'error');
      return;
    }
    setUploading(true);
    setProgress(5);
    try {
      const optimized = await compressImageForUpload(file);
      const fd = new FormData();
      fd.append('image', optimized);
      // Do NOT set Content-Type manually so Axios attaches the multipart boundary
      const res = await adminApi.post(endpoint, fd, {
        timeout: 60000,
        onUploadProgress: (evt) => {
          if (evt.total) {
            setProgress(Math.min(98, Math.round((evt.loaded / evt.total) * 100)));
          }
        },
      });
      if (res.data?.url) {
        setProgress(100);
        onChange(res.data.url);
        showToast('Image uploaded successfully.');
      }
    } catch (err) {
      showToast(extractErrorMessage(err, 'Image upload failed.'), 'error');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  return (
    <div className="space-y-2">
      <label className="text-xs font-semibold text-[#111318] block">{label}</label>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className={`relative shrink-0 rounded-lg overflow-hidden border border-[#e4e7ec] bg-[#f6f7f9] ${previewClassName}`}>
          <SafeImage src={value} alt={label} className="w-full h-full object-cover" />
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label={`Clear ${label}`}
              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#111318]/90 text-white flex items-center justify-center hover:bg-red-600 transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="flex-1 flex flex-col gap-1.5 min-w-0">
          <div className="flex flex-col sm:flex-row gap-2 min-w-0">
            <input
              type="text"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
              className="flex-1 min-w-0 px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm font-mono focus:bg-white focus:border-[#4f46e5] outline-none"
            />
            <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white border border-[#e4e7ec] hover:border-[#4f46e5] hover:text-[#4f46e5] rounded-lg text-xs font-semibold text-[#111318] cursor-pointer transition-colors whitespace-nowrap shrink-0">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? `Uploading ${progress}%` : 'Upload File'}
              <input
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={handleFile}
                disabled={uploading}
                className="sr-only"
              />
            </label>
          </div>
          {uploading && (
            <div className="w-full h-1.5 bg-[#eef0f4] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#4f46e5] transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
