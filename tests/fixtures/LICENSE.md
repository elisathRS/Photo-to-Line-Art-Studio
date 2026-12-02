# Test fixtures: license

`sample-pet.jpg` and `sample-landscape.jpg` are **synthetic images generated locally** by
`make-samples.py` (Pillow + numpy, fixed random seeds). They contain no third-party photographs
or assets and were not downloaded from anywhere.

They are dedicated to the public domain under **CC0 1.0** (https://creativecommons.org/publicdomain/zero/1.0/).
Use them for anything.

They imitate photos (soft light, blur, sensor-like noise, fur and grass texture) so that edge-preserving
smoothing matters in tests. They are not real photographs: line-art quality on real photos is judged
separately with the public OpenCV sample images used by `docs/validation/harness/`.
