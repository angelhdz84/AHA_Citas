const fs = require('fs');
const code = fs.readFileSync('assets/js/libs/alpine.js', 'utf8');

// Search for x-data in single or double quotes
const patterns = [
  'd(\'x-data\'',
  'd("x-data"',
  '"x-data",function',
  "'x-data',function",
  '"x-data",(e,',
  "'x-data',(e,"
];

for (const p of patterns) {
  const idx = code.indexOf(p);
  if (idx >= 0) {
    console.log('Found:', p);
    console.log(code.substring(idx, idx + 1200));
    console.log('\n---\n');
  }
}

// Also search for where Pe entries are populated for x-data
// Search for x-data in the whole file
let count = 0;
let pos = -1;
while ((pos = code.indexOf('x-data', pos + 1)) !== -1 && count < 5) {
  console.log(`x-data at ${pos}:`, code.substring(Math.max(0,pos-50), pos+80));
  count++;
}
