// Finds hooks that are called after an early return.
//
// React needs every hook to run on every render, in the same order. A hook that
// sits BELOW an early `return` (a loading skeleton, a "not found" line, a guard)
// is skipped on the renders that return early, and the page then crashes with
// "Rendered more hooks than during the previous render". A build does not catch
// this. Opening the page does, and so does this.
//
// It is a text check, not a full parser, so it is deliberately strict: it
// reports any hook below any `return` in the same function, and says so. A
// report is a prompt to look, not proof of a bug.
//
//   node tests/hooks-after-return.mjs [files or folders...]
// With no arguments it checks src/.
import fs from 'node:fs';
import path from 'node:path';

const HOOK = /^\s*(const|let)\s+\[?[\w\s,={}():]*?\]?\s*=\s*(useState|useEffect|useMemo|useCallback|useRef|useReducer|useContext|useSearchParams|useAuth|usePunch|useNavigate|useLocation|useParams)\b/;
const ANY_HOOK_CALL = /^\s*(const|let|var)?\s*[\w\s,={}():\[\]]*=\s*(use[A-Z]\w*)\(/;
const RETURN = /^return\b/;
const EARLY_RETURN_COMMENT = /^if \(|^}\s*else|^switch/;

const files = [];
const walk = (p) => {
  const stat = fs.statSync(p);
  if (stat.isDirectory()) {
    if (path.basename(p) === 'node_modules' || path.basename(p) === 'dist') return;
    for (const name of fs.readdirSync(p)) walk(path.join(p, name));
  } else if (/\.(jsx?|tsx?)$/.test(p)) files.push(p);
};
(process.argv[2] ? process.argv.slice(2) : ['src']).forEach(walk);

let flagged = 0;
let checked = 0;

for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  // Function boundaries, by indentation: a component's body is one indent level
  // deeper than the line it is declared on.
  const lines = text.split('\n');
  checked++;

  // Walk the functions. A function starts where a line opens one and ends where
  // the indentation returns to the line's level.
  const starts = [];
  lines.forEach((line, i) => {
    const m = line.match(/^(\s*)(?:export\s+)?(?:default\s+)?function\s+\w+\s*\(|^(\s*)const\s+\w+\s*=\s*(?:\([^)]*\)|[\w]+)\s*=>\s*\{?/);
    if (m) starts.push({ line: i, indent: (m[1] ?? m[2] ?? '').length });
  });

  for (const s of starts) {
    // Where this function ends.
    let end = lines.length;
    for (let j = s.line + 1; j < lines.length; j++) {
      const l = lines[j];
      if (l.trim() !== '' && !l.trim().startsWith('//') && /^(\s*)/.exec(l)[1].length <= s.indent && !l.trim().startsWith('}')) {
        end = j;
        break;
      }
    }
    // Inside it: find the first top-level early return, then any hook after it
    // at the same indentation (so a return inside an `if` block does not count).
    const bodyIndent = s.indent + 2;
    let firstReturn = -1;
    let sawIfReturn = false;
    for (let j = s.line + 1; j < end; j++) {
      const l = lines[j];
      const indent = /^(\s*)/.exec(l)[1].length;
      const t = l.trim();
      if (t === '' || t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) continue;

      // An early return: `if (x) { return <Skeleton/>; }` or `if (x) return y;`
      // Its block is at a deeper indent, so look for the `if` at the body level.
      if (indent === bodyIndent && /^if\b.*(^|\{)\s*(return\b)/.test(t)) {
        sawIfReturn = true;
        firstReturn = j;
      } else if (indent === bodyIndent && /^if\b/.test(t)) {
        // The return may be on the next line.
        for (let k = j + 1; k < Math.min(j + 6, end); k++) {
          const lt = lines[k].trim();
          if (/^return\b/.test(lt)) {
            sawIfReturn = true;
            firstReturn = j;
            break;
          }
          if (lt === '}') break;
        }
      } else if (indent === bodyIndent && /^return\b/.test(t)) {
        firstReturn = j;
      }

      if (firstReturn >= 0 && indent === bodyIndent && ANY_HOOK_CALL.test(l)) {
        flagged++;
        console.log(`\n${path.relative(process.cwd(), file)}:${j + 1}`);
        console.log(`   hook at line ${j + 1}: ${t.slice(0, 90)}`);
        console.log(`   comes after the early return near line ${firstReturn + 1}`);
        break;
      }
    }
    void sawIfReturn;
  }
}

console.log(`\n${checked} files checked, ${flagged} with a hook after an early return`);
process.exit(flagged === 0 ? 0 : 1);
