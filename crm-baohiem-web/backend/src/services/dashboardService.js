const { isManager } = require('../middleware/rbac');

const PIPELINE_STAGES = [
  'KhaoSatNhuCau',
  'TrinhBayMinhHoa',
  'NopHoSoYCBH',
  'ThamDinh',
  'ChotThanhCong',
  'ThatBai',
];

function getDashboardData(db, user, filters = {}) {
  const { from, to, maNV, dueDays = 30 } = filters;
  const manager = isManager(user);
  const scopedMaNV = manager ? (maNV ? Number(maNV) : null) : user.MaNV;

  const now = new Date();
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01 00:00:00`;
  const fromDate = from ? `${from} 00:00:00` : null;
  const toDate = to ? `${to} 23:59:59` : null;

  // Helper build WHERE
  const buildLeadWhere = (alias = 'l') => {
    const conds = [];
    const params = [];
    if (scopedMaNV) {
      conds.push(`${alias}.MaNV = ?`);
      params.push(scopedMaNV);
    }
    if (fromDate) {
      conds.push(`${alias}.NgayTao >= ?`);
      params.push(fromDate);
    }
    if (toDate) {
      conds.push(`${alias}.NgayTao <= ?`);
      params.push(toDate);
    }
    return { where: conds.length ? `WHERE ${conds.join(' AND ')}` : '', params };
  };

  // 1. KPI: Lead mới trong tháng
  const newLeadConds = ["TrangThai = 'Moi'", 'NgayTao >= ?'];
  const newLeadParams = [monthStart];
  if (scopedMaNV) {
    newLeadConds.push('MaNV = ?');
    newLeadParams.push(scopedMaNV);
  }
  const leadMoiTrongThang = db
    .prepare(`SELECT COUNT(*) AS cnt FROM KHACH_HANG_TIEM_NANG WHERE ${newLeadConds.join(' AND ')}`)
    .get(...newLeadParams).cnt;

  // 2. KPI: Tỷ lệ chuyển đổi Lead sang hợp đồng (%)
  const leadFilter = buildLeadWhere('l');
  const totalLeads = db
    .prepare(`SELECT COUNT(*) AS cnt FROM KHACH_HANG_TIEM_NANG l ${leadFilter.where}`)
    .get(...leadFilter.params).cnt;

  const convertedConds = ["l.TrangThai = 'DaChuyenDoi'"];
  const convertedParams = [];
  if (scopedMaNV) {
    convertedConds.push('l.MaNV = ?');
    convertedParams.push(scopedMaNV);
  }
  if (fromDate) {
    convertedConds.push('l.NgayTao >= ?');
    convertedParams.push(fromDate);
  }
  if (toDate) {
    convertedConds.push('l.NgayTao <= ?');
    convertedParams.push(toDate);
  }
  const convertedWithContract = db
    .prepare(`
      SELECT COUNT(DISTINCT l.MaKHTN) AS cnt
      FROM KHACH_HANG_TIEM_NANG l
      JOIN KHACH_HANG kh ON kh.MaKHTN = l.MaKHTN
      JOIN HOP_DONG_BAO_HIEM hd ON hd.MaKH = kh.MaKH AND hd.TrangThai != 'DaHuy'
      WHERE ${convertedConds.join(' AND ')}
    `)
    .get(...convertedParams).cnt;

  const tyLeChuyenDoi = totalLeads > 0 ? Number(((convertedWithContract / totalLeads) * 100).toFixed(1)) : 0;

  // 3. KPI: Tổng doanh thu phí bảo hiểm (PhiDinhKy của hợp đồng phát hành trong kỳ, trừ DaHuy)
  const hdConds = ["hd.TrangThai != 'DaHuy'"];
  const hdParams = [];
  if (scopedMaNV) {
    hdConds.push('kh.MaNV = ?');
    hdParams.push(scopedMaNV);
  }
  if (from) {
    hdConds.push('hd.NgayHieuLuc >= ?');
    hdParams.push(from);
  }
  if (to) {
    hdConds.push('hd.NgayHieuLuc <= ?');
    hdParams.push(to);
  }
  const revRow = db
    .prepare(`
      SELECT COALESCE(SUM(hd.PhiDinhKy), 0) AS total, COUNT(*) AS cnt
      FROM HOP_DONG_BAO_HIEM hd
      JOIN KHACH_HANG kh ON kh.MaKH = hd.MaKH
      WHERE ${hdConds.join(' AND ')}
    `)
    .get(...hdParams);

  // 4. KPI: Hợp đồng sắp đến hạn đóng phí (trong N ngày tới hoặc đã quá hạn nhưng chưa hủy/mất hiệu lực)
  const dueLimitDate = new Date();
  dueLimitDate.setDate(dueLimitDate.getDate() + Number(dueDays));
  const dueLimitStr = dueLimitDate.toISOString().slice(0, 10);

  const dueConds = ["hd.TrangThai IN ('HieuLuc', 'ChoDongPhi')", 'hd.KyDongPhiTiepTheo <= ?'];
  const dueParams = [dueLimitStr];
  if (scopedMaNV) {
    dueConds.push('kh.MaNV = ?');
    dueParams.push(scopedMaNV);
  }
  const hopDongSapDenHan = db
    .prepare(`
      SELECT COUNT(*) AS cnt
      FROM HOP_DONG_BAO_HIEM hd
      JOIN KHACH_HANG kh ON kh.MaKH = hd.MaKH
      WHERE ${dueConds.join(' AND ')}
    `)
    .get(...dueParams).cnt;

  // Các biểu đồ chi tiết (Admin/Quản lý xem toàn bộ; TVV cũng thấy tổng quan phạm vi của mình nếu cần)
  // Biểu đồ phễu: số cơ hội theo giai đoạn
  const dealConds = [];
  const dealParams = [];
  if (scopedMaNV) {
    dealConds.push('MaNV = ?');
    dealParams.push(scopedMaNV);
  }
  if (fromDate) {
    dealConds.push('NgayTao >= ?');
    dealParams.push(fromDate);
  }
  if (toDate) {
    dealConds.push('NgayTao <= ?');
    dealParams.push(toDate);
  }
  const dealWhere = dealConds.length ? `WHERE ${dealConds.join(' AND ')}` : '';
  const stageRows = db
    .prepare(`
      SELECT GiaiDoanTuVan, COUNT(*) AS soLuong, COALESCE(SUM(PhiDuKien), 0) AS tongPhi
      FROM CO_HOI_BAN_HANG
      ${dealWhere}
      GROUP BY GiaiDoanTuVan
    `)
    .all(...dealParams);

  const stageMap = Object.fromEntries(stageRows.map((r) => [r.GiaiDoanTuVan, r]));
  const funnel = PIPELINE_STAGES.map((stage) => ({
    stage,
    soLuong: stageMap[stage]?.soLuong || 0,
    tongPhi: stageMap[stage]?.tongPhi || 0,
  }));

  // Biểu đồ cột: Lead theo NhuCauBH
  const leadsByNeed = db
    .prepare(`
      SELECT l.NhuCauBH, COUNT(*) AS soLuong
      FROM KHACH_HANG_TIEM_NANG l
      ${leadFilter.where}
      GROUP BY l.NhuCauBH
    `)
    .all(...leadFilter.params);

  // Biểu đồ tròn: Tỷ trọng doanh thu theo sản phẩm
  const revenueByProduct = db
    .prepare(`
      SELECT sp.MaSP, sp.TenSP, sp.LoaiSP,
             COUNT(hd.MaHD) AS soHopDong,
             COALESCE(SUM(hd.PhiDinhKy), 0) AS doanhThu
      FROM HOP_DONG_BAO_HIEM hd
      JOIN KHACH_HANG kh ON kh.MaKH = hd.MaKH
      JOIN SAN_PHAM_BAO_HIEM sp ON sp.MaSP = hd.MaSP
      WHERE ${hdConds.join(' AND ')}
      GROUP BY sp.MaSP
      ORDER BY doanhThu DESC
    `)
    .all(...hdParams);

  // Hiệu quả chiến dịch (chủ yếu cho Admin/Quản lý)
  const campaignPerformance = db
    .prepare(`
      SELECT cd.MaCD, cd.TenCD, cd.KenhTiepCan, cd.TrangThai,
             COUNT(DISTINCT l.MaKHTN) AS soLead,
             COUNT(DISTINCT hd.MaHD) AS soHopDong,
             COALESCE(SUM(DISTINCT hd.PhiDinhKy), 0) AS doanhThu
      FROM CHIEN_DICH_TIEP_THI cd
      LEFT JOIN KHACH_HANG_TIEM_NANG l ON l.MaCD = cd.MaCD ${scopedMaNV ? 'AND l.MaNV = ?' : ''}
      LEFT JOIN KHACH_HANG kh ON kh.MaKHTN = l.MaKHTN
      LEFT JOIN HOP_DONG_BAO_HIEM hd ON hd.MaKH = kh.MaKH AND hd.TrangThai != 'DaHuy'
      GROUP BY cd.MaCD
      ORDER BY soLead DESC
    `)
    .all(...(scopedMaNV ? [scopedMaNV] : []));

  return {
    scope: manager ? (scopedMaNV ? 'agent' : 'company') : 'self',
    kpis: {
      leadMoiTrongThang,
      totalLeads,
      convertedWithContract,
      tyLeChuyenDoi,
      tongDoanhThuPhi: revRow.total,
      tongSoHopDong: revRow.cnt,
      hopDongSapDenHan,
      dueDays: Number(dueDays),
    },
    funnel,
    leadsByNeed,
    revenueByProduct,
    campaignPerformance,
  };
}

module.exports = { getDashboardData };
