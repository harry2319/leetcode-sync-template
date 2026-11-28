import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  getFileExtension,
  formatProblemSlugName,
  buildProblemReadme,
  formatCommitMessage,
  writeProblemFiles,
} from '../src/formatter.js';

describe('formatter', () => {
  it('maps LeetCode language names to file extensions', () => {
    assert.equal(getFileExtension('cpp'), 'cpp');
    assert.equal(getFileExtension('python3'), 'py');
    assert.equal(getFileExtension('typescript'), 'ts');
    assert.equal(getFileExtension('golang'), 'go');
    assert.equal(getFileExtension('rust'), 'rs');
    assert.equal(getFileExtension('unknown_lang'), 'txt');
  });

  it('pads problem id to 4 digits', () => {
    assert.equal(
      formatProblemSlugName('11', 'container-with-most-water'),
      '0011-container-with-most-water'
    );
    assert.equal(formatProblemSlugName('1', 'two-sum'), '0001-two-sum');
  });

  it('formats LeetSync commit message cleanly', () => {
    const msg = formatCommitMessage({
      runtimeDisplay: '0 ms',
      runtimePercentile: 100,
      memoryDisplay: '42.1 MB',
      memoryPercentile: 85.234,
    });
    assert.equal(msg, 'Time: 0 ms (100.00%), Space: 42.1 MB (85.23%) - LeetSync');
  });

  it('writes raw code and formatted README.md into <id>-<slug>/', async () => {
    const tempRoot = await mkdtemp(join(tmpdir(), 'leetsync-test-'));
    try {
      const details = {
        code: 'class Solution {\npublic:\n    int maxArea(vector<int>& height) { return 0; }\n};',
        lang: 'cpp',
        question: {
          questionFrontendId: '11',
          title: 'Container With Most Water',
          titleSlug: 'container-with-most-water',
          difficulty: 'Medium',
          content: '<p>You are given an integer array <code>height</code>.</p>',
        },
      };

      const written = await writeProblemFiles(tempRoot, details);
      assert.equal(written.folderName, '0011-container-with-most-water');

      const codeContent = await readFile(join(tempRoot, written.codeFile), 'utf8');
      assert.equal(codeContent, `${details.code}\n`);

      const readmeContent = await readFile(join(tempRoot, written.readmeFile), 'utf8');
      assert.equal(
        readmeContent,
        buildProblemReadme(details.question)
      );
      assert.match(
        readmeContent,
        /^<h2><a href="https:\/\/leetcode\.com\/problems\/container-with-most-water\/">11\. Container With Most Water<\/a><\/h2>\n<h3>Medium<\/h3>/
      );
    } finally {
      await rm(tempRoot, { recursive: true, force: true });
    }
  });
});
