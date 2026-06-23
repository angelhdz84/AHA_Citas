const fs = require('fs');
const c = fs.readFileSync('assets/js/libs/alpine.js', 'utf8');

// Find the d("data" registration
const idx = c.indexOf('d("data"');
if (idx >= 0) {
  const dataHandler = c.substring(idx, idx + 1500);
  console.log('data handler:', dataHandler);
}

// Check ur function (attribute name transformer)
// ur maps attribute names - it strips the prefix
const urIdx = c.indexOf('function ur(');
if (urIdx >= 0) {
  console.log('\nur function:', c.substring(urIdx, urIdx + 400));
}

// Check fr (prefix registry)
const frIdx = c.indexOf('var fr=');
if (frIdx >= 0) {
  console.log('\nfr:', c.substring(frIdx, frIdx + 200));
}

// Check bt (prefix)
const btIdx = c.indexOf('var bt=');
if (btIdx >= 0) {
  console.log('\nbt:', c.substring(btIdx, btIdx + 100));
}
