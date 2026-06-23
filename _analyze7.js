const fs = require('fs');
const c = fs.readFileSync('assets/js/libs/alpine.js', 'utf8');

// Find the evaluate property assignment on Alpine
const evalIdx = c.indexOf('evaluate:');
if (evalIdx >= 0) {
  console.log('evaluate in Alpine:', c.substring(evalIdx - 30, evalIdx + 50));
}

// Find M function more carefully
// Check for evaluate alias in the Alpine export object
const alpineObjIdx = c.indexOf('var Ht=B;');
if (alpineObjIdx >= 0) {
  // Check what B contains
  const before = c.substring(Math.max(0, alpineObjIdx - 500), alpineObjIdx);
  console.log('\nBefore Ht=B:');
  console.log(before);
}

// Let's check $r which seems to be the Alpine namespace
const arIdx = c.indexOf('$r,');
if (arIdx >= 0) {
  console.log('\n$r namespace:', c.substring(arIdx, arIdx + 300));
}

// Find the full Alpine namespace assembly
const ginIdx = c.indexOf('gin:$r');
if (ginIdx >= 0) {
  console.log('\nFull namespace:', c.substring(ginIdx - 200, ginIdx + 500));
}
