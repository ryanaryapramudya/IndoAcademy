'use client';
import Link from 'next/link';


const PF_CSS = `
.pf-footer{border-top:1px solid #E8EEF7;padding:56px 0 32px;background:#fff;font-family:"Plus Jakarta Sans",system-ui,-apple-system,"Segoe UI",sans-serif}
.pf-wrap{max-width:1200px;margin:0 auto;padding:0 20px}
.pf-grid{display:grid;grid-template-columns:1fr auto auto;gap:32px 72px;margin-bottom:40px}
.pf-logo{width:150px;height:auto;display:block;margin-bottom:14px}
.pf-brand p{font-size:14px;color:#64748B;max-width:280px;line-height:1.6}
.pf-col h5{font-size:14px;font-weight:800;color:#0B2447;margin-bottom:14px;text-transform:uppercase;letter-spacing:.06em}
.pf-col a{display:block;font-size:14.5px;color:#64748B;text-decoration:none;padding:5px 0}
.pf-col a:hover{color:#2563EB}
.pf-copy{border-top:1px solid #E8EEF7;padding-top:24px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;font-size:13px;color:#94A3B8}
@media(max-width:768px){.pf-grid{grid-template-columns:1fr 1fr}.pf-brand{grid-column:1/-1;margin-bottom:8px}.pf-copy{justify-content:center;text-align:center}}
@media(max-width:480px){.pf-grid{grid-template-columns:1fr;text-align:center;gap:28px}.pf-logo{margin:0 auto 14px}.pf-brand p{margin:0 auto}}
`;

/**
 * Footer publik — sementara disamakan dengan footer landing page.
 */
export default function PublicFooter() {
  return (
    <>
      <style>{PF_CSS}</style>
      <footer className="pf-footer">
        <div className="pf-wrap">
          <div className="pf-grid">
            <div className="pf-brand">
              <img src="/logo-square.svg" alt="IndoAcademy" className="pf-logo" />
              <p>Solusi digital lengkap untuk belajar mandiri dan transformasi sekolah. Progres transparan, sertifikat terverifikasi, plus akses kelas praktis siap pakai.</p>
            </div>
            <div className="pf-col">
              <h5>Bantuan</h5>
              <a href="#">Panduan</a>
              <a href="#">Pusat Bantuan</a>
              <a href="#">Komunitas</a>
              <a href="#">Status Layanan</a>
            </div>
            <div className="pf-col">
              <h5>Lainnya</h5>
              <a href="#">Tentang Kami</a>
              <a href="#">Karier</a>
              <a href="#">Blog</a>
              <a href="#">Kontak</a>
            </div>
          </div>
          <div className="pf-copy">
            <span>&copy; {new Date().getFullYear()} IndoAcademy. Seluruh hak cipta dilindungi.</span>
            <span>Syarat &amp; Ketentuan &middot; Kebijakan Privasi</span>
          </div>
        </div>
      </footer>
    </>
  );
}
