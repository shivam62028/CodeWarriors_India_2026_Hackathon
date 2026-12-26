// Compiles a file from lib/ in memory so the tests run without a build step.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const cache = {};
export function load(name) {
  if (cache[name]) return cache[name];
  const source = readFileSync(new URL('../lib/' + name + '.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = (cache[name] = {});
  const resolve = (id) => (id.startsWith('./') ? load(id.slice(2)) : require(id));
  new Function('exports', 'require', outputText)(exports, resolve);
  return exports;
}
