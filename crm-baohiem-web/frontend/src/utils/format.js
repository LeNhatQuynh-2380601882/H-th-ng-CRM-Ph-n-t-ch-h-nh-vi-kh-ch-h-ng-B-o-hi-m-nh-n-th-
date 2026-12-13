export function formatVND(amount) {
  const num = Number(amount || 0);
  return `${num.toLocaleString('vi-VN')} ₫`;
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const clean = String(dateStr).slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const s = String(dateStr).replace('T', ' ');
  const datePart = formatDate(s.slice(0, 10));
  const timePart = s.slice(11, 16);
  return timePart ? `${datePart} ${timePart}` : datePart;
}

export const ROLE_LABELS = {
  Admin: 'Quản trị viên',
  QuanLy: 'Quản lý',
  TuVanVien: 'Tư vấn viên',
};

export const NHU_CAU_LABELS = {
  TichLuy: 'Tích lũy',
  GiaoDuc: 'Giáo dục',
  HuuTri: 'Hưu trí',
  YTe: 'Y tế',
};

export const MUC_DO_LABELS = {
  Nong: 'Nóng',
  Am: 'Ấm',
  Lanh: 'Lạnh',
};

export const MUC_DO_COLORS = {
  Nong: 'bg-rose-100 text-rose-700 border-rose-200',
  Am: 'bg-amber-100 text-amber-700 border-amber-200',
  Lanh: 'bg-sky-100 text-sky-700 border-sky-200',
};

export const LEAD_STATUS_LABELS = {
  Moi: 'Mới',
  DangTuVan: 'Đang tư vấn',
  DaChuyenDoi: 'Đã chuyển đổi',
  ThatBai: 'Thất bại',
};

export const LEAD_STATUS_COLORS = {
  Moi: 'bg-blue-100 text-blue-700',
  DangTuVan: 'bg-indigo-100 text-indigo-700',
  DaChuyenDoi: 'bg-emerald-100 text-emerald-700',
  ThatBai: 'bg-slate-200 text-slate-600',
};

export const CUSTOMER_STATUS_LABELS = {
  DangHieuLuc: 'Đang hiệu lực',
  TiemNangTaiTuc: 'Tiềm năng tái tục',
};

export const STAGE_ORDER = [
  'KhaoSatNhuCau',
  'TrinhBayMinhHoa',
  'NopHoSoYCBH',
  'ThamDinh',
  'ChotThanhCong',
  'ThatBai',
];

export const STAGE_LABELS = {
  KhaoSatNhuCau: 'Khảo sát nhu cầu',
  TrinhBayMinhHoa: 'Trình bày minh họa',
  NopHoSoYCBH: 'Nộp hồ sơ YCBH',
  ThamDinh: 'Thẩm định',
  ChotThanhCong: 'Chốt thành công',
  ThatBai: 'Thất bại',
};

export const STAGE_ACCENTS = {
  KhaoSatNhuCau: 'border-t-sky-500',
  TrinhBayMinhHoa: 'border-t-indigo-500',
  NopHoSoYCBH: 'border-t-violet-500',
  ThamDinh: 'border-t-amber-500',
  ChotThanhCong: 'border-t-emerald-500',
  ThatBai: 'border-t-rose-500',
};

export const CONTRACT_STATUS_LABELS = {
  HieuLuc: 'Hiệu lực',
  ChoDongPhi: 'Chờ đóng phí',
  MatHieuLuc: 'Mất hiệu lực',
  DaHuy: 'Đã hủy',
};

export const CONTRACT_STATUS_COLORS = {
  HieuLuc: 'bg-emerald-100 text-emerald-700',
  ChoDongPhi: 'bg-amber-100 text-amber-800',
  MatHieuLuc: 'bg-rose-100 text-rose-700',
  DaHuy: 'bg-slate-200 text-slate-600',
};

export const ALERT_COLOR_STYLES = {
  red: 'bg-rose-100 text-rose-800 border border-rose-300 font-semibold',
  yellow: 'bg-amber-100 text-amber-800 border border-amber-300 font-medium',
  green: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  gray: 'bg-slate-100 text-slate-500 border border-slate-200',
};

export const CHANNEL_LABELS = {
  GoiDien: 'Gọi điện',
  GapTrucTiep: 'Gặp trực tiếp',
  Zalo: 'Zalo',
  Email: 'Email',
};

export const APPT_STATUS_LABELS = {
  SapToi: 'Sắp tới',
  HoanThanh: 'Hoàn thành',
  Huy: 'Đã hủy',
};

export const TICKET_STATUS_LABELS = {
  TiepNhan: 'Tiếp nhận',
  DangXuLy: 'Đang xử lý',
  DaGiaiQuyet: 'Đã giải quyết',
};

export const TICKET_STATUS_COLORS = {
  TiepNhan: 'bg-blue-100 text-blue-700',
  DangXuLy: 'bg-amber-100 text-amber-800',
  DaGiaiQuyet: 'bg-emerald-100 text-emerald-700',
};
