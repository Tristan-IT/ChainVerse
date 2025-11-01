const fs = require('fs');

const outputPath = 'public/ChainVerse-logo-email.webp';
const base64 = fs.readFileSync(outputPath).toString('base64');
const dataUri = `data:image/webp;base64,${base64}`;

fs.writeFileSync('logo-uri-email.txt', dataUri);
fs.writeFileSync('.env-email-logo', `EMAIL_BRAND_LOGO_DATA_URI=${dataUri}`);

console.log(`Wrote data URI (${dataUri.length} chars) to logo-uri-email.txt and .env-email-logo`);
