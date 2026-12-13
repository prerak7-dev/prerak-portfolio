# Home Meridian globe

Eight new generated watercolor surface paintings, one per seasonal light/dark appearance. The corresponding Portfolio Projects moons informed their mineral washes and paper texture. The paintings were generated as opaque 2:1 longitude/latitude maps without a silhouette, globe shading or a baked rim.

To prepare new source paintings, name them `<season>-<light|dark>.png` and run `node scripts/prepare-meridian-globes.mjs <source-directory>`. It joins the longitudinal edges and calibrates light-mode paper tones to the wide and portrait sky plates. The regenerated night paintings use slate and mineral tones drawn from each Home landscape. They are trimmed past the stretched source edges and rewrapped with overlapping native-scale paint. `node scripts/build-meridian-home.mjs --eclipse-only` then rebuilds the loading and reduced-motion compositions without changing the terrain layers. Both commands also accept `--appearance=dark` to leave daylight assets untouched.
