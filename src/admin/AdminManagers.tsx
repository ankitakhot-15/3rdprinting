import { useEffect, useState } from 'react';
import { FileText, MessageCircle, Plus, Trash2, Upload } from 'lucide-react';
import { adminApi, extractErrorMessage } from '../services/api';
import { useStore } from '../context/StoreContext';
import type {
  BannerContent,
  Category,
  Inquiry,
  InquiryStatus,
  Offer,
  Order,
  OrderStatus,
  Product,
  StoreSettings,
  User,
} from '../types';
import { buildWhatsappLink, formatDate, formatINR, formatWhatsappDisplay } from '../utils/format';
import { SafeImage } from '../components/SafeImage';
import { ImageUploadField } from '../components/ImageUploadField';
import { PasswordInput } from '../components/PasswordInput';
import { compressImageForUpload } from '../utils/compressImage';

export function ProductsManager({
  products,
  categories,
  onRefresh,
}: {
  products: Product[];
  categories: Category[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useStore();
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [uploading, setUploading] = useState(false);
  const [imageUrlDraft, setImageUrlDraft] = useState('');

  const openNew = () => {
    setImageUrlDraft('');
    setEditing({
      name: '',
      sku: '',
      categoryId: categories[0]?.id || '',
      description: '',
      regularPrice: 999,
      sellingPrice: 799,
      stock: 10,
      material: 'PLA+',
      dimensions: '',
      weight: '',
      productionTime: '2–3 business days',
      colors: ['Matte White', 'Charcoal'],
      sizes: ['Standard'],
      images: [],
      featured: true,
      bestSeller: false,
      newArrival: true,
      active: true,
    });
  };

  const uploadImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0 || !editing) return;
    setUploading(true);
    try {
      const validFiles = files.filter((file) => {
        if (file.size > 12 * 1024 * 1024) {
          showToast(`${file.name} exceeds 12 MB limit.`, 'error');
          return false;
        }
        return true;
      });
      const results = await Promise.all(
        validFiles.map(async (file) => {
          try {
            const optimized = await compressImageForUpload(file);
            const fd = new FormData();
            fd.append('image', optimized);
            // Do NOT set Content-Type manually so Axios includes multipart boundary
            const res = await adminApi.post('/uploads/product-image', fd, { timeout: 60000 });
            return (res.data?.url as string) || null;
          } catch (err) {
            showToast(`${file.name}: ${extractErrorMessage(err, 'Upload failed.')}`, 'error');
            return null;
          }
        })
      );
      const uploadedUrls = results.filter((u): u is string => Boolean(u));
      if (uploadedUrls.length > 0) {
        setEditing((prev) => ({
          ...prev,
          images: [...(prev?.images || []), ...uploadedUrls],
        }));
        showToast(`${uploadedUrls.length} image${uploadedUrls.length > 1 ? 's' : ''} uploaded.`);
      }
    } finally {
      setUploading(false);
    }
  };

  const addImageUrl = () => {
    const url = imageUrlDraft.trim();
    if (!url || !editing) return;
    setEditing((prev) => ({ ...prev, images: [...(prev?.images || []), url] }));
    setImageUrlDraft('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || uploading) return;
    const cleanImages = (editing.images || []).filter(Boolean);
    const payload = { ...editing, images: cleanImages };
    try {
      if (editing.id) {
        await adminApi.put(`/products/${editing.id}`, payload);
        showToast('Product updated.');
      } else {
        await adminApi.post('/products', payload);
        showToast('Product created.');
      }
      setEditing(null);
      setImageUrlDraft('');
      await onRefresh();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminApi.delete(`/products/${id}`);
      showToast('Product deleted.', 'info');
      await onRefresh();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111318]">Products</h2>
          <p className="text-sm text-[#525866]">Manage pricing, stock, variations, and uploaded studio photography.</p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold rounded-lg"
        >
          <Plus className="w-4 h-4" />
          Add Product
        </button>
      </div>

      {editing && (
        <form onSubmit={handleSave} className="p-5 sm:p-6 bg-white border border-[#e4e7ec] rounded-xl space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-[#111318]">
              {editing.id ? 'Edit Product' : 'New Product'}
            </h3>
            <button type="button" onClick={() => setEditing(null)} className="text-xs font-semibold text-[#525866]">
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <input required placeholder="Product Name" value={editing.name || ''} onChange={(e) => setEditing((p) => ({ ...p, name: e.target.value }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none" />
            <input placeholder="SKU" value={editing.sku || ''} onChange={(e) => setEditing((p) => ({ ...p, sku: e.target.value }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm font-mono focus:bg-white focus:border-[#4f46e5] outline-none" />
            <select value={editing.categoryId || ''} onChange={(e) => setEditing((p) => ({ ...p, categoryId: e.target.value }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none">
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <input required type="number" placeholder="Regular Price (₹)" value={editing.regularPrice ?? ''} onChange={(e) => setEditing((p) => ({ ...p, regularPrice: Number(e.target.value) }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm font-mono focus:bg-white focus:border-[#4f46e5] outline-none" />
            <input required type="number" placeholder="Selling Price (₹)" value={editing.sellingPrice ?? ''} onChange={(e) => setEditing((p) => ({ ...p, sellingPrice: Number(e.target.value) }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm font-mono focus:bg-white focus:border-[#4f46e5] outline-none" />
            <input required type="number" placeholder="Stock Qty" value={editing.stock ?? 0} onChange={(e) => setEditing((p) => ({ ...p, stock: Number(e.target.value) }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm font-mono focus:bg-white focus:border-[#4f46e5] outline-none" />
            <input placeholder="Material" value={editing.material || ''} onChange={(e) => setEditing((p) => ({ ...p, material: e.target.value }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none" />
            <input placeholder="Dimensions" value={editing.dimensions || ''} onChange={(e) => setEditing((p) => ({ ...p, dimensions: e.target.value }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none" />
            <input placeholder="Production Time" value={editing.productionTime || ''} onChange={(e) => setEditing((p) => ({ ...p, productionTime: e.target.value }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none" />
          </div>
          <textarea rows={2} placeholder="Description" value={editing.description || ''} onChange={(e) => setEditing((p) => ({ ...p, description: e.target.value }))} className="w-full px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input placeholder="Colours (comma separated)" value={(editing.colors || []).join(', ')} onChange={(e) => setEditing((p) => ({ ...p, colors: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm" />
            <input placeholder="Sizes (comma separated)" value={(editing.sizes || []).join(', ')} onChange={(e) => setEditing((p) => ({ ...p, sizes: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm" />
          </div>

          {/* Product Images: Upload Files OR Add URL */}
          <div className="space-y-3 p-4 rounded-xl bg-[#f6f7f9] border border-[#e4e7ec]">
            <p className="text-xs font-semibold text-[#111318]">Product Images (Upload File or Paste URL)</p>
            <div className="flex flex-wrap items-center gap-3">
              {(editing.images || []).map((img, i) => (
                <div key={`${img}-${i}`} className="relative group">
                  <SafeImage src={img} alt={`Product preview ${i + 1}`} className="w-20 h-20 rounded-lg object-cover border border-[#e4e7ec] bg-white" />
                  <button
                    type="button"
                    onClick={() => setEditing((p) => ({ ...p, images: (p?.images || []).filter((_, idx) => idx !== i) }))}
                    aria-label="Remove image"
                    className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-[#111318] hover:bg-red-600 text-white text-xs flex items-center justify-center"
                  >
                    ×
                  </button>
                </div>
              ))}
              <label className="w-20 h-20 flex flex-col items-center justify-center gap-1 border-2 border-dashed border-[#cbd5e1] rounded-lg bg-white text-[11px] font-semibold text-[#525866] cursor-pointer hover:border-[#4f46e5] hover:text-[#4f46e5] transition-colors">
                <Upload className="w-4 h-4" />
                <span>{uploading ? '...' : 'Upload'}</span>
                <input type="file" multiple accept="image/jpeg,image/jpg,image/png,image/webp" onChange={uploadImages} disabled={uploading} className="sr-only" />
              </label>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={imageUrlDraft}
                onChange={(e) => setImageUrlDraft(e.target.value)}
                placeholder="Or paste an image URL (https://...)"
                className="flex-1 min-w-0 px-3 py-2 bg-white border border-[#e4e7ec] rounded-lg text-xs font-mono focus:border-[#4f46e5] outline-none"
              />
              <button
                type="button"
                onClick={addImageUrl}
                className="px-4 py-2 bg-white border border-[#e4e7ec] hover:border-[#111318] rounded-lg text-xs font-semibold text-[#111318] whitespace-nowrap"
              >
                Add URL
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-5 text-xs font-medium text-[#111318]">
            {(['featured', 'bestSeller', 'newArrival', 'active'] as const).map((flag) => (
              <label key={flag} className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editing[flag])}
                  onChange={(e) => setEditing((p) => ({ ...p, [flag]: e.target.checked }))}
                  className="accent-[#4f46e5]"
                />
                <span>{flag === 'bestSeller' ? 'Best Seller' : flag === 'newArrival' ? 'New Arrival' : flag === 'featured' ? 'Featured' : 'Active'}</span>
              </label>
            ))}
          </div>

          <button
            type="submit"
            disabled={uploading}
            className="px-5 py-2.5 bg-[#111318] hover:bg-[#4f46e5] text-white text-sm font-semibold rounded-lg disabled:opacity-50"
          >
            {uploading ? 'Wait for image upload...' : 'Save Product'}
          </button>
        </form>
      )}

      <div className="bg-white border border-[#e4e7ec] rounded-xl overflow-x-auto">
        <table className="w-full text-sm text-left min-w-[640px]">
          <thead className="bg-[#f6f7f9] text-xs text-[#525866] border-b border-[#e4e7ec]">
            <tr>
              <th className="px-4 py-3 font-semibold">Product</th>
              <th className="px-4 py-3 font-semibold">SKU</th>
              <th className="px-4 py-3 font-semibold text-right">Price</th>
              <th className="px-4 py-3 font-semibold text-right">Stock</th>
              <th className="px-4 py-3 font-semibold">State</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef0f4]">
            {products.map((prod) => (
              <tr key={prod.id} className="hover:bg-[#f6f7f9]/60">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <SafeImage src={prod.images[0]} alt={prod.name} className="w-11 h-11 rounded-lg object-cover bg-[#f1f3f6] shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#111318] truncate max-w-[220px]">{prod.name}</p>
                      <p className="text-xs text-[#525866]">{prod.categoryName}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-[#525866]">{prod.sku}</td>
                <td className="px-4 py-3 font-mono text-right tabular-nums text-[#111318]">{formatINR(prod.sellingPrice)}</td>
                <td className="px-4 py-3 font-mono text-right tabular-nums">{prod.stock}</td>
                <td className="px-4 py-3 text-xs text-[#525866]">{prod.active ? 'Active' : 'Hidden'}</td>
                <td className="px-4 py-3 text-right space-x-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => {
                      setImageUrlDraft('');
                      setEditing(prod);
                    }}
                    className="text-xs font-semibold text-[#4f46e5] hover:underline"
                  >
                    Edit
                  </button>
                  <button type="button" onClick={() => void handleDelete(prod.id)} className="text-xs font-semibold text-red-600 hover:underline">
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CategoriesManager({ categories, onRefresh }: { categories: Category[]; onRefresh: () => Promise<void> }) {
  const { showToast } = useStore();
  const [form, setForm] = useState({ id: '', name: '', description: '', image: '', active: true });

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (form.id) await adminApi.put(`/categories/${form.id}`, form);
      else await adminApi.post('/categories', form);
      setForm({ id: '', name: '', description: '', image: '', active: true });
      showToast('Category saved.');
      await onRefresh();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const deleteCat = async (id: string) => {
    try {
      await adminApi.delete(`/categories/${id}`);
      showToast('Category removed.', 'info');
      await onRefresh();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-bold text-[#111318]">Categories</h2>
      <form onSubmit={saveCategory} className="p-5 sm:p-6 bg-white border border-[#e4e7ec] rounded-xl space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input required placeholder="Category Name" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none" />
          <input placeholder="Short description" value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none" />
        </div>
        <ImageUploadField
          label="Category Image"
          value={form.image}
          onChange={(url) => setForm((p) => ({ ...p, image: url }))}
        />
        <div className="flex items-center gap-3">
          <button type="submit" className="px-5 py-2.5 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold rounded-lg">
            {form.id ? 'Update Category' : 'Add Category'}
          </button>
          {form.id && (
            <button type="button" onClick={() => setForm({ id: '', name: '', description: '', image: '', active: true })} className="text-xs font-semibold text-[#525866]">
              Cancel
            </button>
          )}
        </div>
      </form>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((cat) => (
          <div key={cat.id} className="p-4 bg-white border border-[#e4e7ec] rounded-xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <SafeImage src={cat.image} alt={cat.name} className="w-12 h-12 rounded-lg object-cover bg-[#f1f3f6] shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#111318] truncate">{cat.name}</p>
                <p className="text-xs text-[#525866] truncate">{cat.description}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button type="button" onClick={() => setForm({ id: cat.id, name: cat.name, description: cat.description, image: cat.image, active: cat.active })} className="text-xs font-semibold text-[#4f46e5]">Edit</button>
              <button type="button" onClick={() => void deleteCat(cat.id)} className="text-red-600"><Trash2 className="w-4 h-4" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function OrdersManager({ orders, onRefresh }: { orders: Order[]; onRefresh: () => Promise<void> }) {
  const { showToast } = useStore();
  const [filterStatus, setFilterStatus] = useState('All');
  const [query, setQuery] = useState('');

  const statuses: OrderStatus[] = [
    'Pending',
    'Confirmed',
    'Processing',
    'Printing',
    'Ready to Ship',
    'Shipped',
    'Delivered',
    'Cancelled',
  ];

  const updateOrder = async (id: string, status: OrderStatus, trackingNumber?: string) => {
    try {
      await adminApi.put(`/orders/${id}/status`, { status, trackingNumber });
      showToast(`Order ${id} updated to ${status}.`);
      await onRefresh();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const refundOrder = async (id: string) => {
    try {
      await adminApi.post(`/orders/${id}/refund`);
      showToast(`Order ${id} marked refunded.`, 'info');
      await onRefresh();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const filtered = orders.filter((o) => {
    if (filterStatus !== 'All' && o.status !== filterStatus) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      o.id.toLowerCase().includes(q) ||
      (o.customerEmail || '').toLowerCase().includes(q) ||
      (o.shippingAddress?.fullName || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-display text-2xl font-bold text-[#111318]">Orders</h2>
        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          <input placeholder="Search order ID or buyer" value={query} onChange={(e) => setQuery(e.target.value)} className="flex-1 sm:flex-none px-3 py-2 bg-white border border-[#e4e7ec] rounded-lg text-sm" />
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="px-3 py-2 bg-white border border-[#e4e7ec] rounded-lg text-sm">
            <option value="All">All Statuses</option>
            {statuses.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 text-center bg-white border border-[#e4e7ec] rounded-xl text-sm text-[#525866]">
          No orders match this view yet.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => (
            <div key={order.id} className="p-5 bg-white border border-[#e4e7ec] rounded-xl space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-mono text-sm font-bold text-[#111318]">{order.id}</p>
                  <p className="text-xs text-[#525866] break-words">
                    {order.shippingAddress?.fullName} · {order.customerEmail} · {formatDate(order.createdAt)}
                  </p>
                  {order.couponCode && order.discount ? (
                    <p className="text-xs text-emerald-700 font-medium mt-0.5">
                      Coupon {order.couponCode} (−{formatINR(order.discount)})
                    </p>
                  ) : null}
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-sm font-bold text-[#111318] tabular-nums">{formatINR(order.total || 0)}</p>
                  <p className="text-xs text-[#525866]">{order.paymentMethod?.toUpperCase()} · {order.paymentStatus}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#eef0f4]">
                <select
                  value={order.status}
                  onChange={(e) => void updateOrder(order.id, e.target.value as OrderStatus, order.trackingNumber)}
                  className="px-3 py-1.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-xs font-semibold text-[#111318]"
                >
                  {statuses.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    placeholder="Tracking ID"
                    defaultValue={order.trackingNumber || ''}
                    onBlur={(e) => {
                      if (e.target.value !== (order.trackingNumber || '')) {
                        void updateOrder(order.id, order.status, e.target.value);
                      }
                    }}
                    className="px-3 py-1.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-xs font-mono w-36"
                  />
                  {order.paymentStatus !== 'Refunded' && (
                    <button type="button" onClick={() => void refundOrder(order.id)} className="text-xs font-semibold text-red-600 hover:underline">
                      Refund/Cancel
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function InquiriesManager({ inquiries, onRefresh }: { inquiries: Inquiry[]; onRefresh: () => Promise<void> }) {
  const { settings, showToast } = useStore();
  const [quotes, setQuotes] = useState<Record<string, string>>({});

  const studioPhone = settings.whatsappNumber || '917219842734';
  const studioPhoneDisplay = formatWhatsappDisplay(studioPhone);

  const statuses: InquiryStatus[] = [
    'New',
    'Contacted',
    'Quotation Sent',
    'Approved',
    'In Production',
    'Completed',
    'Rejected',
  ];

  const updateInquiry = async (inq: Inquiry, status: InquiryStatus, amount?: number) => {
    try {
      const res = await adminApi.put(`/inquiries/${inq.id}`, { status, quotationAmount: amount });
      showToast(`Inquiry ${inq.id} updated.`);
      await onRefresh();
      return res.data.customerWhatsappUrl as string;
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
      return null;
    }
  };

  const convertToOrder = async (inq: Inquiry) => {
    const amount = Number(quotes[inq.id] || inq.quotationAmount || 0);
    try {
      await adminApi.post(`/inquiries/${inq.id}/convert-to-order`, { amount });
      showToast(`Converted ${inq.id} into a confirmed order.`);
      await onRefresh();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const deleteInquiry = async (id: string) => {
    try {
      await adminApi.delete(`/inquiries/${id}`);
      showToast('Inquiry removed.', 'info');
      await onRefresh();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#111318]">Custom 3D Inquiries</h2>
          <p className="text-xs text-[#525866] mt-0.5">
            All custom requests are logged here and sent to Studio WhatsApp{' '}
            <a
              href={buildWhatsappLink(studioPhone, 'Hello 3D FARM!')}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono font-semibold text-emerald-700 hover:underline"
            >
              {studioPhoneDisplay}
            </a>
          </p>
        </div>
      </div>
      {inquiries.length === 0 ? (
        <div className="p-12 text-center bg-white border border-[#e4e7ec] rounded-xl text-sm text-[#525866]">
          No custom inquiries submitted yet. Requests from “Create Your Own 3D Product” appear here and route to {studioPhoneDisplay}.
        </div>
      ) : (
        <div className="space-y-4">
          {inquiries.map((inq) => {
            const quoteVal = quotes[inq.id] ?? (inq.quotationAmount ? String(inq.quotationAmount) : '');
            const customerWaUrl = buildWhatsappLink(
              inq.phone,
              `Hello ${inq.customerName}, your 3D FARM quotation for ${inq.id} (${inq.productName}) is ₹${quoteVal || 'TBD'}. Reply to confirm production.`
            );
            return (
              <div key={inq.id} className="p-5 bg-white border border-[#e4e7ec] rounded-xl grid grid-cols-1 md:grid-cols-12 gap-5">
                <div className="md:col-span-8 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-xs text-[#4f46e5] font-semibold">
                      {inq.id} · {inq.status} · {formatDate(inq.createdAt)}
                    </p>
                    <button
                      type="button"
                      onClick={() => void deleteInquiry(inq.id)}
                      aria-label={`Delete inquiry ${inq.id}`}
                      className="text-[#6b7280] hover:text-red-600 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#111318]">{inq.productName}</h3>
                  <p className="text-xs text-[#525866] break-words">
                    {inq.customerName} · {inq.phone} · {inq.email} · PIN {inq.pincode}
                  </p>
                  <p className="text-xs text-[#525866]">
                    {inq.productType} · Qty {inq.quantity} · {inq.material} · {inq.preferredColor} · {inq.dimensions || 'Dims TBD'}
                  </p>
                  <p className="text-sm text-[#111318] pt-1 whitespace-pre-line">{inq.description}</p>
                  {((inq.attachments && inq.attachments.length > 0) || inq.referenceImage) && (
                    <div className="pt-2 flex flex-wrap gap-2">
                      {(inq.attachments && inq.attachments.length > 0
                        ? inq.attachments
                        : inq.referenceImage
                          ? [{ url: inq.referenceImage, name: 'Reference Image', isImage: true }]
                          : []
                      ).map((att, idx) =>
                        att.isImage ? (
                          <a
                            key={`${att.url}-${idx}`}
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-block"
                            title={`Open ${att.name}`}
                          >
                            <SafeImage
                              src={att.url}
                              alt={att.name}
                              className="w-24 h-20 rounded-lg object-cover border border-[#e4e7ec] hover:opacity-90"
                            />
                          </a>
                        ) : (
                          <a
                            key={`${att.url}-${idx}`}
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#f6f7f9] border border-[#e4e7ec] hover:border-[#4f46e5] text-xs font-medium text-[#111318]"
                            title={`Open / Download ${att.name}`}
                          >
                            <FileText className="w-4 h-4 text-[#4f46e5] shrink-0" />
                            <span className="truncate max-w-[180px]">{att.name}</span>
                          </a>
                        )
                      )}
                    </div>
                  )}
                </div>
                <div className="md:col-span-4 space-y-2.5">
                  <select
                    value={inq.status}
                    onChange={(e) => void updateInquiry(inq, e.target.value as InquiryStatus, Number(quoteVal) || undefined)}
                    className="w-full px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-xs font-semibold"
                  >
                    {statuses.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    placeholder="Quotation Amount (₹)"
                    value={quoteVal}
                    onChange={(e) => setQuotes((p) => ({ ...p, [inq.id]: e.target.value }))}
                    className="w-full px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm font-mono"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={customerWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => void updateInquiry(inq, 'Quotation Sent', Number(quoteVal) || undefined)}
                      className="inline-flex items-center justify-center gap-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Send Quote
                    </a>
                    <button
                      type="button"
                      disabled={Boolean(inq.convertedOrderId)}
                      onClick={() => void convertToOrder(inq)}
                      className="py-2 border border-[#e4e7ec] hover:border-[#111318] text-xs font-semibold rounded-lg disabled:opacity-40"
                    >
                      {inq.convertedOrderId ? `Order ${inq.convertedOrderId}` : 'To Order'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function OffersManager({ offers, onRefresh }: { offers: Offer[]; onRefresh: () => Promise<void> }) {
  const { showToast } = useStore();
  const [form, setForm] = useState({
    title: '',
    description: '',
    couponCode: '',
    discountType: 'percentage' as 'percentage' | 'fixed',
    discountValue: 10,
    minPurchase: 500,
    maxDiscount: 500,
    expiryDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString().slice(0, 10),
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.post('/offers', { ...form, active: true });
      setForm({ ...form, title: '', description: '', couponCode: '' });
      showToast('Offer created.');
      await onRefresh();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleDelete = async (id: string) => {
    await adminApi.delete(`/offers/${id}`);
    showToast('Offer deleted.', 'info');
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-bold text-[#111318]">Offers & Coupons</h2>
      <form onSubmit={handleSave} className="p-5 sm:p-6 bg-white border border-[#e4e7ec] rounded-xl space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input required placeholder="Offer Title" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm" />
          <input required placeholder="COUPONCODE" value={form.couponCode} onChange={(e) => setForm((p) => ({ ...p, couponCode: e.target.value.toUpperCase() }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm font-mono" />
          <input type="date" value={form.expiryDate} onChange={(e) => setForm((p) => ({ ...p, expiryDate: e.target.value }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm" />
          <select value={form.discountType} onChange={(e) => setForm((p) => ({ ...p, discountType: e.target.value as 'percentage' | 'fixed' }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm">
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">Fixed Amount (₹)</option>
          </select>
          <input type="number" placeholder="Discount Value" value={form.discountValue} onChange={(e) => setForm((p) => ({ ...p, discountValue: Number(e.target.value) }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm font-mono" />
          <input type="number" placeholder="Min Purchase (₹)" value={form.minPurchase} onChange={(e) => setForm((p) => ({ ...p, minPurchase: Number(e.target.value) }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm font-mono" />
        </div>
        <input placeholder="Short description" value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} className="w-full px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm" />
        <button type="submit" className="px-5 py-2.5 bg-[#4f46e5] text-white text-sm font-semibold rounded-lg">Create Offer</button>
      </form>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {offers.map((off) => (
          <div key={off.id} className="p-5 bg-white border border-[#e4e7ec] rounded-xl flex justify-between gap-4">
            <div>
              <p className="font-mono text-xs text-[#4f46e5] font-semibold">{off.couponCode} · {off.active ? 'Active' : 'Expired'}</p>
              <p className="font-semibold text-[#111318] mt-1">{off.title}</p>
              <p className="text-xs text-[#525866] mt-0.5">
                {off.discountType === 'percentage' ? `${off.discountValue}% off` : `₹${off.discountValue} off`} · Min ₹{off.minPurchase} · Expires {off.expiryDate}
              </p>
            </div>
            <button type="button" onClick={() => void handleDelete(off.id)} className="text-red-600 self-start">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CustomersManager({ customers }: { customers: User[] }) {
  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-bold text-[#111318]">Customers</h2>
      {customers.length === 0 ? (
        <div className="p-12 text-center bg-white border border-[#e4e7ec] rounded-xl text-sm text-[#525866]">
          No registered customers yet.
        </div>
      ) : (
        <div className="bg-white border border-[#e4e7ec] rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[560px]">
            <thead className="bg-[#f6f7f9] text-xs text-[#525866] border-b border-[#e4e7ec]">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Phone</th>
                <th className="px-4 py-3 font-semibold text-right">Orders</th>
                <th className="px-4 py-3 font-semibold text-right">Total Spent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f4]">
              {customers.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-semibold text-[#111318]">{c.name}</td>
                  <td className="px-4 py-3 text-[#525866]">{c.email}</td>
                  <td className="px-4 py-3 font-mono text-xs text-[#525866]">{c.phone || '—'}</td>
                  <td className="px-4 py-3 font-mono text-right tabular-nums">{c.orderCount || 0}</td>
                  <td className="px-4 py-3 font-mono text-right tabular-nums">{formatINR(c.totalSpent || 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function ContentSettingsManager({
  banners,
  settings,
  onRefresh,
}: {
  banners: BannerContent;
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
}) {
  const { showToast, refreshAdmin } = useStore();
  const [bForm, setBForm] = useState(banners);
  const [sForm, setSForm] = useState(settings);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });

  useEffect(() => {
    setBForm(banners);
  }, [banners]);

  useEffect(() => {
    setSForm(settings);
  }, [settings]);

  const saveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.put('/banners', bForm);
      showToast('Homepage content updated.');
      await onRefresh();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.put('/settings', sForm);
      showToast('Store settings saved.');
      await onRefresh();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.post('/auth/change-password', pwForm);
      setPwForm({ currentPassword: '', newPassword: '' });
      await refreshAdmin();
      showToast('Admin password updated.');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const updateGalleryItem = (index: number, patch: Partial<{ image: string; caption: string; link: string }>) => {
    setBForm((prev) => ({
      ...prev,
      instagramGallery: prev.instagramGallery.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  };

  const addGalleryItem = () => {
    setBForm((prev) => ({
      ...prev,
      instagramGallery: [...prev.instagramGallery, { image: '', caption: '', link: settings.instagramUrl }],
    }));
  };

  const removeGalleryItem = (index: number) => {
    setBForm((prev) => ({
      ...prev,
      instagramGallery: prev.instagramGallery.filter((_, i) => i !== index),
    }));
  };

  return (
    <div className="space-y-8">
      <form onSubmit={saveContent} className="p-5 sm:p-6 bg-white border border-[#e4e7ec] rounded-xl space-y-5">
        <h2 className="font-display text-xl font-bold text-[#111318]">Homepage Content & Banners</h2>

        <div>
          <label className="text-xs font-semibold text-[#111318] block mb-1.5">Announcement Bar Text</label>
          <input
            placeholder="Announcement Bar"
            value={bForm.announcementText}
            onChange={(e) => setBForm((p) => ({ ...p, announcementText: e.target.value }))}
            className="w-full px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
          />
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-[#111318]">
          <input
            type="checkbox"
            checked={bForm.announcementActive}
            onChange={(e) => setBForm((p) => ({ ...p, announcementActive: e.target.checked }))}
            className="accent-[#4f46e5]"
          />
          Show Announcement Bar
        </label>

        <div>
          <label className="text-xs font-semibold text-[#111318] block mb-1.5">Hero Heading</label>
          <input
            placeholder="Hero Heading"
            value={bForm.heroHeading}
            onChange={(e) => setBForm((p) => ({ ...p, heroHeading: e.target.value }))}
            className="w-full px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-[#111318] block mb-1.5">Hero Subtitle</label>
          <textarea
            rows={2}
            placeholder="Hero Subtitle"
            value={bForm.heroSubtitle}
            onChange={(e) => setBForm((p) => ({ ...p, heroSubtitle: e.target.value }))}
            className="w-full px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
          />
        </div>

        <ImageUploadField
          label="Hero Banner Image (Upload File or Paste URL)"
          value={bForm.heroImage}
          onChange={(url) => setBForm((p) => ({ ...p, heroImage: url }))}
          previewClassName="w-28 h-20"
        />

        <div className="pt-4 border-t border-[#eef0f4] space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#111318] block mb-1.5">Custom Section Title</label>
              <input
                value={bForm.customSectionTitle}
                onChange={(e) => setBForm((p) => ({ ...p, customSectionTitle: e.target.value }))}
                className="w-full px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#111318] block mb-1.5">About Section Heading</label>
              <input
                value={bForm.aboutHeading}
                onChange={(e) => setBForm((p) => ({ ...p, aboutHeading: e.target.value }))}
                className="w-full px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm"
              />
            </div>
          </div>

          <ImageUploadField
            label="Custom 3D Showcase Image (Upload File or Paste URL)"
            value={bForm.customSectionImage}
            onChange={(url) => setBForm((p) => ({ ...p, customSectionImage: url }))}
            previewClassName="w-28 h-20"
          />
        </div>

        <div className="pt-4 border-t border-[#eef0f4] space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#111318]">Instagram Gallery Images</h3>
            <button
              type="button"
              onClick={addGalleryItem}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#4f46e5] hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Photo
            </button>
          </div>
          <div className="space-y-4">
            {bForm.instagramGallery.map((item, idx) => (
              <div key={idx} className="p-4 rounded-xl bg-[#f6f7f9] border border-[#e4e7ec] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#525866]">Gallery Item {idx + 1}</span>
                  <button type="button" onClick={() => removeGalleryItem(idx)} className="text-xs font-semibold text-red-600 hover:underline">
                    Remove
                  </button>
                </div>
                <ImageUploadField
                  label="Photo"
                  value={item.image}
                  onChange={(url) => updateGalleryItem(idx, { image: url })}
                  previewClassName="w-16 h-16"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    placeholder="Caption"
                    value={item.caption}
                    onChange={(e) => updateGalleryItem(idx, { caption: e.target.value })}
                    className="px-3 py-2 bg-white border border-[#e4e7ec] rounded-lg text-xs"
                  />
                  <input
                    placeholder="Instagram link"
                    value={item.link}
                    onChange={(e) => updateGalleryItem(idx, { link: e.target.value })}
                    className="px-3 py-2 bg-white border border-[#e4e7ec] rounded-lg text-xs font-mono"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <button type="submit" className="px-5 py-2.5 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold rounded-lg">
          Save Homepage Content
        </button>
      </form>

      <form onSubmit={saveSettings} className="p-5 sm:p-6 bg-white border border-[#e4e7ec] rounded-xl space-y-4">
        <h2 className="font-display text-xl font-bold text-[#111318]">Store Settings</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input placeholder="Store Name" value={sForm.storeName} onChange={(e) => setSForm((p) => ({ ...p, storeName: e.target.value }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm" />
          <input placeholder="WhatsApp Number" value={sForm.whatsappNumber} onChange={(e) => setSForm((p) => ({ ...p, whatsappNumber: e.target.value }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm font-mono" />
          <input placeholder="Store Email" value={sForm.email} onChange={(e) => setSForm((p) => ({ ...p, email: e.target.value }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm" />
          <input placeholder="Instagram URL" value={sForm.instagramUrl} onChange={(e) => setSForm((p) => ({ ...p, instagramUrl: e.target.value }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm" />
          <input type="number" placeholder="Shipping Charge (₹)" value={sForm.shippingCharge} onChange={(e) => setSForm((p) => ({ ...p, shippingCharge: Number(e.target.value) }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm font-mono" />
          <input type="number" placeholder="Free Shipping Above (₹)" value={sForm.freeShippingThreshold} onChange={(e) => setSForm((p) => ({ ...p, freeShippingThreshold: Number(e.target.value) }))} className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm font-mono" />
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-[#111318]">
          <input type="checkbox" checked={sForm.codEnabled} onChange={(e) => setSForm((p) => ({ ...p, codEnabled: e.target.checked }))} className="accent-[#4f46e5]" />
          Enable Cash on Delivery (COD)
        </label>
        <button type="submit" className="px-5 py-2.5 bg-[#111318] hover:bg-[#4f46e5] text-white text-sm font-semibold rounded-lg">Save Settings</button>
      </form>

      <form onSubmit={changePassword} className="p-5 sm:p-6 bg-white border border-[#e4e7ec] rounded-xl space-y-3 max-w-md">
        <h2 className="font-display text-lg font-bold text-[#111318]">Change Admin Password</h2>
        <PasswordInput
          required
          placeholder="Current password"
          value={pwForm.currentPassword}
          onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
          className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
        />
        <PasswordInput
          required
          minLength={8}
          placeholder="New password (min 8 chars)"
          value={pwForm.newPassword}
          onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
          className="px-3 py-2 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
        />
        <button type="submit" className="px-4 py-2 bg-[#111318] hover:bg-[#4f46e5] text-white text-xs font-semibold rounded-lg">Update Password</button>
      </form>
    </div>
  );
}
