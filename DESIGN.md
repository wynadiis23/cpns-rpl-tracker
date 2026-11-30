# DESIGN.md — Gr8r Studio

> **A calm, structured project management workspace.**  
> Dokumen ini mendefinisikan filosofi visual, token desain, hierarki tipografi, tata letak (*layout*), arsitektur CSS, serta standar komponen dan interaksi untuk **Gr8r Studio** (`gr8rstudio/gr8r-studio`).

---

## 1. Filosofi Desain (*Design Principles*)

Gr8r Studio dirancang dengan pendekatan **tenang (*calm*), terstruktur (*structured*), dan berfokus pada kejelasan informasi (*clarity-first*)** layaknya alat produktivitas modern (seperti Linear dan Asana).

* **Ketenangan Visual (*Visual Calmness*):** Menggunakan latar belakang netral dengan kontras lembut, batas (*border*) tipis berpresisi tinggi (`1px`), dan penekanan warna hanya pada status penting, prioritas, serta aksi utama.
* **Struktur & Keselarasan Ketat (*Strict Alignment*):** Seluruh elemen—mulai dari *breadcrumb*, *page header*, *toolbar*, hingga tampilan *list*, *table*, dan *board*—bermula pada garis vertikal yang sama menggunakan satu variabel *gutter* terpusat (`var(--gutter)`).
* **Nol Ketergantungan UI (*Zero-Framework Craftsmanship*):** Dibangun murni dengan **HTML semantik, Vanilla CSS modular, dan ES Modules** tanpa *framework* eksternal, menghasilkan performa instan, transisi halus, dan ukuran bundel yang sangat ringan.
* **Konsistensi Lintas Tampilan (*Multi-View Continuity*):** Entitas yang sama (tugas, proyek, anggota) mempertahankan identitas visual (warna status, lencana prioritas, avatar inisial) di seluruh 6 tampilan proyek: *Overview, Board, List, Table, Calendar,* dan *Timeline*.

---

## 2. Arsitektur Stylesheet

Seluruh sistem visual dikelola di dalam direktori `src/styles/` dan dimuat secara berurutan (*cascade order*) melalui `src/styles/index.css`:

| Urutan | File | Tanggung Jawab |
| :--- | :--- | :--- |
| `01` | `tokens.css` | Sumber kebenaran tunggal (*Single Source of Truth*) untuk palet warna, tipografi, skala spasi, radius sudut, bayangan (*elevation*), dan `--gutter`. |
| `02` | `base.css` | Reset CSS modern, *custom scrollbar*, gaya tipografi dasar, dan konfigurasi tema terang/gelap (`theme.js`). |
| `03` | `shell.css` | Kerangka utama aplikasi: *Sidebar* navigasi tetap, *Topbar* dengan *breadcrumb* & pemicu *Command Palette* (`Ctrl+K`), serta area konten utama. |
| `04` | `components.css` | Elemen atomik & molekuler: tombol (*buttons*), lencana status (*badges*), *pill* prioritas, avatar inisial, kartu KPI (*stat cards*), dan *progress bar*. |
| `05` | `panels.css` | Tata letak khusus tampilan data: papan Kanban (*Board*), daftar terkelompok (*List*), tabel data (*Table*), kisi kalender (*Calendar*), dan bagan Gantt (*Timeline*). |
| `06` | `overlays.css` | Lapisan mengambang: *Task Detail Drawer* (panel geser kanan), *Modal*, *Popover*, *Context Menu*, *Toast*, dan *Command Palette*. |
| `07` | `states.css` | Status interaktif & umpan balik: *hover*, *focus-visible*, status aktif, *selected*, *dragging* (seret & lepas), serta *empty states*. |
| `08` | `motion.css` | Kurva *easing* standar, transisi mikro (*micro-interactions*), animasi *skeleton loading*, dan penghormatan terhadap `prefers-reduced-motion`. |
| `09` | `responsive.css` | Penyesuaian *breakpoint* untuk tablet dan layar *mobile* (termasuk navigasi bawah *bottom bar* pada layar kecil). |

