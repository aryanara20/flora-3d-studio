---
name: flora-3d-studio
description: Generate low-poly procedural trees (40 world species, Nusantara first — beringin, trembesi, jati, kamboja, flamboyan, kelapa, bambu, mangga) as GLB with Rama's Flora 3D Studio World Edition + its MIT zero-dependency MCP server. Use when a game/scene needs trees, vegetation, landmarks or MultiMesh forest scatter — before using GPL tree packs or hand-modelling foliage.
---

> **Source:** Flora 3D Studio — World Edition by Rama Nararya Anuraga (SAVOSARENTEAM), MIT. Repo: https://github.com/aryanara20/flora-3d-studio — visual studio at https://aryanara20.github.io/flora-3d-studio/ (`index.html`), zero-dependency MCP server at `mcp/flora3d-mcp-server.mjs` in the repo, client configs in `configs/`, example recipes in `examples/`.

# Flora 3D Studio

## Kapan dipakai
- Game/scene butuh pohon: landmark kota (trembesi/beringin), pinggir jalan, taman, hutan, sawah, pantai (kelapa), kebun (mangga).
- Mengganti aset pohon berlisensi GPL/berat: pohon Flora terukur ±674 tris / 25 KB per GLB (vs Modular Tree GPL 8.284 tris / 372 KB di game ojol) — hemat ±92%.
- Scatter hutan/taman dengan MultiMesh: generate 3–6 varian (spesies × seed) lalu instance ratusan kali.

Jangan pakai blob MCP untuk close-up (bulat-bulat); mode leaf-card bertekstur HTML layak close-up gameplay, atau vegetasi yang harus bergoyang per-daun (pakai shader angin di atas mesh Flora saja).

## Cara aman
1. **Audit teks dulu.** Baca HTML/kode server sebagai teks; jangan jalankan script tak dikenal dari file unduhan. HTML studio memuat Tailwind CDN + Three.js.
2. **Jalur MCP (sudah terbukti):** server `flora3d-mcp-server.mjs` zero-dependency (Node built-ins saja, tanpa `npm install`), dual-era `initialize` + `server/discover`, tulis hanya ke `FLORA3D_OUTPUT_DIR`, tanpa overwrite kecuali `overwrite:true`, spesies/argumen tak dikenal ditolak. Tools: `list_world_trees`, `get_tree_recipe`, `generate_tree_glb`, `export_studio_recipe`. Jalankan hanya server dari repo resmi di atas yang sudah diaudit — bukan unduhan baru yang belum dibaca.
3. **Jalur manual:** user membuka studio HTML, pilih spesies, atur slider, ekspor GLB/PNG/recipe JSON. Recipe = sumber kebenaran, simpan di repo game.
4. Output GLB masuk folder aset game hanya setelah user menyetujui contoh/lineup-nya (screenshot dulu).

## Parameter penting
- Bentuk: `height`, `girth` (ketebalan batang), `depth` (kedalaman percabangan), `spread` (lebar tajuk), `droop` (juntai cabang), `gnarl` (bengkok/keriting batang), `density` (kerapatan daun), `leafSize`, `wind` (pose angin).
- Warna: bark tint, leaf base, leaf tip (gradien daun). Hati-hati kamboja: bunganya sangat putih di render — turunkan tip color bila terlalu mencolok.
- `seed`: varian reproduksibel. Pola terbukti: 2 seed per spesies (a/b) untuk landmark agar tidak kembar.
- Mode tumbuh per spesies di katalog: umbrella (trembesi/flamboyan), weeping (beringin + aerial roots & buttress), standard, dll. — jangan paksa parameter melawan mode-nya.

## Spesies (40) — Nusantara unggulan dulu
Nusantara & Asia Tenggara: **beringin** (Ficus benjamina), **trembesi** (Samanea saman), **jati**, **kamboja**, **flamboyan**, **kelapa**, **bambu_petung**, **mangga**, kapok (randu).
Dunia: sakura, red_maple, ginkgo, black_pine, willow, wisteria, english_oak, silver_birch, scots_pine, olive, italian_cypress, european_beech, norway_spruce, sequoia, aspen, jacaranda, monkey_puzzle, joshua_tree, sugar_maple, bald_cypress, baobab, acacia, dragon_blood, date_palm, tamarisk, atlas_cedar, rainbow_eucalyptus, silver_fern, pohutukawa, boab, kauri.

Pilihan cepat: landmark alun-alun/jalan kota → trembesi + beringin; warung/taman → kamboja + mangga + flamboyan; pantai → kelapa; hutan jati → jati rapat MultiMesh; gerbang desa → beringin besar.

## Integrasi Godot
- **Tekstur asli (mode HTML studio, v26):** studio HTML punya 9 bark canvas texture + 8 leaf-card alpha texture 512 (broadleaf/fern/palm/bamboo/blossom/maple/needle/vine), material daun `alphaTest 0.45` DoubleSide + vertex color base→tip, bark map+bump. MCP server menyederhanakan ekspor jadi canopy blob vertex-color 674 tris (terlihat bulat-bulat) — untuk pohon bertekstur pakai generator HTML / port-nya (±4,2–5,3 rb tris/pohon, kelapa 800, bambu 7,7 rb, tekstur 256 tertanam GLB, alpha scissor MASK).
- **MultiMesh:** satu spesies+varian = satu `MultiMeshInstance3D`; variasikan transform per instance (rotasi Y acak, skala 0,85–1,2, miring ≤2°). Ratusan pohon = 1 draw call per varian. Landmark tunggal boleh MeshInstance biasa.
- **Skala:** tinggi katalog dalam meter (trembesi ±14 m, kamboja ±4,8 m) — samakan dengan karakter/bangunan sebelum scatter; skala non-uniform hanya untuk menyesuaikan spot lama, hati-hati batang gepeng.
- **LOD:** pohon Flora sudah ringan (±674 tris); untuk hutan jauh pakai `visibility_range` fade + billboard/impostor PNG dari ekspor studio bila perlu. Matikan shadow casting untuk pohon jauh, pertahankan untuk landmark dekat.
- **Angin:** shader vertex sederhana (goyang ∝ tinggi vertex × wind) di material daun; jangan animasi per-instance di CPU.
- Tanam mengikuti heightmap Terra 3D Studio (y dari heightmap yang sama) dan samakan fog dengan Sky 3D Studio.

## Lisensi & kredit
MIT © 2026 Rama Nararya Anuraga (SAVOSARENTEAM) — server, katalog, dan GLB hasil generate bebas dipakai komersial, termasuk menggantikan aset GPL. Kredit di README game: "Trees generated with Flora 3D Studio by Rama Nararya Anuraga (SAVOSARENTEAM), MIT." Third-party UI studio (Three.js, Tailwind — MIT, font OFL; lihat `THIRD_PARTY_NOTICES.md` di paket) tidak ikut ke aset ekspor.
