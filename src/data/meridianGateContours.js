// Traces of the inner masonry on the registered, already-scaled Home art.
// Coordinates are in the same cropped proof used to trace the stonework.
const wide = {
  source: [1672, 941, 886, 301, 334 / 650],
  left: [[212, 280], [220, 267], [251, 243], [266, 229], [269, 168], [289, 161], [312, 153],
    [315, 239], [315, 395], [318, 493], [321, 520], [318, 556], [317, 656], [315, 740], [316, 799],
    [307, 802], [291, 794], [273, 788], [260, 778], [244, 768], [241, 752], [229, 745], [224, 722],
    [214, 704], [209, 681], [210, 530], [212, 411]],
  right: [[456, 278], [446, 267], [420, 247], [407, 232], [404, 174], [379, 165], [358, 156],
    [355, 244], [354, 398], [352, 496], [349, 520], [352, 557], [353, 657], [352, 744], [351, 800],
    [360, 803], [375, 795], [391, 788], [407, 776], [424, 768], [428, 751], [441, 745], [448, 718],
    [456, 701], [460, 679], [458, 532], [456, 416]],
  throat: [[310, 158], [358, 162], [359, 350], [364, 534], [359, 708], [354, 800],
    [335, 814], [316, 801], [309, 705], [307, 532], [309, 343]],
  rig: [[212, 321, 280, 153, 681, 802], [456, 349, 278, 156, 679, 803]],
};

const portrait = {
  source: [887, 1774, 221, 780, 461 / 650],
  left: [[255, 365], [264, 356], [281, 342], [293, 333], [295, 290], [306, 287], [320, 278],
    [322, 365], [322, 455], [324, 512], [326, 539], [324, 572], [322, 654], [322, 708], [323, 748],
    [310, 748], [301, 739], [289, 735], [282, 725], [272, 721], [271, 709], [261, 700], [257, 682],
    [252, 662], [253, 608], [254, 496]],
  right: [[415, 364], [408, 357], [393, 343], [381, 333], [378, 290], [365, 284], [350, 278],
    [348, 362], [348, 456], [347, 513], [344, 539], [347, 574], [347, 654], [347, 709], [347, 748],
    [358, 748], [368, 740], [380, 735], [387, 725], [398, 720], [401, 708], [408, 700], [412, 682],
    [418, 662], [417, 606], [416, 492]],
  throat: [[319, 281], [351, 282], [352, 436], [354, 544], [353, 666], [349, 748],
    [335, 761], [320, 749], [316, 666], [316, 545], [318, 433]],
  rig: [[255, 326, 365, 278, 662, 748], [415, 344, 364, 278, 662, 748]],
};

function register(proof, orientation) {
  const [width, height, cropX, cropY, scale] = proof.source;
  const x = n => (cropX + n * scale) / width;
  const y = n => (cropY + n * scale) / height;
  const paths = ['left', 'right', 'throat'].map(name => proof[name].map(([px, py]) => [x(px), y(py)]));
  const points = paths.flat();
  const minimum = [Math.min(...points.map(p => p[0])) - .006, Math.min(...points.map(p => p[1])) - .006];
  const maximum = [Math.max(...points.map(p => p[0])) + .006, Math.max(...points.map(p => p[1])) + .006];
  return {
    asset: `cinematic/meridian-gate-v1/${orientation}-contours.webp`,
    paths,
    bounds: [...minimum, maximum[0] - minimum[0], maximum[1] - minimum[1]],
    leaves: proof.rig.map(([hinge, free, crownA, crownB, baseA, baseB]) => [x(hinge), x(free), y(crownA), y(crownB), y(baseA), y(baseB)]),
  };
}

export const MERIDIAN_GATE_CONTOURS = Object.freeze({ wide: register(wide, 'wide'), portrait: register(portrait, 'portrait') });
