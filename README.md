# Loop Fed Real-Time

Dashboard live hubungan Minyak, Inflasi (Breakeven), Fed (Real Yield), Dollar (DXY), dan Emas (XAU/USD), lengkap dengan prediksi arah emas 1 jam, 1 hari, dan 1 bulan ke depan.

**By Letkol Czi Tedi Setia Herlambang**

## Fitur

- Data live tanpa API key: TradingView Scanner (XAU/USD, WTI, DXY), FRED (DFII10, T10YIE), CNBC Quote (US10YTIP 10Y TIPS)
- Jam WIB real-time dan jam akhir prediksi rolling (now + 1 jam, + 24 jam, + 1 bulan)
- Kesimpulan otomatis NAIK / TURUN / NETRAL dengan skor, kekuatan sinyal, dan status Sinkron/Divergen terhadap emas
- Model dikalibrasi ulang dari evaluasi 6 bulan terakhir (Jun–Des 2026) + 2 tahun data harian: horizon 1 jam & 1 hari memakai reversal teknikal emas (momentum makro harian tidak terbukti akurat); horizon 1 bulan memakai momentum kuartalan (3 bulan) — Real Yield 30%, Minyak 25%, Breakeven 25%, DXY 20%, ambang netral ±0,25
- Diagram alur Minyak -> Inflasi -> Fed -> Dollar -> Emas
- Auto-refresh tiap 60 detik, cache data terakhir di browser
- Proxy serverless `/api/proxy` (Vercel Function) agar FRED, TradingView, dan CNBC tetap bisa diakses dari HTTPS tanpa masalah CORS; jika FRED tidak bisa diakses dari server, Real Yield & Breakeven diambil dari data yield curve Treasury AS (fallback otomatis)

## Jalankan lokal

Buka `index.html` langsung di browser (tanpa build, tanpa dependensi).

## Deploy ke Vercel

1. Push folder ini ke repo GitHub.
2. Buka [vercel.com/new](https://vercel.com/new), pilih **Import Git Repository**, pilih repo tersebut.
3. Framework Preset: **Other**, tanpa build command, output directory root. Klik **Deploy**.


## Status

Deploy otomatis ke Vercel dari branch main.
