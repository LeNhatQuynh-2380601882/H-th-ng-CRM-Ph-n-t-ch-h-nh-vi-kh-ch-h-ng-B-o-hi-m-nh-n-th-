import React, { useEffect, useState, useCallback } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  UserPlus,
  TrendingUp,
  Wallet,
  BellRing,
  Download,
  Filter,
  RefreshCw,
} from 'lucide-react';
import { apiRequest, downloadCsv } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatVND, NHU_CAU_LABELS, STAGE_LABELS } from '../utils/format';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

export default function DashboardPage() {
  const { isManager } = useAuth();
  const [data, setData] = useState(null);
  const [agents, setAgents] = useState([]);
  const [filters, setFilters] = useState({ from: '', to: '', maNV: '', dueDays: 30 });
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (filters.from) qs.set('from', filters.from);
      if (filters.to) qs.set('to', filters.to);
      if (filters.maNV) qs.set('maNV', filters.maNV);
      if (filters.dueDays) qs.set('dueDays', String(filters.dueDays));
      const res = await apiRequest(`/dashboard?${qs.toString()}`);
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (isManager) {
      apiRequest('/catalog/options')
        .then((res) => setAgents(res.agents || []))
        .catch(() => {});
    }
  }, [isManager]);

  const handleExport = async () => {
    const qs = new URLSearchParams();
    if (filters.from) qs.set('from', filters.from);
    if (filters.to) qs.set('to', filters.to);
    if (filters.maNV) qs.set('maNV', filters.maNV);
    if (filters.dueDays) qs.set('dueDays', String(filters.dueDays));
    await downloadCsv(`/dashboard/export-csv?${qs.toString()}`);
  };

  const kpis = data?.kpis || {};
  const funnel = data?.funnel || [];
  const maxFunnel = Math.max(1, ...funnel.map((f) => f.soLuong));

  const needBarData = {
    labels: (data?.leadsByNeed || []).map((r) => NHU_CAU_LABELS[r.NhuCauBH] || r.NhuCauBH),
    datasets: [
      {
        label: 'Số lượng Lead',
        data: (data?.leadsByNeed || []).map((r) => r.soLuong),
        backgroundColor: ['#0ea5e9', '#8b5cf6', '#f59e0b', '#10b981'],
        borderRadius: 8,
      },
    ],
  };

  const productDoughnutData = {
    labels: (data?.revenueByProduct || []).map((r) => r.TenSP),
    datasets: [
      {
        data: (data?.revenueByProduct || []).map((r) => r.doanhThu),
        backgroundColor: ['#10b981', '#0ea5e9', '#6366f1', '#f59e0b', '#ec4899'],
        borderWidth: 2,
        borderColor: '#ffffff',
      },
    ],
  };

  return (
    <div className="space-y-6">
      {/* Header + Filters (FR-45) */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard BI & Phân tích hành vi</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {isManager
              ? 'Số liệu tổng hợp toàn doanh nghiệp (có thể lọc theo tư vấn viên và thời gian)'
              : 'Thống kê hiệu quả kinh doanh cá nhân của bạn'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm mới
          </button>
          {isManager && (
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Xuất báo cáo CSV/Excel
            </button>
          )}
        </div>
      </div>

      {/* Filter bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-end gap-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mr-2 self-center">
          <Filter className="w-4 h-4 text-emerald-600" /> Bộ lọc:
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Từ ngày</label>
          <input
            type="date"
            value={filters.from}
            onChange={(e) => setFilters({ ...filters, from: e.target.value })}
            className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Đến ngày</label>
          <input
            type="date"
            value={filters.to}
            onChange={(e) => setFilters({ ...filters, to: e.target.value })}
            className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
          />
        </div>
        {isManager && (
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Tư vấn viên</label>
            <select
              value={filters.maNV}
              onChange={(e) => setFilters({ ...filters, maNV: e.target.value })}
              className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
            >
              <option value="">Toàn công ty</option>
              {agents.map((a) => (
                <option key={a.MaNV} value={a.MaNV}>
                  {a.HoTen}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Ngưỡng nhắc phí (ngày)</label>
          <input
            type="number"
            min={1}
            max={180}
            value={filters.dueDays}
            onChange={(e) => setFilters({ ...filters, dueDays: Number(e.target.value) || 30 })}
            className="w-24 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
          />
        </div>
        {(filters.from || filters.to || filters.maNV) && (
          <button
            onClick={() => setFilters({ from: '', to: '', maNV: '', dueDays: 30 })}
            className="text-xs text-rose-600 hover:underline pb-2 cursor-pointer"
          >
            Xóa lọc
          </button>
        )}
      </div>

      {/* 4 KPI Cards (FR-42) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Lead mới trong tháng</span>
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{kpis.leadMoiTrongThang ?? 0}</div>
          <div className="text-xs text-slate-500 mt-1">Tổng Lead trong kỳ: {kpis.totalLeads ?? 0}</div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Tỷ lệ chuyển đổi Lead → HĐ</span>
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-emerald-600 mt-2">{kpis.tyLeChuyenDoi ?? 0}%</div>
          <div className="text-xs text-slate-500 mt-1">
            {kpis.convertedWithContract ?? 0} Lead đã có hợp đồng
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Tổng doanh thu phí bảo hiểm</span>
            <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{formatVND(kpis.tongDoanhThuPhi)}</div>
          <div className="text-xs text-slate-500 mt-1">{kpis.tongSoHopDong ?? 0} hợp đồng hiệu lực</div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              HĐ sắp đến hạn ({kpis.dueDays ?? 30} ngày)
            </span>
            <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <BellRing className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-rose-600 mt-2">{kpis.hopDongSapDenHan ?? 0}</div>
          <div className="text-xs text-slate-500 mt-1">Cần ưu tiên liên hệ nhắc phí</div>
        </div>
      </div>

      {/* Charts Row: Funnel (FR-43) + Leads by Need (FR-44) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Biểu đồ phễu chuyển đổi */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Phễu chuyển đổi cơ hội bán hàng (Sales Funnel)
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Số lượng cơ hội và giá trị phí dự kiến theo từng giai đoạn tư vấn
          </p>
          <div className="space-y-3">
            {funnel.map((item, idx) => {
              const pct = Math.max(8, Math.round((item.soLuong / maxFunnel) * 100));
              const prevCount = idx > 0 ? funnel[idx - 1].soLuong : null;
              const dropRate =
                prevCount && prevCount > 0 && item.stage !== 'ThatBai'
                  ? Math.round((item.soLuong / prevCount) * 100)
                  : null;
              const barColor =
                item.stage === 'ChotThanhCong'
                  ? 'bg-emerald-500'
                  : item.stage === 'ThatBai'
                  ? 'bg-rose-400'
                  : 'bg-sky-500';
              return (
                <div key={item.stage}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700">{STAGE_LABELS[item.stage]}</span>
                    <span className="text-slate-600">
                      <strong>{item.soLuong}</strong> cơ hội · {formatVND(item.tongPhi)}
                      {dropRate !== null && (
                        <span className="text-slate-400 ml-1">({dropRate}% so với bước trước)</span>
                      )}
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                    <div
                      className={`h-3 rounded-full transition-all duration-500 ${barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Biểu đồ cột: Lead theo NhuCauBH */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Phân bố khách hàng tiềm năng theo Nhu cầu bảo hiểm
          </h2>
          <p className="text-xs text-slate-500 mb-4">Phân khúc hành vi theo trụ cột Differentiate</p>
          <div className="h-64">
            <Bar
              data={needBarData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
              }}
            />
          </div>
        </div>
      </div>

      {/* Row 2: Revenue by Product (Doughnut) + Campaign Effectiveness Table */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Tỷ trọng doanh thu theo gói sản phẩm
          </h2>
          <p className="text-xs text-slate-500 mb-4">Tổng phí định kỳ của hợp đồng phát hành</p>
          <div className="h-64 flex items-center justify-center">
            {(data?.revenueByProduct || []).length > 0 ? (
              <Doughnut
                data={productDoughnutData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } },
                }}
              />
            ) : (
              <span className="text-sm text-slate-400">Chưa có dữ liệu doanh thu trong kỳ</span>
            )}
          </div>
        </div>

        <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200 p-5 shadow-xs overflow-hidden">
          <h2 className="text-base font-semibold text-slate-900 mb-1">Hiệu quả chiến dịch tiếp thị</h2>
          <p className="text-xs text-slate-500 mb-4">
            Số lượng Lead, hợp đồng chuyển đổi và doanh thu mang lại theo từng chiến dịch
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2 pr-3">Chiến dịch</th>
                  <th className="py-2 px-3">Kênh</th>
                  <th className="py-2 px-3 text-right">Lead</th>
                  <th className="py-2 px-3 text-right">Hợp đồng</th>
                  <th className="py-2 pl-3 text-right">Doanh thu phí</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.campaignPerformance || []).map((c) => (
                  <tr key={c.MaCD} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-medium text-slate-800">{c.TenCD}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">{c.KenhTiepCan}</td>
                    <td className="py-2.5 px-3 text-right font-semibold">{c.soLead}</td>
                    <td className="py-2.5 px-3 text-right text-emerald-600 font-semibold">{c.soHopDong}</td>
                    <td className="py-2.5 pl-3 text-right font-medium">{formatVND(c.doanhThu)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
