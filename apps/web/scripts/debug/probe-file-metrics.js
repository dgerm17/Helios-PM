// Debug utility: report line count and longest-line length for a source file.
// Handy when diagnosing oversized client components that blow past read limits.
// Usage: node apps/web/scripts/debug/probe-file-metrics.js (edit the path below).
const fs = require('fs');
const f = 'C:/Users/danie/repos/helios/apps/web/src/app/table/TableViewClient.tsx';
const s = fs.readFileSync(f, 'utf8');
const l = s.split('\n');
console.log('lines=' + l.length);
console.log('maxlen=' + Math.max(...l.map(x => x.length)));
