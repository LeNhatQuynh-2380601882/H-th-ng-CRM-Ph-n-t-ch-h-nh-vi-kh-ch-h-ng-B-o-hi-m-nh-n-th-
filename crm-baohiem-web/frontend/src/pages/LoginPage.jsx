import React, { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { ShieldCheck, Lock, User, AlertCircle, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  { user: 'admin', label: 'Admin (Quản trị)', role: 'Toàn quyền' },
  { user: 'ql1', label: 'Quản lý (ql1)', role: 'Xem toàn công ty & BI' },
  { user: 'tv1', label: 'Tư vấn viên 1 (tv1)', role: 'Dữ liệu cá nhân' },
  { user: 'tv2', label: 'Tư vấn viên 2 (tv2)', role: 'Dữ liệu cá nhân' },
  { user: 'tv_khoa', label: 'TK bị khóa (AC-08)', role: 'Test từ chối đăng nhập' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [tenDangNhap, setTenDangNhap] = useState('admin');
  const [matKhau, setMatKhau] = useState('12345678');
  const [error, setError] = useState(
    searchParams.get('expired') ? 'Phiên đăng nhập đã hết hạn do không hoạt động. Vui lòng đăng nhập lại.' : ''
  );
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(tenDangNhap, matKhau);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="bg-slate-900 px-8 py-7 text-white text-center">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center mx-auto mb-3 shadow-lg">
            <ShieldCheck className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">LifeCRM & Analytics BI</h1>
          <p className="text-xs text-slate-400 mt-1">
            Hệ thống CRM & Phân tích hành vi khách hàng bảo hiểm nhân thọ (IS017)
          </p>
        </div>

        <div className="p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tên đăng nhập</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={tenDangNhap}
                  onChange={(e) => setTenDangNhap(e.target.value)}
                  placeholder="Nhập tên đăng nhập..."
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Mật khẩu</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={matKhau}
                  onChange={(e) => setMatKhau(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Đang xác thực...' : 'Đăng nhập hệ thống'}
            </button>
          </form>

          {/* Tài khoản mẫu cho đồ án */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Tài khoản mẫu (mật khẩu: 12345678)
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.user}
                  type="button"
                  onClick={() => {
                    setTenDangNhap(acc.user);
                    setMatKhau('12345678');
                    setError('');
                  }}
                  className="flex items-center justify-between text-left px-3 py-1.5 rounded-lg text-xs border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/50 transition-colors cursor-pointer"
                >
                  <span className="font-medium text-slate-800">{acc.label}</span>
                  <span className="text-slate-500">{acc.role}</span>
                </button>
              ))}
            </div>
            <div className="mt-4 text-center">
              <Link
                to="/lead-form"
                className="inline-flex items-center gap-1.5 text-xs text-emerald-700 hover:underline font-medium"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Mở Form đăng ký tư vấn công khai (Luồng 1)
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
