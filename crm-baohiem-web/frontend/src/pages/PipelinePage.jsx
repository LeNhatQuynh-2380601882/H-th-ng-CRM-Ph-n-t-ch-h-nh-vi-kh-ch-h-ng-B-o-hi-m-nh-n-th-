import React, { useEffect, useState, useCallback } from 'react';
import {
  Kanban,
  Table2,
  Plus,
  CheckCircle2,
  XCircle,
  ArrowRight,
  X,
  Sparkles,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import {
  STAGE_ORDER,
  STAGE_LABELS,
  STAGE_ACCENTS,
  formatVND,
  formatDate,
} from '../utils/format';
import ConfirmModal from '../components/ConfirmModal';

export default function PipelinePage() {
  const [deals, setDeals] = useState([]);
  const [viewMode, setViewMode] = useState('kanban'); // kanban | table
  const [search, setSearch] = useState('');
  const [dragDealId, setDragDealId] = useState(null);

  // Options for creating deal
  const [options, setOptions] = useState({ products: [], leads: [], customers: [] });
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    targetType: 'lead',
    MaKHTN: '',
    MaKH: '',
    MaSP: '',
    PhiDuKien: '20000000',
    NgayDuKienHoanTat: '',
  });

  // Fail reason modal (FR-24, AC-06)
  const [failModal, setFailModal] = useState({ open: false, deal: null, reason: '', error: '' });

  // Close Deal modal (FR-25, Luồng 2 ACID)
  const [closeModal, setCloseModal] = useState({
    open: false,
    deal: null,
    NgayHieuLuc: new Date().toISOString().slice(0, 10),
    TanSuatDongPhi: 'Nam',
    PhiDinhKy: '',
    ThoiHan: '',
    loading: false,
    error: '',
  });

  const [banner, setBanner] = useState({ type: '', text: '' });

  const loadDeals = useCallback(async () => {
    const qs = new URLSearchParams();
    if (search.trim()) qs.set('search', search.trim());
    const res = await apiRequest(`/deals?${qs.toString()}`);
    setDeals(res.data || []);
  }, [search]);

  useEffect(() => {
    loadDeals();
  }, [loadDeals]);

  const loadCreateOptions = async () => {
    const [optRes, leadRes, khRes] = await Promise.all([
      apiRequest('/catalog/options'),
      apiRequest('/leads?limit=100'),
      apiRequest('/customers?limit=100'),
    ]);
    setOptions({
      products: (optRes.products || []).filter((p) => p.TrangThai === 'DangBan'),
      leads: (leadRes.data || []).filter((l) => l.TrangThai !== 'DaChuyenDoi'),
      customers: khRes.data || [],
    });
  };

  const showBanner = (type, text) => {
    setBanner({ type, text });
    setTimeout(() => setBanner({ type: '', text: '' }), 6000);
  };

  const handleStageChange = async (deal, targetStage) => {
    if (deal.GiaiDoanTuVan === targetStage || deal.KetQua === 'ThanhCong') return;

    if (targetStage === 'ChotThanhCong') {
      openCloseModal(deal);
      return;
    }
    if (targetStage === 'ThatBai') {
      setFailModal({ open: true, deal, reason: '', error: '' });
      return;
    }

    try {
      await apiRequest(`/deals/${deal.MaCoHoi}/stage`, {
        method: 'PATCH',
        body: { GiaiDoanTuVan: targetStage },
      });
      loadDeals();
    } catch (err) {
      showBanner('error', err.message);
    }
  };

  const submitFail = async () => {
    if (!failModal.reason.trim()) {
      setFailModal((prev) => ({ ...prev, error: 'Bắt buộc nhập Lý do thất bại trước khi xác nhận.' }));
      return;
    }
    try {
      await apiRequest(`/deals/${failModal.deal.MaCoHoi}/stage`, {
        method: 'PATCH',
        body: { GiaiDoanTuVan: 'ThatBai', LyDoThatBai: failModal.reason.trim() },
      });
      setFailModal({ open: false, deal: null, reason: '', error: '' });
      showBanner('success', `Đã chuyển cơ hội #${failModal.deal.MaCoHoi} sang Thất bại.`);
      loadDeals();
    } catch (err) {
      setFailModal((prev) => ({ ...prev, error: err.message }));
    }
  };

  const openCloseModal = (deal) => {
    setCloseModal({
      open: true,
      deal,
      NgayHieuLuc: new Date().toISOString().slice(0, 10),
      TanSuatDongPhi: 'Nam',
      PhiDinhKy: String(deal.PhiDuKien),
      ThoiHan: String(deal.SpThoiHan || 15),
      loading: false,
      error: '',
    });
  };

  const submitCloseDeal = async () => {
    setCloseModal((prev) => ({ ...prev, loading: true, error: '' }));
    try {
      const res = await apiRequest(`/deals/${closeModal.deal.MaCoHoi}/close`, {
        method: 'POST',
        body: {
          NgayHieuLuc: closeModal.NgayHieuLuc,
          TanSuatDongPhi: closeModal.TanSuatDongPhi,
          PhiDinhKy: Number(closeModal.PhiDinhKy),
          ThoiHan: Number(closeModal.ThoiHan),
        },
      });
      setCloseModal((prev) => ({ ...prev, open: false, loading: false }));
      showBanner('success', res.message);
      loadDeals();
    } catch (err) {
      setCloseModal((prev) => ({ ...prev, loading: false, error: err.message }));
    }
  };

  const handleCreateDeal = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/deals', {
        method: 'POST',
        body: {
          MaKHTN: createForm.targetType === 'lead' ? Number(createForm.MaKHTN) : null,
          MaKH: createForm.targetType === 'customer' ? Number(createForm.MaKH) : null,
          MaSP: Number(createForm.MaSP),
          PhiDuKien: Number(createForm.PhiDuKien),
          NgayDuKienHoanTat: createForm.NgayDuKienHoanTat || null,
        },
      });
      setShowCreate(false);
      showBanner('success', 'Đã tạo cơ hội bán hàng mới.');
      loadDeals();
    } catch (err) {
      showBanner('error', err.message);
    }
  };

  const nextActiveStage = (stage) => {
    const idx = STAGE_ORDER.indexOf(stage);
    if (idx >= 0 && idx < 3) return STAGE_ORDER[idx + 1];
    return null;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sales Pipeline (Cơ hội bán hàng)</h1>
          <p className="text-sm text-slate-500">
            Kéo thả hoặc chuyển giai đoạn tư vấn · Chốt thành công sẽ tự động phát hành hợp đồng (ACID)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="Tìm khách hàng, sản phẩm..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white w-52"
          />
          <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
            <button
              onClick={() => setViewMode('kanban')}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1 cursor-pointer ${
                viewMode === 'kanban' ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              <Kanban className="w-3.5 h-3.5" /> Kanban
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1 cursor-pointer ${
                viewMode === 'table' ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" /> Bảng
            </button>
          </div>
          <button
            onClick={() => {
              loadCreateOptions();
              setShowCreate(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Tạo cơ hội
          </button>
        </div>
      </div>

      {banner.text && (
        <div
          className={`px-4 py-3 rounded-xl text-sm font-medium border ${
            banner.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* KANBAN VIEW */}
      {viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3 items-start">
          {STAGE_ORDER.map((stage) => {
            const items = deals.filter((d) => d.GiaiDoanTuVan === stage);
            const totalFee = items.reduce((sum, d) => sum + Number(d.PhiDuKien || 0), 0);

            return (
              <div
                key={stage}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  const found = deals.find((d) => d.MaCoHoi === dragDealId);
                  setDragDealId(null);
                  if (found) handleStageChange(found, stage);
                }}
                className={`bg-slate-100/90 rounded-xl border border-slate-200 border-t-4 ${STAGE_ACCENTS[stage]} p-2.5 min-h-[420px]`}
              >
                <div className="mb-3 px-1">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-800">{STAGE_LABELS[stage]}</h3>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white text-slate-700 border border-slate-200">
                      {items.length}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{formatVND(totalFee)}</div>
                </div>

                <div className="space-y-2.5">
                  {items.map((d) => {
                    const nextStg = nextActiveStage(d.GiaiDoanTuVan);
                    return (
                      <div
                        key={d.MaCoHoi}
                        draggable={d.KetQua !== 'ThanhCong'}
                        onDragStart={() => setDragDealId(d.MaCoHoi)}
                        className="bg-white rounded-lg border border-slate-200 p-3 shadow-xs hover:shadow-md transition-shadow cursor-grab active:cursor-grabbing"
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="text-[11px] font-bold text-slate-400">#{d.MaCoHoi}</span>
                          {d.LoaiDoiTuong === 'Upsell' && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-purple-100 text-purple-700">
                              Upsell
                            </span>
                          )}
                          {d.MaHD && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">
                              #HD-{String(d.MaHD).padStart(4, '0')}
                            </span>
                          )}
                        </div>
                        <div className="font-semibold text-xs text-slate-900">{d.TenKhach}</div>
                        <div className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">{d.TenSP}</div>
                        <div className="text-xs font-bold text-emerald-700 mt-2">{formatVND(d.PhiDuKien)}</div>
                        <div className="text-[10px] text-slate-400 mt-1 flex justify-between">
                          <span>{d.TenNV}</span>
                          {d.NgayDuKienHoanTat && <span>DK: {formatDate(d.NgayDuKienHoanTat)}</span>}
                        </div>

                        {d.LyDoThatBai && (
                          <div className="mt-2 text-[10px] bg-rose-50 text-rose-700 p-1.5 rounded">
                            Lý do: {d.LyDoThatBai}
                          </div>
                        )}

                        {d.KetQua === 'DangXuLy' && (
                          <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap gap-1">
                            {nextStg && (
                              <button
                                onClick={() => handleStageChange(d, nextStg)}
                                title={`Chuyển sang ${STAGE_LABELS[nextStg]}`}
                                className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-sky-100 text-slate-700 hover:text-sky-800 text-[11px] font-medium cursor-pointer"
                              >
                                Bước tiếp <ArrowRight className="w-3 h-3" />
                              </button>
                            )}
                            <button
                              onClick={() => openCloseModal(d)}
                              className="w-full inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3" /> Chốt & Phát hành HĐ
                            </button>
                            <button
                              onClick={() => setFailModal({ open: true, deal: d, reason: '', error: '' })}
                              className="w-full inline-flex items-center justify-center gap-1 px-2 py-1 rounded text-rose-600 hover:bg-rose-50 text-[11px] cursor-pointer"
                            >
                              <XCircle className="w-3 h-3" /> Thất bại
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="p-3 text-left">Mã & Khách hàng</th>
                  <th className="p-3 text-left">Sản phẩm</th>
                  <th className="p-3 text-left">Giai đoạn</th>
                  <th className="p-3 text-right">Phí dự kiến</th>
                  <th className="p-3 text-left">Dự kiến chốt</th>
                  <th className="p-3 text-left">Phụ trách</th>
                  <th className="p-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {deals.map((d) => (
                  <tr key={d.MaCoHoi} className="hover:bg-slate-50">
                    <td className="p-3">
                      <div className="font-semibold text-slate-900">
                        #{d.MaCoHoi} · {d.TenKhach}
                      </div>
                      <div className="text-xs text-slate-400">{d.LoaiDoiTuong}</div>
                    </td>
                    <td className="p-3 text-xs text-slate-700">{d.TenSP}</td>
                    <td className="p-3">
                      <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                        {STAGE_LABELS[d.GiaiDoanTuVan]}
                      </span>
                    </td>
                    <td className="p-3 text-right font-semibold text-emerald-700">{formatVND(d.PhiDuKien)}</td>
                    <td className="p-3 text-xs text-slate-600">{formatDate(d.NgayDuKienHoanTat)}</td>
                    <td className="p-3 text-xs text-slate-600">{d.TenNV}</td>
                    <td className="p-3 text-right">
                      {d.KetQua === 'DangXuLy' ? (
                        <button
                          onClick={() => openCloseModal(d)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer"
                        >
                          Chốt & Phát hành HĐ
                        </button>
                      ) : d.MaHD ? (
                        <span className="text-xs font-semibold text-emerald-700">
                          HĐ #HD-{String(d.MaHD).padStart(4, '0')}
                        </span>
                      ) : (
                        <span className="text-xs text-rose-600">{d.LyDoThatBai}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Tạo cơ hội mới (FR-20) */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">Tạo cơ hội bán hàng mới</h3>
              <button onClick={() => setShowCreate(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleCreateDeal} className="space-y-3 text-sm">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCreateForm({ ...createForm, targetType: 'lead' })}
                  className={`flex-1 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                    createForm.targetType === 'lead'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'border-slate-300 text-slate-700'
                  }`}
                >
                  Từ Lead tiềm năng
                </button>
                <button
                  type="button"
                  onClick={() => setCreateForm({ ...createForm, targetType: 'customer' })}
                  className={`flex-1 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                    createForm.targetType === 'customer'
                      ? 'bg-purple-600 text-white border-purple-600'
                      : 'border-slate-300 text-slate-700'
                  }`}
                >
                  Bán thêm (Khách cũ)
                </button>
              </div>

              {createForm.targetType === 'lead' ? (
                <select
                  required
                  value={createForm.MaKHTN}
                  onChange={(e) => setCreateForm({ ...createForm, MaKHTN: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                >
                  <option value="">-- Chọn Lead --</option>
                  {options.leads.map((l) => (
                    <option key={l.MaKHTN} value={l.MaKHTN}>
                      #{l.MaKHTN} · {l.HoTen} ({l.NhuCauBH})
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  required
                  value={createForm.MaKH}
                  onChange={(e) => setCreateForm({ ...createForm, MaKH: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                >
                  <option value="">-- Chọn Khách hàng hiện hữu --</option>
                  {options.customers.map((kh) => (
                    <option key={kh.MaKH} value={kh.MaKH}>
                      #KH-{kh.MaKH} · {kh.HoTen}
                    </option>
                  ))}
                </select>
              )}

              <select
                required
                value={createForm.MaSP}
                onChange={(e) => setCreateForm({ ...createForm, MaSP: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                <option value="">-- Chọn sản phẩm bảo hiểm --</option>
                {options.products.map((p) => (
                  <option key={p.MaSP} value={p.MaSP}>
                    {p.TenSP} ({p.LoaiSP} · {p.ThoiHan} năm)
                  </option>
                ))}
              </select>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Phí dự kiến (VNĐ/năm) *</label>
                <input
                  type="number"
                  min={100000}
                  required
                  value={createForm.PhiDuKien}
                  onChange={(e) => setCreateForm({ ...createForm, PhiDuKien: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Ngày dự kiến hoàn tất</label>
                <input
                  type="date"
                  value={createForm.NgayDuKienHoanTat}
                  onChange={(e) => setCreateForm({ ...createForm, NgayDuKienHoanTat: e.target.value })}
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
                  Tạo cơ hội
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Lý do thất bại (FR-24, AC-06) */}
      <ConfirmModal
        open={failModal.open}
        danger
        title={`Đánh dấu thất bại cho cơ hội #${failModal.deal?.MaCoHoi}`}
        message="Theo quy định DR-05 & AC-06, bắt buộc nhập lý do thất bại để phục vụ phân tích hành vi."
        confirmText="Xác nhận thất bại"
        onConfirm={submitFail}
        onCancel={() => setFailModal({ open: false, deal: null, reason: '', error: '' })}
      >
        <div className="mt-3 space-y-2">
          <textarea
            rows={3}
            placeholder="Nhập lý do thất bại..."
            value={failModal.reason}
            onChange={(e) => setFailModal({ ...failModal, reason: e.target.value, error: '' })}
            className="w-full border border-slate-300 rounded-lg p-2.5 text-sm"
          />
          {failModal.error && <div className="text-xs text-rose-600">{failModal.error}</div>}
        </div>
      </ConfirmModal>

      {/* Modal Chốt thành công & Phát hành hợp đồng (Luồng 2 ACID · UI-R3) */}
      <ConfirmModal
        open={closeModal.open}
        title="Chốt thành công & Phát hành hợp đồng (ACID)"
        message={`Xác nhận chốt cơ hội #${closeModal.deal?.MaCoHoi} cho ${closeModal.deal?.TenKhach} — Gói: ${closeModal.deal?.TenSP}. Hệ thống sẽ tự động chuyển đổi khách hàng (nếu từ Lead), phát hành hợp đồng và tạo lịch nhắc đóng phí.`}
        confirmText="Xác nhận phát hành hợp đồng"
        loading={closeModal.loading}
        onConfirm={submitCloseDeal}
        onCancel={() => setCloseModal((prev) => ({ ...prev, open: false }))}
      >
        <div className="mt-3 bg-emerald-50/70 border border-emerald-200 rounded-lg p-3 space-y-2.5 text-xs">
          <div className="font-semibold text-emerald-900 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Thông số phát hành hợp đồng:
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-slate-600 mb-1">Ngày hiệu lực</label>
              <input
                type="date"
                value={closeModal.NgayHieuLuc}
                onChange={(e) => setCloseModal({ ...closeModal, NgayHieuLuc: e.target.value })}
                className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Tần suất đóng phí</label>
              <select
                value={closeModal.TanSuatDongPhi}
                onChange={(e) => setCloseModal({ ...closeModal, TanSuatDongPhi: e.target.value })}
                className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white"
              >
                <option value="Nam">Hàng năm</option>
                <option value="Quy">Hàng quý</option>
                <option value="Thang">Hàng tháng</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Phí định kỳ (VNĐ)</label>
              <input
                type="number"
                min={100000}
                value={closeModal.PhiDinhKy}
                onChange={(e) => setCloseModal({ ...closeModal, PhiDinhKy: e.target.value })}
                className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Thời hạn (năm)</label>
              <input
                type="number"
                min={1}
                value={closeModal.ThoiHan}
                onChange={(e) => setCloseModal({ ...closeModal, ThoiHan: e.target.value })}
                className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white"
              />
            </div>
          </div>
          {closeModal.error && <div className="text-rose-600 font-medium">{closeModal.error}</div>}
        </div>
      </ConfirmModal>
    </div>
  );
}
