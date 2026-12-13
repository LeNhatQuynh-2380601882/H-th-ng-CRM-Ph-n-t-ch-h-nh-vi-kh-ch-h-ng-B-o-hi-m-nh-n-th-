import React, { useEffect, useState, useCallback } from 'react';
import { CalendarDays, Plus, CheckCircle2, XCircle, Clock, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { formatDateTime, APPT_STATUS_LABELS } from '../utils/format';

function getDateRange(mode) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();

  if (mode === 'day') {
    const s = new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
    return { from: s, to: s };
  }
  if (mode === 'week') {
    const start = new Date(Date.UTC(y, m, d));
    const end = new Date(Date.UTC(y, m, d + 7));
    return { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
  }
  if (mode === 'month') {
    const start = new Date(Date.UTC(y, m, 1));
    const end = new Date(Date.UTC(y, m + 1, 0));
    return { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
  }
  return { from: '', to: '' };
}

export default function AppointmentsPage() {
  const [items, setItems] = useState([]);
  const [rangeMode, setRangeMode] = useState('all'); // day | week | month | all
  const [statusFilter, setStatusFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [targets, setTargets] = useState({ leads: [], customers: [] });
  const [form, setForm] = useState({ targetType: 'customer', MaKH: '', MaKHTN: '', ThoiGianHen: '', NoiDung: '' });

  const loadAppointments = useCallback(async () => {
    const { from, to } = getDateRange(rangeMode);
    const qs = new URLSearchParams();
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    if (statusFilter) qs.set('trangThai', statusFilter);
    const res = await apiRequest(`/appointments?${qs.toString()}`);
    setItems(res.data || []);
  }, [rangeMode, statusFilter]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const openCreateModal = async () => {
    const [lRes, cRes] = await Promise.all([apiRequest('/leads?limit=100'), apiRequest('/customers?limit=100')]);
    setTargets({ leads: lRes.data || [], customers: cRes.data || [] });
    setShowCreate(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    await apiRequest('/appointments', {
      method: 'POST',
      body: {
        ThoiGianHen: form.ThoiGianHen,
        NoiDung: form.NoiDung,
        MaKH: form.targetType === 'customer' ? Number(form.MaKH) : null,
        MaKHTN: form.targetType === 'lead' ? Number(form.MaKHTN) : null,
      },
    });
    setShowCreate(false);
    setForm({ targetType: 'customer', MaKH: '', MaKHTN: '', ThoiGianHen: '', NoiDung: '' });
    loadAppointments();
  };

  const updateStatus = async (id, TrangThai) => {
    await apiRequest(`/appointments/${id}`, { method: 'PUT', body: { TrangThai } });
    loadAppointments();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Lịch hẹn & Nhắc đóng phí</h1>
          <p className="text-sm text-slate-500">
            Theo dõi lịch tư vấn và lịch tự động nhắc đóng phí định kỳ theo Ngày / Tuần / Tháng
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Tạo lịch hẹn
        </button>
      </div>

      {/* View Switcher (FR-36) */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          {[
            { id: 'all', label: 'Tất cả' },
            { id: 'day', label: 'Hôm nay' },
            { id: 'week', label: '7 ngày tới' },
            { id: 'month', label: 'Tháng này' },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setRangeMode(m.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                rangeMode === m.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs bg-white"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="SapToi">Sắp tới</option>
          <option value="HoanThanh">Hoàn thành</option>
          <option value="Huy">Đã hủy</option>
        </select>
      </div>

      {/* List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {items.map((lh) => {
          const isFeeReminder = lh.NoiDung.toLowerCase().includes('đóng phí');
          return (
            <div
              key={lh.MaLichHen}
              className={`bg-white rounded-xl border p-4 shadow-xs flex flex-col justify-between gap-3 ${
                isFeeReminder ? 'border-l-4 border-l-amber-500 border-slate-200' : 'border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <Clock className="w-3.5 h-3.5" /> {formatDateTime(lh.ThoiGianHen)}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                      lh.TrangThai === 'SapToi'
                        ? 'bg-blue-100 text-blue-700'
                        : lh.TrangThai === 'HoanThanh'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {APPT_STATUS_LABELS[lh.TrangThai]}
                  </span>
                </div>
                <div className="font-semibold text-sm text-slate-900">{lh.NoiDung}</div>
                <div className="text-xs text-slate-500 mt-1">
                  Đối tượng: <strong>{lh.TenDoiTuong}</strong> ({lh.SoDienThoai || '—'}) · Phụ trách: {lh.TenNV}
                </div>
              </div>

              {lh.TrangThai === 'SapToi' && (
                <div className="flex gap-2 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => updateStatus(lh.MaLichHen, 'HoanThanh')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-medium cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Hoàn thành
                  </button>
                  <button
                    onClick={() => updateStatus(lh.MaLichHen, 'Huy')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Hủy lịch
                  </button>
                </div>
              )}
            </div>
          );
        })}
        {items.length === 0 && (
          <div className="md:col-span-2 bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-400">
            <CalendarDays className="w-8 h-8 mx-auto mb-2 opacity-40" />
            Không có lịch hẹn trong khoảng thời gian này.
          </div>
        )}
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">Tạo lịch hẹn mới</h3>
              <button onClick={() => setShowCreate(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3 text-sm">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, targetType: 'customer' })}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    form.targetType === 'customer' ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-300'
                  }`}
                >
                  Khách hàng
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, targetType: 'lead' })}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    form.targetType === 'lead' ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-300'
                  }`}
                >
                  Lead tiềm năng
                </button>
              </div>

              {form.targetType === 'customer' ? (
                <select
                  required
                  value={form.MaKH}
                  onChange={(e) => setForm({ ...form, MaKH: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                >
                  <option value="">-- Chọn khách hàng --</option>
                  {targets.customers.map((c) => (
                    <option key={c.MaKH} value={c.MaKH}>
                      #KH-{c.MaKH} · {c.HoTen}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  required
                  value={form.MaKHTN}
                  onChange={(e) => setForm({ ...form, MaKHTN: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                >
                  <option value="">-- Chọn Lead --</option>
                  {targets.leads.map((l) => (
                    <option key={l.MaKHTN} value={l.MaKHTN}>
                      #{l.MaKHTN} · {l.HoTen}
                    </option>
                  ))}
                </select>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Thời gian hẹn *</label>
                <input
                  type="datetime-local"
                  required
                  value={form.ThoiGianHen}
                  onChange={(e) => setForm({ ...form, ThoiGianHen: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Nội dung lịch hẹn *</label>
                <input
                  required
                  value={form.NoiDung}
                  onChange={(e) => setForm({ ...form, NoiDung: e.target.value })}
                  placeholder="VD: Gặp trình bày bảng minh họa..."
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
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
                  Lưu lịch hẹn
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
