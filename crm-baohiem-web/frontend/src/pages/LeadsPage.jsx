import React, { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Search,
  AlertTriangle,
  Sparkles,
  UserCheck,
  Eye,
  X,
  MessageSquarePlus,
  Briefcase,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  formatDate,
  formatDateTime,
  NHU_CAU_LABELS,
  MUC_DO_LABELS,
  MUC_DO_COLORS,
  LEAD_STATUS_LABELS,
  LEAD_STATUS_COLORS,
  CHANNEL_LABELS,
} from '../utils/format';

const EMPTY_FORM = {
  HoTen: '',
  SoDienThoai: '',
  Email: '',
  NguonTiepCan: 'Facebook Ads',
  NhuCauBH: 'TichLuy',
  MucDoQuanTam: 'Am',
  MaNV: '',
  MaCD: '',
  autoAssign: false,
};

export default function LeadsPage() {
  const { isManager } = useAuth();
  const [leads, setLeads] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [options, setOptions] = useState({ products: [], campaigns: [], agents: [] });
  const [filters, setFilters] = useState({
    search: '',
    mucDo: '',
    trangThai: '',
    maNV: '',
    maCD: '',
    page: 1,
  });

  // Modals & Drawers
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [dupWarning, setDupWarning] = useState([]);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Bulk reassign (FR-13)
  const [selectedIds, setSelectedIds] = useState([]);
  const [reassignAgentId, setReassignAgentId] = useState('');
  const [toast, setToast] = useState('');

  // Detail Drawer (FR-26 + FR-34)
  const [detail, setDetail] = useState(null);
  const [intForm, setIntForm] = useState({ HinhThucLienHe: 'GoiDien', NoiDung: '', KetQua: '' });
  const [dealForm, setDealForm] = useState({ MaSP: '', PhiDuKien: '20000000', NgayDuKienHoanTat: '' });

  const loadLeads = useCallback(async () => {
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) qs.set(k, String(v));
    });
    const res = await apiRequest(`/leads?${qs.toString()}`);
    setLeads(res.data || []);
    setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
  }, [filters]);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  useEffect(() => {
    apiRequest('/catalog/options').then(setOptions).catch(() => {});
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const checkDuplicate = async (phone, email) => {
    if (!phone && !email) {
      setDupWarning([]);
      return;
    }
    const qs = new URLSearchParams();
    if (phone) qs.set('phone', phone);
    if (email) qs.set('email', email);
    const res = await apiRequest(`/leads/check-duplicate?${qs.toString()}`);
    setDupWarning(res.duplicates || []);
  };

  const handleCreate = async (e, forceCreate = false) => {
    if (e) e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      await apiRequest('/leads', {
        method: 'POST',
        body: { ...form, forceCreate },
      });
      setShowCreate(false);
      setForm(EMPTY_FORM);
      setDupWarning([]);
      showToast('Tạo Lead mới thành công!');
      loadLeads();
    } catch (err) {
      if (err.status === 409 && err.data?.duplicates) {
        setDupWarning(err.data.duplicates);
      }
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickUpdate = async (id, patch) => {
    await apiRequest(`/leads/${id}`, { method: 'PUT', body: patch });
    loadLeads();
    if (detail?.lead?.MaKHTN === id) {
      openDetail(id);
    }
  };

  const handleBulkReassign = async () => {
    if (!selectedIds.length || !reassignAgentId) return;
    const res = await apiRequest('/leads/reassign', {
      method: 'POST',
      body: { leadIds: selectedIds, maNV: Number(reassignAgentId) },
    });
    setSelectedIds([]);
    setReassignAgentId('');
    showToast(res.message);
    loadLeads();
  };

  const openDetail = async (id) => {
    const res = await apiRequest(`/leads/${id}`);
    setDetail(res);
    if (res.recommendedProducts?.[0]) {
      setDealForm((prev) => ({ ...prev, MaSP: String(res.recommendedProducts[0].MaSP) }));
    }
  };

  const handleAddInteraction = async (e) => {
    e.preventDefault();
    if (!detail) return;
    await apiRequest('/interactions', {
      method: 'POST',
      body: { ...intForm, MaKHTN: detail.lead.MaKHTN },
    });
    setIntForm({ HinhThucLienHe: 'GoiDien', NoiDung: '', KetQua: '' });
    openDetail(detail.lead.MaKHTN);
    loadLeads();
  };

  const handleCreateDealFromLead = async (e) => {
    e.preventDefault();
    if (!detail) return;
    await apiRequest('/deals', {
      method: 'POST',
      body: {
        MaKHTN: detail.lead.MaKHTN,
        MaSP: Number(dealForm.MaSP),
        PhiDuKien: Number(dealForm.PhiDuKien),
        NgayDuKienHoanTat: dealForm.NgayDuKienHoanTat || null,
      },
    });
    showToast('Đã tạo cơ hội bán hàng trên Sales Pipeline!');
    openDetail(detail.lead.MaKHTN);
    loadLeads();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Khách hàng tiềm năng (Lead)</h1>
          <p className="text-sm text-slate-500">
            Thu thập, phân loại Nóng/Ấm/Lạnh và phát hiện trùng lặp (Identify & Differentiate)
          </p>
        </div>
        <button
          onClick={() => {
            setForm(EMPTY_FORM);
            setDupWarning([]);
            setFormError('');
            setShowCreate(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Tạo Lead mới
        </button>
      </div>

      {toast && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-lg text-sm font-medium">
          {toast}
        </div>
      )}

      {/* Search & Filters (FR-10) */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm theo tên, SĐT, email, nguồn..."
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <select
          value={filters.mucDo}
          onChange={(e) => setFilters({ ...filters, mucDo: e.target.value, page: 1 })}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
        >
          <option value="">Tất cả mức quan tâm</option>
          <option value="Nong">Nóng</option>
          <option value="Am">Ấm</option>
          <option value="Lanh">Lạnh</option>
        </select>
        <select
          value={filters.trangThai}
          onChange={(e) => setFilters({ ...filters, trangThai: e.target.value, page: 1 })}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="Moi">Mới</option>
          <option value="DangTuVan">Đang tư vấn</option>
          <option value="DaChuyenDoi">Đã chuyển đổi</option>
          <option value="ThatBai">Thất bại</option>
        </select>
        <select
          value={filters.maCD}
          onChange={(e) => setFilters({ ...filters, maCD: e.target.value, page: 1 })}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
        >
          <option value="">Tất cả chiến dịch</option>
          {options.campaigns.map((c) => (
            <option key={c.MaCD} value={c.MaCD}>
              {c.TenCD}
            </option>
          ))}
        </select>
      </div>

      {/* Bulk Reassign Bar (FR-13) */}
      {isManager && selectedIds.length > 0 && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-3 flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold text-indigo-900">
            Đã chọn {selectedIds.length} Lead
          </span>
          <select
            value={reassignAgentId}
            onChange={(e) => setReassignAgentId(e.target.value)}
            className="border border-indigo-300 rounded-lg px-3 py-1.5 text-sm bg-white"
          >
            <option value="">-- Chọn tư vấn viên nhận --</option>
            {options.agents.map((a) => (
              <option key={a.MaNV} value={a.MaNV}>
                {a.HoTen}
              </option>
            ))}
          </select>
          <button
            onClick={handleBulkReassign}
            disabled={!reassignAgentId}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
          >
            <UserCheck className="w-4 h-4" /> Phân công lại
          </button>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                {isManager && (
                  <th className="p-3 w-10">
                    <input
                      type="checkbox"
                      checked={leads.length > 0 && selectedIds.length === leads.length}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? leads.map((l) => l.MaKHTN) : [])
                      }
                    />
                  </th>
                )}
                <th className="p-3 text-left">Họ tên & Liên hệ</th>
                <th className="p-3 text-left">Nhu cầu BH</th>
                <th className="p-3 text-left">Mức quan tâm</th>
                <th className="p-3 text-left">Trạng thái</th>
                <th className="p-3 text-left">Chiến dịch / Nguồn</th>
                <th className="p-3 text-left">Phụ trách</th>
                <th className="p-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leads.map((l) => (
                <tr key={l.MaKHTN} className="hover:bg-slate-50/80">
                  {isManager && (
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(l.MaKHTN)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked
                              ? [...prev, l.MaKHTN]
                              : prev.filter((id) => id !== l.MaKHTN)
                          )
                        }
                      />
                    </td>
                  )}
                  <td className="p-3">
                    <div className="font-semibold text-slate-900">{l.HoTen}</div>
                    <div className="text-xs text-slate-500">
                      {l.SoDienThoai || '—'} · {l.Email || '—'}
                    </div>
                    <div className="text-[11px] text-slate-400">Ngày tạo: {formatDate(l.NgayTao)}</div>
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-1 rounded-md bg-slate-100 text-slate-700 text-xs font-medium">
                      {NHU_CAU_LABELS[l.NhuCauBH] || l.NhuCauBH}
                    </span>
                  </td>
                  <td className="p-3">
                    <select
                      value={l.MucDoQuanTam}
                      onChange={(e) => handleQuickUpdate(l.MaKHTN, { MucDoQuanTam: e.target.value })}
                      className={`text-xs font-semibold px-2 py-1 rounded-full border cursor-pointer ${
                        MUC_DO_COLORS[l.MucDoQuanTam]
                      }`}
                    >
                      <option value="Nong">Nóng</option>
                      <option value="Am">Ấm</option>
                      <option value="Lanh">Lạnh</option>
                    </select>
                  </td>
                  <td className="p-3">
                    <select
                      value={l.TrangThai}
                      disabled={l.TrangThai === 'DaChuyenDoi'}
                      onChange={(e) => handleQuickUpdate(l.MaKHTN, { TrangThai: e.target.value })}
                      className={`text-xs font-medium px-2 py-1 rounded-full cursor-pointer ${
                        LEAD_STATUS_COLORS[l.TrangThai]
                      }`}
                    >
                      <option value="Moi">Mới</option>
                      <option value="DangTuVan">Đang tư vấn</option>
                      <option value="DaChuyenDoi" disabled>
                        Đã chuyển đổi
                      </option>
                      <option value="ThatBai">Thất bại</option>
                    </select>
                  </td>
                  <td className="p-3 text-xs">
                    <div className="text-slate-700 font-medium">{l.TenCD || 'Không qua chiến dịch'}</div>
                    <div className="text-slate-400">{l.NguonTiepCan}</div>
                  </td>
                  <td className="p-3 text-xs text-slate-700">{l.TenNV}</td>
                  <td className="p-3 text-right">
                    <button
                      onClick={() => openDetail(l.MaKHTN)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" /> Chi tiết
                    </button>
                  </td>
                </tr>
              ))}
              {leads.length === 0 && (
                <tr>
                  <td colSpan={isManager ? 8 : 7} className="p-8 text-center text-slate-400">
                    Không tìm thấy Lead phù hợp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span>
            Tổng cộng <strong>{pagination.total}</strong> Lead · Trang {pagination.page}/{pagination.totalPages}
          </span>
          <div className="flex gap-1.5">
            <button
              disabled={pagination.page <= 1}
              onClick={() => setFilters({ ...filters, page: pagination.page - 1 })}
              className="px-3 py-1 rounded border border-slate-300 disabled:opacity-40 cursor-pointer"
            >
              Trước
            </button>
            <button
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setFilters({ ...filters, page: pagination.page + 1 })}
              className="px-3 py-1 rounded border border-slate-300 disabled:opacity-40 cursor-pointer"
            >
              Sau
            </button>
          </div>
        </div>
      </div>

      {/* Modal Tạo Lead (FR-07, FR-12, FR-14) */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">Thêm Khách hàng tiềm năng (Lead)</h3>
              <button onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => handleCreate(e, false)} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Họ và tên *</label>
                <input
                  required
                  value={form.HoTen}
                  onChange={(e) => setForm({ ...form, HoTen: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Số điện thoại</label>
                  <input
                    value={form.SoDienThoai}
                    onChange={(e) => setForm({ ...form, SoDienThoai: e.target.value })}
                    onBlur={() => checkDuplicate(form.SoDienThoai, form.Email)}
                    placeholder="09xxxxxxxx"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={form.Email}
                    onChange={(e) => setForm({ ...form, Email: e.target.value })}
                    onBlur={() => checkDuplicate(form.SoDienThoai, form.Email)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {dupWarning.length > 0 && (
                <div className="bg-amber-50 border border-amber-300 rounded-lg p-3 text-xs text-amber-900">
                  <div className="font-semibold flex items-center gap-1.5 mb-1">
                    <AlertTriangle className="w-4 h-4 text-amber-600" /> Cảnh báo trùng lặp Lead đang xử lý (FR-12):
                  </div>
                  {dupWarning.map((d) => (
                    <div key={d.MaKHTN}>
                      • {d.HoTen} ({d.SoDienThoai || d.Email}) — Phụ trách: {d.TenNV}
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nguồn tiếp cận *</label>
                  <input
                    required
                    value={form.NguonTiepCan}
                    onChange={(e) => setForm({ ...form, NguonTiepCan: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nhu cầu bảo hiểm *</label>
                  <select
                    value={form.NhuCauBH}
                    onChange={(e) => setForm({ ...form, NhuCauBH: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                  >
                    <option value="TichLuy">Tích lũy</option>
                    <option value="GiaoDuc">Giáo dục</option>
                    <option value="HuuTri">Hưu trí</option>
                    <option value="YTe">Y tế</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mức độ quan tâm</label>
                  <select
                    value={form.MucDoQuanTam}
                    onChange={(e) => setForm({ ...form, MucDoQuanTam: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                  >
                    <option value="Nong">Nóng</option>
                    <option value="Am">Ấm</option>
                    <option value="Lanh">Lạnh</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Chiến dịch tiếp thị</label>
                  <select
                    value={form.MaCD}
                    onChange={(e) => setForm({ ...form, MaCD: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                  >
                    <option value="">-- Không chọn --</option>
                    {options.campaigns.map((c) => (
                      <option key={c.MaCD} value={c.MaCD}>
                        {c.TenCD}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isManager && (
                <div className="bg-slate-50 rounded-lg p-3 space-y-2 border border-slate-200">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.autoAssign}
                      onChange={(e) => setForm({ ...form, autoAssign: e.target.checked })}
                    />
                    Tự động phân công xoay vòng (Round-Robin · FR-14)
                  </label>
                  {!form.autoAssign && (
                    <select
                      value={form.MaNV}
                      onChange={(e) => setForm({ ...form, MaNV: e.target.value })}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                    >
                      <option value="">Mặc định gán cho tôi</option>
                      {options.agents.map((a) => (
                        <option key={a.MaNV} value={a.MaNV}>
                          {a.HoTen}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {formError && <div className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-lg">{formError}</div>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 text-sm rounded-lg border border-slate-300 cursor-pointer"
                >
                  Hủy
                </button>
                {dupWarning.length > 0 && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleCreate(null, true)}
                    className="px-4 py-2 text-sm rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-medium cursor-pointer"
                  >
                    Vẫn lưu (bỏ qua trùng)
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium cursor-pointer"
                >
                  {saving ? 'Đang lưu...' : 'Lưu Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Drawer (FR-26 Đề xuất sản phẩm + FR-33/34 Tương tác + Tạo Cơ hội) */}
      {detail && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex justify-end">
          <div className="bg-white w-full max-w-xl h-full overflow-y-auto p-6 shadow-2xl space-y-6">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <span className="text-xs font-semibold text-emerald-600">LEAD #{detail.lead.MaKHTN}</span>
                <h3 className="text-xl font-bold text-slate-900">{detail.lead.HoTen}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {detail.lead.SoDienThoai} · {detail.lead.Email} · Phụ trách: {detail.lead.TenNV}
                </p>
              </div>
              <button onClick={() => setDetail(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* FR-26: Gợi ý sản phẩm phù hợp theo NhuCauBH */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 mb-2">
                <Sparkles className="w-4 h-4" /> Gợi ý sản phẩm theo nhu cầu "{NHU_CAU_LABELS[detail.lead.NhuCauBH]}" (Customize · FR-26)
              </div>
              {detail.recommendedProducts.length > 0 ? (
                <div className="space-y-2">
                  {detail.recommendedProducts.map((sp) => (
                    <div key={sp.MaSP} className="bg-white rounded-lg p-2.5 border border-emerald-100 text-xs">
                      <div className="font-semibold text-slate-900">{sp.TenSP} ({sp.ThoiHan} năm)</div>
                      <div className="text-slate-600 mt-0.5">{sp.QuyenLoiChinh}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-emerald-700">Chưa có sản phẩm khớp trực tiếp.</div>
              )}
            </div>

            {/* Tạo cơ hội nhanh từ Lead */}
            {detail.lead.TrangThai !== 'DaChuyenDoi' && (
              <form onSubmit={handleCreateDealFromLead} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
                <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4 text-indigo-600" /> Tạo cơ hội bán hàng (Sales Pipeline)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    required
                    value={dealForm.MaSP}
                    onChange={(e) => setDealForm({ ...dealForm, MaSP: e.target.value })}
                    className="col-span-2 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                  >
                    <option value="">-- Chọn sản phẩm bảo hiểm --</option>
                    {options.products
                      .filter((p) => p.TrangThai === 'DangBan')
                      .map((p) => (
                        <option key={p.MaSP} value={p.MaSP}>
                          {p.TenSP} ({p.LoaiSP})
                        </option>
                      ))}
                  </select>
                  <input
                    type="number"
                    min={100000}
                    required
                    placeholder="Phí dự kiến (VNĐ)"
                    value={dealForm.PhiDuKien}
                    onChange={(e) => setDealForm({ ...dealForm, PhiDuKien: e.target.value })}
                    className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                  />
                  <input
                    type="date"
                    value={dealForm.NgayDuKienHoanTat}
                    onChange={(e) => setDealForm({ ...dealForm, NgayDuKienHoanTat: e.target.value })}
                    className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer"
                >
                  Đưa lên Pipeline
                </button>
              </form>
            )}

            {/* Ghi nhận tương tác (FR-33) */}
            <form onSubmit={handleAddInteraction} className="border border-slate-200 rounded-xl p-4 space-y-2.5">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <MessageSquarePlus className="w-4 h-4 text-emerald-600" /> Ghi nhận tương tác mới
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={intForm.HinhThucLienHe}
                  onChange={(e) => setIntForm({ ...intForm, HinhThucLienHe: e.target.value })}
                  className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                >
                  <option value="GoiDien">Gọi điện</option>
                  <option value="GapTrucTiep">Gặp trực tiếp</option>
                  <option value="Zalo">Zalo</option>
                  <option value="Email">Email</option>
                </select>
                <input
                  placeholder="Kết quả tư vấn..."
                  value={intForm.KetQua}
                  onChange={(e) => setIntForm({ ...intForm, KetQua: e.target.value })}
                  className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                />
              </div>
              <textarea
                required
                rows={2}
                placeholder="Nội dung trao đổi với Lead..."
                value={intForm.NoiDung}
                onChange={(e) => setIntForm({ ...intForm, NoiDung: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer"
              >
                Lưu tương tác
              </button>
            </form>

            {/* Timeline tương tác (FR-34) */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Lịch sử tương tác ({detail.interactions.length})
              </h4>
              <div className="space-y-2.5">
                {detail.interactions.map((it) => (
                  <div key={it.MaLSTT} className="border-l-2 border-emerald-500 pl-3 py-1 text-xs">
                    <div className="flex justify-between text-slate-500">
                      <span className="font-semibold text-slate-800">{CHANNEL_LABELS[it.HinhThucLienHe]}</span>
                      <span>{formatDateTime(it.ThoiGian)}</span>
                    </div>
                    <p className="text-slate-700 mt-0.5">{it.NoiDung}</p>
                    {it.KetQua && <p className="text-emerald-700 mt-0.5">KQ: {it.KetQua}</p>}
                  </div>
                ))}
                {detail.interactions.length === 0 && (
                  <p className="text-xs text-slate-400">Chưa có tương tác nào được ghi nhận.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
