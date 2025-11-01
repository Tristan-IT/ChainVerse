const sharp = require('sharp');

async function main() {
  try {
    const inputPath = 'public/ChainVerse-logo.png';
    const outputPath = 'public/ChainVerse-logo-email.webp';

    await sharp(inputPath)
      .resize({ width: 96 })
      .webp({ quality: 55 })
      .toFile(outputPath);

    console.log(`Generated ${outputPath}`);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

main();
