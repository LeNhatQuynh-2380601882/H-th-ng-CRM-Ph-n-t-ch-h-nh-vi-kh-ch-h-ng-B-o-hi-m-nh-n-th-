<?php

namespace App\Http\Controllers;

use App\Models\KhachHangTiemNang;
use Illuminate\Http\Request;

/** Luồng 1: tiếp nhận và phân công Lead (FR-07 đến FR-13). */
class LeadController extends Controller
{
    public function index(Request $request)
    {
        $nv = $request->user()->nhanVien;

        $leads = KhachHangTiemNang::with(['nhanVien', 'chienDich'])
            ->when($nv->laTuVanVien(), fn ($q) => $q->where('MaNV', $nv->MaNV))
            ->when($request->filled('muc_do'), fn ($q) => $q->where('MucDoQuanTam', $request->muc_do))
            ->when($request->filled('trang_thai'), fn ($q) => $q->where('TrangThai', $request->trang_thai))
            ->when($request->filled('q'), function ($q) use ($request) {
                $k = '%' . $request->q . '%';
                $q->where(fn ($w) => $w->where('HoTen', 'like', $k)->orWhere('SoDienThoai', 'like', $k)->orWhere('Email', 'like', $k));
            })
            ->orderByDesc('NgayTao')
            ->paginate(20)
            ->withQueryString();

        return view('leads.index', compact('leads'));
    }

    public function store(Request $request)
    {
        $nv = $request->user()->nhanVien;

        $data = $request->validate([
            'HoTen' => ['required', 'string', 'max:100'],
            'SoDienThoai' => ['nullable', 'regex:/^[0-9+\s().-]{8,20}$/', 'required_without:Email'],
            'Email' => ['nullable', 'email', 'max:120', 'required_without:SoDienThoai'],
            'NguonTiepCan' => ['required', 'string', 'max:60'],
            'NhuCauBH' => ['required', 'in:TichLuy,GiaoDuc,HuuTri,YTe'],
            'MucDoQuanTam' => ['required', 'in:Nong,Am,Lanh'],
            'MaCD' => ['nullable', 'exists:CHIEN_DICH_TIEP_THI,MaCD'],
            'MaNV' => ['nullable', 'exists:NHAN_VIEN,MaNV'],
        ]);

        // FR-12: cảnh báo trùng lead theo số điện thoại hoặc email.
        $trung = KhachHangTiemNang::whereNotIn('TrangThai', ['ThatBai', 'DaChuyenDoi'])
            ->where(function ($q) use ($data) {
                $q->when(! empty($data['SoDienThoai']), fn ($w) => $w->orWhere('SoDienThoai', $data['SoDienThoai']))
                  ->when(! empty($data['Email']), fn ($w) => $w->orWhere('Email', $data['Email']));
            })->exists();
        if ($trung) {
            return back()->withInput()->withErrors(['SoDienThoai' => 'Lead trùng số điện thoại hoặc email với một Lead đang xử lý.']);
        }

        // FR-08: trạng thái ban đầu là Moi; tư vấn viên tự tạo thì gán cho chính mình.
        $data['TrangThai'] = 'Moi';
        $data['MaNV'] = $nv->laTuVanVien() ? $nv->MaNV : ($data['MaNV'] ?? $nv->MaNV);

        KhachHangTiemNang::create($data);

        return redirect()->route('leads.index')->with('status', 'Đã tạo Lead mới.');
    }
}
