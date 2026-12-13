import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Star,
  FileText,
  Clock,
  HeadphonesIcon,
  CalendarPlus,
  Briefcase,
  MessageSquarePlus,
  Save,
  GitBranch,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import {
  formatDate,
  formatDateTime,
  formatVND,
  NHU_CAU_LABELS,
  CONTRACT_STATUS_LABELS,
  CONTRACT_STATUS_COLORS,
  ALERT_COLOR_STYLES,
  CHANNEL_LABELS,
  TICKET_STATUS_LABELS,
  TICKET_STATUS_COLORS,
} from '../utils/format';

export default function Customer360Page() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [products, setProducts] = useState([]);
  const [editMode, setEditMode] = useState(false);
  const [profileForm, setProfileForm] = useState({});
  const [toast, setToast] = useState('');

  // Quick action forms
  const [activeTab, setActiveTab] = useState('interaction');
  const [intForm, setIntForm] = useState({ HinhThucLienHe: 'GoiDien', NoiDung: '', KetQua: '' });
  const [apptForm, setApptForm] = useState({ ThoiGianHen: '', NoiDung: '' });
  const [upsellForm, setUpsellForm] = useState({ MaSP: '', PhiDuKien: '20000000', NgayDuKienHoanTat: '' });
  const [ticketForm, setTicketForm] = useState({ MaHD: '', NoiDung: '' });

  const loadProfile = useCallback(async () => {
    const res = await apiRequest(`/customers/${id}`);
    setData(res);
    setProfileForm({
      HoTen: res.customer.HoTen || '',
      NgaySinh: res.customer.NgaySinh || '',
      SoDienThoai: res.customer.SoDienThoai || '',
      Email: res.customer.Email || '',
      DiaChi: res.customer.DiaChi || '',
      TrangThai: res.customer.TrangThai || 'DangHieuLuc',
    });
    if (res.contracts?.[0]) {
      setTicketForm((prev) => ({ ...prev, MaHD: prev.MaHD || String(res.contracts[0].MaHD) }));
    }
  }, [id]);

  useEffect(() => {
    loadProfile();
    apiRequest('/catalog/options')
      .then((r) => setProducts((r.products || []).filter((p) => p.TrangThai === 'DangBan')))
      .catch(() => {});
  }, [loadProfile]);

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  if (!data) {
    return <div className="p-8 text-center text-slate-500">Đang tải hồ sơ 360°...</div>;
  }

  const { customer, contracts, interactions, tickets, appointments } = data;

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    await apiRequest(`/customers/${id}`, { method: 'PUT', body: profileForm });
    setEditMode(false);
    notify('Cập nhật hồ sơ khách hàng thành công.');
    loadProfile();
  };

  const togglePotential = async () => {
    const nextStatus = customer.TrangThai === 'TiemNangTaiTuc' ? 'DangHieuLuc' : 'TiemNangTaiTuc';
    await apiRequest(`/customers/${id}`, { method: 'PUT', body: { TrangThai: nextStatus } });
    notify(
      nextStatus === 'TiemNangTaiTuc'
        ? 'Đã đánh dấu khách hàng Tiềm năng tái tục / bán thêm.'
        : 'Đã chuyển về trạng thái Đang hiệu lực.'
    );
    loadProfile();
  };

  const handleAddInteraction = async (e) => {
    e.preventDefault();
    await apiRequest('/interactions', { method: 'POST', body: { ...intForm, MaKH: customer.MaKH } });
    setIntForm({ HinhThucLienHe: 'GoiDien', NoiDung: '', KetQua: '' });
    notify('Đã ghi nhận tương tác vào timeline.');
    loadProfile();
  };

  const handleAddAppt = async (e) => {
    e.preventDefault();
    await apiRequest('/appointments', { method: 'POST', body: { ...apptForm, MaKH: customer.MaKH } });
    setApptForm({ ThoiGianHen: '', NoiDung: '' });
    notify('Đã tạo lịch hẹn chăm sóc.');
    loadProfile();
  };

  const handleAddUpsell = async (e) => {
    e.preventDefault();
    await apiRequest('/deals', {
      method: 'POST',
      body: {
        MaKH: customer.MaKH,
        MaSP: Number(upsellForm.MaSP),
        PhiDuKien: Number(upsellForm.PhiDuKien),
        NgayDuKienHoanTat: upsellForm.NgayDuKienHoanTat || null,
      },
    });
    setUpsellForm({ MaSP: '', PhiDuKien: '20000000', NgayDuKienHoanTat: '' });
    notify('Đã tạo cơ hội bán thêm (Upsell) trên Sales Pipeline!');
    loadProfile();
  };

  const handleAddTicket = async (e) => {
    e.preventDefault();
    await apiRequest('/tickets', {
      method: 'POST',
      body: { MaKH: customer.MaKH, MaHD: Number(ticketForm.MaHD), NoiDung: ticketForm.NoiDung },
    });
    setTicketForm({ ...ticketForm, NoiDung: '' });
    notify('Đã tiếp nhận yêu cầu hỗ trợ (Ticket).');
    loadProfile();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/customers"
            className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                #KH-{customer.MaKH}
              </span>
              <h1 className="text-2xl font-bold text-slate-900">{customer.HoTen}</h1>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Hồ sơ 360° · Tư vấn viên chăm sóc: <strong>{customer.TenNV}</strong>
            </p>
          </div>
        </div>

        <button
          onClick={togglePotential}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
            customer.TrangThai === 'TiemNangTaiTuc'
              ? 'bg-amber-100 border-amber-300 text-amber-900'
              : 'bg-white border-slate-300 text-slate-700 hover:bg-amber-50'
          }`}
        >
          <Star
            className={`w-4 h-4 ${
              customer.TrangThai === 'TiemNangTaiTuc' ? 'fill-amber-500 text-amber-500' : 'text-slate-400'
            }`}
          />
          {customer.TrangThai === 'TiemNangTaiTuc' ? 'Tiềm năng tái tục (Đang bật)' : 'Đánh dấu Tiềm năng tái tục'}
        </button>
      </div>

      {toast && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-lg text-sm font-medium">
          {toast}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Thông tin cá nhân + Truy vết Lead (FR-16, FR-18) */}
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-slate-900">Thông tin cá nhân</h2>
              <button
                onClick={() => setEditMode(!editMode)}
                className="text-xs text-emerald-700 hover:underline font-medium cursor-pointer"
              >
                {editMode ? 'Hủy' : 'Chỉnh sửa'}
              </button>
            </div>

            {editMode ? (
              <form onSubmit={handleSaveProfile} className="space-y-2.5 text-xs">
                <input
                  required
                  value={profileForm.HoTen}
                  onChange={(e) => setProfileForm({ ...profileForm, HoTen: e.target.value })}
                  placeholder="Họ tên"
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
                />
                <input
                  type="date"
                  value={profileForm.NgaySinh}
                  onChange={(e) => setProfileForm({ ...profileForm, NgaySinh: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
                />
                <input
                  value={profileForm.SoDienThoai}
                  onChange={(e) => setProfileForm({ ...profileForm, SoDienThoai: e.target.value })}
                  placeholder="Số điện thoại"
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
                />
                <input
                  type="email"
                  value={profileForm.Email}
                  onChange={(e) => setProfileForm({ ...profileForm, Email: e.target.value })}
                  placeholder="Email"
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
                />
                <input
                  value={profileForm.DiaChi}
                  onChange={(e) => setProfileForm({ ...profileForm, DiaChi: e.target.value })}
                  placeholder="Địa chỉ"
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-medium cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" /> Lưu thay đổi
                </button>
              </form>
            ) : (
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Ngày sinh:</dt>
                  <dd className="font-medium text-slate-800">{formatDate(customer.NgaySinh)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Số điện thoại:</dt>
                  <dd className="font-medium text-slate-800">{customer.SoDienThoai || '—'}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Email:</dt>
                  <dd className="font-medium text-slate-800">{customer.Email || '—'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">Địa chỉ:</dt>
                  <dd className="font-medium text-slate-800 text-right">{customer.DiaChi || '—'}</dd>
                </div>
              </dl>
            )}
          </div>

          {/* FR-18: Truy vết nguồn gốc Lead */}
          {customer.MaKHTN && (
            <div className="bg-sky-50 border border-sky-200 rounded-xl p-4 text-xs space-y-1.5">
              <div className="font-bold text-sky-900 flex items-center gap-1.5">
                <GitBranch className="w-4 h-4" /> Truy vết nguồn gốc Lead (#{customer.MaKHTN})
              </div>
              <div>Nguồn tiếp cận: <strong>{customer.LeadNguonTiepCan}</strong></div>
              <div>Nhu cầu ban đầu: <strong>{NHU_CAU_LABELS[customer.LeadNhuCauBH] || customer.LeadNhuCauBH}</strong></div>
              {customer.LeadTenCD && <div>Chiến dịch: <strong>{customer.LeadTenCD}</strong></div>}
              <div>Ngày tiếp nhận Lead: {formatDate(customer.LeadNgayTao)}</div>
            </div>
          )}

          {/* Quick Actions Panel */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="grid grid-cols-2 gap-1.5 mb-3">
              {[
                { id: 'interaction', label: 'Tương tác', icon: MessageSquarePlus },
                { id: 'appt', label: 'Lịch hẹn', icon: CalendarPlus },
                { id: 'upsell', label: 'Cơ hội Upsell', icon: Briefcase },
                { id: 'ticket', label: 'Tạo Ticket', icon: HeadphonesIcon },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                      activeTab === t.id
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {t.label}
                  </button>
                );
              })}
            </div>

            {activeTab === 'interaction' && (
              <form onSubmit={handleAddInteraction} className="space-y-2 text-xs">
                <select
                  value={intForm.HinhThucLienHe}
                  onChange={(e) => setIntForm({ ...intForm, HinhThucLienHe: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                >
                  <option value="GoiDien">Gọi điện</option>
                  <option value="GapTrucTiep">Gặp trực tiếp</option>
                  <option value="Zalo">Zalo</option>
                  <option value="Email">Email</option>
                </select>
                <textarea
                  required
                  rows={2}
                  placeholder="Nội dung chăm sóc..."
                  value={intForm.NoiDung}
                  onChange={(e) => setIntForm({ ...intForm, NoiDung: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
                />
                <input
                  placeholder="Kết quả..."
                  value={intForm.KetQua}
                  onChange={(e) => setIntForm({ ...intForm, KetQua: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
                />
                <button className="w-full py-2 rounded-lg bg-emerald-600 text-white font-medium cursor-pointer">
                  Ghi nhận tương tác
                </button>
              </form>
            )}

            {activeTab === 'appt' && (
              <form onSubmit={handleAddAppt} className="space-y-2 text-xs">
                <input
                  type="datetime-local"
                  required
                  value={apptForm.ThoiGianHen}
                  onChange={(e) => setApptForm({ ...apptForm, ThoiGianHen: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
                />
                <input
                  required
                  placeholder="Nội dung lịch hẹn..."
                  value={apptForm.NoiDung}
                  onChange={(e) => setApptForm({ ...apptForm, NoiDung: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
                />
                <button className="w-full py-2 rounded-lg bg-emerald-600 text-white font-medium cursor-pointer">
                  Tạo lịch hẹn
                </button>
              </form>
            )}

            {activeTab === 'upsell' && (
              <form onSubmit={handleAddUpsell} className="space-y-2 text-xs">
                <select
                  required
                  value={upsellForm.MaSP}
                  onChange={(e) => setUpsellForm({ ...upsellForm, MaSP: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                >
                  <option value="">-- Chọn sản phẩm bán thêm --</option>
                  {products.map((p) => (
                    <option key={p.MaSP} value={p.MaSP}>
                      {p.TenSP} ({p.LoaiSP})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={100000}
                  required
                  value={upsellForm.PhiDuKien}
                  onChange={(e) => setUpsellForm({ ...upsellForm, PhiDuKien: e.target.value })}
                  placeholder="Phí dự kiến (VNĐ)"
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
                />
                <button className="w-full py-2 rounded-lg bg-indigo-600 text-white font-medium cursor-pointer">
                  Tạo cơ hội bán thêm (Upsell)
                </button>
              </form>
            )}

            {activeTab === 'ticket' && (
              <form onSubmit={handleAddTicket} className="space-y-2 text-xs">
                <select
                  required
                  value={ticketForm.MaHD}
                  onChange={(e) => setTicketForm({ ...ticketForm, MaHD: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                >
                  <option value="">-- Chọn hợp đồng --</option>
                  {contracts.map((hd) => (
                    <option key={hd.MaHD} value={hd.MaHD}>
                      #HD-{String(hd.MaHD).padStart(4, '0')} · {hd.TenSP}
                    </option>
                  ))}
                </select>
                <textarea
                  required
                  rows={2}
                  placeholder="Nội dung yêu cầu hỗ trợ / điều chỉnh HĐ..."
                  value={ticketForm.NoiDung}
                  onChange={(e) => setTicketForm({ ...ticketForm, NoiDung: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
                />
                <button className="w-full py-2 rounded-lg bg-emerald-600 text-white font-medium cursor-pointer">
                  Tạo Ticket hỗ trợ
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Right 2 Columns: Contracts + Tickets + Timeline */}
        <div className="lg:col-span-2 space-y-6">
          {/* Hợp đồng đang sở hữu */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
              <FileText className="w-4 h-4 text-emerald-600" /> Hợp đồng đang sở hữu ({contracts.length})
            </h2>
            <div className="space-y-2.5">
              {contracts.map((hd) => (
                <div
                  key={hd.MaHD}
                  className="border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-sm text-slate-900">
                      #HD-{String(hd.MaHD).padStart(4, '0')} · {hd.TenSP}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Hiệu lực: {formatDate(hd.NgayHieuLuc)} · Thời hạn: {hd.ThoiHan} năm · Phí:{' '}
                      <strong>{formatVND(hd.PhiDinhKy)}</strong>/{hd.TanSuatDongPhi}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className={`px-2.5 py-1 rounded-full ${ALERT_COLOR_STYLES[hd.CanhBaoMau]}`}>
                      Hạn phí: {formatDate(hd.KyDongPhiTiepTheo)} ({hd.CanhBaoNhan})
                    </span>
                    <span className={`px-2.5 py-1 rounded-full font-medium ${CONTRACT_STATUS_COLORS[hd.TrangThai]}`}>
                      {CONTRACT_STATUS_LABELS[hd.TrangThai]}
                    </span>
                  </div>
                </div>
              ))}
              {contracts.length === 0 && <p className="text-xs text-slate-400">Chưa có hợp đồng.</p>}
            </div>
          </div>

          {/* Ticket hỗ trợ */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
              <HeadphonesIcon className="w-4 h-4 text-indigo-600" /> Yêu cầu hỗ trợ / Ticket ({tickets.length})
            </h2>
            <div className="space-y-2">
              {tickets.map((tk) => (
                <div key={tk.MaYCHT} className="border border-slate-100 bg-slate-50 rounded-lg p-3 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-slate-800">
                      #TK-{String(tk.MaYCHT).padStart(4, '0')} · HĐ #HD-{String(tk.MaHD).padStart(4, '0')}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full font-medium ${TICKET_STATUS_COLORS[tk.TrangThai]}`}>
                      {TICKET_STATUS_LABELS[tk.TrangThai]}
                    </span>
                  </div>
                  <p className="text-slate-700">{tk.NoiDung}</p>
                  <div className="text-slate-400 mt-1">Tiếp nhận: {formatDateTime(tk.NgayTiepNhan)}</div>
                </div>
              ))}
              {tickets.length === 0 && <p className="text-xs text-slate-400">Chưa có Ticket hỗ trợ nào.</p>}
            </div>
          </div>

          {/* Timeline tương tác (AC-10) */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-4">
              <Clock className="w-4 h-4 text-sky-600" /> Timeline tương tác ({interactions.length})
            </h2>
            <div className="space-y-3">
              {interactions.map((it) => (
                <div key={it.MaLSTT} className="border-l-2 border-emerald-500 pl-3.5 py-0.5 text-xs">
                  <div className="flex flex-wrap justify-between gap-2 text-slate-500">
                    <span className="font-semibold text-slate-800">
                      {CHANNEL_LABELS[it.HinhThucLienHe]} · {it.TenNV}
                    </span>
                    <span>{formatDateTime(it.ThoiGian)}</span>
                  </div>
                  <p className="text-slate-700 mt-0.5">{it.NoiDung}</p>
                  {it.KetQua && <p className="text-emerald-700 mt-0.5 font-medium">Kết quả: {it.KetQua}</p>}
                </div>
              ))}
              {interactions.length === 0 && <p className="text-xs text-slate-400">Chưa có lịch sử tương tác.</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
