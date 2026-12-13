<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Dùng: ->middleware('vaitro:Admin,QuanLy')
 * Đăng ký alias 'vaitro' trong bootstrap/app.php (Laravel 11+) hoặc app/Http/Kernel.php (Laravel 10).
 */
class KiemTraVaiTro
{
    public function handle(Request $request, Closure $next, string ...$vaiTro): Response
    {
        $nv = $request->user()?->nhanVien;

        if (! $nv || ! in_array($nv->VaiTro, $vaiTro, true)) {
            abort(403, 'Bạn không có quyền truy cập chức năng này.');
        }

        return $next($request);
    }
}
