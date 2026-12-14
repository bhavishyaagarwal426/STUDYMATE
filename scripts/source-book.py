"""Write complete authored files, each beneath its path heading, for easy review."""
from pathlib import Path

root = Path(__file__).resolve().parents[1]
excluded = {'node_modules', '.git', '.next', '.turbo', '__pycache__', 'test-results', 'playwright-report', 'coverage'}
target = root / 'docs/source-code.md'
files = [p for p in root.rglob('*') if p.is_file() and not any(part in excluded for part in p.relative_to(root).parts)
         and (not p.name.startswith('.env') or p.name == '.env.example') and p.name != 'StudyMate Preview.html' and p != target and p.name not in ('pnpm-lock.yaml',) and not p.name.endswith(('.tsbuildinfo', '.png', '.zip', '.pyc'))]
sections = ['# StudyMate AI — authored source\n\nComplete authored files. Generated lockfiles and binary artifacts are excluded.\n']
for path in sorted(files):
    text = path.read_text()
    fence = '````' if '```' in text else '```'
    language = {'.tsx': 'tsx', '.ts': 'ts', '.json': 'json', '.css': 'css', '.py': 'python', '.mjs': 'javascript', '.md': 'markdown', '.yml': 'yaml', '.yaml': 'yaml', '.sql': 'sql'}.get(path.suffix, 'text')
    sections.append(f'\n## {path.relative_to(root)}\n\n{fence}{language}\n{text.rstrip()}\n{fence}\n')
target.write_text(''.join(sections))
print(f'Wrote {len(files)} full files to docs/source-code.md')
