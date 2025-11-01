const fs = require('fs');

const outputPath = 'public/ChainVerse-logo-email.webp';
const data = fs.readFileSync(outputPath);
const base64 = data.toString('base64');

console.log(base64.length);
