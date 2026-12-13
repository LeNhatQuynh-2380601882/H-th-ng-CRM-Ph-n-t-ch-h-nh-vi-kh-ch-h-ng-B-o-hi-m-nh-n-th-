import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, Star, Eye } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatVND, CUSTOMER_STATUS_LABELS } from '../utils/format';

export default function CustomersPage() {
  const { isManager } = useAuth();
  const [customers, setCustomers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [agents, setAgents] = useState([]);
  const [filters, setFilters] = useState({ search: '', trangThai: '', maNV: '', page: 1 });

  const loadCustomers = useCallback(async () => {
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) qs.set(k, String(v));
    });
    const res = await apiRequest(`/customers?${qs.toString()}`);
    setCustomers(res.data || []);
    setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
  }, [filters]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  useEffect(() => {
    if (isManager) {
      apiRequest('/catalog/options').then((r) => setAgents(r.agents || [])).catch(() => {});
    }
  }, [isManager]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Khách hàng chính thức</h1>
        <p className="text-sm text-slate-500">
          Quản lý hồ sơ khách hàng đã phát hành hợp đồng và đánh dấu tiềm năng tái tục / bán thêm
        </p>
      </div>

      {/* Filters (FR-15) */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm theo tên, SĐT, email, địa chỉ..."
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
          <option value="DangHieuLuc">Đang hiệu lực</option>
          <option value="TiemNangTaiTuc">Tiềm năng tái tục</option>
        </select>
        {isManager && (
          <select
            value={filters.maNV}
            onChange={(e) => setFilters({ ...filters, maNV: e.target.value, page: 1 })}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
          >
            <option value="">Tất cả tư vấn viên</option>
            {agents.map((a) => (
              <option key={a.MaNV} value={a.MaNV}>
                {a.HoTen}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="p-3 text-left">Mã KH & Họ tên</th>
                <th className="p-3 text-left">Liên hệ</th>
                <th className="p-3 text-left">Trạng thái</th>
                <th className="p-3 text-right">Số HĐ</th>
                <th className="p-3 text-right">Tổng phí / năm</th>
                <th className="p-3 text-left">Chăm sóc</th>
                <th className="p-3 text-right">Hồ sơ 360°</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {customers.map((kh) => (
                <tr key={kh.MaKH} className="hover:bg-slate-50/80">
                  <td className="p-3">
                    <div className="font-semibold text-slate-900">
                      <span className="text-emerald-700 mr-1">#KH-{kh.MaKH}</span> {kh.HoTen}
                    </div>
                    <div className="text-xs text-slate-400">
                      Ngày sinh: {formatDate(kh.NgaySinh)} {kh.MaKHTN ? `· Nguồn Lead #${kh.MaKHTN}` : ''}
                    </div>
                  </td>
                  <td className="p-3 text-xs">
                    <div className="text-slate-700">{kh.SoDienThoai || '—'}</div>
                    <div className="text-slate-400">{kh.Email || '—'}</div>
                  </td>
                  <td className="p-3">
                    {kh.TrangThai === 'TiemNangTaiTuc' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" /> {CUSTOMER_STATUS_LABELS.TiemNangTaiTuc}
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">
                        {CUSTOMER_STATUS_LABELS.DangHieuLuc}
                      </span>
                    )}
                  </td>
                  <td className="p-3 text-right font-semibold">{kh.SoHopDong}</td>
                  <td className="p-3 text-right font-medium text-slate-800">{formatVND(kh.TongPhi)}</td>
                  <td className="p-3 text-xs text-slate-700">{kh.TenNV}</td>
                  <td className="p-3 text-right">
                    <Link
                      to={`/customers/${kh.MaKH}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                    >
                      <Eye className="w-3.5 h-3.5" /> Hồ sơ 360°
                    </Link>
                  </td>
                </tr>
              ))}
              {customers.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    Chưa có khách hàng nào phù hợp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span>
            Tổng <strong>{pagination.total}</strong> khách hàng · Trang {pagination.page}/{pagination.totalPages}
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
    </div>
  );
}
