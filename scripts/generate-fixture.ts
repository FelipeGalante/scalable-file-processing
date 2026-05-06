import fs from "node:fs";
import { once } from "node:events";
import path from "node:path";

async function generateFixture() {
  const args = process.argv.slice(2);
  const fixturePath = args[0];
  const count = parseInt(args[1], 10);
  const unit = args[2].toLowerCase(); // kb, mb, gb

  if (!fixturePath || isNaN(count) || !unit) {
    console.error("Usage: tsx generate-fixture.ts <path> <count> <unit>");
    process.exit(1);
  }

  let sizeInBytes = 0;
  if (unit === "kb") sizeInBytes = count * 1024;
  else if (unit === "mb") sizeInBytes = count * 1024 * 1024;
  else if (unit === "gb") {
    // Constraint: Limit to 1GB
    const limitedCount = Math.min(count, 1);
    sizeInBytes = limitedCount * 1024 * 1024 * 1024;
  } else {
    console.error("Invalid unit. Use kb, mb, or gb.");
    process.exit(1);
  }

  console.log(`Generating ${sizeInBytes} bytes fixture at ${fixturePath}...`);

  const dir = path.dirname(fixturePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const writeStream = fs.createWriteStream(fixturePath);
  const bytesPerLine = 5; // 4 digits + newline
  const totalLines = Math.floor(sizeInBytes / bytesPerLine);
  const linesPerChunk = 10_000;

  let generatedLines = 0;
  while (generatedLines < totalLines) {
    const linesInChunk = Math.min(linesPerChunk, totalLines - generatedLines);
    let chunk = "";

    for (let i = 0; i < linesInChunk; i += 1) {
      const value = Math.floor(Math.random() * 10_000);
      chunk += `${value.toString().padStart(4, "0")}\n`;
    }

    if (!writeStream.write(chunk)) {
      await once(writeStream, "drain");
    }

    generatedLines += linesInChunk;
  }

  writeStream.end();
  await once(writeStream, "finish");
  console.log("Fixture generated successfully.");
}

generateFixture().catch((err) => {
  console.error(err);
  process.exit(1);
});
