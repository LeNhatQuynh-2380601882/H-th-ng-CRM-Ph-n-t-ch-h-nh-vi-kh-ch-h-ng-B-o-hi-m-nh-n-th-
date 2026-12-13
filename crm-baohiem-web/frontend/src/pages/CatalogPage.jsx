import React, { useEffect, useState } from 'react';
import { Package, Megaphone, UserCog, Plus, Lock, Unlock, KeyRound, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatVND, ROLE_LABELS } from '../utils/format';

export default function CatalogPage() {
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState('products');
  const [products, setProducts] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [staff, setStaff] = useState([]);
  const [toast, setToast] = useState('');

  // Create modals
  const [prodModal, setProdModal] = useState(false);
  const [prodForm, setProdForm] = useState({ TenSP: '', LoaiSP: 'Tích lũy', QuyenLoiChinh: '', ThoiHan: 15 });

  const [campModal, setCampModal] = useState(false);
  const [campForm, setCampForm] = useState({
    TenCD: '',
    MucTieu: '',
    KenhTiepCan: 'Facebook Ads',
    NgayBatDau: new Date().toISOString().slice(0, 10),
    NgayKetThuc: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  });

  const [staffModal, setStaffModal] = useState(false);
  const [staffForm, setStaffForm] = useState({
    HoTen: '',
    SoDienThoai: '',
    Email: '',
    VaiTro: 'TuVanVien',
    TenDangNhap: '',
    MatKhau: '12345678',
  });
  const [error, setError] = useState('');

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadAll = async () => {
    const [p, c, s] = await Promise.all([
      apiRequest('/catalog/products'),
      apiRequest('/catalog/campaigns'),
      apiRequest('/catalog/staff'),
    ]);
    setProducts(p.data || []);
    setCampaigns(c.data || []);
    setStaff(s.data || []);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/catalog/products', { method: 'POST', body: prodForm });
      setProdModal(false);
      setProdForm({ TenSP: '', LoaiSP: 'Tích lũy', QuyenLoiChinh: '', ThoiHan: 15 });
      notify('Đã thêm sản phẩm bảo hiểm mới.');
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleProductStatus = async (sp) => {
    const next = sp.TrangThai === 'DangBan' ? 'NgungBan' : 'DangBan';
    await apiRequest(`/catalog/products/${sp.MaSP}`, { method: 'PUT', body: { TrangThai: next } });
    notify(`Đã chuyển "${sp.TenSP}" sang ${next === 'DangBan' ? 'Đang bán' : 'Ngừng bán'}.`);
    loadAll();
  };

  const handleCreateCampaign = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/catalog/campaigns', { method: 'POST', body: campForm });
      setCampModal(false);
      notify('Đã tạo chiến dịch tiếp thị mới.');
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleCampaignStatus = async (cd) => {
    const next = cd.TrangThai === 'DangChay' ? 'KetThuc' : 'DangChay';
    await apiRequest(`/catalog/campaigns/${cd.MaCD}`, { method: 'PUT', body: { TrangThai: next } });
    loadAll();
  };

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/catalog/staff', { method: 'POST', body: staffForm });
      setStaffModal(false);
      setStaffForm({ HoTen: '', SoDienThoai: '', Email: '', VaiTro: 'TuVanVien', TenDangNhap: '', MatKhau: '12345678' });
      notify('Đã tạo nhân viên và tài khoản đăng nhập.');
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleAccountLock = async (nv) => {
    const nextTK = nv.TrangThaiTK === 'KichHoat' ? 'Khoa' : 'KichHoat';
    await apiRequest(`/catalog/staff/${nv.MaNV}`, { method: 'PUT', body: { TrangThaiTK: nextTK } });
    notify(`Đã ${nextTK === 'Khoa' ? 'khóa' : 'mở khóa'} tài khoản ${nv.TenDangNhap}.`);
    loadAll();
  };

  const resetPassword = async (nv) => {
    const newPw = window.prompt(`Nhập mật khẩu mới cho ${nv.TenDangNhap} (tối thiểu 6 ký tự):`, '12345678');
    if (!newPw) return;
    try {
      const res = await apiRequest(`/catalog/staff/${nv.MaNV}/reset-password`, {
        method: 'POST',
        body: { matKhauMoi: newPw },
      });
      notify(res.message);
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Quản lý danh mục hệ thống (Admin)</h1>
        <p className="text-sm text-slate-500">
          Quản lý sản phẩm bảo hiểm (FR-39), chiến dịch tiếp thị (FR-40), nhân viên & tài khoản (FR-41)
        </p>
      </div>

      {toast && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-lg text-sm font-medium">
          {toast}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'products', label: 'Sản phẩm bảo hiểm', icon: Package },
          { id: 'campaigns', label: 'Chiến dịch tiếp thị', icon: Megaphone },
          { id: 'staff', label: 'Nhân viên & Tài khoản', icon: UserCog },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${
                tab === t.id ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PRODUCTS */}
      {tab === 'products' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              onClick={() => {
                setError('');
                setProdModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Thêm sản phẩm
            </button>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="p-3 text-left">Tên sản phẩm</th>
                  <th className="p-3 text-left">Loại</th>
                  <th className="p-3 text-center">Thời hạn</th>
                  <th className="p-3 text-right">HĐ / Cơ hội</th>
                  <th className="p-3 text-left">Trạng thái</th>
                  <th className="p-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((sp) => (
                  <tr key={sp.MaSP}>
                    <td className="p-3">
                      <div className="font-semibold text-slate-900">{sp.TenSP}</div>
                      <div className="text-xs text-slate-500 line-clamp-1">{sp.QuyenLoiChinh}</div>
                    </td>
                    <td className="p-3 text-xs">{sp.LoaiSP}</td>
                    <td className="p-3 text-center text-xs">{sp.ThoiHan} năm</td>
                    <td className="p-3 text-right text-xs font-medium">
                      {sp.SoHopDong} HĐ · {sp.SoCoHoi} CH
                    </td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          sp.TrangThai === 'DangBan' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {sp.TrangThai === 'DangBan' ? 'Đang bán' : 'Ngừng bán'}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => toggleProductStatus(sp)}
                        className="text-xs px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-50 cursor-pointer"
                      >
                        {sp.TrangThai === 'DangBan' ? 'Ngừng bán' : 'Mở bán lại'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: CAMPAIGNS */}
      {tab === 'campaigns' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              onClick={() => {
                setError('');
                setCampModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Tạo chiến dịch
            </button>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="p-3 text-left">Tên chiến dịch</th>
                  <th className="p-3 text-left">Kênh & Thời gian</th>
                  <th className="p-3 text-right">Số Lead</th>
                  <th className="p-3 text-right">Số HĐ</th>
                  <th className="p-3 text-right">Doanh thu</th>
                  <th className="p-3 text-left">Trạng thái</th>
                  <th className="p-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {campaigns.map((cd) => (
                  <tr key={cd.MaCD}>
                    <td className="p-3">
                      <div className="font-semibold text-slate-900">{cd.TenCD}</div>
                      <div className="text-xs text-slate-500">{cd.MucTieu}</div>
                    </td>
                    <td className="p-3 text-xs">
                      <div className="font-medium">{cd.KenhTiepCan}</div>
                      <div className="text-slate-400">
                        {formatDate(cd.NgayBatDau)} – {formatDate(cd.NgayKetThuc)}
                      </div>
                    </td>
                    <td className="p-3 text-right font-semibold">{cd.SoLead}</td>
                    <td className="p-3 text-right font-semibold text-emerald-700">{cd.SoHopDong}</td>
                    <td className="p-3 text-right text-xs font-medium">{formatVND(cd.DoanhThu)}</td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          cd.TrangThai === 'DangChay' ? 'bg-blue-100 text-blue-700' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {cd.TrangThai === 'DangChay' ? 'Đang chạy' : 'Kết thúc'}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => toggleCampaignStatus(cd)}
                        className="text-xs px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-50 cursor-pointer"
                      >
                        {cd.TrangThai === 'DangChay' ? 'Kết thúc' : 'Chạy lại'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: STAFF & ACCOUNTS */}
      {tab === 'staff' && (
        <div className="space-y-3">
          {isAdmin && (
            <div className="flex justify-end">
              <button
                onClick={() => {
                  setError('');
                  setStaffModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Thêm nhân viên & tài khoản
              </button>
            </div>
          )}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="p-3 text-left">Nhân viên</th>
                  <th className="p-3 text-left">Tài khoản</th>
                  <th className="p-3 text-left">Vai trò</th>
                  <th className="p-3 text-left">Trạng thái TK</th>
                  {isAdmin && <th className="p-3 text-right">Quản trị</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staff.map((nv) => (
                  <tr key={nv.MaNV}>
                    <td className="p-3">
                      <div className="font-semibold text-slate-900">{nv.HoTen}</div>
                      <div className="text-xs text-slate-400">
                        {nv.SoDienThoai} · {nv.Email}
                      </div>
                    </td>
                    <td className="p-3 font-mono text-xs text-slate-700">{nv.TenDangNhap}</td>
                    <td className="p-3 text-xs font-medium">{ROLE_LABELS[nv.VaiTro]}</td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                          nv.TrangThaiTK === 'KichHoat'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {nv.TrangThaiTK === 'KichHoat' ? 'Kích hoạt' : 'Đang khóa'}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="p-3 text-right space-x-1.5">
                        <button
                          onClick={() => toggleAccountLock(nv)}
                          className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-50 cursor-pointer"
                        >
                          {nv.TrangThaiTK === 'KichHoat' ? (
                            <>
                              <Lock className="w-3 h-3 text-rose-600" /> Khóa
                            </>
                          ) : (
                            <>
                              <Unlock className="w-3 h-3 text-emerald-600" /> Mở khóa
                            </>
                          )}
                        </button>
                        <button
                          onClick={() => resetPassword(nv)}
                          className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-50 cursor-pointer"
                        >
                          <KeyRound className="w-3 h-3" /> Đặt lại MK
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Thêm sản phẩm */}
      {prodModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="flex justify-between mb-4">
              <h3 className="font-bold text-slate-900">Thêm sản phẩm bảo hiểm</h3>
              <button onClick={() => setProdModal(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={handleCreateProduct} className="space-y-3 text-sm">
              <input
                required
                placeholder="Tên sản phẩm *"
                value={prodForm.TenSP}
                onChange={(e) => setProdForm({ ...prodForm, TenSP: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={prodForm.LoaiSP}
                  onChange={(e) => setProdForm({ ...prodForm, LoaiSP: e.target.value })}
                  className="border border-slate-300 rounded-lg px-3 py-2 bg-white"
                >
                  <option value="Tích lũy">Tích lũy</option>
                  <option value="Giáo dục">Giáo dục</option>
                  <option value="Hưu trí">Hưu trí</option>
                  <option value="Y tế">Y tế</option>
                </select>
                <input
                  type="number"
                  min={1}
                  required
                  value={prodForm.ThoiHan}
                  onChange={(e) => setProdForm({ ...prodForm, ThoiHan: Number(e.target.value) })}
                  placeholder="Thời hạn (năm)"
                  className="border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <textarea
                rows={3}
                placeholder="Quyền lợi chính..."
                value={prodForm.QuyenLoiChinh}
                onChange={(e) => setProdForm({ ...prodForm, QuyenLoiChinh: e.target.value })}
                className="w-full border border-slate-300 rounded-lg p-2.5"
              />
              {error && <div className="text-xs text-rose-600">{error}</div>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setProdModal(false)} className="px-4 py-2 text-xs border rounded-lg">Hủy</button>
                <button type="submit" className="px-4 py-2 text-xs bg-emerald-600 text-white rounded-lg font-semibold">Lưu</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tạo chiến dịch */}
      {campModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="flex justify-between mb-4">
              <h3 className="font-bold text-slate-900">Tạo chiến dịch tiếp thị</h3>
              <button onClick={() => setCampModal(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={handleCreateCampaign} className="space-y-3 text-sm">
              <input
                required
                placeholder="Tên chiến dịch *"
                value={campForm.TenCD}
                onChange={(e) => setCampForm({ ...campForm, TenCD: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
              <input
                required
                placeholder="Kênh tiếp cận *"
                value={campForm.KenhTiepCan}
                onChange={(e) => setCampForm({ ...campForm, KenhTiepCan: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  required
                  value={campForm.NgayBatDau}
                  onChange={(e) => setCampForm({ ...campForm, NgayBatDau: e.target.value })}
                  className="border border-slate-300 rounded-lg px-3 py-2"
                />
                <input
                  type="date"
                  required
                  value={campForm.NgayKetThuc}
                  onChange={(e) => setCampForm({ ...campForm, NgayKetThuc: e.target.value })}
                  className="border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Mục tiêu chiến dịch..."
                value={campForm.MucTieu}
                onChange={(e) => setCampForm({ ...campForm, MucTieu: e.target.value })}
                className="w-full border border-slate-300 rounded-lg p-2.5"
              />
              {error && <div className="text-xs text-rose-600">{error}</div>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setCampModal(false)} className="px-4 py-2 text-xs border rounded-lg">Hủy</button>
                <button type="submit" className="px-4 py-2 text-xs bg-emerald-600 text-white rounded-lg font-semibold">Lưu</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Thêm nhân viên & tài khoản */}
      {staffModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="flex justify-between mb-4">
              <h3 className="font-bold text-slate-900">Thêm nhân viên & tài khoản</h3>
              <button onClick={() => setStaffModal(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={handleCreateStaff} className="space-y-3 text-sm">
              <input
                required
                placeholder="Họ và tên *"
                value={staffForm.HoTen}
                onChange={(e) => setStaffForm({ ...staffForm, HoTen: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="Số điện thoại"
                  value={staffForm.SoDienThoai}
                  onChange={(e) => setStaffForm({ ...staffForm, SoDienThoai: e.target.value })}
                  className="border border-slate-300 rounded-lg px-3 py-2"
                />
                <input
                  type="email"
                  placeholder="Email"
                  value={staffForm.Email}
                  onChange={(e) => setStaffForm({ ...staffForm, Email: e.target.value })}
                  className="border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <select
                value={staffForm.VaiTro}
                onChange={(e) => setStaffForm({ ...staffForm, VaiTro: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                <option value="TuVanVien">Tư vấn viên</option>
                <option value="QuanLy">Quản lý</option>
                <option value="Admin">Quản trị viên (Admin)</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Tên đăng nhập *"
                  value={staffForm.TenDangNhap}
                  onChange={(e) => setStaffForm({ ...staffForm, TenDangNhap: e.target.value })}
                  className="border border-slate-300 rounded-lg px-3 py-2"
                />
                <input
                  required
                  type="password"
                  minLength={6}
                  placeholder="Mật khẩu *"
                  value={staffForm.MatKhau}
                  onChange={(e) => setStaffForm({ ...staffForm, MatKhau: e.target.value })}
                  className="border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              {error && <div className="text-xs text-rose-600">{error}</div>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setStaffModal(false)} className="px-4 py-2 text-xs border rounded-lg">Hủy</button>
                <button type="submit" className="px-4 py-2 text-xs bg-emerald-600 text-white rounded-lg font-semibold">Tạo tài khoản</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
