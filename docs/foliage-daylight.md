# Daylight foliage and turf

The street scenes use clusters of painted geometry and masked photographic material detail rather than pictures of complete trees. The procedural trunk splits before the last canopy tier and flares into the soil. Separate local twigs emerge along the first forks; curved textured leaf sprays at their tips retain openings in the canopy. Narrow serrated and broader lobed masks give the outer profiles some variation. They are plausible broadleaf park and street trees, not a surveyed list of botanical species or historic specimens. Branch wind is deliberately small and phase-continuous; it does not change the walking corridor or the mapped positions of park trees.

The rail renderer keeps the existing mid- and far-distance trees and tile budgets. Near deciduous rows receive photographic detail, adding at most one material pass to that tile. Evergreen silhouettes keep their existing covers. City trunk material uses the same grayscale bark family.

The Common's turf switches to a short sward map at its supplied 1.4 m scale. Larger verdure and wear variations remain procedural in world-local metres. Scanned floor detail at the roots, low curved blade cards near the path, and sparse individual litter supply close depth. The pavers, grade, tracks, gate approaches, routes, and player collision dimensions are unchanged.

In the broader rail scene, the distant tree layers now take light from the simulated solar direction. Rather than brightening the entire crossed picture equally, the shader estimates a rounded crown and avoids the needle-like seam from the edge-on sheet. The close tree clusters apply transmitted light after each tree’s tint. The seasonal thinning and tile budgets are unchanged.

## Reused material sources

All files here are optimized WebP derivatives of public CC0 material channels; no personal recording or station reference photograph is copied into a texture. The original map downloads are not distributed in the simulator.

| Packed source | Origin and changes |
| :-- | :-- |
| `forest_bark.webp`, `forest_bark_normal.webp` | [Tree Bark 03](https://polyhaven.com/a/tree_bark_03), Rob Tuytel / Poly Haven, CC0. Diffuse resized to 768 px and slightly desaturated to avoid stamping the same moss tint on every trunk; OpenGL normal resized to 512 px. |
| `forest_broadleaf.webp` | [Island Tree 02](https://polyhaven.com/a/island_tree_02), Rico Cilliers and Rob Tuytel / Poly Haven, CC0. The scanned atlas supplies leaf interiors and their fine veins. The generated outline masks, petioles, woody twig shapes, stitched branch atlas and 3D crown are original; this is not the island tree model or a tropical-species claim. |
| `forest_sod.webp`, `forest_sod_normal.webp` | [Grass 001](https://ambientcg.com/view?id=Grass001), ambientCG's CC0 *procedural* lawn material (not a scan of Boston). Derivative color downsampled to 768 px, OpenGL normal to 512 px, with small chroma reduction on the color. |
| `forest_floor_litter.webp` | [Leafy Grass](https://polyhaven.com/a/leafy_grass), Charlotte Baglioni / Poly Haven, CC0. Color map resized to 512 px for eroded root and litter patches, not used as a full-size lawn. |

[Poly Haven license](https://polyhaven.com/license) · [ambientCG license](https://docs.ambientcg.com/license/). The six compressed maps are just under 1 MB together. They use the existing packed offline material system; there are no new texture network requests at ride time.

### Receipts

Source downloads inspected for this revision (SHA-256, before derivative packing):

- Poly Haven leaf diffuse: `f56d762a1507754752abf164cc12acbc1e87ce87fa609ac44b98a1b0037c89d8`
- Poly Haven leaf alpha: `f4341f147988dbe6b58d9ca841a8f0e4bcff25bc40d05f9877da82006d489c39`
- Poly Haven bark diffuse: `2b48c669a1787d708b1c10b3c726fddf9007099d5eb8873e316d388a8079a12b`
- Poly Haven bark OpenGL normal: `36d355a7cb1d5158aa4ae8d36792ec1a4e47434063d7d13d0c56dfeb805c237f`
- Poly Haven forest floor diffuse: `cfa40bc9d9417d1852db8753a8d5917f110c40101179f63543c382e39bc05e4a`
- ambientCG Grass001 single-asset archive: `902f447a64171c8099589642d5bf2d1d6e52c40e94d957eb78eae722084b0cfb`

Run `node --test test/foliage-daylight.test.js` for deterministic transforms, atlas tile inset and fallback geometry.

To regenerate the maps locally, put the Grass001 1K JPG archive in a scratch folder as `lawn.zip`. From the **Poly Haven 1K** channel downloads use `leaf.jpg` for Island Tree 02 Leaves Diff (JPEG), `mask.png` for Leaves Alpha (PNG), `bark.jpg` and `bark-normal.jpg` for Tree Bark 03 Diffuse and OpenGL Normal (JPEG) and `grass.jpg` for Leafy Grass Diffuse (JPEG). Then run:

```sh
python3 tools/foliage-assets.py --input /path/to/cc0-source-maps --output assets/materials
```

## Verification

Matched Balanced Common eye-height studies used the same 640×360 Chromium SwiftShader viewport, weather, camera, and time for the baseline and this revision. WebGL successfully rendered the emergence, canopy, turf, memorial, grazing-sun, and October views. Planted-lawn and leaf edges were checked alongside the original freely visible photo references. The guide path, camera stops and terrain floor functions remain unchanged.

| Software-only fixture | 9.1 triangles / calls | Daylight triangles / calls | Median draw + one-pixel sync |
| :-- | --: | --: | :-- |
| Common exit | 540,453 / 150 | 561,697 / 158 | 2,364 → 1,962 ms |
| Under the canopy | 539,107 / 144 | 560,351 / 152 | 1,892 → 2,266 ms |
| Nine-tree rail material/LOD fixture | 2,288 / 6 | 3,850 / 7 | Not benchmarked |

The park draw numbers include the rest of the rendered Common and shadows. The two timings use seven warmed samples each in a shared software-rendering environment; the ranges overlap. They are not displayed frame rate, handset or GPU benchmarks. The separate rail test demonstrates that an isolated near-tree group renders without a shader or context error, not a measured cost across a complete route.
