<?php

namespace App\Http\Controllers;

use App\Models\CoHoiBanHang;
use App\Services\CloseDealService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

/** Sales Pipeline: danh sách Kanban, chuyển giai đoạn, chốt hợp đồng (FR-20 đến FR-25). */
class DealController extends Controller
{
    public function index(Request $request)
    {
        $nv = $request->user()->nhanVien;

        $coHoi = CoHoiBanHang::with(['lead', 'khachHang', 'sanPham'])
            ->when($nv->laTuVanVien(), fn ($q) => $q->where('MaNV', $nv->MaNV))
            ->get()
            ->groupBy('GiaiDoanTuVan'); // cột Kanban

        return view('deals.index', ['cot' => $coHoi, 'giaiDoan' => CoHoiBanHang::GIAI_DOAN]);
    }

    /** AJAX khi kéo thả thẻ sang cột khác. Giai đoạn ChotThanhCong đi qua chot(), không qua đây. */
    public function chuyenGiaiDoan(Request $request, CoHoiBanHang $coHoi): JsonResponse
    {
        $this->authorize('update', $coHoi);

        $data = $request->validate([
            'giai_doan' => ['required', 'in:KhaoSatNhuCau,TrinhBayMinhHoa,NopHoSoYCBH,ThamDinh,ThatBai'],
            'ly_do_that_bai' => ['required_if:giai_doan,ThatBai', 'nullable', 'string', 'max:1000'], // FR-24
        ]);

        $coHoi->GiaiDoanTuVan = $data['giai_doan'];
        if ($data['giai_doan'] === 'ThatBai') {
            $coHoi->KetQua = 'ThatBai';
            $coHoi->LyDoThatBai = $data['ly_do_that_bai'];
        }
        $coHoi->save();

        return response()->json(['ok' => true]);
    }

    /** Nút "Chốt thành công / Phát hành hợp đồng" (FR-25). */
    public function chot(Request $request, CoHoiBanHang $coHoi, CloseDealService $service): JsonResponse
    {
        $this->authorize('update', $coHoi);

        try {
            $kq = $service->chot($coHoi->MaCoHoi, $request->user()->nhanVien);
        } catch (RuntimeException $e) {
            return response()->json(['ok' => false, 'message' => $e->getMessage()], 422);
        }

        return response()->json([
            'ok' => true,
            'message' => "Đã chốt. Mã khách hàng #{$kq['khachHang']->MaKH}, mã hợp đồng #{$kq['hopDong']->MaHD}.",
        ]);
    }
}
