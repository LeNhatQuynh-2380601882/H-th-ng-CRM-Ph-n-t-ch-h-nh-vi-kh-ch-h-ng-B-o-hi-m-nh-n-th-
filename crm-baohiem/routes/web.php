<?php

use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DealController;
use App\Http\Controllers\LeadController;
use Illuminate\Support\Facades\Route;

// Đăng nhập/đăng xuất (FR-01, FR-02, FR-05): tự viết AuthController dùng Auth::attempt()
// với điều kiện TrangThaiTK = 'KichHoat', hoặc dùng Breeze rồi đổi provider sang TaiKhoan.

Route::middleware('auth')->group(function () {
    Route::get('/', [DashboardController::class, 'index'])->name('dashboard');
    Route::get('/dashboard/data', [DashboardController::class, 'data'])->name('dashboard.data');

    // Lead (Admin, Quản lý, Tư vấn viên; phạm vi dữ liệu do Policy/Controller giới hạn)
    Route::get('/leads', [LeadController::class, 'index'])->name('leads.index');
    Route::post('/leads', [LeadController::class, 'store'])->name('leads.store');

    // Sales Pipeline
    Route::get('/deals', [DealController::class, 'index'])->name('deals.index');
    Route::patch('/deals/{coHoi}/giai-doan', [DealController::class, 'chuyenGiaiDoan'])->name('deals.stage');
    Route::post('/deals/{coHoi}/chot', [DealController::class, 'chot'])->name('deals.close');

    // Quản lý danh mục: chỉ Admin/Quản lý (FR-39 đến FR-41)
    Route::middleware('vaitro:Admin,QuanLy')->prefix('admin')->name('admin.')->group(function () {
        // Route::resource('san-pham', SanPhamController::class);
        // Route::resource('chien-dich', ChienDichController::class);
        // Route::resource('nhan-vien', NhanVienController::class);
    });
});
