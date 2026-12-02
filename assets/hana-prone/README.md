# Hana in her resting pose

Three photographs of Hana supply the facial coat, eyes and nose. The body uses the existing reclining portrait of Rana and generated views of that pose.

## Geometry

The resting figure is a single closed surface with 55,002 vertices and 110,000 triangles. It measures about 0.52 m across, 0.44 m high and 1.07 m long in the scene. The nose, head, legs, paws and tail share that surface. The proportions are artistic estimates.

The binary is little-endian. Its 12-byte header holds the four ASCII bytes `HANA`, the vertex count and the index count (both Uint32). Float32 vertex positions and normals follow, then Uint16 triangle indices. Coordinates are in metres with +Y up and +Z forward.

## Appearance and motion

The loader in [hana-prone-body.js](../../hana-prone-body.js) shares the moving surface with the guard hairs. [hana-coat.js](../../hana-coat.js) samples separate eye windows, nose leather and underlying fur in resting coordinates. The profile coat uses one photographed side on both cheeks. [room-prone-hana.js](../../room-prone-hana.js) turns the skull as a unit and lets the outer hairs respond to strokes. The same animator handles the forelegs, blinks and other touch responses.

Geometry SHA-256 `ec74865771e94923cb2d207626b51b013aa45d6281fc1c284f8ba949289e1737`.
