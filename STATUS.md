# STATUS — Emberline GP (best-racing-game-20261202-2000)

Build selesai di sesi run ini. Bundle/submit DILAKUKAN sesi utama berikutnya
(run ini tidak sign, tidak submit, tidak bundle).

## Entri

- Kompetisi: `best-racing-game-20261202-2000` — "Make the best racing game", $100, 50 paid places, deadline Jumat 4 Des 2026 03:00 WIB (20:00 UTC 3 Des). Blind rounds 4 (R1 cutoff 3 Des 09:00 WIB).
- Repo GitHub (public): https://github.com/Rahmanhaq/emberline-gp
- Entry commit (kode game lengkap): `802247ee87edbc37f66b062008b35da54a8521a9`
- Anchor: `makefun anchor da3de3e655683f4318044a3f628e3959fc6d4378 round 34479544`
  (root commit `da3de3e655683f4318044a3f628e3959fc6d4378`, drand round 34479544)
- LICENSE: MIT (dari `makefun init`).
- Claim file: `.makefun/owner.json` → wallet `6wYmrGHv6wMDVE5AekSyWFmQiJTLMVuSgwwAt25vudcs` (keypair-2).
- Judul entri yang disarankan saat submit: "Emberline GP".

## Konsep game: Emberline GP

Balap 2D top-down di canvas, sirkuit Sunset Loop 1280×720 (dunia 2600×1750).
Kamu memilih 1 dari 4 mobil, lalu balapan 3 lap melawan 3 rival.

- 4 mobil yang mainnya beda: Ember/Comet S (seimbang), Vela/Apex GT (top speed),
  Kora/Razor R (handling, tikungan tajam), Juno/Bolt X (akselerasi).
- Sirkuit Sunset Loop: spline tertutup 798 sampel, panjang 5.566 px, tikungan
  hairpin + S-curves + lurusan utama dengan grandstand; kecepatan target di
  tikungan jauh lebih rendah (260 vs 552 px/s) — rem lebih awal dibayar.
- Countdown 3-2-1-GO, lalu 3 lap; garis finish kotak-kotak di lurusan utama;
  checkpoint tengah lap mencegah potong jalan; lap counter, posisi P1–P4,
  timer balapan, best lap, speedometer km/h, dan minimap dengan bentuk trek.
- Drift (Space): grip turun, mobil slide, bekas ban + asap; off-track lambat
  ("OFF TRACK — SLOW!"); dinding mengikis kecepatan tapi guard rail
  mengarahkan mobil kembali ke trek (tidak bisa nyangkut).
- 2 boost pad cyan di trek (+35% top speed 1,2 dtk); rival AI ikut racing line,
  mengerem di tikungan, dan rubber-band ringan supaya rombongan tetap rapat.
- Hasil akhir: tabel klasemen 4 mobil + waktu + best lap, tombol Race Again /
  Change Car; best lap tersimpan di localStorage.
- Suara disintesis WebAudio (tanpa file audio): dengung mesin ikut kecepatan,
  bunyi selip, beep countdown, chime lap, fanfare finish; M untuk mute.
- Kontrol: WASD/panah menyetir, tahan mouse untuk mengarahkan ke kursor,
  Space drift, P pause, M mute, klik kartu mobil + tombol START di layar judul.
- Struktur source (satu tugas jelas per file, nama deskriptif): `game/src/config.js`
  (tuning + mobil + palet), `random.js` (RNG seed), `track.js` (spline + lap math),
  `physics.js` (dinamika mobil + drift + dinding), `ai.js` (rival + autopilot),
  `world.js` (state balapan + lap + hasil), `audio.js` (suara sintesis),
  `input.js` (keyboard + mouse), `render.js` (gambar + HUD + layar), `shots.js`
  (scene screenshot deterministik), `main.js` (wiring).

## Hasil uji main (playtest)

Headless Node (`~/workspace/makefun/best-racing-game-20261202-work/test-world.mjs`,
aturan asli, tanpa DOM) — 23/23 PASS:
- Trek: 798 sampel, panjang 5.566 px, garis start di lurusan utama.
- Autopilot menyelesaikan balapan 3 lap: lap 17,4 / 16,3 / 16,3 dtk, total 50,0 dtk,
  hasil Ember P1 50,0 dtk, Vela P2 50,1 dtk, Juno P3 52,0 dtk, Kora P4 52,3 dtk —
  rombongan rapat sampai akhir.
- Keempat mobil menyelesaikan balapan sebagai mobil pemain (47,9–51,9 dtk).
- Pemain idle KALAH (0 lap, P4) — ancaman rival nyata.
- Boost pad menyala; tidak ada lap palsu saat start; tiap scene screenshot
  deterministik (byte-identik antar 2 run): cover (lap 2 di garis finish),
  race (lap 2 di S-curves), drift (drift di tikungan), finish (tabel hasil).

Browser headless (Chrome for Testing 159, CDP,
`~/workspace/makefun/best-racing-game-20261202-work/emberline-shots.mjs`) — PASS:
- Boot layar judul, pilih mobil Kora dengan klik kartu, klik START → countdown → play.
- Menyetir dengan keyboard (gas + belok + drift): kecepatan 278 px/s, mobil tetap
  di dunia; pause P membekukan jam balap (6,60 → 6,60 selama 700 ms) dan resume
  melanjutkan (7,10).
- 4 screenshot asli 1280×720 (JPEG 45–56 KB, di bawah cap 256 KiB): cover lap 2
  di garis finish, race lap 2 di S-curves, drift lap 1 di hairpin, finish "YOU WIN!"
  + tabel klasemen; semua diperiksa visual langsung.
- Console error: tidak ada. Failed request: tidak ada. Request di luar server
  game sendiri: tidak ada (62 request, semua lokal).

`main.ts` — 2 run menghasilkan output byte-identik (`diff -r` bersih);
dossier.json 318.737 byte (di bawah cap 1,5 MiB); vendor/makefun-game.ts sama
dengan kit (sha256 dc671875…).

## Catatan build

- Perbaikan saat uji: setir sempat terlalu sensitif (belok penuh 0,9 dtk memutar
  mobil 106°) dan mobil bisa nyangkut di dinding — turn rate diturunkan
  (2,3/2,2/2,6/2,3), otoritas setir di kecepatan tinggi dikurangi, dan dinding
  kini mengarahkan heading mobil kembali ke arah trek. Uji Node 23/23 tetap lolos.
- Screenshot cover dan race sempat hampir identik (beda 0,5 dtk di garis finish);
  scene race dipindah ke 24 dtk (S-curves, lap 2) dan panel speed diperbaiki
  (angka km/h tidak lagi menimpa label).

## Cara menjalankan

```sh
node serve.ts
# lalu buka http://localhost:8080
```
