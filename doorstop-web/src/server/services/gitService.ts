import simpleGit, { SimpleGit, StatusResult, LogResult } from 'simple-git';

let git: SimpleGit;

function getGit(): SimpleGit {
  if (!git) {
    const repoPath = process.env.REPO_PATH || process.cwd();
    git = simpleGit(repoPath);
  }
  return git;
}

export interface GitStatus {
  branch: string;
  modified: string[];
  created: string[];
  deleted: string[];
  renamed: string[];
  conflicted: string[];
  isClean: boolean;
}

export interface GitCommit {
  hash: string;
  date: string;
  message: string;
  author_name: string;
  author_email: string;
}

export async function getStatus(): Promise<GitStatus> {
  const g = getGit();
  const status: StatusResult = await g.status();
  return {
    branch: status.current || 'unknown',
    modified: status.modified,
    created: status.created,
    deleted: status.deleted,
    renamed: status.renamed.map((r) => r.to),
    conflicted: status.conflicted,
    isClean: status.isClean(),
  };
}

export async function getLog(limit = 20, skip = 0): Promise<GitCommit[]> {
  const g = getGit();
  const log: LogResult = await g.log({ '--max-count': limit.toString(), '--skip': skip.toString() });
  return log.all.map((entry) => ({
    hash: entry.hash,
    date: entry.date,
    message: entry.message,
    author_name: entry.author_name,
    author_email: entry.author_email,
  }));
}

export async function getDiff(): Promise<string> {
  const g = getGit();
  return g.diff(['HEAD']);
}

export async function commit(message: string, files?: string[]): Promise<string> {
  const g = getGit();
  if (files && files.length > 0) {
    await g.add(files);
  } else {
    await g.add('.');
  }
  const result = await g.commit(message);
  return result.commit;
}

export async function getBranches(): Promise<{ current: string; all: string[] }> {
  const g = getGit();
  const branches = await g.branch();
  return {
    current: branches.current,
    all: branches.all,
  };
}

export async function checkout(branch: string): Promise<void> {
  const g = getGit();
  await g.checkout(branch);
}

export async function getCurrentCommit(): Promise<string> {
  const g = getGit();
  const log = await g.log({ '--max-count': '1' });
  return log.latest?.hash || '';
}
