function print(id, alt, caption) {
  return { id, src: new URL(`../assets/hobbies/${id}.webp`, import.meta.url).href, alt, caption };
}

export const hobbies = [
  {
    name: 'Sports', harmony: 'sports',
    prints: [
      print('football', 'A footballer shooting beneath the Himalayas', 'One last goal before the light goes.'),
      print('basketball', 'A basketball arcs toward the hoop against a full moon', 'For a second, the moon is in play.'),
      print('ridge', 'A trail runner above a sea of clouds', 'The long way up has its rewards.'),
    ],
  },
  {
    name: 'Art', harmony: 'art',
    prints: [
      print('watercolor', 'A mountain study in watercolor beside a brush and pigments', 'Leave the snow to the paper.'),
      print('kathmandu', 'The rooftops of Kathmandu drawn in ink at dusk', 'Kathmandu, one roofline at a time.'),
      print('blossom', 'A white stag with flowering antlers under the stars', 'Spring found a place to rest.'),
    ],
  },
  {
    name: 'Music', harmony: 'music',
    prints: [
      print('guitar', 'An acoustic guitar beside a rain-streaked window', 'The rain keeps better time than I do.'),
      print('keys', 'Hands on piano keys in a shaft of golden light', 'A chord, and the room changes.'),
      print('nocturne', 'A grand piano on an island in a moonlit lake', 'A nocturne for an audience of one.'),
    ],
  },
  {
    name: 'Literature', harmony: 'literature',
    prints: [
      print('merlin', 'A castle and a forest rising from an open book', 'A whole kingdom in the fold.'),
      print('library', 'A spiral staircase winds up through a sunlit library', 'Somewhere upstairs, a book waits.'),
      print('ink', 'An ink pen trailing constellations over an open notebook', 'The first sentence is always the leap.'),
    ],
  },
];
