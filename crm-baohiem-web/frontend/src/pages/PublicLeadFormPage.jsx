import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, CheckCircle2, ArrowLeft } from 'lucide-react';
import { apiRequest } from '../api/client';

export default function PublicLeadFormPage() {
  const [campaigns, setCampaigns] = useState([]);
  const [form, setForm] = useState({
    HoTen: '',
    SoDienThoai: '',
    Email: '',
    NhuCauBH: 'TichLuy',
    MaCD: '',
  });
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest('/leads/public/campaigns')
      .then((r) => setCampaigns(r.data || []))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/leads/public', { method: 'POST', body: form });
      setResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950 flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="bg-emerald-700 px-8 py-6 text-white">
          <div className="flex items-center gap-2.5 mb-2">
            <ShieldCheck className="w-6 h-6 text-emerald-200" />
            <span className="font-bold text-lg">Đăng ký tư vấn Bảo hiểm Nhân thọ</span>
          </div>
          <p className="text-xs text-emerald-100">
            Để lại thông tin để chuyên viên thiết kế giải pháp tài chính phù hợp nhất cho gia đình bạn.
          </p>
        </div>

        <div className="p-8">
          {result ? (
            <div className="text-center space-y-4 py-4">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <h2 className="text-lg font-bold text-slate-900">Đăng ký thành công!</h2>
              <p className="text-sm text-slate-600">{result.message}</p>
              <div className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-600">
                Mã hồ sơ tiềm năng: <strong>#LEAD-{result.lead?.MaKHTN}</strong> · Trạng thái: <strong>Mới</strong>
              </div>
              <button
                onClick={() => {
                  setResult(null);
                  setForm({ HoTen: '', SoDienThoai: '', Email: '', NhuCauBH: 'TichLuy', MaCD: '' });
                }}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium cursor-pointer"
              >
                Gửi đăng ký khác
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Họ và tên *</label>
                <input
                  required
                  value={form.HoTen}
                  onChange={(e) => setForm({ ...form, HoTen: e.target.value })}
                  placeholder="Nguyễn Văn A"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Số điện thoại *</label>
                  <input
                    required
                    value={form.SoDienThoai}
                    onChange={(e) => setForm({ ...form, SoDienThoai: e.target.value })}
                    placeholder="0901234567"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={form.Email}
                    onChange={(e) => setForm({ ...form, Email: e.target.value })}
                    placeholder="ban@email.com"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nhu cầu bảo hiểm quan tâm *</label>
                <select
                  value={form.NhuCauBH}
                  onChange={(e) => setForm({ ...form, NhuCauBH: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  <option value="TichLuy">Tích lũy & Bảo vệ tài chính</option>
                  <option value="GiaoDuc">Quỹ giáo dục cho con</option>
                  <option value="HuuTri">Hoạch định hưu trí an nhàn</option>
                  <option value="YTe">Chăm sóc sức khỏe & Y tế</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Chương trình / Chiến dịch (nếu có)</label>
                <select
                  value={form.MaCD}
                  onChange={(e) => setForm({ ...form, MaCD: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  <option value="">-- Đăng ký trực tiếp qua Website --</option>
                  {campaigns.map((c) => (
                    <option key={c.MaCD} value={c.MaCD}>
                      {c.TenCD}
                    </option>
                  ))}
                </select>
              </div>

              {error && <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-3 rounded-lg">{error}</div>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Đang gửi thông tin...' : 'Nhận tư vấn miễn phí'}
              </button>
            </form>
          )}

          <div className="mt-5 pt-4 border-t border-slate-100 text-center">
            <Link to="/login" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-emerald-700">
              <ArrowLeft className="w-3.5 h-3.5" /> Quay lại đăng nhập nội bộ CRM
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
