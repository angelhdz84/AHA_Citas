const fs = require('fs');
const c = fs.readFileSync('assets/js/libs/alpine.js', 'utf8');

// Check if there's an @ to x-on mapping
const atIdx = c.indexOf('@');
if (atIdx >= 0) {
  const atMap = c.indexOf('@', c.indexOf('fr'));
  // Check fr registrations
  const reIdx = c.indexOf('re(');
  if (reIdx >= 0) {
    console.log('re calls:');
    let pos = -1;
    while ((pos = c.indexOf('re(', pos + 1)) !== -1) {
      console.log(' re at', pos, ':', c.substring(pos, pos + 60));
    }
  }
}

// Check for the @ directive handler in Pe
const pAtIdx = c.indexOf('Pe["@"');
if (pAtIdx >= 0) {
  console.log('\nPe["@"]:', c.substring(pAtIdx, pAtIdx + 100));
}

// Find the on directive handler
const onIdx = c.indexOf('d("on"');
if (onIdx >= 0) {
  console.log('\nd("on"):', c.substring(onIdx, onIdx + 200));
}

// Find the __x_ directive or the mapping function
const atOnIdx = c.indexOf('Ie("@');
if (atOnIdx >= 0) {
  console.log('\nIe("@):', c.substring(atOnIdx, atOnIdx + 150));
}

// Check for the prefix transformation that maps @ -> x-on
const IeDefinition = c.indexOf('var Ie=');
if (IeDefinition >= 0) {
  console.log('\nIe:', c.substring(IeDefinition, IeDefinition + 200));
}
const ke = c.indexOf('var ke=');
if (ke >= 0) {
  console.log('\nke:', c.substring(ke, ke + 50));
}
