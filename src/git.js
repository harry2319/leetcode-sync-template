import { execFileSync } from 'node:child_process';

/**
 * Stages the given repository-relative paths and creates a git commit if any
 * staged changes exist. Returns true if a commit was created.
 */
export function stageAndCommit(cwd, paths, message) {
  if (!Array.isArray(paths) || paths.length === 0) {
    return false;
  }

  execFileSync('git', ['add', '--', ...paths], { cwd, stdio: 'pipe' });

  const status = execFileSync('git', ['status', '--porcelain', '--', ...paths], {
    cwd,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
  }).trim();

  if (!status) {
    return false;
  }

  execFileSync('git', ['commit', '-m', message], { cwd, stdio: 'pipe' });
  return true;
}
