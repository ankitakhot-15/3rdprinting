import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, FileText, MessageCircle, Upload, X } from 'lucide-react';
import { api, extractErrorMessage } from '../services/api';
import { useStore } from '../context/StoreContext';
import { SafeImage } from '../components/SafeImage';
import { buildWhatsappLink, formatWhatsappDisplay } from '../utils/format';
import { compressImageForUpload } from '../utils/compressImage';

export function CustomProductPage() {
  const { user, banners, settings, showToast } = useStore();
  const [searchParams] = useSearchParams();

  const studioPhone = settings.whatsappNumber || '917219842734';
  const studioPhoneDisplay = formatWhatsappDisplay(studioPhone);

  const [form, setForm] = useState({
    customerName: user?.name || '',
    phone: user?.phone || '',
    email: user?.email || '',
    productType: searchParams.get('product') ? 'Personalized Gift / Nameplate' : 'Home Decor / Lamp',
    productName: searchParams.get('product') || '',
    dimensions: searchParams.get('size') || '',
    preferredColor: searchParams.get('color') || 'Matte White',
    quantity: '1',
    material: 'PLA+',
    description: searchParams.get('product')
      ? `Interested in customizing "${searchParams.get('product')}". Changes requested: `
      : '',
    pincode: '',
  });
  const initialImg = searchParams.get('image') || '';
  const [attachments, setAttachments] = useState<{ url: string; name: string; isImage: boolean }[]>(
    initialImg ? [{ url: initialImg, name: 'Product Reference', isImage: true }] : []
  );
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<{
    inquiryId: string;
    whatsappUrl: string;
    summary: {
      productName: string;
      productType: string;
      quantity: number;
      material: string;
      preferredColor: string;
      dimensions: string;
      pincode: string;
      attachments: { url: string; name: string; isImage: boolean }[];
    };
  } | null>(null);

  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      customerName: prev.customerName || user.name || '',
      phone: prev.phone || user.phone || '',
      email: prev.email || user.email || '',
    }));
  }, [user]);

  const handleFilesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (selected.length === 0) return;

    const remaining = Math.max(0, 5 - attachments.length);
    if (remaining === 0) {
      showToast('You can attach up to 5 files per inquiry.', 'error');
      return;
    }
    const batch = selected.slice(0, remaining);
    const valid = batch.filter((file) => {
      if (file.size > 20 * 1024 * 1024) {
        showToast(`${file.name} exceeds 20 MB limit.`, 'error');
        return false;
      }
      return true;
    });
    if (valid.length === 0) return;

    setUploading(true);
    try {
      const results = await Promise.all(
        valid.map(async (file) => {
          try {
            const optimized = await compressImageForUpload(file);
            const fd = new FormData();
            fd.append('image', optimized);
            const res = await api.post('/uploads/inquiry-image', fd, { timeout: 60000 });
            if (!res.data?.url) return null;
            return {
              url: String(res.data.url),
              name: String(res.data.name || file.name),
              isImage: Boolean(res.data.isImage),
            };
          } catch (err) {
            showToast(`${file.name}: ${extractErrorMessage(err, 'Upload failed.')}`, 'error');
            return null;
          }
        })
      );
      const uploaded = results.filter((item): item is { url: string; name: string; isImage: boolean } => Boolean(item));
      if (uploaded.length > 0) {
        setAttachments((prev) => [...prev, ...uploaded].slice(0, 5));
        showToast(`${uploaded.length} file${uploaded.length > 1 ? 's' : ''} attached.`);
      }
    } finally {
      setUploading(false);
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const primaryImg = attachments.find((a) => a.isImage)?.url || '';
      const res = await api.post('/inquiries', {
        ...form,
        quantity: Number(form.quantity) || 1,
        referenceImage: primaryImg,
        attachments,
      });
      setSubmitted({
        inquiryId: res.data.inquiry.id,
        whatsappUrl: res.data.whatsappUrl,
        summary: {
          productName: res.data.inquiry.productName,
          productType: res.data.inquiry.productType,
          quantity: res.data.inquiry.quantity,
          material: res.data.inquiry.material,
          preferredColor: res.data.inquiry.preferredColor,
          dimensions: res.data.inquiry.dimensions,
          pincode: res.data.inquiry.pincode,
          attachments: res.data.inquiry.attachments || attachments,
        },
      });
      showToast(`Inquiry ${res.data.inquiry.id} saved & ready to send on WhatsApp.`);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const update = (field: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        {/* Left column context */}
        <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
          <p className="text-sm font-medium text-[#4f46e5]">Custom Studio</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111318] leading-tight">
            Create Your Own 3D Product
          </h1>
          <p className="text-base text-[#525866] leading-relaxed">
            Turn sketches, ideas, prototypes, personalized gifts, or replacement components into finished 3D-printed objects. After submission, your inquiry ID is saved and ready to send straight to our WhatsApp desk.
          </p>
          <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#f6f7f9]">
            <SafeImage
              src={banners.customSectionImage}
              alt="Custom 3D printed gears and architectural models"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="pt-4 border-t border-[#e4e7ec] text-sm text-[#525866] space-y-3">
            <div>
              <p className="font-semibold text-[#111318]">Available Materials</p>
              <p className="mt-1">PLA+ (Matte / Silk / Translucent) · PETG (Heat & water resistant) · TPU (Flexible) · Tough Engineering Resin</p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <span className="font-mono text-xs text-[#111318]">Studio WhatsApp: {studioPhoneDisplay}</span>
              <a
                href={buildWhatsappLink(
                  studioPhone,
                  `Hello 3D FARM! I have a question about a custom 3D-printed product.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Chat Directly
              </a>
            </div>
          </div>
        </div>

        {/* Right column form / confirmation */}
        <div className="lg:col-span-7">
          {submitted ? (
            <div className="p-8 sm:p-10 rounded-2xl border border-[#e4e7ec] bg-white space-y-6">
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <p className="font-mono text-xs text-[#525866]">Inquiry Saved · {submitted.inquiryId}</p>
                <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#111318]">
                  Your custom request is in our studio queue
                </h2>
                <p className="mt-2 text-sm text-[#525866] leading-relaxed">
                  Your customization request is saved in our studio Admin Panel queue. Click below to send all details straight to our WhatsApp ({studioPhoneDisplay}) for a fast quotation.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#f6f7f9] border border-[#e4e7ec] space-y-3">
                <div className="text-xs text-[#525866] space-y-1 min-w-0">
                  <p className="text-sm font-semibold text-[#111318] truncate">{submitted.summary.productName}</p>
                  <p>{submitted.summary.productType} · Qty {submitted.summary.quantity}</p>
                  <p>
                    {submitted.summary.material} · {submitted.summary.preferredColor || 'Open color'} · {submitted.summary.dimensions || 'Dims TBD'}
                  </p>
                  <p className="font-mono">Delivery PIN: {submitted.summary.pincode}</p>
                </div>
                {submitted.summary.attachments.length > 0 && (
                  <div className="pt-2 border-t border-[#e4e7ec] flex flex-wrap gap-2">
                    {submitted.summary.attachments.map((att, idx) =>
                      att.isImage ? (
                        <a
                          key={idx}
                          href={att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-14 h-14 rounded-lg overflow-hidden border border-[#e4e7ec] bg-white shrink-0"
                          title={att.name}
                        >
                          <SafeImage src={att.url} alt={att.name} className="w-full h-full object-cover" />
                        </a>
                      ) : (
                        <a
                          key={idx}
                          href={att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#e4e7ec] text-xs font-medium text-[#111318] hover:border-[#4f46e5]"
                        >
                          <FileText className="w-3.5 h-3.5 text-[#4f46e5]" />
                          <span className="truncate max-w-[160px]">{att.name}</span>
                        </a>
                      )
                    )}
                  </div>
                )}
              </div>
              <p className="text-xs text-[#6b7280]">
                All uploaded file links (images, PDF, or 3D files) are included inside your WhatsApp message automatically.
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href={submitted.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Send on WhatsApp ({studioPhoneDisplay})
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(null);
                    setAttachments([]);
                    setForm((prev) => ({ ...prev, productName: '', dimensions: '', description: '' }));
                  }}
                  className="px-5 py-3.5 border border-[#e4e7ec] hover:border-[#111318] rounded-lg text-sm font-semibold text-[#111318]"
                >
                  Submit Another Request
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-6 sm:p-8 rounded-2xl border border-[#e4e7ec] bg-white space-y-5">
              <h2 className="font-display text-xl font-bold text-[#111318]">Project Details</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#111318] block mb-1.5">Customer Name *</label>
                  <input
                    required
                    type="text"
                    value={form.customerName}
                    onChange={(e) => update('customerName', e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#111318] block mb-1.5">Mobile Number *</label>
                  <input
                    required
                    type="tel"
                    value={form.phone}
                    onChange={(e) => update('phone', e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#111318] block mb-1.5">Email Address *</label>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => update('email', e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#111318] block mb-1.5">Delivery PIN Code *</label>
                  <input
                    required
                    type="text"
                    value={form.pincode}
                    onChange={(e) => update('pincode', e.target.value)}
                    placeholder="411001"
                    className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm font-mono focus:bg-white focus:border-[#4f46e5] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#111318] block mb-1.5">Product Type</label>
                  <select
                    value={form.productType}
                    onChange={(e) => update('productType', e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
                  >
                    <option>Home Decor / Lamp</option>
                    <option>Personalized Gift / Nameplate</option>
                    <option>Mechanical Part / Prototype</option>
                    <option>Architectural Scale Model</option>
                    <option>Keychain / Bulk Corporate Order</option>
                    <option>Other Custom Idea</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#111318] block mb-1.5">Custom Product Name *</label>
                  <input
                    required
                    type="text"
                    value={form.productName}
                    onChange={(e) => update('productName', e.target.value)}
                    placeholder="e.g., Custom Lithophane Lamp"
                    className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#111318] block mb-1.5">Dimensions</label>
                  <input
                    type="text"
                    value={form.dimensions}
                    onChange={(e) => update('dimensions', e.target.value)}
                    placeholder="15 × 10 × 20 cm"
                    className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#111318] block mb-1.5">Preferred Colour</label>
                  <input
                    type="text"
                    value={form.preferredColor}
                    onChange={(e) => update('preferredColor', e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#111318] block mb-1.5">Quantity *</label>
                  <input
                    required
                    type="number"
                    min={1}
                    max={10000}
                    value={form.quantity}
                    onChange={(e) => update('quantity', e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm font-mono focus:bg-white focus:border-[#4f46e5] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#111318] block mb-1.5">Material Preference</label>
                <select
                  value={form.material}
                  onChange={(e) => update('material', e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
                >
                  <option value="PLA+">PLA+ (Standard Decor & Gifts)</option>
                  <option value="PETG">PETG (Durable & Water-Resistant)</option>
                  <option value="TPU">TPU (Flexible Rubber-Like)</option>
                  <option value="Resin">Engineering Resin (Ultra-Fine Detail)</option>
                  <option value="Carbon-Fiber PETG">Carbon-Fiber PETG (High Strength)</option>
                  <option value="Recommend for me">Not sure — recommend best option</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#111318] block mb-1.5">Customization Description *</label>
                <textarea
                  required
                  rows={4}
                  value={form.description}
                  onChange={(e) => update('description', e.target.value)}
                  placeholder="Describe text engravings, mounting holes, finish, or target deadline..."
                  className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
                />
              </div>

              <div className="space-y-3">
                <label className="text-xs font-semibold text-[#111318] block">
                  Reference Files — PNG, JPG, JPEG, WebP, GIF, PDF, STL, OBJ, 3MF, STEP, ZIP (up to 5 files, max 20 MB each)
                </label>

                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2.5">
                    {attachments.map((att, idx) => (
                      <div key={`${att.url}-${idx}`} className="relative group">
                        {att.isImage ? (
                          <div className="w-24 h-20 rounded-xl overflow-hidden border border-[#e4e7ec] bg-[#f6f7f9]">
                            <SafeImage src={att.url} alt={att.name} className="w-full h-full object-cover" />
                          </div>
                        ) : (
                          <div className="h-20 px-3 rounded-xl border border-[#e4e7ec] bg-[#f6f7f9] flex items-center gap-2 max-w-[190px]">
                            <FileText className="w-5 h-5 text-[#4f46e5] shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#111318] truncate">{att.name}</p>
                              <p className="text-[10px] font-mono uppercase text-[#525866]">
                                {att.url.split('.').pop() || 'FILE'}
                              </p>
                            </div>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => removeAttachment(idx)}
                          aria-label={`Remove ${att.name}`}
                          className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#111318] hover:bg-red-600 text-white flex items-center justify-center transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {attachments.length < 5 && (
                  <label className="flex flex-col items-center justify-center py-6 px-4 border border-dashed border-[#cbd5e1] rounded-xl bg-[#f6f7f9] hover:border-[#4f46e5] cursor-pointer transition-colors text-center">
                    <Upload className="w-5 h-5 text-[#525866] mb-1.5" />
                    <span className="text-xs font-semibold text-[#111318]">
                      {uploading ? 'Uploading files...' : 'Click to attach images, PDF, or 3D CAD files'}
                    </span>
                    <span className="mt-1 text-[11px] text-[#6b7280]">
                      PNG · JPG · JPEG · WebP · GIF · BMP · PDF · STL · OBJ · 3MF · STEP · ZIP
                    </span>
                    <input
                      type="file"
                      multiple
                      accept=".png,.jpg,.jpeg,.webp,.gif,.bmp,.pdf,.stl,.obj,.3mf,.step,.stp,.zip,image/png,image/jpeg,image/webp,image/gif,image/bmp,application/pdf,application/zip"
                      onChange={handleFilesUpload}
                      disabled={uploading}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || uploading}
                className="w-full py-3.5 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50"
              >
                {submitting ? 'Saving & Preparing WhatsApp...' : `Save & Send to WhatsApp (${studioPhoneDisplay})`}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
