import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Shield } from 'lucide-react';
import { adminApi, extractErrorMessage } from '../services/api';
import { useStore } from '../context/StoreContext';
import { PasswordInput } from '../components/PasswordInput';

export function AdminLoginPage() {
  const { adminUser, adminAuthChecked, adminLogin, setAuthenticatedAdmin, showToast } = useStore();
  const navigate = useNavigate();

  const [checking, setChecking] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [name, setName] = useState('3D FARM Admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!adminAuthChecked) return;
    if (adminUser && (adminUser.role === 'admin' || adminUser.role === 'super_admin')) {
      navigate('/admin', { replace: true });
      return;
    }
    adminApi
      .get('/auth/admin/status')
      .then((res) => setNeedsSetup(Boolean(res.data?.needsAdminSetup)))
      .catch(() => setNeedsSetup(false))
      .finally(() => setChecking(false));
  }, [adminAuthChecked, adminUser, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (needsSetup) {
        const res = await adminApi.post('/auth/admin/setup', { name, email, password });
        setAuthenticatedAdmin(res.data.user, res.data.token);
        showToast('Admin account created and locked securely.');
        navigate('/admin', { replace: true });
      } else {
        await adminLogin(email, password);
        showToast('Signed in to 3D FARM Admin.');
        navigate('/admin', { replace: true });
      }
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6f7f9] text-sm text-[#525866]">
        Checking admin portal status...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f7f9] flex flex-col items-center justify-center px-4 py-12">
      <div className="font-display text-2xl font-extrabold tracking-tight text-[#111318] mb-8 select-none">
        3D <span className="text-[#4f46e5]">FARM</span>
      </div>

      <div className="w-full max-w-md bg-white border border-[#e4e7ec] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#eef2ff] text-[#4f46e5] flex items-center justify-center shrink-0">
            {needsSetup ? <Shield className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-[#111318]">
              {needsSetup ? 'Claim Admin Access' : 'Admin Sign In'}
            </h1>
            <p className="mt-1 text-xs text-[#525866] leading-relaxed">
              {needsSetup
                ? 'First-run setup: choose your administrator email and password. Once claimed, this setup route locks permanently.'
                : 'Dedicated administrator sign-in for managing products, orders, inquiries, and store content.'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {needsSetup && (
            <div>
              <label className="text-xs font-semibold text-[#111318] block mb-1.5">Admin Name</label>
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
              />
            </div>
          )}
          <div>
            <label className="text-xs font-semibold text-[#111318] block mb-1.5">Email Address</label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@yourdomain.com"
              className="w-full px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#111318] block mb-1.5">Password</label>
            <PasswordInput
              required
              minLength={needsSetup ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={needsSetup ? 'At least 8 characters' : 'Enter password'}
              className="px-3.5 py-2.5 bg-[#f6f7f9] border border-[#e4e7ec] rounded-lg text-sm focus:bg-white focus:border-[#4f46e5] outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-[#111318] hover:bg-[#4f46e5] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50"
          >
            {submitting ? 'Authenticating...' : needsSetup ? 'Create Admin Account' : 'Sign In to Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}
