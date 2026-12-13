<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ChienDichTiepThi extends Model
{
    protected $table = 'CHIEN_DICH_TIEP_THI';
    protected $primaryKey = 'MaCD';
    public $timestamps = false;
    protected $fillable = [
        'TenCD', 'MucTieu', 'KenhTiepCan', 'NgayBatDau', 'NgayKetThuc', 'TrangThai', 'KetQua',
    ];
    protected $casts = ['NgayBatDau' => 'date', 'NgayKetThuc' => 'date'];

    public function leads(): HasMany
    {
        return $this->hasMany(KhachHangTiemNang::class, 'MaCD', 'MaCD');
    }
}
