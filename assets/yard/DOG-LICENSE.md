# Standing companion dog — Grab3D (CC0)

The current `dog-companion.glb` derives from **Dog** by **Grab3D**, under the **CC0 1.0 Universal Public Domain Dedication**.

- Official model and download page: https://grab3d.com/models/animals/dog/
- Original full-resolution GLB: https://grab3d.com/dl/dog/dog.glb
- Source license: https://grab3d.com/dl/dog/LICENSE.txt
- Source manifest: https://grab3d.com/dl/dog/manifest.json
- CC0 legal text: https://creativecommons.org/publicdomain/zero/1.0/legalcode
- Source page, license, manifest and actual GLB checked 2026-11-30.

## Provenance

Grab3D's license and manifest expressly disclose that the base mesh and textures were generated with Meshy and then cleaned up, scaled, textured and checked in Blender. This is an **AI-assisted generic mixed-breed dog asset**, not a photographic scan, a reconstruction of the user's pet, a specific documented dog or a breed-accurate model. Its naturalistic coat texture should not be described as measured photographic evidence.

The source CC0 dedication covers the model and textures and permits modification and redistribution. Attribution is not required by CC0, but the application retains this source credit:

> Dog by Grab3D — CC0. AI-assisted source; mesh optimization and interaction rig modified for this project.

Neither Grab3D nor Creative Commons endorses this project.

## Distributed asset and changes

- Source: 15,998,932 bytes, 329,190 triangles, 4K base-color/normal/metallic-roughness textures, static mesh.
- Source SHA-256: `d3b6e308c4fb5272c07111b5c63a72ea2c74aa4ab88edcc6fb7be07eba42d82b`.
- Distributed mesh: 111,924 triangles, 69,263 vertices. glTF-Transform simplification with ratio 0.34 and error limit 0.001 preserves the silhouette and UVs.
- Distributed textures: original 4K base color, normal resized to 2K, metallic-roughness resized to 1K. Embedded JPEGs, no external decoder or asset host needed at runtime.
- Distributed SHA-256: `1b1f0603c026c798cb777666ab76b352ae50d88372a3c82c365801c27420fea7`.
- Geometry is +Y up, broadly +Z forward; the neck and head are offset toward +X in this asymmetric standing pose. Nose-front centroid measured from 976 dark texture samples: source coordinates `(0.1403523, 0.6193317, 0.4654194)`.

`yard-dog.js` scales the model to 0.82 m and places the lowest paw vertices at local Y=0. It constructs a four-bone skin at runtime for a restrained neck bow, rib-cage breathing and tail motion. Neck weighting keeps the entire muzzle rigid; the neck transition distributes the bend. Feeding uses a 31.5-degree bow to a raised food surface derived from the transformed nose marker, not a generic bowl coordinate. No source animation or original skeletal rig is claimed.

The living-room interaction distinguishes forehead, ears, chest, back, nose, paws and distal tail. A local post-skinning coat effect models up to 2.2 mm of inward compression on soft areas. The suspended toy uses a reachable neck arc and the animated muzzle to test contact. Idle includes occasional glances with rest periods. All paw vertices below source Y=0.20 m have zero animation weight; a geometry check measured zero paw displacement during the full feeding pose. These are authored virtual responses, not a simulation of animal physiology.

## Retained prior asset

The repository also retains `dog-golden-retriever.glb` from the previous release, which is not loaded by the current `yard-dog.js`. That asset is **Golden Retriever** by **vinish.dev**, **CC BY 4.0** (https://vinish.dev/free-3d-models/dogs, https://creativecommons.org/licenses/by/4.0/). It was modified with `_FUR` ribbon coordinates and runtime strand rendering in the prior release. Its distributed SHA-256 is `d0ba138808a655cc13d290255281716814f29b990b765b53da447a98a710cdad`. This attribution is retained while that file remains distributed.
