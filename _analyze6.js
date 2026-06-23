const fs = require('fs');
const c = fs.readFileSync('assets/js/libs/alpine.js', 'utf8');

// Find Ln function
const lnIdx = c.indexOf('function Ln(');
if (lnIdx >= 0) {
  const lnBody = c.substring(lnIdx, lnIdx + 1000);
  console.log('Ln function:', lnBody);
}

// Find Ne function (the result handler from evaluator)
const neIdx = c.indexOf('function Ne(');
if (neIdx >= 0) {
  console.log('\nNe function:', c.substring(neIdx, neIdx + 200));
}

// Find F function (merge proxies)
const fIdx = c.indexOf('function F(');
if (fIdx >= 0) {
  console.log('\nF function:', c.substring(fIdx, fIdx + 400));
}
