const fs = require('fs');
const c = fs.readFileSync('assets/js/libs/alpine.js', 'utf8');

// Find M function (evaluate)
const mIdx = c.indexOf('function M(');
if (mIdx >= 0) {
  const mBody = c.substring(mIdx, mIdx + 800);
  console.log('M function:', mBody);
}

// Also find Ji function (the check at start of data handler)
const jiIdx = c.indexOf('function Ji(');
if (jiIdx >= 0) {
  console.log('\nJi function:', c.substring(jiIdx, jiIdx + 200));
}

// Find ue function
const ueIdx = c.indexOf('function ue(');
if (ueIdx >= 0) {
  console.log('\nue function:', c.substring(ueIdx, ueIdx + 200));
}

// Find Te function
const teIdx2 = c.indexOf('function Te(');
if (teIdx2 >= 0) {
  console.log('\nTe function:', c.substring(teIdx2, teIdx2 + 200));
}
