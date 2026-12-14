"""Regenerate CSS from the typed token catalogue without npm dependencies."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
source = (ROOT / 'packages/tokens/src/themes.ts').read_text()
themes = json.loads(source.split('export const themes = ', 1)[1].rsplit(' as const;', 1)[0])
css = '/* Generated from themes.ts; run python3 scripts/generate-theme-css.py after editing tokens. */\n'
for name, tokens in themes.items():
    selector = (':root, ' if name == 'light' else '') + f'[data-theme="{name}"]'
    scheme = 'light' if name in ('light', 'sepia') else 'dark'
    css += selector + ' {\n'
    css += ''.join(f'  --{key}: {value};\n' for key, value in tokens.items())
    css += f'  color-scheme: {scheme};\n' + '}\n'
(ROOT / 'packages/tokens/src/themes.css').write_text(css)
print('Generated six theme palettes.')
