import { Shield } from 'lucide-react'
import {
    LegalCallout,
    LegalList,
    LegalPageLayout,
    LegalSection,
} from './legal-page-layout'

export function PrivacyPolicy() {
    return (
        <LegalPageLayout
            title='Kebijakan Privasi'
            subtitle='Cara arumanis mengumpulkan, menggunakan, dan melindungi data Anda'
            icon={Shield}
            badge='Perlindungan Data'
            active='privacy'
        >
            <LegalCallout variant='important'>
                Kebijakan ini berlaku untuk arumanis utama, Panel Pengawasan, dan
                layanan terkait yang menggunakan akun terpadu arumanis.
            </LegalCallout>

            <LegalSection id='pendahuluan' title='1. Pendahuluan'>
<p>
                    arumanis adalah project kolektif dengan sumber terbuka untuk
                    mendukung pemantauan air minum dan sanitasi di Kabupaten Cianjur,
                    dan bukan kanal resmi Pemerintah Kabupaten Cianjur. Data yang
                    ditampilkan mengacu pada instansi terkait dan hanya dapat
                    digunakan sesuai kewenangan, izin, serta tujuan instansi
                    tersebut. Data yang belum diterbitkan untuk publik tidak
                    diperkenankan disebarluaskan tanpa izin instansi terkait.
                    Permintaan informasi publik diajukan melalui{' '}
                    <a href='https://ppid.cianjurkab.go.id/' className='font-black underline underline-offset-2'>
                        PPID Kabupaten Cianjur
                    </a>{' '}
                    (ppid.cianjurkab.go.id), sedangkan dataset yang telah diterbitkan
                    untuk publik tersedia melalui{' '}
                    <a href='https://opendata.cianjurkab.go.id/' className='font-black underline underline-offset-2'>
                        Open Data Kabupaten Cianjur
                    </a>{' '}
                    (opendata.cianjurkab.go.id).
                </p>
                <p>
                    arumanis menghormati privasi pengguna dan berkomitmen melindungi
                    data pribadi serta data operasional yang diproses dalam sistem.
                    Dokumen ini menjelaskan jenis data yang dikumpulkan, tujuan
                    pemrosesan, dasar akses, serta hak subjek data sesuai peraturan
                    perlindungan data pribadi yang berlaku di Indonesia.
                </p>
            </LegalSection>

            <LegalSection id='data-dikumpulkan' title='2. Data yang Kami Kumpulkan'>
                <LegalList
                    items={[
                        'Data identitas & akun: nama, email, peran (role), unit kerja, dan metadata login.',
                        'Data otentikasi: token sesi, riwayat masuk, serta informasi SSO saat dialihkan ke Panel Pengawasan.',
                        'Data lokasi (GPS): koordinat perangkat saat dokumentasi foto atau pelaporan lapangan diaktifkan.',
                        'Data operasional: pekerjaan, kontrak, progress, output, berkas, laporan mingguan, tiket, dan komentar.',
                        'Data penerima manfaat: identitas dan data kependudukan penerima program yang diinput operator sesuai penugasan, hanya untuk keperluan verifikasi dan pelaporan program.',
                        'Media & dokumen: foto, PDF, spreadsheet, dan berkas lain yang diunggah pengguna.',
                        'Data teknis: jenis perangkat, browser, alamat IP, log aktivitas, dan informasi diagnostik error.',
                        'Data notifikasi: preferensi pemberitahuan, status baca, dan riwayat broadcast sistem.',
                    ]}
                />
            </LegalSection>

            <LegalSection id='tujuan' title='3. Tujuan Pemrosesan Data'>
                <LegalList
                    items={[
                        'Menyediakan autentikasi, otorisasi, dan pengalaman SSO antar aplikasi.',
                        'Mendukung manajemen program air minum & sanitasi secara terintegrasi.',
                        'Memvalidasi dokumentasi lapangan (termasuk watermark lokasi/waktu pada foto bila diaktifkan).',
                        'Menghasilkan laporan monitoring, analisa, dan evaluasi kinerja proyek.',
                        'Mengelola tiket kendala, notifikasi, dan alur tindak lanjut operasional.',
                        'Menjaga keamanan sistem, mencegah penyalahgunaan, dan mendukung audit internal.',
                        'Melakukan pemeliharaan, peningkatan fitur, dan perbaikan kualitas layanan.',
                    ]}
                />
            </LegalSection>

            <LegalSection id='dasar-akses' title='4. Dasar Akses & Pembatasan Peran'>
                <p>
                    Akses data mengikuti prinsip least privilege berbasis peran, wilayah,
                    dan penugasan pekerjaan. Pengguna hanya dapat melihat atau mengubah
                    data sesuai hak yang ditetapkan administrator.
                </p>
                <LegalCallout>
                    Fitur impersonate hanya tersedia untuk peran tertentu, dicatat dalam
                    log sistem, dan tidak boleh digunakan di luar prosedur resmi.
                </LegalCallout>
            </LegalSection>

            <LegalSection id='berbagi' title='5. Berbagi & Pengungkapan Data'>
                <p>
                    Kami tidak menjual data pribadi kepada pihak ketiga. Data dapat
                    dibagikan secara terbatas kepada:
                </p>
                <LegalList
                    items={[
                        'Pejabat atau unit kerja yang berwenang dalam lingkup program terkait.',
                        'Penyedia infrastruktur (hosting, penyimpanan, atau layanan pendukung) dengan perjanjian kerahasiaan.',
                        'Pihak berwenang apabila diwajibkan oleh peraturan perundang-undangan.',
                    ]}
                />
            </LegalSection>

            <LegalSection id='penyimpanan' title='6. Penyimpanan & Retensi'>
                <p>
                    Data disimpan pada infrastruktur arumanis dengan kontrol akses
                    berbasis peran. Retensi dibedakan menurut kategori data: data
                    operasional dan data penerima manfaat disimpan mengikuti kewajiban
                    arsip instansi terkait; data akun disimpan selama akun aktif; log
                    akses dan data teknis disimpan terbatas untuk keamanan dan audit.
                    Jangka waktu pasti tiap kategori ditetapkan administrator bersama
                    instansi terkait.
                </p>
                <p>
                    Data yang tidak lagi diperlukan dapat diarsipkan atau dihapus sesuai
                    prosedur yang berlaku, dengan mempertimbangkan audit dan
                    pertanggungjawaban program.
                </p>
            </LegalSection>

            <LegalSection id='keamanan' title='7. Keamanan Data'>
                <p>
                    Kami menerapkan langkah teknis dan organisatoris untuk melindungi data,
                    termasuk kontrol akses, enkripsi pada saluran komunikasi (HTTPS),
                    pembatasan peran, serta pemantauan aktivitas.
                </p>
                <p>
                    Tidak ada sistem yang sepenuhnya bebas risiko. Pengguna turut
                    berperan menjaga kerahasiaan kredensial dan perangkat yang digunakan.
                </p>
                <p>
                    Apabila terjadi insiden kebocoran data pribadi, administrator akan
                    melakukan penanganan dan pemberitahuan kepada subjek data serta
                    pihak yang berwenang sesuai ketentuan peraturan
                    perundang-undangan yang berlaku.
                </p>
            </LegalSection>

            <LegalSection id='hak-pengguna' title='8. Hak Pengguna'>
                <p>
                    Sesuai peraturan perlindungan data pribadi yang berlaku, subjek
                    data — termasuk pengguna akun dan penerima manfaat — berhak
                    mengajukan permintaan terkait:
                </p>
                <LegalList
                    items={[
                        'Akses terhadap data pribadi yang diproses dan penjelasan mengenai pemrosesannya.',
                        'Koreksi data yang tidak akurat, termasuk data profil akun.',
                        'Penghapusan data pribadi, sepanjang tidak bertentangan dengan kewajiban arsip dan peraturan yang berlaku.',
                        'Pembatasan pemrosesan dan keberatan atas pemrosesan data pribadi.',
                        'Penarikan persetujuan, apabila pemrosesan didasarkan pada persetujuan.',
                        'Pembaruan preferensi notifikasi melalui fitur yang tersedia.',
                        'Pelaporan dugaan penyalahgunaan atau insiden keamanan data.',
                    ]}
                />
                <p>
                    Permintaan diajukan kepada administrator sistem arumanis, yang
                    akan memverifikasi identitas pemohon dan menindaklanjutinya
                    bersama instansi terkait sesuai kewenangan atas data tersebut.
                </p>
            </LegalSection>

            <LegalSection id='cookie' title='9. Cookie & Penyimpanan Lokal'>
                <p>
                    Aplikasi menggunakan cookie dan penyimpanan lokal browser untuk
                    menjaga sesi login, preferensi antarmuka, serta informasi versi
                    build agar pembaruan aplikasi dapat diterapkan dengan benar.
                </p>
            </LegalSection>

            <LegalSection id='perubahan' title='10. Perubahan Kebijakan'>
                <p>
                    Kebijakan Privasi dapat diperbarui untuk menyesuaikan perubahan
                    fitur, regulasi, atau praktik pengelolaan data. Versi terbaru akan
                    dipublikasikan di halaman ini dengan tanggal pembaruan.
                </p>
            </LegalSection>

            <LegalSection id='kontak' title='11. Kontak'>
                <p>
                    Untuk pertanyaan privasi atau permintaan terkait data pribadi,
                    hubungi administrator sistem arumanis. Bidang Air Minum dan
                    Sanitasi Kabupaten Cianjur adalah unit terkait, bukan pemilik
                    kanal resmi arumanis; permintaan informasi publik diajukan melalui
                    PPID Kabupaten Cianjur.
                </p>
                <p>
                    Lihat juga{' '}
                    <a href='/terms' className='font-black underline underline-offset-2'>
                        Syarat & Ketentuan
                    </a>{' '}
                    untuk ketentuan penggunaan platform.
                </p>
            </LegalSection>
        </LegalPageLayout>
    )
}