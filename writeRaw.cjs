#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// Recursively read all files in a directory
async function readDirRecursive(dir) {
  const entries = await fs.promises.readdir(dir, { withFileTypes: true });
  const files = await Promise.all(entries.map(async entry => {
    const fullPath = path.join(dir, entry.name);
    return entry.isDirectory()
      ? await readDirRecursive(fullPath)
      : [fullPath];
  }));
  return files.flat();
}

// Check if file has .ts or .tsx extension
function isTsOrTsx(filePath) {
  return filePath.endsWith('.ts') || filePath.endsWith('.tsx');
}

async function main() {
  const folder = process.argv[2];
  if (!folder) {
    console.error('Usage: node file.js <folder>');
    process.exit(1);
  }

  try {
    // Get all files recursively and filter for .ts and .tsx files
    const allFiles = await readDirRecursive(folder);
    const tsFiles = allFiles.filter(isTsOrTsx);

    // Read content of each file and prefix with a comment showing the file path
    const fileContents = await Promise.all(
      tsFiles.map(async file => {
        const content = await fs.promises.readFile(file, 'utf8');
        return `// ${file}\n${content}`;
      }),
    );

    // Concatenate contents and write to the output file named "raw"
    const rawContent = fileContents.join('\n\n');
    await fs.promises.writeFile('NyloAppCtx', rawContent);

    console.log(`Successfully concatenated ${tsFiles.length} files into "raw"`);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

main();
