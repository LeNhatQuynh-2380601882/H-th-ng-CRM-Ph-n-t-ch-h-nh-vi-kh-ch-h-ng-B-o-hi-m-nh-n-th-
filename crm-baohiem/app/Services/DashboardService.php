<?php

namespace App\Services;

use App\Models\NhanVien;
use Illuminate\Support\Facades\DB;

/**
 * Số liệu cho Dashboard BI (SRS mục 6.2). Admin/Quản lý xem toàn công ty;
 * tư vấn viên chỉ xem số liệu của chính mình.
 */
class DashboardService
{
    public function kpi(NhanVien $nv, int $soNgayCanhBao = 30): array
    {
        $dauThang = now()->startOfMonth();
        $leadQuery = DB::table('KHACH_HANG_TIEM_NANG');
        $hdQuery = DB::table('HOP_DONG_BAO_HIEM as hd')
            ->join('CO_HOI_BAN_HANG as ch', 'ch.MaCoHoi', '=', 'hd.MaCoHoi');

        if ($nv->laTuVanVien()) {
            $leadQuery->where('MaNV', $nv->MaNV);
            $hdQuery->where('ch.MaNV', $nv->MaNV);
        }

        $tongLead = (clone $leadQuery)->count();
        $leadChuyenDoi = (clone $leadQuery)->where('TrangThai', 'DaChuyenDoi')->count();

        return [
            'lead_moi_trong_thang' => (clone $leadQuery)->where('NgayTao', '>=', $dauThang)->count(),
            'ty_le_chuyen_doi' => $tongLead > 0 ? round($leadChuyenDoi / $tongLead * 100, 1) : 0.0,
            'doanh_thu_phi' => (float) (clone $hdQuery)->sum('hd.PhiDinhKy'),
            'hop_dong_sap_den_han' => (clone $hdQuery)
                ->whereIn('hd.TrangThai', ['HieuLuc', 'ChoDongPhi'])
                ->whereBetween('hd.KyDongPhiTiepTheo', [now()->toDateString(), now()->addDays($soNgayCanhBao)->toDateString()])
                ->count(),
        ];
    }

    /** Phễu: số cơ hội theo từng giai đoạn (FR-43). */
    public function phieu(NhanVien $nv): array
    {
        $q = DB::table('CO_HOI_BAN_HANG')
            ->select('GiaiDoanTuVan', DB::raw('COUNT(*) as so_luong'))
            ->groupBy('GiaiDoanTuVan');
        if ($nv->laTuVanVien()) {
            $q->where('MaNV', $nv->MaNV);
        }

        $dem = $q->pluck('so_luong', 'GiaiDoanTuVan');

        return collect(\App\Models\CoHoiBanHang::GIAI_DOAN)
            ->map(fn ($gd) => ['giai_doan' => $gd, 'so_luong' => (int) ($dem[$gd] ?? 0)])
            ->all();
    }

    public function leadTheoNhuCau(): array
    {
        return DB::table('KHACH_HANG_TIEM_NANG')
            ->select('NhuCauBH', DB::raw('COUNT(*) as so_luong'))
            ->groupBy('NhuCauBH')->get()->all();
    }

    public function doanhThuTheoSanPham(): array
    {
        return DB::table('HOP_DONG_BAO_HIEM as hd')
            ->join('SAN_PHAM_BAO_HIEM as sp', 'sp.MaSP', '=', 'hd.MaSP')
            ->select('sp.TenSP', DB::raw('SUM(hd.PhiDinhKy) as doanh_thu'))
            ->groupBy('sp.MaSP', 'sp.TenSP')->get()->all();
    }

    public function hieuQuaChienDich(): array
    {
        return DB::table('CHIEN_DICH_TIEP_THI as cd')
            ->leftJoin('KHACH_HANG_TIEM_NANG as l', 'l.MaCD', '=', 'cd.MaCD')
            ->select(
                'cd.TenCD',
                DB::raw('COUNT(l.MaKHTN) as so_lead'),
                DB::raw("SUM(CASE WHEN l.TrangThai = 'DaChuyenDoi' THEN 1 ELSE 0 END) as so_chuyen_doi")
            )
            ->groupBy('cd.MaCD', 'cd.TenCD')->get()->all();
    }
}
