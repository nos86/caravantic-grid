// Next version and release notes, from the Conventional Commits titles since the last tag.
//   node release/version.mjs             prints JSON: version ("" = nothing to release), notes
//   node release/version.mjs --check T   fails if T is not a valid title
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const TYPES = ['feat', 'fix', 'perf', 'revert', 'refactor', 'docs', 'test', 'build', 'ci', 'chore', 'style'];
const PATCH = ['fix', 'perf', 'revert'];
const TITLE = new RegExp(`^(${TYPES.join('|')})(\\([^()]+\\))?(!)?: (\\S.*)$`);

export function parse(message) {
  const [title, ...body] = message.trim().split('\n');
  const m = title.match(TITLE);
  if (!m) return { title };
  return { title, type: m[1], text: m[4], breaking: !!m[3] || body.some(l => /^BREAKING[ -]CHANGE: /.test(l)) };
}

// While the major is 0 a breaking change raises the minor: 1.0.0 is a decision, never a computed step.
export function next(last, commits) {
  const breaking = commits.some(c => c.breaking), feat = commits.some(c => c.type === 'feat');
  if (!breaking && !feat && !commits.some(c => PATCH.includes(c.type))) return '';
  if (!last) return '0.1.0';
  const [major, minor, patch] = last.split('.').map(Number);
  if (major > 0 && breaking) return `${major + 1}.0.0`;
  return breaking || feat ? `${major}.${minor + 1}.0` : `${major}.${minor}.${patch + 1}`;
}

export function notes(commits) {
  const part = (heading, list) => list.length ? `### ${heading}\n\n${list.map(c => `- ${c.text ?? c.title}`).join('\n')}\n` : '';
  const rest = commits.filter(c => !c.breaking);
  return [
    part('Breaking changes', commits.filter(c => c.breaking)),
    part('New', rest.filter(c => c.type === 'feat')),
    part('Fixed', rest.filter(c => PATCH.includes(c.type))),
    part('Other', rest.filter(c => c.type !== 'feat' && !PATCH.includes(c.type))),
  ].filter(Boolean).join('\n');
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

function main() {
  if (process.argv[2] === '--check') {
    if (parse(process.argv[3] ?? '').type) return;
    console.error(`Not a valid title: "${process.argv[3]}"\nExpected "type: text", "type(scope): text" or "type!: text". Types: ${TYPES.join(', ')}`);
    process.exit(1);
  }
  const tag = git('tag', '--merged', 'HEAD', '--list', 'v[0-9]*', '--sort=-v:refname').split('\n')
    .find(t => /^v\d+\.\d+\.\d+$/.test(t)) ?? '';
  const log = git('log', '--format=%B%x00', tag ? `${tag}..HEAD` : 'HEAD');
  const commits = log.split('\0').filter(m => m.trim()).map(parse);
  console.log(JSON.stringify({ version: next(tag.slice(1), commits), notes: notes(commits) }));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
