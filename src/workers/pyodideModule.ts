// Strict-mode `return wasmExport(...)` calls in Pyodide's JavaScript glue.
const wasmTailCalls = [
  // Lazy stubs for symbols shared between dynamically linked libraries.
  'return resolved(...args)',
  // JavaScript number to Python int or float conversion.
  'return Number.isSafeInteger(t)?_PyLong_FromDouble(t):_PyFloat_FromDouble(t)'
];

/**
 * Safari 27.2 can pass NaN or 0 instead of the real floating-point argument when
 * optimized JavaScript tail-calls a WebAssembly export, which breaks FFT scaling:
 * https://bugs.webkit.org/show_bug.cgi?id=329421
 * Storing the result before returning it avoids the tail call.
 */
export function removeWasmTailCalls(source: string): string {
  return wasmTailCalls.reduce((currentSource, tailCall) => {
    const parts = currentSource.split(tailCall);
    if (parts.length !== 2) {
      throw new Error(`Unsupported Pyodide source: expected one "${tailCall}"`);
    }

    const call = tailCall.slice('return '.length);
    return parts.join(`{const result=${call};return result}`);
  }, source);
}

/** Defines the global `_createPyodideModule`, which `loadPyodide` uses if it exists. */
export async function loadPatchedPyodideModule(indexUrl: string): Promise<void> {
  const response = await fetch(`${indexUrl}pyodide.asm.js`);
  if (!response.ok) {
    throw new Error(`Failed to load Pyodide: HTTP ${response.status}`);
  }

  const moduleUrl = URL.createObjectURL(
    new Blob([removeWasmTailCalls(await response.text())], { type: 'text/javascript' })
  );
  try {
    await import(/* @vite-ignore */ moduleUrl);
  } finally {
    URL.revokeObjectURL(moduleUrl);
  }
}