---

## 3. Sistem Token Desain (`tokens.css`)

### 3.1 Palet Warna (*Color System*)
Sistem warna dibagi menjadi lapisan permukaan (*surfaces*), batas (*borders*), teks (*ink*), aksen merek, dan warna semantik status. Mendukung mode **Light** (default) dan **Dark** melalui atribut tema pada elemen akar.

#### Permukaan & Batas (*Surfaces & Borders*)
* `--bg-app`: Latar belakang kanvas utama workspace (abu-abu sangat terang / *off-white* lembut pada mode terang; *charcoal* gelap pada mode gelap).
* `--bg-sidebar`: Latar belakang panel navigasi kiri, sedikit berbeda kontrasnya dari kanvas utama untuk memisahkan zona navigasi dan zona kerja.
* `--bg-surface`: Permukaan kartu, baris tabel, dan kolom papan (*elevated surface*).
* `--bg-subtle` / `--bg-hover`: Latar belakang saat kursor diarahkan (*hover*), *input field*, atau header kelompok.
* `--border-subtle`: Garis pemisah tipis (`1px solid`) antar baris, kartu, dan panel.
* `--border-strong`: Garis tepi untuk elemen fokus, kontrol aktif, dan batas *input*.

#### Teks (*Typography Ink*)
* `--text-primary`: Kontras tinggi untuk judul halaman, nama tugas, dan data utama.
* `--text-secondary`: Kontras sedang untuk metadata, nama proyek, tanggal jatuh tempo, dan sub-label.
* `--text-muted`: Kontras rendah untuk *placeholder*, stempel waktu relatif (*"38m ago"*), dan ikon dekoratif.

#### Warna Semantik Status & Prioritas
Digunakan secara konsisten untuk proyek (*In Progress, Planning, At Risk, Completed*) dan tingkat prioritas tugas:
* **Neutral / Planning / Low:** Abu-abu lembut (`--tone-neutral-bg`, `--tone-neutral-fg`).
* **Info / In Progress / Medium:** Biru terstruktur (`--tone-info-bg`, `--tone-info-fg`).
* **Success / Completed / Done:** Hijau tenang (`--tone-success-bg`, `--tone-success-fg`).
* **Warning / High Priority:** Kuning/Ambar hangat (`--tone-warning-bg`, `--tone-warning-fg`).
* **Danger / At Risk / Urgent / Overdue:** Merah terukur (`--tone-danger-bg`, `--tone-danger-fg`).

---

### 3.2 Tipografi (*Typography*)

Gr8r Studio menggunakan font sans-serif geometris-humanis yang bersih (dimuat via Google Fonts di `index.html`) dengan angka tabular (`font-variant-numeric: tabular-nums`) agar kolom tanggal, persentase progres, dan penghitung tugas sejajar secara vertikal.

| Peran Tipografi | Token / Kelas | Ukuran | Ketebalan (*Weight*) | *Line Height* | Penggunaan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Page Title** | `--text-xl` / `.page-title` | `20px – 24px` | `600` (SemiBold) | `1.25` | Judul halaman utama (*"Good afternoon, Tanjim"*, nama proyek). |
| **Section Heading** | `--text-lg` / `.sec-title` | `15px – 16px` | `600` (SemiBold) | `1.35` | Judul widget dashboard (*My tasks*, *Project progress*) & grup tugas. |
| **Body / Task Title** | `--text-base` | `13.5px – 14px` | `400 / 500` | `1.45` | Nama tugas, teks deskripsi, dan konten utama tabel/daftar. |
| **UI Control / Label** | `--text-sm` | `12.5px – 13px` | `500` (Medium) | `1.4` | Tombol, tab tampilan, item *sidebar*, dan *breadcrumb*. |
| **Micro / Badge / Meta**| `--text-xs` | `11px – 12px` | `500 / 600` | `1.3` | Lencana status, *shortcut hint* (`Ctrl+K`), tanggal, dan inisial avatar. |

---

