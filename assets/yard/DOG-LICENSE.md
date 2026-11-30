# Golden Retriever model

**Golden Retriever** by **vinish.dev**, licensed under **Creative Commons Attribution 4.0 International (CC BY 4.0)**.

- Author's official model and license page: https://vinish.dev/free-3d-models/dogs
- Original file linked by that page: https://vinish-models.pages.dev/dogs/golden-retriever.glb
- License deed: https://creativecommons.org/licenses/by/4.0/
- Full legal terms: https://creativecommons.org/licenses/by/4.0/legalcode
- Download and official page verified on 2026-11-30.

The official model page expressly permits personal and commercial use, modification and sharing with attribution. The downloaded glTF `asset.copyright` also credits vinish.dev under CC BY 4.0; `asset.extras` includes the author, license URL, source and credit.

## Distributed asset

`dog-golden-retriever.glb` is derived from the original GLB, renamed for this project, with compact `_FUR` vertex coordinates added to identify 2,066 existing mane/tail fur ribbons. Original geometry positions, skin weights, textures and clips are preserved. It includes the skeleton, six source animation clips, textures and materials. No decoder or remote asset service is required at runtime.

- Bytes: 4,887,072 (4.66 MiB)
- SHA-256: `d0ba138808a655cc13d290255281716814f29b990b765b53da447a98a710cdad`
- Source animations: Idle, Walk, Trot, Run, Sit, Bark.
- Coordinate system: +Y up, nose toward +Z.

## Project changes and attribution

`yard-dog.js` scales the displayed dog to approximately 0.82 m tall. It filters Idle to the neck/head/ears/tail/jaw so the paws remain grounded, adds breathing and petting responses, and adds a neck/head/jaw eating pose for a raised bowl. The runtime material adds fine tapered strand cutouts to identified fur ribbons, applies the same cutouts in shadow rendering, and reduces the original coarse color/normal texture contrast. The GLB adds the corresponding `_FUR` attribute; original downloaded data is preserved in project evidence.

Display this attribution in the app's credits with linked source and license:

> Golden Retriever by vinish.dev — CC BY 4.0. Modified fur rendering and animations.

The model is a generic reusable dog asset, not a reconstruction of the user's pet. Neither the author nor Creative Commons endorses this project. All rights not covered by the license remain with their respective holders; the CC license supplies the model without warranties.
