// Classic worker for 03-worker-module-transfer.html.
let instance = null;
self.onmessage = async (e) => {
  const { id, type } = e.data;
  try {
    if (type === 'init') {
      instance = await WebAssembly.instantiate(e.data.module, {});   // Module in → Instance out
      self.postMessage({ id, ok: true, add: instance.exports.add(40, 2), hasImportScripts: typeof importScripts === 'function' });
    } else if (type === 'sum') {
      const bytes = new Uint8Array(e.data.buffer);
      let sum = 0; for (let i = 0; i < bytes.length; i++) sum = instance.exports.add(sum, bytes[i]);
      const out = new Uint32Array([sum]);
      self.postMessage({ id, sum, buffer: out.buffer }, [out.buffer]);   // transfer the result back
    }
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err) });            // always answer, never leave a job hanging
  }
};
