import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LogOut, Trash2 } from 'lucide-react';
import { api, extractErrorMessage } from '../services/api';
import { useStore } from '../context/StoreContext';
import type { Order } from '../types';
import { formatDate, formatINR } from '../utils/format';
import { ProductCard } from '../components/ProductCard';
import { PasswordInput } from '../components/PasswordInput';
import { INDIA_STATES, getCitiesForState } from '../data/indiaLocations';

export function AccountPage() {
  const { user, authChecked, login, register, logout, refreshUser, products, wishlist, showToast } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'orders';

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [profileForm, setProfileForm] = useState({ name: '', phone: '' });
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    fullName: '',
    phone: '',
    address: '',
    state: 'Maharashtra',
    city: 'Pune',
    pincode: '',
  });
  const [customCity, setCustomCity] = useState('');

  useEffect(() => {
    if (user && user.role === 'customer') {
      setProfileForm({ name: user.name, phone: user.phone || '' });
      api
        .get('/orders')
        .then((res) => setOrders(res.data.orders || []))
        .catch(() => setOrders([]));
    }
  }, [user]);

  const setTab = (tab: string) => setSearchParams({ tab }, { replace: true });

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthSubmitting(true);
    try {
      if (authMode === 'login') {
        await login(authForm.email, authForm.password);
        showToast('Signed in successfully.');
      } else {
        await register(authForm);
        showToast('Account created and signed in.');
      }
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/auth/profile', profileForm);
      await refreshUser();
      showToast('Profile updated.');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedCity = addrForm.city === '__other__' ? customCity.trim() : addrForm.city;
    if (!addrForm.state || !resolvedCity) {
      showToast('Please select state and city.', 'error');
      return;
    }
    try {
      await api.post('/auth/addresses', { ...addrForm, city: resolvedCity });
      await refreshUser();
      setAddrForm({
        label: 'Home',
        fullName: '',
        phone: '',
        address: '',
        state: 'Maharashtra',
        city: 'Pune',
        pincode: '',
      });
      setCustomCity('');
      showToast('Address saved.');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleDeleteAddress = async (id: string) => {
    try {
      await api.delete(`/auth/addresses/${id}`);
      await refreshUser();
      showToast('Address removed.', 'info');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const wishlistProducts = products.filter((p) => wishlist.includes(p.id));
  const citiesForState = getCitiesForState(addrForm.state);

  if (!authChecked) {
    return <main className="max-w-4xl mx-auto px-4 py-24 text-center text-sm text-[#525866]">Checking session...</main>;
  }

  // Customer-only view (admins cannot sign in here or see admin controls on /account)
  if (!user || user.role !== 'customer') {
    return (
      <main className="max-w-md mx-auto px-4 py-12 sm:py-20">
        <div className="p-6 sm:p-8 rounded-2xl border border-[#e4e7ec] bg-white shadow-sm space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#111318]">
              {authMode === 'login' ? 'Sign in to 3D FARM' : 'Create Customer Account'}
            </h1>
            <p className="mt-1 text-sm text-[#525866]">
              Track orders, manage delivery addresses, and sync your wishlist.
            </p>
          </div>

          <div className="flex p-1 bg-[#f6f7f9] rounded-lg">
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                authMode === 'login' ? 'bg-white text-[#111318] shadow-sm' : 'text-[#525866]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('register')}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                authMode === 'register' ? 'bg-white text-[#111318] shadow-sm' : 'text-[#525866]'
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            {authMode === 'register' && (
              <>
                <input
                  required
                  type="text"
                  placeholder="Full Name"
                  value={authForm.name}
                  onChange={(e) => setAuthForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
                />
                <input
                  type="tel"
                  placeholder="Mobile Number"
                  value={authForm.phone}
                  onChange={(e) => setAuthForm((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
                />
              </>
            )}
            <input
              required
              type="email"
              placeholder="Email Address"
              value={authForm.email}
              onChange={(e) => setAuthForm((p) => ({ ...p, email: e.target.value }))}
              className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
            />
            <PasswordInput
              required
              placeholder="Password"
              value={authForm.password}
              onChange={(e) => setAuthForm((p) => ({ ...p, password: e.target.value }))}
              className="px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
            />
            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-3 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50"
            >
              {authSubmitting ? 'Please wait...' : authMode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          {activeTab === 'wishlist' && wishlistProducts.length > 0 && (
            <div className="pt-4 border-t border-[#eef0f4] text-xs text-[#525866]">
              You have {wishlistProducts.length} saved item(s) in this browser.
            </div>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#e4e7ec]">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111318] truncate">Hello, {user.name}</h1>
          <p className="text-sm text-[#525866] truncate">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#e4e7ec] hover:border-[#111318] rounded-lg text-xs font-semibold text-[#111318] shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      <div className="flex gap-1 p-1 bg-[#f6f7f9] rounded-lg w-full sm:w-fit mt-6 overflow-x-auto no-scrollbar">
        {[
          { id: 'orders', label: 'My Orders' },
          { id: 'wishlist', label: `Wishlist (${wishlistProducts.length})` },
          { id: 'addresses', label: 'Addresses' },
          { id: 'profile', label: 'Profile' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setTab(tab.id)}
            className={`px-4 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors ${
              activeTab === tab.id ? 'bg-white text-[#111318] shadow-sm' : 'text-[#525866] hover:text-[#111318]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mt-8">
        {activeTab === 'orders' && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="py-14 text-center bg-[#f6f7f9] rounded-2xl">
                <p className="font-display text-lg font-semibold text-[#111318]">No orders yet</p>
                <Link to="/shop" className="mt-3 inline-block text-sm font-semibold text-[#4f46e5] hover:underline">
                  Start shopping
                </Link>
              </div>
            ) : (
              orders.map((order) => (
                <div key={order.id} className="p-5 sm:p-6 rounded-xl border border-[#e4e7ec] bg-white space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-mono text-sm font-bold text-[#111318]">{order.id}</p>
                      <p className="text-xs text-[#525866]">{formatDate(order.createdAt)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-[#4f46e5]">{order.status}</p>
                      <p className="text-xs text-[#525866]">Payment: {order.paymentStatus}</p>
                    </div>
                  </div>
                  <div className="pt-3 border-t border-[#eef0f4] flex flex-wrap items-center justify-between gap-3 text-sm">
                    <span className="text-[#525866]">
                      {(order.items || []).map((i) => `${i.name} ×${i.quantity}`).join(', ')}
                    </span>
                    <div className="text-right font-mono tabular-nums">
                      {order.discount ? (
                        <span className="text-xs text-emerald-700 mr-2">Saved {formatINR(order.discount)}</span>
                      ) : null}
                      <span className="font-bold text-[#111318]">{formatINR(order.total || 0)}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'wishlist' &&
          (wishlistProducts.length === 0 ? (
            <div className="py-14 text-center bg-[#f6f7f9] rounded-2xl">
              <p className="font-display text-lg font-semibold text-[#111318]">Your wishlist is empty</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {wishlistProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          ))}

        {activeTab === 'addresses' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-3">
              {user.addresses.length === 0 ? (
                <div className="p-8 text-center bg-[#f6f7f9] rounded-xl text-sm text-[#525866]">
                  No saved addresses yet. Add one for faster checkout.
                </div>
              ) : (
                user.addresses.map((addr) => (
                  <div key={addr.id} className="p-5 rounded-xl border border-[#e4e7ec] bg-white flex justify-between gap-4">
                    <div className="text-sm">
                      <p className="font-semibold text-[#111318]">
                        {addr.label} · {addr.fullName}
                      </p>
                      <p className="text-[#525866] mt-1">
                        {addr.address}, {addr.city}, {addr.state} {addr.pincode}
                      </p>
                      <p className="font-mono text-xs text-[#525866] mt-1">{addr.phone}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteAddress(addr.id)}
                      aria-label="Delete address"
                      className="text-[#6b7280] hover:text-red-600 self-start"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleAddAddress} className="lg:col-span-6 p-6 rounded-xl border border-[#e4e7ec] bg-white space-y-3.5">
              <h2 className="font-display text-lg font-bold text-[#111318]">Add Saved Address</h2>
              <input
                required
                placeholder="Label (Home / Studio)"
                value={addrForm.label}
                onChange={(e) => setAddrForm((p) => ({ ...p, label: e.target.value }))}
                className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Full Name"
                  value={addrForm.fullName}
                  onChange={(e) => setAddrForm((p) => ({ ...p, fullName: e.target.value }))}
                  className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
                />
                <input
                  required
                  placeholder="Phone"
                  value={addrForm.phone}
                  onChange={(e) => setAddrForm((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
                />
              </div>
              <input
                required
                placeholder="Street Address"
                value={addrForm.address}
                onChange={(e) => setAddrForm((p) => ({ ...p, address: e.target.value }))}
                className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  required
                  value={addrForm.state}
                  onChange={(e) => {
                    const nextState = e.target.value;
                    const nextCities = getCitiesForState(nextState);
                    setAddrForm((p) => ({ ...p, state: nextState, city: nextCities[0] || '__other__' }));
                    setCustomCity('');
                  }}
                  className="w-full px-3 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
                >
                  {INDIA_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                <select
                  required
                  value={addrForm.city}
                  onChange={(e) => setAddrForm((p) => ({ ...p, city: e.target.value }))}
                  className="w-full px-3 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
                >
                  {citiesForState.map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                  <option value="__other__">Other city...</option>
                </select>
                <input
                  required
                  placeholder="PIN"
                  value={addrForm.pincode}
                  onChange={(e) => setAddrForm((p) => ({ ...p, pincode: e.target.value }))}
                  className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm font-mono focus:bg-white focus:border-[#4f46e5] outline-none"
                />
              </div>
              {addrForm.city === '__other__' && (
                <input
                  required
                  placeholder="Enter City Name"
                  value={customCity}
                  onChange={(e) => setCustomCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
                />
              )}
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#111318] text-white text-sm font-semibold rounded-lg hover:bg-[#4f46e5] transition-colors"
              >
                Save Address
              </button>
            </form>
          </div>
        )}

        {activeTab === 'profile' && (
          <form onSubmit={handleProfileSave} className="max-w-md space-y-4 p-6 rounded-xl border border-[#e4e7ec] bg-white">
            <div>
              <label className="text-xs font-semibold text-[#111318] block mb-1">Full Name</label>
              <input
                required
                value={profileForm.name}
                onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#111318] block mb-1">Mobile Number</label>
              <input
                value={profileForm.phone}
                onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#4f46e5] text-white text-sm font-semibold rounded-lg hover:bg-[#4338ca] transition-colors"
            >
              Update Profile
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
