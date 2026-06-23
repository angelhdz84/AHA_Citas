const fs = require('fs');
const code = fs.readFileSync('assets/js/libs/alpine.js', 'utf8');

// Find x-data handler registration
const idx = code.indexOf('d("x-data"');
if (idx >= 0) {
  console.log('=== x-data handler ===');
  console.log(code.substring(idx, idx + 600));
}

// Find $n function (directive executor)
const snIdx = code.indexOf('function $n(');
if (snIdx >= 0) {
  console.log('\n=== $n function ===');
  console.log(code.substring(snIdx, snIdx + 600));
}

// Find the function that evaluates x-data expression
// Look for 'appShell' or 'data' evaluation
const evalIdx = code.indexOf('evaluate');
if (evalIdx >= 0) {
  // Check within d("x-data" handler
}

// Find what happens with the data result - where reactive scope is created
const scopeIdx = code.indexOf('addScopeToNode');
if (scopeIdx >= 0) {
  console.log('\n=== addScopeToNode ===');
  console.log(code.substring(scopeIdx, scopeIdx + 300));
}

// Check for any try-catch within the start function's call chain
const startFnIdx = code.indexOf('function _r()');
const varEtIdx = code.indexOf('var Et=[', startFnIdx);
console.log('\n=== Between start and var Et ===');
console.log(code.substring(startFnIdx, varEtIdx));
