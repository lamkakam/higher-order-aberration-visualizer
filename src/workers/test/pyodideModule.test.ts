import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { removeWasmTailCalls } from '../pyodideModule';

const pyodideSource = readFileSync(
  resolve(process.cwd(), 'node_modules/pyodide/pyodide.asm.js'),
  'utf8'
);

describe('removeWasmTailCalls', () => {
  it('stores WebAssembly results before returning them in the installed Pyodide', () => {
    const patched = removeWasmTailCalls(pyodideSource);

    expect(patched).not.toContain('return resolved(...args)');
    expect(patched).toContain('const result=resolved(...args);return result');
    expect(patched).not.toMatch(/return [^;{}]*_PyFloat_FromDouble\(/);
    expect(patched).toMatch(/const result=[^;{}]*_PyFloat_FromDouble\(t\);return result/);
    expect(() => new Function(patched)).not.toThrow();
  });

  it('rejects a Pyodide source that no longer contains the expected calls', () => {
    expect(() => removeWasmTailCalls('"use strict";')).toThrow('Unsupported Pyodide source');
  });
});
