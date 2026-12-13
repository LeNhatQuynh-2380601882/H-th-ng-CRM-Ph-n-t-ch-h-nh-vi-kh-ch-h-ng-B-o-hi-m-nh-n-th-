<?php

namespace App\Http\Controllers;

use App\Services\DashboardService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __construct(private DashboardService $bi)
    {
    }

    public function index(Request $request)
    {
        return view('dashboard');
    }

    /** JSON cho Chart.js; gọi bằng fetch() từ trang dashboard. */
    public function data(Request $request): JsonResponse
    {
        $nv = $request->user()->nhanVien;
        $laTuVanVien = $nv->laTuVanVien();

        return response()->json([
            'kpi' => $this->bi->kpi($nv),
            'phieu' => $this->bi->phieu($nv),
            // Biểu đồ tổng hợp toàn công ty chỉ dành cho Admin/Quản lý (FR-43, FR-44).
            'nhu_cau' => $laTuVanVien ? [] : $this->bi->leadTheoNhuCau(),
            'doanh_thu_san_pham' => $laTuVanVien ? [] : $this->bi->doanhThuTheoSanPham(),
            'chien_dich' => $laTuVanVien ? [] : $this->bi->hieuQuaChienDich(),
        ]);
    }
}
