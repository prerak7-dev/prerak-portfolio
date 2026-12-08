import { gateSealLandmark } from './gateSealMotion.js';

export const GATE_SEAL_ART_EXTENT = 1.08;

export function gateSealCircleCoverage(x, y) {
  const grain = .006 * Math.sin(x * x * 41 + y * y * 27);
  const t = Math.max(0, Math.min(1, (Math.hypot(x, y) - .948 + grain) / .075));
  return 1 - t * t * (3 - 2 * t);
}

export const GATE_SEAL_SHAPE_GLSL = `
  float sealCircleCoverage(vec2 point) {
    vec2 squared = point * point;
    float grain = .006 * sin(squared.x * 41. + squared.y * 27.);
    return 1. - smoothstep(.948, 1.023, length(point) + grain);
  }
`;

export function prepareGateSealArtwork(image, portrait, size = 192) {
  const { x, y, diameter } = gateSealLandmark(portrait);
  const extent = image.naturalWidth * diameter * GATE_SEAL_ART_EXTENT;
  const face = document.createElement('canvas');
  face.width = face.height = size;
  const context = face.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, image.naturalWidth * x - extent / 2,
    image.naturalHeight * y - extent / 2, extent, extent, 0, 0, size, size);
  const paint = context.getImageData(0, 0, size, size);
  for (let row = 0; row < size; row++) for (let column = 0; column < size; column++) {
    const u = (2 * (column + .5) / size - 1) * GATE_SEAL_ART_EXTENT;
    const v = (2 * (row + .5) / size - 1) * GATE_SEAL_ART_EXTENT;
    paint.data[(row * size + column) * 4 + 3] *= gateSealCircleCoverage(u, v);
  }
  context.putImageData(paint, 0, 0);
  return { face };
}
