import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Settings,
  ShoppingCart,
  Tag,
  Tags,
  Users,
  X,
} from 'lucide-react';
import { adminApi } from '../services/api';
import { useStore } from '../context/StoreContext';
import type { Category, Inquiry, Offer, Order, Product, User } from '../types';
import { formatINR } from '../utils/format';
import {
  CategoriesManager,
  ContentSettingsManager,
  CustomersManager,
  InquiriesManager,
  OffersManager,
  OrdersManager,
  ProductsManager,
} from './AdminManagers';

type AdminTab = 'overview' | 'products' | 'categories' | 'orders' | 'inquiries' | 'offers' | 'customers' | 'settings';

export function AdminDashboard() {
  const { adminUser, adminAuthChecked, adminLogout, refreshAdmin, banners, settings, refreshCatalog } = useStore();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [stats, setStats] = useState({
    totalRevenue: 0,
    totalOrders: 0,
    totalProducts: 0,
    totalCustomers: 0,
    pendingOrders: 0,
    newInquiries: 0,
    activeOffers: 0,
  });
  const [monthlySeries, setMonthlySeries] = useState<{ month: string; revenue: number; orders: number }[]>([]);
  const [bestSellers, setBestSellers] = useState<{ name: string; sold: number; revenue: number }[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [customers, setCustomers] = useState<User[]>([]);

  const loadAll = useCallback(async () => {
    try {
      const [statsRes, prodRes, catRes, ordRes, inqRes, offRes, custRes] = await Promise.all([
        adminApi.get('/admin/stats'),
        adminApi.get('/products?all=true'),
        adminApi.get('/categories?all=true'),
        adminApi.get('/orders'),
        adminApi.get('/inquiries'),
        adminApi.get('/offers?all=true'),
        adminApi.get('/customers'),
      ]);
      setStats(statsRes.data.stats);
      setMonthlySeries(statsRes.data.monthlySeries || []);
      setBestSellers(statsRes.data.bestSellers || []);
      setProducts(prodRes.data.products || []);
      setCategories(catRes.data.categories || []);
      setOrders(ordRes.data.orders || []);
      setInquiries(inqRes.data.inquiries || []);
      setOffers(offRes.data.offers || []);
      setCustomers(custRes.data.customers || []);
      await refreshCatalog();
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 401 || status === 403) {
        await refreshAdmin();
        navigate('/admin/login', { replace: true });
      }
    }
  }, [refreshCatalog, refreshAdmin, navigate]);

  useEffect(() => {
    if (!adminAuthChecked) return;
    if (!adminUser || (adminUser.role !== 'admin' && adminUser.role !== 'super_admin')) {
      navigate('/admin/login', { replace: true });
      return;
    }
    void loadAll();
  }, [adminAuthChecked, adminUser, navigate, loadAll]);

  if (!adminAuthChecked || !adminUser || (adminUser.role !== 'admin' && adminUser.role !== 'super_admin')) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6f7f9] text-sm text-[#525866]">
        Verifying admin access...
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'categories', label: 'Categories', icon: Tags },
    { id: 'orders', label: 'Orders', icon: ShoppingCart },
    { id: 'inquiries', label: 'Inquiries', icon: MessageSquare },
    { id: 'offers', label: 'Offers', icon: Tag },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'settings', label: 'Content & Settings', icon: Settings },
  ];

  const kpiCards = [
    { label: 'Total Revenue', value: formatINR(stats.totalRevenue) },
    { label: 'Total Orders', value: stats.totalOrders },
    { label: 'Pending Orders', value: stats.pendingOrders },
    { label: 'New Inquiries', value: stats.newInquiries },
    { label: 'Products', value: stats.totalProducts },
    { label: 'Customers', value: stats.totalCustomers },
    { label: 'Active Offers', value: stats.activeOffers },
  ];

  return (
    <div className="min-h-screen bg-[#f6f7f9] flex overflow-x-clip">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/45 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-[#e4e7ec] flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-6 border-b border-[#e4e7ec] flex items-center justify-between shrink-0">
          <Link to="/admin" className="font-display text-lg font-extrabold tracking-tight text-[#111318]">
            3D <span className="text-[#4f46e5]">FARM</span> Admin
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden p-1 text-[#525866] hover:text-[#111318]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active ? 'bg-[#111318] text-white' : 'text-[#525866] hover:bg-[#f6f7f9] hover:text-[#111318]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate flex-1 text-left">{item.label}</span>
                {item.id === 'inquiries' && stats.newInquiries > 0 && (
                  <span className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${active ? 'bg-white text-[#111318]' : 'bg-[#4f46e5] text-white'}`}>
                    {stats.newInquiries}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
        <div className="p-4 border-t border-[#e4e7ec] space-y-2 shrink-0">
          <Link
            to="/"
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#525866] hover:text-[#111318]"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            View Storefront
          </Link>
          <button
            type="button"
            onClick={() => {
              void adminLogout().then(() => navigate('/admin/login', { replace: true }));
            }}
            className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#e4e7ec] px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="lg:hidden p-1.5 -ml-1.5 text-[#111318] hover:bg-[#f6f7f9] rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-medium text-[#525866] truncate">
              Admin / <span className="text-[#111318] font-semibold capitalize">{tab === 'settings' ? 'Content & Settings' : tab}</span>
            </span>
          </div>
          <span className="text-xs text-[#525866] truncate hidden sm:block">{adminUser.email}</span>
        </header>

        <main className="p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-8">
          {adminUser.mustChangePassword && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-900">
              <span>You are using an initial setup password. Please change it immediately for security.</span>
              <button
                type="button"
                onClick={() => setTab('settings')}
                className="px-3.5 py-1.5 bg-amber-900 text-white text-xs font-semibold rounded-lg"
              >
                Change Password
              </button>
            </div>
          )}

          {tab === 'overview' && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
                {kpiCards.map((card) => (
                  <div key={card.label} className="p-4 bg-white border border-[#e4e7ec] rounded-xl">
                    <p className="text-[11px] font-medium text-[#525866] truncate">{card.label}</p>
                    <p className="mt-1.5 font-mono text-lg font-bold text-[#111318] tabular-nums">{card.value}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-5 sm:p-6 bg-white border border-[#e4e7ec] rounded-xl">
                  <h2 className="font-display text-lg font-bold text-[#111318] mb-4">Monthly Revenue (₹)</h2>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={monthlySeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef0f4" />
                        <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#6b7280" />
                        <YAxis tick={{ fontSize: 12 }} stroke="#6b7280" />
                        <Tooltip />
                        <Line type="monotone" dataKey="revenue" stroke="#4f46e5" strokeWidth={2.5} dot={{ r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="p-5 sm:p-6 bg-white border border-[#e4e7ec] rounded-xl">
                  <h2 className="font-display text-lg font-bold text-[#111318] mb-4">Monthly Orders</h2>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={monthlySeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef0f4" />
                        <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#6b7280" />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="#6b7280" />
                        <Tooltip />
                        <Bar dataKey="orders" fill="#111318" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="p-5 sm:p-6 bg-white border border-[#e4e7ec] rounded-xl">
                <h2 className="font-display text-lg font-bold text-[#111318] mb-4">Best-Selling Products</h2>
                {bestSellers.length === 0 ? (
                  <p className="text-sm text-[#525866]">Sales rankings populate automatically once real orders are placed.</p>
                ) : (
                  <div className="divide-y divide-[#eef0f4] text-sm">
                    {bestSellers.map((bs) => (
                      <div key={bs.name} className="py-3 flex items-center justify-between gap-4">
                        <span className="font-medium text-[#111318] truncate">{bs.name}</span>
                        <span className="font-mono text-xs text-[#525866] tabular-nums shrink-0">
                          {bs.sold} sold · {formatINR(bs.revenue)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'products' && <ProductsManager products={products} categories={categories} onRefresh={loadAll} />}
          {tab === 'categories' && <CategoriesManager categories={categories} onRefresh={loadAll} />}
          {tab === 'orders' && <OrdersManager orders={orders} onRefresh={loadAll} />}
          {tab === 'inquiries' && <InquiriesManager inquiries={inquiries} onRefresh={loadAll} />}
          {tab === 'offers' && <OffersManager offers={offers} onRefresh={loadAll} />}
          {tab === 'customers' && <CustomersManager customers={customers} />}
          {tab === 'settings' && <ContentSettingsManager banners={banners} settings={settings} onRefresh={loadAll} />}
        </main>
      </div>
    </div>
  );
}
