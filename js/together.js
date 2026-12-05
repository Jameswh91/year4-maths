/* Things to try together, away from the screen: one short idea per topic, for the weekly summary.
   Hand-written for an 8-year-old and a parent, nothing to buy, no screens. They have NOT been reviewed by a teacher yet.
   Two per topic, so the suggestion changes from week to week but stays the same all week. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});
  const T = (M.together = {});

  T.IDEAS = {
    place: [
      { title: 'Dice numbers', text: 'Roll three dice and make the biggest 3-digit number you can. Say it out loud, then say what each digit is worth. Roll again and try for the smallest.' },
      { title: 'Round it on the move', text: 'Out and about, read a price, a house number or a car number plate and round it to the nearest 10, then the nearest 100.' },
    ],
    addsub: [
      { title: 'Shop sums', text: 'Pick three things from a catalogue or a receipt. Add the prices in your head by splitting into tens and ones, then check it in a column on paper.' },
      { title: 'Hidden number', text: 'Write five sums with one number missing, like 47 + __ = 91, and swap with each other. Check by doing the opposite sum.' },
    ],
    muldiv: [
      { title: 'Tables on the move', text: 'Ask one fact at a time in the car or on a walk, like "six sevens?". If it sticks, count up in sevens together instead of telling her. A few minutes is plenty.' },
      { title: 'Make an array', text: 'Lay raisins or Lego out in 6 rows of 7. Count them, then turn the picture round: 7 rows of 6. Same answer, and a good way to see why.' },
    ],
    fractions: [
      { title: 'Cut it up', text: 'Cut a sandwich or a pizza into 8. Ask "if we eat 3, what fraction is left?" and "how many eighths make a half?"' },
      { title: 'Share a pile', text: 'Take 24 coins or bricks. Share them into 4 equal groups to find a quarter, then take 3 groups to find three quarters. Try 20 and 30 as well.' },
    ],
    decimals: [
      { title: 'Coin hunt', text: 'Make £2.35 with real coins, three different ways. Then say it as a decimal and as pence.' },
      { title: 'Measure in tenths', text: 'Measure things around the house with a ruler in centimetres and millimetres. Write each one as a decimal, like 4.7 cm, and put them in order.' },
    ],
    measure: [
      { title: 'What time will it be?', text: 'At different times of day ask "what time will it be in 25 minutes?" Look at the analogue clock and the digital one together.' },
      { title: 'Kitchen measures', text: 'Bake or pour something together. Read the scales or the jug, and switch between grams and kilograms or millilitres and litres.' },
    ],
    geometry: [
      { title: 'Shape hunt', text: 'Find five right angles, three pairs of parallel lines and one thing with a line of symmetry in a room. Sketch your favourite.' },
      { title: 'Treasure map', text: 'Draw a grid on paper and hide a treasure at a point like (4, 6). Give clues by moving along then up, and swap over.' },
    ],
    stats: [
      { title: 'Tally the traffic', text: 'Tally the colours of passing cars for ten minutes. Draw a bar chart or a pictogram, then write two questions about it for each other.' },
      { title: 'Family survey', text: 'Ask ten people their favourite fruit. Show it in a table and a chart, then say which is most popular and by how many.' },
    ],
  };

  const dayNumber = (key) => { const [y, m, d] = key.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 864e5); };
  /* The idea for a topic this week: it changes every Monday, and not within the week. Null for a topic with no ideas. */
  T.pick = function (topicId, today) {
    const list = T.IDEAS[topicId];
    return list && list.length ? list[Math.floor((dayNumber(today) + 3) / 7) % list.length] : null; // +3: day 0 was a Thursday, so weeks start on Monday
  };
})(typeof window !== 'undefined' ? window : globalThis);
