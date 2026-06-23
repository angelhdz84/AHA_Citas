const fs = require('fs');
const c = fs.readFileSync('assets/js/libs/alpine.js', 'utf8');

// Find all d("...") calls
const regex = /d\("([^"]+)"[^)]*\)/g;
let match;
const directives = [];
while ((match = regex.exec(c)) !== null) {
  directives.push(match[1]);
}
console.log('Directives found:', directives.length);
directives.forEach(d => console.log(' -', d));

// Also check what Pe contains at the end
// Look for what's in the built Alpine namespace
console.log('\n---');
// Check for "x-" in the file
const xMatch = c.match(/x-[a-z]+/g);
if (xMatch) {
  const uniqueX = [...new Set(xMatch)];
  console.log('x- attributes found:', uniqueX);
}
