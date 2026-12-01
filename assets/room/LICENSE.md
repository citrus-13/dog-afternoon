# Photographic lounge assets

Source and CC0 license verified 2026-11-30. These are real photographic assets, not AI-generated images.

- Asset: **Wooden Lounge**, photographed by **Greg Zaal**.
- Asset page: https://polyhaven.com/a/wooden_lounge
- Public metadata: https://api.polyhaven.com/info/wooden_lounge
- Source file metadata: https://api.polyhaven.com/files/wooden_lounge
- License: **CC0 1.0 Universal**, https://creativecommons.org/publicdomain/zero/1.0/ . Poly Haven's license statement allows modification, commercial use and redistribution: https://polyhaven.com/license .
- Photographic panorama: https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/wooden_lounge.jpg
- Lighting radiance: https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/wooden_lounge_1k.hdr

The source depicts a furnished timber lounge with sofas, lamps, side tables and a pool table. Poly Haven categorizes the venue as hospitality; we make no claim that this is a private residence. The default view emphasizes the sofa and timber floor. Every runtime file is self-hosted by the app; loading the room sends no request to Poly Haven.

## Files and transformations

- `room-panorama.webp`: source tonemapped panorama resized to 6144×3072 with Lanczos, WebP quality 80; 850,874 bytes.
- `room-panorama-4k.webp`: same photograph resized to 4096×2048 with Lanczos, WebP quality 77; 361,890 bytes. Used for narrow screens, coarse pointers, save-data and smaller GPU texture limits.
- `room.hdr`: unmodified 1024×512 source RGBE HDR; 1,631,135 bytes. SHA-256 `f160ef7575e24a634f120f31f67c480923aa46f589ed4987756f9a8f1c5c1433`.
- `room-backdrop.jpg`: 1600×1000 perspective view produced by ray projection of that same photograph onto the same estimated room enclosure, at the original backdrop capture direction `(0.86, 0.21, 0.64)`, 2.18 m distance, 36-degree vertical field of view, approximate dog center `(0, 0.43, 0.045)`. This empty-room view is used on the care page. The live room and its covers use the modeled interior below. No additional content was synthesized.

## Interactive three-dimensional room

The playable room has modeled walls, window opening, curtains, door, floor and rug. Furniture is independent geometry and can be seen from all sides. The older photographic lounge panorama and care-page backdrop above belong to the earlier room. The original lighting HDR is used for indoor reflections.

Poly Haven provides the following CC0 assets. Furniture was packed into self-contained glTF binary files, with smaller JPEG texture maps. The cabinet and potted plant were simplified for mobile displays.

- [Sofa 03](https://polyhaven.com/a/sofa_03)
- [Mid-Century Lounge Chair](https://polyhaven.com/a/mid_century_lounge_chair)
- [Side Table 01](https://polyhaven.com/a/side_table_01)
- [Modern Wooden Cabinet](https://polyhaven.com/a/modern_wooden_cabinet)
- [Potted Plant 02](https://polyhaven.com/a/potted_plant_02)
- The floor and walls use [Herringbone Parquet](https://polyhaven.com/a/herringbone_parquet) and [Grey Plaster 02](https://polyhaven.com/a/grey_plaster_02). The rug uses resized color and OpenGL normal maps from [Wool Boucle](https://polyhaven.com/a/wool_boucle) with a woven border. The earlier rug maps use [Rough Linen](https://polyhaven.com/a/rough_linen).
- The window view and framed canopy photograph are crops of [Studio Garden](https://polyhaven.com/a/studio_garden), documented in [the garden asset credits](../yard/ENV-LICENSE.md).

Hana is a closed three-dimensional interpretation of the existing grey and white portrait. The additional angles were generated from that portrait as modeling references. Their silhouettes guided the sculpted resting pose. The original portrait supplies the eye, muzzle and flank detail on that surface and the color at the roots of the outer coat. The room covers are still frames from the interactive scene.

Three.js and its bundled loaders and controls are MIT licensed. See [Three.js license](../../vendor/three-r180/LICENSE).
