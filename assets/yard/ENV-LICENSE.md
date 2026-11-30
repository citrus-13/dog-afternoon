# Garden environment assets

Retrieved and verified 2026-11-30. Photographic assets are **CC0 1.0 Universal**: https://creativecommons.org/publicdomain/zero/1.0/ . Poly Haven permits redistribution, modification and commercial use: https://polyhaven.com/license . All runtime assets are served locally with the application.

## Studio Garden — current scene

- Source: https://polyhaven.com/a/studio_garden
- Photographer: Sergej Majboroda.
- Source metadata: https://api.polyhaven.com/files/studio_garden
- Panorama: https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/studio_garden.jpg
- Lighting: https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/studio_garden_1k.hdr
- `env-garden-panorama.webp`: native photographic panorama resized to 6144×3072 with Lanczos, WebP quality 76 (about 4.1 MiB).
- `env-garden-panorama-4k.webp`: same photograph resized to 4096×2048, WebP quality 74 (about 1.9 MiB), used on phone/coarse-pointer/small-texture hardware. sRGB in both cases. No AI-generated additions or sharpening.
- `env-garden.hdr`: 1024×512 source averaged 2×2 in linear RGB radiance, re-encoded as 512×256 RGBE RLE (about 517 KiB). Used for prefiltered lighting. The brightest source pixel is x=614,y=132; the directional sun follows its spherical direction and the same scene rotation as the photograph.

The single photograph is projected onto a shallow proxy enclosure: estimated capture height 1.55 m, far radius 36 m, yaw −0.60 radians, flat ground at y=0. Photographic rays intersect the floor or four upright boundary planes, whichever is nearer. Estimated boundary distances are 7.0 m (white terrace wall), 7.3 m (rear garden), 6.2 m (brick facade) and 7.8 m (side hedge). This keeps vertical photographed walls upright across capture height instead of flattening their lower halves onto the floor. The geometry is an original image-based approximation, not a surveyed photogrammetric reconstruction; furniture, irregular plants and true wall corners can still have limited parallax accuracy. A transparent ground receiver overlays the dog's animated shadows. No artificial terrace disk, circular edging or primitive plant stands in front of the photograph.

Three.js is distributed under MIT; the complete license is preserved at `vendor/three-r180/LICENSE`.

## Preserved previous stone assets (not loaded by current scene)

- Source: https://polyhaven.com/a/stone_tiles
- Artist: Christopher Melani.
- `env-stone-color.webp`: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/stone_tiles/stone_tiles_diff_1k.jpg
- `env-stone-normal.webp`: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/stone_tiles/stone_tiles_nor_gl_1k.jpg
- `env-stone-arm.webp`: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/stone_tiles/stone_tiles_arm_1k.jpg
- Source JPEGs converted to WebP quality 91 at 1024×1024. Color uses sRGB; OpenGL tangent normals and packed AO/roughness/metallic use linear data. Preserved as existing project assets; current runtime requests only the panorama and HDR above.
