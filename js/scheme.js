/* Which skills are usually taught in which term. Based on the White Rose Maths Year 4 scheme of learning
   (blocks per term). Schools differ in order and timing, so this only highlights - it never hides anything. */
(function (root) {
  'use strict';
  const M = (root.Maths = root.Maths || {});

  M.scheme = {
    name: 'White Rose Year 4',
    note: 'Based on the White Rose Maths Year 4 scheme. Your school may teach in a different order, so check with the class teacher.',
    terms: {
      autumn: {
        label: 'Autumn term',
        blocks: ['Place value', 'Addition and subtraction', 'Area', 'Multiplication and division A (3, 6 and 9 times tables)'],
        skills: ['pv-digit', 'pv-partition', 'pv-moreless', 'pv-round', 'pv-order', 'pv-roman', 'pv-negative', 'pv-count',
          'as-add', 'as-sub', 'as-missing', 'as-estimate', 'as-word', 'ms-area', 'md-tables', 'md-div-facts'],
      },
      spring: {
        label: 'Spring term',
        blocks: ['Multiplication and division B (factor pairs, ×÷ 10 and 100, written methods)', 'Length and perimeter', 'Fractions', 'Decimals A (tenths and hundredths)'],
        skills: ['md-by10', 'md-written', 'md-div-short', 'md-three', 'md-factors', 'md-word', 'ms-perimeter', 'ms-convert',
          'fr-shaded', 'fr-equiv', 'fr-addsub', 'fr-of-amount', 'fr-compare', 'dc-fracdec', 'dc-place', 'dc-divide'],
      },
      summer: {
        label: 'Summer term',
        blocks: ['Decimals B', 'Money', 'Time', 'Shape', 'Statistics', 'Position and direction'],
        skills: ['dc-equiv', 'dc-round', 'dc-compare', 'ms-money', 'ms-clock', 'ms-clock24', 'ms-timeunits', 'ms-duration',
          'ge-shapes', 'ge-triangles', 'ge-quads', 'ge-angles', 'ge-symmetry', 'ge-coords', 'st-table', 'st-bar', 'st-picto', 'st-line'],
      },
    },
    /* School terms: Sept-Dec autumn, Jan-Mar spring, Apr-Jul summer. August counts as the coming autumn. */
    termForDate(d) {
      const m = (d || new Date()).getMonth() + 1;
      return m >= 9 || m === 8 ? 'autumn' : m <= 3 ? 'spring' : 'summer';
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
