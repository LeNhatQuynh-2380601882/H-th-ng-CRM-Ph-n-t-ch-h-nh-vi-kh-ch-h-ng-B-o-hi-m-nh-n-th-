# LifeCRM BI — Hệ thống CRM & Phân tích hành vi khách hàng Bảo hiểm Nhân thọ (IS017)

Ứng dụng web full-stack xây dựng đầy đủ theo đặc tả SRS IS017 (mô hình IDIC, 11 bảng 3NF, 45 FR, 10 màn hình UI + Form thu Lead công khai, Luồng 2 ACID Transaction và 11 tiêu chí nghiệm thu AC-01 đến AC-11).

## Công nghệ sử dụng
- **Frontend:** React 19 (Vite) + Tailwind CSS + Chart.js (`react-chartjs-2`) + Lucide Icons
- **Backend:** Node.js (Express) + JWT + `bcryptjs` + `helmet`
- **Cơ sở dữ liệu:** SQLite tích hợp sẵn (`node:sqlite`, `PRAGMA foreign_keys = ON`, giao dịch ACID `BEGIN IMMEDIATE`), kèm file [schema_mysql_postgresql.sql](./backend/src/db/schema_mysql_postgresql.sql) chuẩn MySQL/PostgreSQL.

## Cách chạy nhanh

### 1. Chạy Backend API (cổng 4000)
```powershell
cd crm-baohiem-web\backend
npm install
npm start
```
> Khi khởi động lần đầu, CSDL tự động khởi tạo 11 bảng và sinh dữ liệu mẫu tại `backend/data/crm_baohiem.sqlite`.
> Để làm mới lại dữ liệu mẫu: `npm run seed -- --force`.

### 2. Chạy Frontend (cổng 5173)
```powershell
cd crm-baohiem-web\frontend
npm install
npm run dev
```
Truy cập ứng dụng tại: **http://localhost:5173**
Form thu Lead công khai (không cần đăng nhập): **http://localhost:5173/lead-form**

### 3. Chạy kiểm thử nghiệm thu (AC-01 đến AC-11)
```powershell
cd crm-baohiem-web\backend
npm test
```

## Tài khoản mẫu (mật khẩu chung: `12345678`)
| Tên đăng nhập | Vai trò | Mục đích |
| --- | --- | --- |
| `admin` | Admin | Toàn quyền, quản lý nhân viên/tài khoản, BI toàn công ty |
| `ql1` | QuanLy | Xem toàn bộ dữ liệu, BI, sản phẩm, chiến dịch, phân công Lead |
| `tv1`, `tv2`, `tv3` | TuVanVien | Chỉ truy cập dữ liệu do mình phụ trách (test AC-07) |
| `tv_khoa` | TuVanVien (Khóa) | Kiểm thử từ chối đăng nhập tài khoản bị khóa (test AC-08) |
