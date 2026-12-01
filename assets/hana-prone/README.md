# Hana in her resting pose

The existing grey and white portrait of Rana in this project supplied the visual reference. Two additional sets of views were generated to approximate her appearance from the side and behind.

## Geometry

The resting figure is a single closed surface with 55,002 vertices and 110,000 triangles. It measures about 0.52 m across, 0.44 m high and 1.07 m long in the scene. The nose, head, legs, paws and tail share that surface. The proportions are artistic estimates.

The binary is little-endian. Its 12-byte header holds the four ASCII bytes `HANA`, the vertex count and the index count (both Uint32). Float32 vertex positions and normals follow, then Uint16 triangle indices. Coordinates are in metres with +Y up and +Z forward.

## Appearance and motion

The loader in [hana-prone-body.js](../../hana-prone-body.js) shares the moving body surface with the guard hairs. [hana-coat.js](../../hana-coat.js) registers the original portrait at the eyes, nose and flank and samples the underlying coat from the resting coordinates. [room-prone-hana.js](../../room-prone-hana.js) handles head turns, individual foreleg articulation, blinks and responses to touch.

Geometry SHA-256 `ddae5d8d2fc5fe42f1e3952f7040b4edcd4d9de5541afd7906b565381fdd57de`.
