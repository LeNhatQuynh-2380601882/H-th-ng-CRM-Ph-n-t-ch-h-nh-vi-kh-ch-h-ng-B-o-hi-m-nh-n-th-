import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  UserPlus,
  Users,
  Kanban,
  FileText,
  CalendarDays,
  HeadphonesIcon,
  Settings,
  LogOut,
  ShieldCheck,
  Menu,
  X,
  KeyRound,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS } from '../utils/format';
import { apiRequest } from '../api/client';

export default function Layout() {
  const { user, logout, isManager } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pwModal, setPwModal] = useState(false);
  const [pwForm, setPwForm] = useState({ matKhauCu: '', matKhauMoi: '' });
  const [pwMsg, setPwMsg] = useState({ type: '', text: '' });

  const navItems = [
    { to: '/', label: 'Dashboard BI', icon: LayoutDashboard, show: true },
    { to: '/leads', label: 'Khách hàng tiềm năng', icon: UserPlus, show: true },
    { to: '/customers', label: 'Khách hàng (360°)', icon: Users, show: true },
    { to: '/pipeline', label: 'Sales Pipeline', icon: Kanban, show: true },
    { to: '/contracts', label: 'Hợp đồng bảo hiểm', icon: FileText, show: true },
    { to: '/appointments', label: 'Lịch hẹn & Nhắc phí', icon: CalendarDays, show: true },
    { to: '/tickets', label: 'Yêu cầu hỗ trợ', icon: HeadphonesIcon, show: true },
    { to: '/catalog', label: 'Quản lý danh mục', icon: Settings, show: isManager },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwMsg({ type: '', text: '' });
    try {
      const res = await apiRequest('/auth/change-password', {
        method: 'POST',
        body: pwForm,
      });
      setPwMsg({ type: 'success', text: res.message });
      setPwForm({ matKhauCu: '', matKhauMoi: '' });
      setTimeout(() => setPwModal(false), 1200);
    } catch (err) {
      setPwMsg({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-100 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shadow">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="font-bold text-sm tracking-tight text-white">LifeCRM BI</div>
              <div className="text-[11px] text-slate-400">Bảo hiểm Nhân thọ · IS017</div>
            </div>
          </div>
          <button
            className="lg:hidden text-slate-400 hover:text-white"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems
            .filter((item) => item.show)
            .map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}

          <div className="pt-4 mt-4 border-t border-slate-800">
            <a
              href="/lead-form"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-slate-400 hover:bg-slate-800 hover:text-emerald-300 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Form thu Lead công khai</span>
            </a>
          </div>
        </nav>

        <div className="p-3 border-t border-slate-800 bg-slate-950/50">
          <div className="px-2 py-1.5 mb-2">
            <div className="text-sm font-semibold text-white truncate">{user?.HoTen}</div>
            <div className="text-xs text-emerald-400">{ROLE_LABELS[user?.VaiTro] || user?.VaiTro}</div>
          </div>
          <div className="flex gap-1.5">
            <button
              onClick={() => {
                setPwMsg({ type: '', text: '' });
                setPwModal(true);
              }}
              className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" /> Đổi MK
            </button>
            <button
              onClick={handleLogout}
              className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" /> Thoát
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden p-1.5 rounded-md text-slate-600 hover:bg-slate-100"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs font-medium text-slate-500 hidden sm:inline">
              Mô hình IDIC: Identify · Differentiate · Interact · Customize
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-medium">
              {user?.TenDangNhap} · {ROLE_LABELS[user?.VaiTro]}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Modal Đổi mật khẩu (FR-06) */}
      {pwModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">Đổi mật khẩu tài khoản</h3>
            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Mật khẩu hiện tại</label>
                <input
                  type="password"
                  required
                  value={pwForm.matKhauCu}
                  onChange={(e) => setPwForm({ ...pwForm, matKhauCu: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Mật khẩu mới (tối thiểu 6 ký tự)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwForm.matKhauMoi}
                  onChange={(e) => setPwForm({ ...pwForm, matKhauMoi: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              {pwMsg.text && (
                <div
                  className={`text-xs px-3 py-2 rounded-lg ${
                    pwMsg.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {pwMsg.text}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPwModal(false)}
                  className="px-4 py-2 text-sm rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium cursor-pointer"
                >
                  Lưu mật khẩu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
