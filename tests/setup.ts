// Vitest global setup for jsdom environment.
// Phaser pulls in browser APIs; jsdom provides enough for unit tests, but
// some APIs need polyfilling for tests that don't actually instantiate Phaser.

import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) {
  // jsdom lacks SubtleCrypto; node's webcrypto fills the gap for SHA-256 tests.
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
  });
}

// jsdom doesn't implement HTMLCanvasElement.getContext; Phaser's device
// detection probes it at module load. Stub it so any test that imports
// from a module that transitively pulls Phaser doesn't crash at collection.
if (typeof HTMLCanvasElement !== 'undefined') {
  const stubCtx = {
    fillStyle: '',
    fillRect: () => {},
    clearRect: () => {},
    getImageData: () => ({ data: new Uint8ClampedArray(4) }),
    putImageData: () => {},
    createImageData: () => ({ data: new Uint8ClampedArray(4) }),
    setTransform: () => {},
    drawImage: () => {},
    save: () => {},
    restore: () => {},
    scale: () => {},
    rotate: () => {},
    translate: () => {},
    transform: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    closePath: () => {},
    stroke: () => {},
    fill: () => {},
    measureText: () => ({ width: 0 }),
    canvas: { width: 0, height: 0 },
  };
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    value: () => stubCtx,
    configurable: true,
    writable: true,
  });

  // Phaser also probes URL.createObjectURL via image loading paths.
  if (typeof URL.createObjectURL === 'undefined') {
    (URL as unknown as { createObjectURL: () => string }).createObjectURL = () => 'blob:stub';
  }
}

// jsdom's Blob/File don't implement `.text()`. Shim it using FileReader (which IS implemented).
if (typeof Blob !== 'undefined' && typeof Blob.prototype.text !== 'function') {
  Object.defineProperty(Blob.prototype, 'text', {
    configurable: true,
    writable: true,
    value(this: Blob) {
      return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(this);
      });
    },
  });
}
