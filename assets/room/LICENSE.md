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
- `room-backdrop.jpg`: 1600×1000 perspective view produced by ray projection of that same photograph onto the same estimated room enclosure, at the original backdrop capture direction `(0.86, 0.21, 0.64)`, 2.18 m distance, 36-degree vertical field of view, approximate dog center `(0, 0.43, 0.045)`. This empty-room view is used on the care page. The live room and its cover images frame Hana from the front. No additional content was synthesized.

## Scene reconstruction

The environment uses estimated capture height 1.48 m, ceiling 3.05 m, yaw −1.285 rad, and four upright walls at 4.1, 4.7, 5.1 and 5.5 m from the capture position. Spherical photographic rays intersect the floor, ceiling or nearest wall. This keeps the floor level and walls upright. It is an image-based shallow enclosure, not a fully modeled or surveyed room: furnishings retain photographic detail but have limited depth/parallax accuracy during large camera moves. Furniture-specific depth boxes were rejected after visual inspection because they introduced discontinuities. The floor overlays only the animated dog's shadow at opacity 0.22. A receiver-only 5×5 binomial PCF filter softens its edge over approximately 6 cm, while the dog's separately anchored foot contact shading remains unchanged.

Lighting uses this room's HDR reflections, a subdued window-directed key and warm indoor fill. The viewer's device hour controls a gentle daytime-to-evening grade and fill change; no live weather or precise solar calculation is claimed. Disposal releases panorama, HDR, PMREM, mesh/material and shadow resources and restores prior scene environment state.

Three.js is MIT licensed; see `../../vendor/three-r180/LICENSE`.
