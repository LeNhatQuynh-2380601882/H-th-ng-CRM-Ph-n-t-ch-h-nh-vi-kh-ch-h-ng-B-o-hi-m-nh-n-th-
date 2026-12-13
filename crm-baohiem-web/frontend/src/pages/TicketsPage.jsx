import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { formatDateTime, TICKET_STATUS_LABELS, TICKET_STATUS_COLORS } from '../utils/format';

export default function TicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [filters, setFilters] = useState({ search: '', trangThai: '' });
  const [showCreate, setShowCreate] = useState(false);
  const [contracts, setContracts] = useState([]);
  const [form, setForm] = useState({ MaHD: '', MaKH: '', NoiDung: '' });

  const loadTickets = useCallback(async () => {
    const qs = new URLSearchParams();
    if (filters.search.trim()) qs.set('search', filters.search.trim());
    if (filters.trangThai) qs.set('trangThai', filters.trangThai);
    const res = await apiRequest(`/tickets?${qs.toString()}`);
    setTickets(res.data || []);
  }, [filters]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const openCreate = async () => {
    const res = await apiRequest('/contracts?limit=100');
    setContracts(res.data || []);
    setShowCreate(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    const selected = contracts.find((c) => String(c.MaHD) === String(form.MaHD));
    if (!selected) return;
    await apiRequest('/tickets', {
      method: 'POST',
      body: { MaKH: selected.MaKH, MaHD: selected.MaHD, NoiDung: form.NoiDung },
    });
    setShowCreate(false);
    setForm({ MaHD: '', MaKH: '', NoiDung: '' });
    loadTickets();
  };

  const handleStatusChange = async (id, TrangThai) => {
    await apiRequest(`/tickets/${id}/status`, { method: 'PATCH', body: { TrangThai } });
    loadTickets();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Yêu cầu hỗ trợ sau bán (Ticket)</h1>
          <p className="text-sm text-slate-500">
            Tiếp nhận, xử lý điều chỉnh hợp đồng và tự động ghi nhật ký vào hồ sơ 360° (Luồng 3)
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Tạo Ticket mới
        </button>
      </div>

      {/* Filter */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm theo nội dung hoặc tên khách hàng..."
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <select
          value={filters.trangThai}
          onChange={(e) => setFilters({ ...filters, trangThai: e.target.value })}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="TiepNhan">Tiếp nhận</option>
          <option value="DangXuLy">Đang xử lý</option>
          <option value="DaGiaiQuyet">Đã giải quyết</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="p-3 text-left">Mã Ticket</th>
                <th className="p-3 text-left">Khách hàng & Hợp đồng</th>
                <th className="p-3 text-left">Nội dung yêu cầu</th>
                <th className="p-3 text-left">Ngày tiếp nhận</th>
                <th className="p-3 text-left">Tiến độ xử lý</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tickets.map((tk) => (
                <tr key={tk.MaYCHT} className="hover:bg-slate-50">
                  <td className="p-3 font-bold text-slate-800">#TK-{String(tk.MaYCHT).padStart(4, '0')}</td>
                  <td className="p-3 text-xs">
                    <Link to={`/customers/${tk.MaKH}`} className="font-semibold text-emerald-700 hover:underline">
                      {tk.TenKH}
                    </Link>
                    <div className="text-slate-500">
                      HĐ #HD-{String(tk.MaHD).padStart(4, '0')} · {tk.TenSP}
                    </div>
                  </td>
                  <td className="p-3 text-xs text-slate-700 max-w-md">{tk.NoiDung}</td>
                  <td className="p-3 text-xs text-slate-500">{formatDateTime(tk.NgayTiepNhan)}</td>
                  <td className="p-3">
                    <select
                      value={tk.TrangThai}
                      onChange={(e) => handleStatusChange(tk.MaYCHT, e.target.value)}
                      className={`text-xs font-semibold px-2.5 py-1 rounded-full cursor-pointer ${
                        TICKET_STATUS_COLORS[tk.TrangThai]
                      }`}
                    >
                      <option value="TiepNhan">{TICKET_STATUS_LABELS.TiepNhan}</option>
                      <option value="DangXuLy">{TICKET_STATUS_LABELS.DangXuLy}</option>
                      <option value="DaGiaiQuyet">{TICKET_STATUS_LABELS.DaGiaiQuyet}</option>
                    </select>
                  </td>
                </tr>
              ))}
              {tickets.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-400">
                    Chưa có yêu cầu hỗ trợ nào.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Ticket Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">Tạo Ticket hỗ trợ (FR-37)</h3>
              <button onClick={() => setShowCreate(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Chọn hợp đồng & khách hàng *</label>
                <select
                  required
                  value={form.MaHD}
                  onChange={(e) => setForm({ ...form, MaHD: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                >
                  <option value="">-- Chọn hợp đồng --</option>
                  {contracts.map((c) => (
                    <option key={c.MaHD} value={c.MaHD}>
                      #HD-{String(c.MaHD).padStart(4, '0')} · {c.TenKH} ({c.TenSP})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Nội dung yêu cầu hỗ trợ *</label>
                <textarea
                  required
                  rows={3}
                  value={form.NoiDung}
                  onChange={(e) => setForm({ ...form, NoiDung: e.target.value })}
                  placeholder="Mô tả yêu cầu điều chỉnh thông tin, bồi thường, bảo lãnh viện phí..."
                  className="w-full border border-slate-300 rounded-lg p-2.5"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 text-xs rounded-lg border border-slate-300 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                >
                  Tiếp nhận Ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
