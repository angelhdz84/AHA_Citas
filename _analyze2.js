const fs = require('fs');
const code = fs.readFileSync('assets/js/libs/alpine.js', 'utf8');

// Find Pe definition (directive handlers map)
const peIdx = code.indexOf('var Pe');
if (peIdx < 0) {
  const pe2Idx = code.indexOf('Pe=');
  if (pe2Idx >= 0) console.log('Pe=:', code.substring(Math.max(0,pe2Idx-30), pe2Idx+50));
}
if (peIdx >= 0) {
  console.log('Pe definition:', code.substring(peIdx, peIdx + 200));
}

// Find the d function (directive registration)
const dIdx = code.indexOf('function d(');
if (dIdx >= 0) {
  console.log('\nd function:', code.substring(dIdx, dIdx + 400));
}

// Find where d("x-data" is called
const xdataIdx = code.indexOf('d("x-data",');
if (xdataIdx >= 0) {
  console.log('\nd("x-data" full:', code.substring(xdataIdx, xdataIdx + 800));
}

// Find the S function and check what `t` parameter does
const sIdx = code.indexOf('function S(');
console.log('\nS function:', code.substring(sIdx, sIdx + 500));
