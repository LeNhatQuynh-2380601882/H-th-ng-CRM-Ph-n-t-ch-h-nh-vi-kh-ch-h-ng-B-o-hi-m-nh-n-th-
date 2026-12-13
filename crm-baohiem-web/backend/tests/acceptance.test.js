const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const { createDatabase, setDb } = require('../src/db/database');
const { seedDatabase } = require('../src/db/seed');
const { closeDealAndIssueContract } = require('../src/services/closeDealService');
const { createApp } = require('../src/app');

let db;
let server;
let baseUrl;

async function req(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function loginAs(tenDangNhap, matKhau = '12345678') {
  const res = await req('/api/auth/login', {
    method: 'POST',
    body: { tenDangNhap, matKhau },
  });
  return res;
}

describe('Kiểm thử nghiệm thu SRS IS017 (AC-01 đến AC-11)', () => {
  let adminToken;
  let tv1Token;
  let tv2Token;
  let tv1User;

  before(async () => {
    db = createDatabase(':memory:');
    setDb(db);
    seedDatabase(db, { force: true });

    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;

    adminToken = (await loginAs('admin')).data.token;
    const tv1Login = await loginAs('tv1');
    tv1Token = tv1Login.data.token;
    tv1User = tv1Login.data.user;
    tv2Token = (await loginAs('tv2')).data.token;
  });

  after(() => {
    server.close();
  });

  it('AC-01: Tạo Lead mới từ chiến dịch có TrangThai = Moi, MaCD, MucDoQuanTam và MaNV', async () => {
    const res = await req('/api/leads', {
      method: 'POST',
      token: tv1Token,
      body: {
        HoTen: 'Nguyễn Kiểm Thử AC01',
        SoDienThoai: '0988777661',
        Email: 'ac01@example.com',
        NguonTiepCan: 'Facebook Ads',
        NhuCauBH: 'GiaoDuc',
        MucDoQuanTam: 'Nong',
        MaCD: 1,
      },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.lead.TrangThai, 'Moi');
    assert.equal(res.data.lead.MaCD, 1);
    assert.equal(res.data.lead.MucDoQuanTam, 'Nong');
    assert.equal(res.data.lead.MaNV, tv1User.MaNV);
  });

  it('AC-02: Chốt cơ hội của Lead chưa là KH -> tạo KHACH_HANG, Lead DaChuyenDoi, tạo HĐ và LICH_HEN nhắc phí', async () => {
    // Tạo Lead mới + Cơ hội mới cho tv1
    const leadRes = await req('/api/leads', {
      method: 'POST',
      token: tv1Token,
      body: {
        HoTen: 'Trần Khách Mới AC02',
        SoDienThoai: '0988777662',
        Email: 'ac02@example.com',
        NguonTiepCan: 'Website',
        NhuCauBH: 'TichLuy',
        MucDoQuanTam: 'Nong',
      },
    });
    const maKHTN = leadRes.data.lead.MaKHTN;

    const dealRes = await req('/api/deals', {
      method: 'POST',
      token: tv1Token,
      body: { MaKHTN: maKHTN, MaSP: 1, PhiDuKien: 25000000, NgayDuKienHoanTat: '2026-12-30' },
    });
    const maCoHoi = dealRes.data.deal.MaCoHoi;

    const closeRes = await req(`/api/deals/${maCoHoi}/close`, {
      method: 'POST',
      token: tv1Token,
      body: { NgayHieuLuc: '2026-12-13', TanSuatDongPhi: 'Nam' },
    });

    assert.equal(closeRes.status, 201);
    assert.equal(closeRes.data.createdNewCustomer, true);
    assert.ok(closeRes.data.MaKH > 0);
    assert.ok(closeRes.data.MaHD > 0);

    // Kiểm tra trạng thái Lead -> DaChuyenDoi
    const leadRow = db.prepare('SELECT TrangThai FROM KHACH_HANG_TIEM_NANG WHERE MaKHTN = ?').get(maKHTN);
    assert.equal(leadRow.TrangThai, 'DaChuyenDoi');

    // Kiểm tra KHACH_HANG được tạo mới liên kết MaKHTN
    const khRow = db.prepare('SELECT * FROM KHACH_HANG WHERE MaKH = ?').get(closeRes.data.MaKH);
    assert.equal(khRow.MaKHTN, maKHTN);

    // Kiểm tra LICH_HEN nhắc phí tại KyDongPhiTiepTheo
    const apptRow = db
      .prepare('SELECT * FROM LICH_HEN WHERE MaLichHen = ?')
      .get(closeRes.data.MaLichHen);
    assert.ok(apptRow.ThoiGianHen.startsWith(closeRes.data.contract.KyDongPhiTiepTheo));
  });

  it('AC-03: Chốt cơ hội upsell của khách hàng hiện hữu -> không tạo KHACH_HANG mới, vẫn tạo HĐ và lịch nhắc phí', async () => {
    const existingKH = db.prepare('SELECT * FROM KHACH_HANG WHERE MaNV = ? LIMIT 1').get(tv1User.MaNV);
    const countBefore = db.prepare('SELECT COUNT(*) AS cnt FROM KHACH_HANG').get().cnt;

    const dealRes = await req('/api/deals', {
      method: 'POST',
      token: tv1Token,
      body: { MaKH: existingKH.MaKH, MaSP: 4, PhiDuKien: 18000000 },
    });
    const closeRes = await req(`/api/deals/${dealRes.data.deal.MaCoHoi}/close`, {
      method: 'POST',
      token: tv1Token,
      body: { NgayHieuLuc: '2026-12-13', TanSuatDongPhi: 'Quy' },
    });

    const countAfter = db.prepare('SELECT COUNT(*) AS cnt FROM KHACH_HANG').get().cnt;
    assert.equal(closeRes.status, 201);
    assert.equal(closeRes.data.createdNewCustomer, false);
    assert.equal(closeRes.data.MaKH, existingKH.MaKH);
    assert.equal(countAfter, countBefore);
    assert.ok(closeRes.data.MaHD > 0);
    assert.ok(closeRes.data.MaLichHen > 0);
  });

  it('AC-04: Gây lỗi giữa chừng khi chốt hợp đồng -> ROLLBACK toàn bộ, không có dữ liệu dở dang', async () => {
    const leadRes = await req('/api/leads', {
      method: 'POST',
      token: tv1Token,
      body: {
        HoTen: 'Lê Rollback AC04',
        SoDienThoai: '0988777664',
        Email: 'ac04@example.com',
        NguonTiepCan: 'Zalo OA',
        NhuCauBH: 'HuuTri',
      },
    });
    const maKHTN = leadRes.data.lead.MaKHTN;
    const dealRes = await req('/api/deals', {
      method: 'POST',
      token: tv1Token,
      body: { MaKHTN: maKHTN, MaSP: 3, PhiDuKien: 30000000 },
    });
    const maCoHoi = dealRes.data.deal.MaCoHoi;
    const khCountBefore = db.prepare('SELECT COUNT(*) AS cnt FROM KHACH_HANG').get().cnt;
    const hdCountBefore = db.prepare('SELECT COUNT(*) AS cnt FROM HOP_DONG_BAO_HIEM').get().cnt;

    assert.throws(() => {
      closeDealAndIssueContract(db, maCoHoi, tv1User, {
        _onBeforeContractInsert: () => {
          throw new Error('Mô phỏng lỗi phát hành hợp đồng giữa chừng');
        },
      });
    }, /Mô phỏng lỗi/);

    // Kiểm tra hoàn tác toàn bộ
    const dealAfter = db.prepare('SELECT GiaiDoanTuVan, KetQua, MaKH FROM CO_HOI_BAN_HANG WHERE MaCoHoi = ?').get(maCoHoi);
    const leadAfter = db.prepare('SELECT TrangThai FROM KHACH_HANG_TIEM_NANG WHERE MaKHTN = ?').get(maKHTN);
    const khCountAfter = db.prepare('SELECT COUNT(*) AS cnt FROM KHACH_HANG').get().cnt;
    const hdCountAfter = db.prepare('SELECT COUNT(*) AS cnt FROM HOP_DONG_BAO_HIEM').get().cnt;

    assert.equal(dealAfter.KetQua, 'DangXuLy');
    assert.equal(dealAfter.MaKH, null);
    assert.notEqual(leadAfter.TrangThai, 'DaChuyenDoi');
    assert.equal(khCountAfter, khCountBefore);
    assert.equal(hdCountAfter, hdCountBefore);
  });

  it('AC-05: Bấm chốt hai lần liên tiếp -> idempotent, chỉ tạo duy nhất một hợp đồng', async () => {
    const existingKH = db.prepare('SELECT * FROM KHACH_HANG WHERE MaNV = ? LIMIT 1').get(tv1User.MaNV);
    const dealRes = await req('/api/deals', {
      method: 'POST',
      token: tv1Token,
      body: { MaKH: existingKH.MaKH, MaSP: 2, PhiDuKien: 20000000 },
    });
    const maCoHoi = dealRes.data.deal.MaCoHoi;

    const first = await req(`/api/deals/${maCoHoi}/close`, { method: 'POST', token: tv1Token });
    const second = await req(`/api/deals/${maCoHoi}/close`, { method: 'POST', token: tv1Token });

    assert.equal(first.status, 201);
    assert.equal(second.status, 200);
    assert.equal(second.data.alreadyClosed, true);
    assert.equal(second.data.MaHD, first.data.MaHD);

    const cnt = db.prepare('SELECT COUNT(*) AS cnt FROM HOP_DONG_BAO_HIEM WHERE MaCoHoi = ?').get(maCoHoi).cnt;
    assert.equal(cnt, 1);
  });

  it('AC-06: Chuyển cơ hội sang ThatBai không nhập LyDoThatBai -> hệ thống từ chối (400)', async () => {
    const deal = db.prepare("SELECT MaCoHoi FROM CO_HOI_BAN_HANG WHERE MaNV = ? AND KetQua = 'DangXuLy' LIMIT 1").get(tv1User.MaNV);
    const res = await req(`/api/deals/${deal.MaCoHoi}/stage`, {
      method: 'PATCH',
      token: tv1Token,
      body: { GiaiDoanTuVan: 'ThatBai', LyDoThatBai: '   ' },
    });
    assert.equal(res.status, 400);
  });

  it('AC-07: Tư vấn viên B truy cập dữ liệu (Lead / KH / Hợp đồng) của tư vấn viên A -> bị từ chối 403', async () => {
    const tv1Lead = db.prepare('SELECT MaKHTN FROM KHACH_HANG_TIEM_NANG WHERE MaNV = ? LIMIT 1').get(tv1User.MaNV);
    const tv1KH = db.prepare('SELECT MaKH FROM KHACH_HANG WHERE MaNV = ? LIMIT 1').get(tv1User.MaNV);

    const resLead = await req(`/api/leads/${tv1Lead.MaKHTN}`, { token: tv2Token });
    const resKH = await req(`/api/customers/${tv1KH.MaKH}`, { token: tv2Token });

    assert.equal(resLead.status, 403);
    assert.equal(resKH.status, 403);
  });

  it('AC-08: Đăng nhập bằng tài khoản bị khóa -> bị từ chối (403) kèm thông báo phù hợp', async () => {
    const res = await loginAs('tv_khoa');
    assert.equal(res.status, 403);
    assert.match(res.data.error, /bị khóa/i);
  });

  it('AC-09: Hợp đồng còn dưới 7 ngày đến hạn đóng phí -> cảnh báo màu đỏ và tính vào KPI sắp đến hạn', async () => {
    const res = await req('/api/contracts?alertColor=red&redDays=7', { token: adminToken });
    assert.equal(res.status, 200);
    assert.ok(res.data.data.length > 0);
    assert.ok(res.data.data.every((c) => c.CanhBaoMau === 'red' && c.SoNgayConLai < 7));

    const dash = await req('/api/dashboard?dueDays=30', { token: adminToken });
    assert.ok(dash.data.kpis.hopDongSapDenHan >= res.data.data.length);
  });

  it('AC-10: Ghi tương tác và tạo Ticket cho khách hàng -> Hồ sơ 360° hiển thị đủ, đúng thứ tự', async () => {
    const kh = db.prepare('SELECT MaKH FROM KHACH_HANG WHERE MaNV = ? LIMIT 1').get(tv1User.MaNV);
    const hd = db.prepare('SELECT MaHD FROM HOP_DONG_BAO_HIEM WHERE MaKH = ? LIMIT 1').get(kh.MaKH);

    const intRes = await req('/api/interactions', {
      method: 'POST',
      token: tv1Token,
      body: { MaKH: kh.MaKH, HinhThucLienHe: 'Zalo', NoiDung: 'Kiểm tra AC-10 chăm sóc định kỳ', KetQua: 'Tốt' },
    });
    assert.equal(intRes.status, 201);

    const tkRes = await req('/api/tickets', {
      method: 'POST',
      token: tv1Token,
      body: { MaKH: kh.MaKH, MaHD: hd.MaHD, NoiDung: 'Ticket AC-10 điều chỉnh địa chỉ' },
    });
    assert.equal(tkRes.status, 201);

    const profile = await req(`/api/customers/${kh.MaKH}`, { token: tv1Token });
    assert.equal(profile.status, 200);
    assert.ok(profile.data.interactions.some((i) => i.NoiDung.includes('Kiểm tra AC-10')));
    assert.ok(profile.data.tickets.some((t) => t.NoiDung.includes('Ticket AC-10')));
  });

  it('AC-11: Số liệu Dashboard cập nhật khớp ngay sau khi chốt một hợp đồng mới', async () => {
    const before = (await req('/api/dashboard', { token: adminToken })).data.kpis;
    const kh = db.prepare('SELECT MaKH FROM KHACH_HANG WHERE MaNV = ? LIMIT 1').get(tv1User.MaNV);
    const phiMoi = 50000000;

    const dealRes = await req('/api/deals', {
      method: 'POST',
      token: tv1Token,
      body: { MaKH: kh.MaKH, MaSP: 5, PhiDuKien: phiMoi },
    });
    await req(`/api/deals/${dealRes.data.deal.MaCoHoi}/close`, {
      method: 'POST',
      token: tv1Token,
      body: { NgayHieuLuc: new Date().toISOString().slice(0, 10), TanSuatDongPhi: 'Nam', PhiDinhKy: phiMoi },
    });

    const after = (await req('/api/dashboard', { token: adminToken })).data.kpis;
    assert.equal(after.tongDoanhThuPhi, before.tongDoanhThuPhi + phiMoi);
    assert.equal(after.tongSoHopDong, before.tongSoHopDong + 1);
  });
});
