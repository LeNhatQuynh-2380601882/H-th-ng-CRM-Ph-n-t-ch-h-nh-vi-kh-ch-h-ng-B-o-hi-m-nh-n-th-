import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, CreditCard, Ban, RefreshCw } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  formatDate,
  formatVND,
  CONTRACT_STATUS_LABELS,
  CONTRACT_STATUS_COLORS,
  ALERT_COLOR_STYLES,
} from '../utils/format';
import ConfirmModal from '../components/ConfirmModal';

export default function ContractsPage() {
  const { isManager } = useAuth();
  const [contracts, setContracts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [filters, setFilters] = useState({
    search: '',
    trangThai: '',
    alertColor: '',
    redDays: 7,
    yellowDays: 30,
    page: 1,
  });
  const [toast, setToast] = useState('');
  const [payModal, setPayModal] = useState({ open: false, contract: null, note: '' });
  const [cancelModal, setCancelModal] = useState({ open: false, contract: null, reason: '', error: '' });

  const loadContracts = useCallback(async () => {
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== '' && v !== null) qs.set(k, String(v));
    });
    const res = await apiRequest(`/contracts?${qs.toString()}`);
    setContracts(res.data || []);
    setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
  }, [filters]);

  useEffect(() => {
    loadContracts();
  }, [loadContracts]);

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const handlePay = async () => {
    const res = await apiRequest(`/contracts/${payModal.contract.MaHD}/pay`, {
      method: 'POST',
      body: { ghiChu: payModal.note },
    });
    setPayModal({ open: false, contract: null, note: '' });
    notify(res.message);
    loadContracts();
  };

  const handleCancel = async () => {
    if (!cancelModal.reason.trim()) {
      setCancelModal((prev) => ({ ...prev, error: 'Bắt buộc nhập lý do hủy hợp đồng.' }));
      return;
    }
    const res = await apiRequest(`/contracts/${cancelModal.contract.MaHD}/cancel`, {
      method: 'POST',
      body: { lyDo: cancelModal.reason.trim() },
    });
    setCancelModal({ open: false, contract: null, reason: '', error: '' });
    notify(res.message);
    loadContracts();
  };

  const handleSyncOverdue = async () => {
    const res = await apiRequest('/contracts/sync-overdue', { method: 'POST' });
    notify(res.message);
    loadContracts();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Hợp đồng bảo hiểm</h1>
          <p className="text-sm text-slate-500">
            Cảnh báo màu kỳ đóng phí: Đỏ (&lt;{filters.redDays} ngày / quá hạn) · Vàng ({filters.redDays}–
            {filters.yellowDays} ngày) · Xanh (&gt;{filters.yellowDays} ngày)
          </p>
        </div>
        {isManager && (
          <button
            onClick={handleSyncOverdue}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Đồng bộ HĐ quá hạn (FR-31)
          </button>
        )}
      </div>

      {toast && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-lg text-sm font-medium">
          {toast}
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm mã HĐ, khách hàng, sản phẩm..."
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <select
          value={filters.trangThai}
          onChange={(e) => setFilters({ ...filters, trangThai: e.target.value, page: 1 })}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="HieuLuc">Hiệu lực</option>
          <option value="ChoDongPhi">Chờ đóng phí</option>
          <option value="MatHieuLuc">Mất hiệu lực</option>
          <option value="DaHuy">Đã hủy</option>
        </select>
        <select
          value={filters.alertColor}
          onChange={(e) => setFilters({ ...filters, alertColor: e.target.value, page: 1 })}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
        >
          <option value="">Mọi mức cảnh báo phí</option>
          <option value="red">🔴 Đỏ (Quá hạn / Khẩn &lt;7 ngày)</option>
          <option value="yellow">🟡 Vàng (Sắp đến hạn 7–30 ngày)</option>
          <option value="green">🟢 Xanh (An toàn &gt;30 ngày)</option>
        </select>
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-500 shrink-0">Ngưỡng Đỏ/Vàng:</span>
          <input
            type="number"
            min={1}
            max={60}
            value={filters.redDays}
            onChange={(e) => setFilters({ ...filters, redDays: Number(e.target.value) || 7 })}
            className="w-12 border border-slate-300 rounded px-1.5 py-1.5 text-center"
          />
          <span>/</span>
          <input
            type="number"
            min={7}
            max={180}
            value={filters.yellowDays}
            onChange={(e) => setFilters({ ...filters, yellowDays: Number(e.target.value) || 30 })}
            className="w-14 border border-slate-300 rounded px-1.5 py-1.5 text-center"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="p-3 text-left">Mã HĐ</th>
                <th className="p-3 text-left">Khách hàng</th>
                <th className="p-3 text-left">Sản phẩm & Thời hạn</th>
                <th className="p-3 text-right">Phí định kỳ</th>
                <th className="p-3 text-left">Kỳ đóng phí tiếp theo</th>
                <th className="p-3 text-left">Trạng thái</th>
                <th className="p-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {contracts.map((hd) => (
                <tr key={hd.MaHD} className="hover:bg-slate-50/80">
                  <td className="p-3 font-bold text-slate-800">#HD-{String(hd.MaHD).padStart(4, '0')}</td>
                  <td className="p-3">
                    <Link to={`/customers/${hd.MaKH}`} className="font-semibold text-emerald-700 hover:underline">
                      {hd.TenKH}
                    </Link>
                    <div className="text-xs text-slate-400">TVV: {hd.TenNV}</div>
                  </td>
                  <td className="p-3 text-xs">
                    <div className="font-medium text-slate-800">{hd.TenSP}</div>
                    <div className="text-slate-400">
                      Hiệu lực: {formatDate(hd.NgayHieuLuc)} · {hd.ThoiHan} năm
                    </div>
                  </td>
                  <td className="p-3 text-right font-semibold text-slate-900">
                    {formatVND(hd.PhiDinhKy)}
                    <div className="text-[11px] font-normal text-slate-400">/ {hd.TanSuatDongPhi}</div>
                  </td>
                  <td className="p-3">
                    <span className={`inline-block text-xs px-2.5 py-1 rounded-full ${ALERT_COLOR_STYLES[hd.CanhBaoMau]}`}>
                      {formatDate(hd.KyDongPhiTiepTheo)} · {hd.CanhBaoNhan}
                    </span>
                  </td>
                  <td className="p-3">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${CONTRACT_STATUS_COLORS[hd.TrangThai]}`}>
                      {CONTRACT_STATUS_LABELS[hd.TrangThai]}
                    </span>
                  </td>
                  <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                    {hd.TrangThai !== 'DaHuy' && (
                      <button
                        onClick={() => setPayModal({ open: true, contract: hd, note: '' })}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-medium cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5" /> Đã đóng phí
                      </button>
                    )}
                    {isManager && hd.TrangThai !== 'DaHuy' && (
                      <button
                        onClick={() => setCancelModal({ open: true, contract: hd, reason: '', error: '' })}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" /> Hủy
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {contracts.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    Không có hợp đồng phù hợp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Ghi nhận đã đóng phí (FR-30) */}
      <ConfirmModal
        open={payModal.open}
        title={`Ghi nhận đã đóng phí #HD-${String(payModal.contract?.MaHD || '').padStart(4, '0')}`}
        message={`Xác nhận khách hàng ${payModal.contract?.TenKH} đã đóng phí ${formatVND(
          payModal.contract?.PhiDinhKy
        )}. Hệ thống sẽ cập nhật kỳ đóng phí sang kỳ tiếp theo và giữ trạng thái Hiệu lực.`}
        confirmText="Xác nhận đã đóng phí"
        onConfirm={handlePay}
        onCancel={() => setPayModal({ open: false, contract: null, note: '' })}
      >
        <input
          placeholder="Ghi chú biên lai / phương thức chuyển khoản (tùy chọn)..."
          value={payModal.note}
          onChange={(e) => setPayModal({ ...payModal, note: e.target.value })}
          className="w-full mt-3 border border-slate-300 rounded-lg px-3 py-2 text-xs"
        />
      </ConfirmModal>

      {/* Modal Hủy hợp đồng (FR-32) */}
      <ConfirmModal
        open={cancelModal.open}
        danger
        title={`Hủy hợp đồng #HD-${String(cancelModal.contract?.MaHD || '').padStart(4, '0')}`}
        message="Thao tác này sẽ chuyển trạng thái hợp đồng sang Đã hủy và ghi vào lịch sử tương tác."
        confirmText="Xác nhận hủy hợp đồng"
        onConfirm={handleCancel}
        onCancel={() => setCancelModal({ open: false, contract: null, reason: '', error: '' })}
      >
        <textarea
          rows={3}
          placeholder="Nhập lý do hủy hợp đồng (bắt buộc)..."
          value={cancelModal.reason}
          onChange={(e) => setCancelModal({ ...cancelModal, reason: e.target.value, error: '' })}
          className="w-full mt-3 border border-slate-300 rounded-lg p-2.5 text-sm"
        />
        {cancelModal.error && <div className="text-xs text-rose-600 mt-1">{cancelModal.error}</div>}
      </ConfirmModal>
    </div>
  );
}