### 3.3 Skala Spasi, Radius, & *Gutter*

* **Grid Spasi Dasar (`4px` base unit):**
  `--sp-1` (`4px`), `--sp-2` (`8px`), `--sp-3` (`12px`), `--sp-4` (`16px`), `--sp-5` (`20px`), `--sp-6` (`24px`), `--sp-8` (`32px`).
* **Shared Layout Gutter (`--gutter`):**
  Variabel `--gutter` (`24px` pada desktop, menyusut menjadi `16px` pada layar kecil) mengatur *padding* horizontal di semua komponen tingkat halaman agar seluruh tepi kiri dan kanan sejajar presisi.
* **Radius Sudut (*Border Radius*):**
  * `--radius-xs` (`4px`): *Checkbox*, tombol kecil, lencana persegi, dan pintasan keyboard (`kbd`).
  * `--radius-sm` (`6px`): Tombol standar, *input*, item menu *sidebar*, dan *custom select*.
  * `--radius-md` (`8px` – `10px`): Kartu tugas di Kanban *Board*, panel widget dashboard, dan *popover*.
  * `--radius-lg` (`12px`): *Modal dialog* dan *Command Palette*.
  * `--radius-full` (`9999px`): Avatar pengguna, *pill* status, dan indikator titik warna proyek.

---

## 4. Tata Letak Aplikasi (*Application Shell*)

Struktur kerangka kerja dirender oleh modul `src/shell/`:

```text
+-----------------------------------------------------------------------+
|  SIDEBAR (Fixed Width)  |  TOPBAR (Breadcrumb | Search Ctrl+K | +New) |
|                         +---------------------------------------------+
|  • Gr8r Studio Logo     |  PAGE HEADER (Title, Subtitle, Actions)     |
|  • Primary Nav          |  VIEW TABS / TOOLBAR (Filter, Sort, Group)  |
|    (Home, Inbox,        +---------------------------------------------+
|     My Tasks...)        |                                             |
|  • Workspace Views      |  MAIN VIEWPORT (var(--gutter))              |
|  • Projects List        |  [Dashboard Grid / Board / List / Table /   |
|    (Expandable views)   |   Calendar / Timeline / Files]              |
|  • Teams                |                                             |
|  • User Profile Footer  |                                             |
+-------------------------+---------------------------------------------+
```

* **Sidebar (`src/shell/sidebar.js`):** Lebar tetap (`~240px`), dapat diciutkan (*collapsible*). Memuat navigasi utama dengan lencana penghitung (*Inbox 4, My Tasks 2*), daftar proyek dengan indikator warna, dan sub-tautan cepat (*Board, List, Timeline, Files*).
* **Topbar (`src/shell/topbar.js`):** Tinggi tetap (`~48px–52px`), memuat navigasi *breadcrumb* dinamis, bilah pemicu pencarian cepat (`Search or jump to… Ctrl+K`), tombol pembuatan cepat (`+ New`), dan menu profil.
* **Responsive Mobile Navigation:** Pada layar `< 768px`, *sidebar* disembunyikan ke dalam *drawer* dan digantikan oleh *Bottom Navigation Bar* (`Home`, `My Tasks`, `Projects`, `Inbox`, `More`).

---

## 5. Katalog Komponen & Pola Interaksi

### 5.1 Ikonografi (`core/icons.js` & Vite Virtual Plugin)
* Menggunakan pustaka **Lucide Icons** melalui fungsi pembantu `ic('icon-name')`.
* Plugin khusus di `vite.config.js` (`virtual:icons`) memindai kode sumber saat waktu *build* dan hanya membundel SVG inline untuk ikon yang benar-benar digunakan.
* Ukuran standar ikon: `14px`–`16px` di dalam tombol/navigasi, dan `18px`–`20px` untuk *header* atau *empty state*.

