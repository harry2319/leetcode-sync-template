import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const LANGUAGE_EXTENSIONS = {
  cpp: 'cpp',
  java: 'java',
  python: 'py',
  python3: 'py',
  c: 'c',
  csharp: 'cs',
  javascript: 'js',
  typescript: 'ts',
  php: 'php',
  swift: 'swift',
  kotlin: 'kt',
  dart: 'dart',
  golang: 'go',
  ruby: 'rb',
  scala: 'scala',
  rust: 'rs',
  racket: 'rkt',
  erlang: 'erl',
  elixir: 'ex',
  mysql: 'sql',
  mssql: 'sql',
  oraclesql: 'sql',
  postgresql: 'sql',
  pythondata: 'py',
  pandas: 'py',
  bash: 'sh',
};

/**
 * Maps a LeetCode language identifier to its file extension.
 */
export function getFileExtension(langName) {
  const normalized = String(langName || '').toLowerCase().trim();
  return LANGUAGE_EXTENSIONS[normalized] || 'txt';
}

/**
 * Formats the folder and base filename as `<4-digit-padded-id>-<titleSlug>`.
 */
export function formatProblemSlugName(questionFrontendId, titleSlug) {
  const paddedId = String(questionFrontendId).trim().padStart(4, '0');
  return `${paddedId}-${titleSlug}`;
}

/**
 * Builds the problem's README.md content matching LeetSync formatting.
 */
export function buildProblemReadme(question) {
  const { questionFrontendId, title, titleSlug, difficulty, content } = question;
  return [
    `<h2><a href="https://leetcode.com/problems/${titleSlug}/">${questionFrontendId}. ${title}</a></h2>`,
    `<h3>${difficulty}</h3>`,
    '<hr>',
    content.trim(),
    '',
  ].join('\n');
}

function formatPercentile(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value.toFixed(2);
  }
  return 'N/A';
}

/**
 * Formats the git commit message for a synced submission.
 */
export function formatCommitMessage(details) {
  const runtime = details.runtimeDisplay || 'N/A';
  const runtimePct = formatPercentile(details.runtimePercentile);
  const memory = details.memoryDisplay || 'N/A';
  const memoryPct = formatPercentile(details.memoryPercentile);
  return `Time: ${runtime} (${runtimePct}%), Space: ${memory} (${memoryPct}%) - LeetSync`;
}

/**
 * Writes the problem directory, raw source file, and README.md at repoRoot.
 * Returns the relative paths created.
 */
export async function writeProblemFiles(repoRoot, details) {
  const folderName = formatProblemSlugName(
    details.question.questionFrontendId,
    details.question.titleSlug
  );
  const ext = getFileExtension(details.lang);
  const codeFileName = `${folderName}.${ext}`;

  const folderPath = join(repoRoot, folderName);
  const codePath = join(folderPath, codeFileName);
  const readmePath = join(folderPath, 'README.md');

  await mkdir(folderPath, { recursive: true });

  const rawCode = details.code.endsWith('\n') ? details.code : `${details.code}\n`;
  await Promise.all([
    writeFile(codePath, rawCode, 'utf8'),
    writeFile(readmePath, buildProblemReadme(details.question), 'utf8'),
  ]);

  return {
    folderName,
    codeFile: `${folderName}/${codeFileName}`,
    readmeFile: `${folderName}/README.md`,
  };
}
