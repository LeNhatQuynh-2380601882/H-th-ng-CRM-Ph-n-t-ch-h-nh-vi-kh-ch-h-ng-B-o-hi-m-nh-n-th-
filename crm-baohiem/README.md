# Khung code CRM Bảo hiểm nhân thọ (IS017) – Laravel

Đây là **bộ khung overlay**: chỉ chứa phần riêng của đề tài (migration, Model, Service, Controller, route, seeder, test). Bạn ghép nó vào một dự án Laravel mới.

## 1. Cài đặt

```bash
composer create-project laravel/laravel crm-baohiem
cd crm-baohiem
# Chép đè các thư mục app/, database/, routes/, tests/ của bộ khung này vào dự án
```

Cấu hình `.env` (MySQL hoặc PostgreSQL), rồi:

```bash
php artisan migrate
php artisan db:seed
php artisan test
```

Tài khoản mẫu (chỉ dùng khi phát triển): `admin`, `tv1`, `tv2`, `tv3`, mật khẩu `12345678`.

## 2. Các bước cấu hình còn phải làm tay

1. **Provider đăng nhập:** trong `config/auth.php` đổi `providers.users.model` thành `App\Models\TaiKhoan::class`.
2. **Alias middleware `vaitro`:** Laravel 11+ khai báo trong `bootstrap/app.php`:
   `$middleware->alias(['vaitro' => \App\Http\Middleware\KiemTraVaiTro::class]);`
3. **Policy:** trong `AppServiceProvider::boot()` đăng ký `Gate::policy(Model::class, PhamViDuLieuPolicy::class)` cho `KhachHangTiemNang`, `KhachHang`, `CoHoiBanHang`, `LichHen`, `YeuCauHoTro`.
4. **`authorize()` trong Controller:** nếu `App\Http\Controllers\Controller` chưa có, thêm trait `Illuminate\Foundation\Auth\Access\AuthorizesRequests`.
5. **Đăng nhập:** tự viết `AuthController` (hoặc dùng Breeze) với điều kiện `TrangThaiTK = KichHoat` và kiểm tra `TaiKhoan::duocPhepDangNhap()`.

## 3. Đã có và chưa có

| Phần | Trạng thái | Mã SRS |
| --- | --- | --- |
| Migration 11 bảng, khóa ngoại, unique MaCoHoi | Có | mục 4, DR-01 đến DR-08 |
| 11 Model và quan hệ | Có | mục 4.1 |
| Service chốt hợp đồng (transaction, khóa dòng, rẽ nhánh Lead) | Có | FR-25, luồng 2, AC-02 đến AC-05 |
| Chuyển giai đoạn Kanban, bắt buộc lý do thất bại | Có | FR-21 đến FR-24 |
| Lead: danh sách, lọc, tạo, chống trùng | Có | FR-07 đến FR-12 |
| Service Dashboard (KPI, phễu, 3 biểu đồ), JSON cho Chart.js | Có | FR-42 đến FR-44 |
| Middleware vai trò, Policy phạm vi dữ liệu | Có | FR-03, FR-04 |
| Seeder (4 tài khoản, 3 sản phẩm, 60 Lead) và test AC-02, AC-05, AC-07 | Có | mục 9 |
| **View Blade** (đăng nhập, dashboard, Kanban, danh sách) | **Chưa** | UI-01 đến UI-10 |
| Khách hàng, hồ sơ 360°, hợp đồng, lịch hẹn, Ticket, CRUD danh mục | **Chưa** | FR-15 đến FR-19, FR-27 đến FR-41 |
| Scheduler nhắc phí, chuyển ChoDongPhi và MatHieuLuc | **Chưa** | FR-30, FR-31 |

## 4. Quy ước đang tạm chọn (cần chốt, xem SRS mục 10.3)

- Giá trị `NhuCauBH` viết không dấu: `TichLuy`, `GiaoDuc`, `HuuTri`, `YTe`.
- Thêm cột `NgayTao` (Lead, Khách hàng, Cơ hội) và `TanSuatDongPhi` (Hợp đồng); các dòng này đã đánh dấu `[ĐỀ XUẤT]` trong migration.
- Hợp đồng mới có `TrangThai = HieuLuc` và đóng phí theo năm.
- Admin và Quản lý đang có quyền như nhau.

## 5. Thứ tự làm tiếp

1. Đăng nhập và layout Blade (menu theo vai trò).
2. View Lead, rồi Kanban (SortableJS gọi route `deals.stage` và `deals.close`).
3. Dashboard (Chart.js đọc `dashboard.data`).
4. Khách hàng và hồ sơ 360°, hợp đồng, lịch hẹn, Ticket.
5. CRUD danh mục, Scheduler.