### 5.2 Formulir & Kontrol Kustom (`ui/select.js`)
* **Custom Select:** Kode HTML tetap ditulis menggunakan elemen `<select>` bawaan demi aksesibilitas dan semantik. Modul `ui/select.js` secara otomatis meningkatkan tampilannya menjadi menu *dropdown* bergaya sistem desain sambil menjaga elemen `<select>` asli tetap sinkron sebagai sumber data.
* **Inline Editing:** Judul tugas dan properti di dalam *Task Drawer* mendukung penyuntingan langsung (*click-to-edit*) yang disimpan secara otomatis saat *blur* (`data-blur`).

### 5.3 Komponen Data & Visualisasi
* **KPI Summary Cards:** Kartu ringkasan di beranda menampilkan metrik utama (*Active projects, Open tasks, Completed, Overdue*) dengan angka besar `tabular-nums` dan sub-label kontekstual (*"1 at risk"*, *"2 need attention"*).
* **Avatar Stack:** Menampilkan avatar berbasis inisial dua huruf (mis. `TI`, `SC`, `JC`) dengan latar belakang warna deterministik per anggota dan indikator kelebihan anggota (`+4`).
* **Progress Bar:** Bilah horizontal tipis (`4px–6px` tinggi) dengan sudut membulat penuh yang memvisualisasikan persentase penyelesaian proyek (`0%–100%`).
* **Task Detail Drawer (`overlays/`):** Panel geser dari sisi kanan layar saat tugas diklik, menampilkan status penyelesaian, *assignee*, tanggal jatuh tempo, proyek, prioritas, daftar *subtasks* (`features/subtasks.js`), lampiran, dan riwayat komentar/aktivitas.

---

## 6. Konvensi State, Aksi, & Gerak (*Motion & State Conventions*)

1. **Alur Render Deterministik (`render()`):**
   * Setiap halaman dan tampilan adalah fungsi murni yang mengembalikan *HTML string* berdasarkan state global `S` (`src/core/store.js`).
   * Saat state berubah, `render()` membangun ulang DOM secara efisien sambil mempertahankan posisi fokus (*activeElement*) dan posisi gulir (*scroll position*).
2. **Delegasi Event Deklaratif (`data-a`):**
   * Elemen interaktif tidak memasang *event listener* satu per satu, melainkan mendeklarasikan atribut `data-a="namaAksi"` (serta `data-in` untuk input dan `data-blur` untuk kehilangan fokus).
   * `src/actions/events.js` mendelegasikan interaksi langsung ke tabel aksi terpusat `A`.
3. **Drag and Drop (`actions/`):**
   * Mendukung pemindahan kartu tugas antar kolom status pada tampilan **Board** dan pengaturan urutan tugas pada tampilan **List**, lengkap dengan umpan balik *placeholder* visual dan pembaruan state instan.
4. **Persistensi Lokal:**
   * Perubahan state disimpan secara otomatis (*debounced* `150ms`) ke `localStorage` (`gr8r.v2`), sehingga seluruh interaksi terasa instan tanpa latensi jaringan.

---

## 7. Checklist Implementasi Komponen Baru

Saat menambahkan fitur atau komponen baru ke dalam **Gr8r Studio**, pastikan hal-hal berikut terpenuhi:
- [ ] **Gunakan Token CSS:** Tidak ada nilai warna *hex/rgb* atau ukuran spasi *hardcoded*; gunakan variabel dari `src/styles/tokens.css`.
- [ ] **Sejajarkan dengan `--gutter`:** Pastikan konten sejajar secara horizontal dengan *header* halaman menggunakan `var(--gutter)`.
- [ ] **Gunakan `ic('nama-ikon')`:** Pastikan nama ikon valid di Lucide agar terdeteksi oleh plugin `virtual:icons`.
- [ ] **Dukungan Keyboard & Fokus:** Semua elemen interaktif dapat diakses via `Tab`, memiliki gaya `:focus-visible` yang jelas, dan mendukung pintasan `Command Palette` (`Ctrl+K` / `Cmd+K`) jika relevan.
- [ ] **Deklaratif dengan `data-a`:** Daftarkan *handler* aksi di `src/actions/` alih-alih menyematkan skrip inline.