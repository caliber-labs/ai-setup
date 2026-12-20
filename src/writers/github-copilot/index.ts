import fs from 'fs';
import path from 'path';
import { appendManagedBlocks } from '../pre-commit-block.js';
import { assertSafeFilename, assertWithinCwd } from '../../lib/sanitize.js';

interface CopilotConfig {
  instructions: string;
  instructionFiles?: Array<{ filename: string; content: string }>;
}

export function writeGithubCopilotConfig(config: CopilotConfig): string[] {
  const written: string[] = [];

  if (config.instructions) {
    const instructionsPath = path.join('.github', 'copilot-instructions.md');
    assertWithinCwd(instructionsPath);
    fs.mkdirSync('.github', { recursive: true });
    fs.writeFileSync(instructionsPath, appendManagedBlocks(config.instructions, 'copilot'));
    written.push('.github/copilot-instructions.md');
  }

  if (config.instructionFiles?.length) {
    const instructionsDir = path.join('.github', 'instructions');
    assertWithinCwd(instructionsDir);
    fs.mkdirSync(instructionsDir, { recursive: true });

    for (const file of config.instructionFiles) {
      const filename = assertSafeFilename(file.filename, 'instruction filename');
      const filePath = path.join(instructionsDir, filename);
      assertWithinCwd(filePath);
      fs.writeFileSync(filePath, file.content);
      written.push(`.github/instructions/${filename}`);
    }
  }

  return written;
}
