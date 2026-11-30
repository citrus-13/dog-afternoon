# Garden environment assets

Retrieved and verified 2026-11-30. All source assets below are **CC0 1.0 Universal** (public-domain dedication): https://creativecommons.org/publicdomain/zero/1.0/ . Poly Haven explicitly allows redistribution, modification and commercial use: https://polyhaven.com/license . No runtime requests go to Poly Haven.

## Garden Nook

- Source: https://polyhaven.com/a/garden_nook
- Photography: Dimitrios Savva; processing: Jarod Guest.
- Download: https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/garden_nook_1k.hdr
- Panorama source: https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/garden_nook.jpg
- `env-garden.hdr`: original 1024×512 HDR reduced to 512×256 by averaging linear RGB radiance, re-encoded as RGBE RLE. Used only for prefiltered image-based lighting, with linear color space.
- `env-garden-panorama.webp`: native 8192×4096 tonemapped panorama re-encoded as WebP quality 76; no sharpening or invented detail. Used on wide desktop viewports. `env-garden-panorama-4k.webp`: 4096×2048 Lanczos reduction, WebP quality 84, selected on viewports under 700 CSS pixels or GPUs without 8192 texture support. Both marked sRGB; background blurriness explicitly zero.
- This is a photographic spherical background, not a reconstructed 3D garden. Local plants, pots and paving provide actual parallax.

## Stone Tiles

- Source: https://polyhaven.com/a/stone_tiles
- Artist: Christopher Melani.
- `env-stone-color.webp`: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/stone_tiles/stone_tiles_diff_1k.jpg
- `env-stone-normal.webp`: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/stone_tiles/stone_tiles_nor_gl_1k.jpg
- `env-stone-arm.webp`: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/stone_tiles/stone_tiles_arm_1k.jpg
- Converted from 1024×1024 source JPEG to WebP quality 91, preserving full dimensions. Color uses sRGB; OpenGL tangent normals and packed AO/roughness/metallic use linear data. One source tile spans 3.2 meters; four tiles span the 12.8-meter patio.

## Original local scene work

`yard-environment.js` contains original procedurally generated geometry and small deterministic canvas textures: curved leaves, branches, terracotta vessels, soil, grass blades, stone edging and soft dappled shade. These are authored for this project; no third-party plant model or image was used. Instanced foliage and small textures limit draw calls and download size. The directional light, real shadow map and HDR lighting illuminate the animated dog supplied by the main scene.
