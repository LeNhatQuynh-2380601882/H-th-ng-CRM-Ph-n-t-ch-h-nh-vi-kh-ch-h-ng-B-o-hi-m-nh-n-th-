const express = require('express');
const { getDb } = require('../db/database');
const { authenticate } = require('../middleware/auth');
const { requireRoles } = require('../middleware/rbac');
const { getDashboardData } = require('../services/dashboardService');

const router = express.Router();
router.use(authenticate);

// FR-42, FR-43, FR-44, FR-45: Dữ liệu Dashboard BI
router.get('/', (req, res) => {
  const { from, to, maNV, dueDays } = req.query;
  const data = getDashboardData(getDb(), req.user, {
    from,
    to,
    maNV,
    dueDays: dueDays ? Number(dueDays) : 30,
  });
  return res.json(data);
});

// FR-45: Xuất báo cáo BI ra CSV (UTF-8 BOM mở trực tiếp bằng Excel tiếng Việt không lỗi font)
router.get('/export-csv', requireRoles('Admin', 'QuanLy'), (req, res) => {
  const { from, to, maNV, dueDays } = req.query;
  const data = getDashboardData(getDb(), req.user, {
    from,
    to,
    maNV,
    dueDays: dueDays ? Number(dueDays) : 30,
  });

  const lines = [
    'BÁO CÁO TỔNG HỢP CRM BẢO HIỂM NHÂN THỌ (IS017)',
    '',
    'CHỈ SỐ KPI,GIÁ TRỊ',
    `Lead mới trong tháng,${data.kpis.leadMoiTrongThang}`,
    `Tổng số Lead trong kỳ,${data.kpis.totalLeads}`,
    `Số Lead đã chuyển đổi có hợp đồng,${data.kpis.convertedWithContract}`,
    `Tỷ lệ chuyển đổi Lead sang hợp đồng (%),${data.kpis.tyLeChuyenDoi}%`,
    `Tổng doanh thu phí bảo hiểm (VNĐ),${data.kpis.tongDoanhThuPhi}`,
    `Hợp đồng sắp đến hạn đóng phí (${data.kpis.dueDays} ngày),${data.kpis.hopDongSapDenHan}`,
    '',
    'DOANH THU THEO SẢN PHẨM,LOẠI,SỐ HỢP ĐỒNG,DOANH THU (VNĐ)',
    ...data.revenueByProduct.map(
      (r) => `"${r.TenSP}","${r.LoaiSP}",${r.soHopDong},${r.doanhThu}`
    ),
    '',
    'HIỆU QUẢ CHIẾN DỊCH,KÊNH,TRẠNG THÁI,SỐ LEAD,SỐ HỢP ĐỒNG,DOANH THU (VNĐ)',
    ...data.campaignPerformance.map(
      (c) => `"${c.TenCD}","${c.KenhTiepCan}","${c.TrangThai}",${c.soLead},${c.soHopDong},${c.doanhThu}`
    ),
  ];

  const bom = '\uFEFF';
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="bao-cao-crm-baohiem.csv"');
  return res.send(bom + lines.join('\r\n'));
});

module.exports = router;
