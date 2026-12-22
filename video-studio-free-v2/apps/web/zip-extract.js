/**
 * Minimal pure-JS ZIP extractor (zero external dependencies).
 * Supports Stored (method 0) and Deflate (method 8 via DecompressionStream('deflate-raw')).
 * Works in modern browsers (Android Chrome / WebView) and Node.js 18+.
 */
(function (root) {
  async function inflateRaw(compressedBytes) {
    if (typeof DecompressionStream === "undefined") {
      throw new Error("DecompressionStream is not supported in this browser");
    }
    const ds = new DecompressionStream("deflate-raw");
    const writer = ds.writable.getWriter();
    writer.write(compressedBytes);
    writer.close();
    const res = new Response(ds.readable);
    const buf = await res.arrayBuffer();
    return new Uint8Array(buf);
  }

  function findEocdOffset(view) {
    const minOffset = Math.max(0, view.byteLength - 65557);
    for (let i = view.byteLength - 22; i >= minOffset; i--) {
      if (view.getUint32(i, true) === 0x06054b50) return i;
    }
    return -1;
  }

  async function extractEntryByExt(arrayBuffer, ext = ".mp4") {
    const bytes = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const decoder = new TextDecoder("utf-8");
    const lowerExt = ext.toLowerCase();

    const eocd = findEocdOffset(view);
    if (eocd === -1) {
      throw new Error("Invalid ZIP file: EOCD signature not found");
    }

    const totalEntries = view.getUint16(eocd + 10, true);
    let cdOffset = view.getUint32(eocd + 16, true);

    for (let i = 0; i < totalEntries; i++) {
      if (view.getUint32(cdOffset, true) !== 0x02014b50) break;
      const method = view.getUint16(cdOffset + 10, true);
      const compSize = view.getUint32(cdOffset + 20, true);
      const nameLen = view.getUint16(cdOffset + 28, true);
      const extraLen = view.getUint16(cdOffset + 30, true);
      const commentLen = view.getUint16(cdOffset + 32, true);
      const localOffset = view.getUint32(cdOffset + 42, true);

      const name = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
      cdOffset += 46 + nameLen + extraLen + commentLen;

      if (name.toLowerCase().endsWith(lowerExt)) {
        if (view.getUint32(localOffset, true) !== 0x04034b50) {
          throw new Error(`Invalid local header for entry: ${name}`);
        }
        const lhNameLen = view.getUint16(localOffset + 26, true);
        const lhExtraLen = view.getUint16(localOffset + 28, true);
        const dataStart = localOffset + 30 + lhNameLen + lhExtraLen;
        const compressed = bytes.subarray(dataStart, dataStart + compSize);

        let data;
        if (method === 0) {
          data = compressed.slice();
        } else if (method === 8) {
          data = await inflateRaw(compressed);
        } else {
          throw new Error(`Unsupported ZIP compression method: ${method}`);
        }
        return { name, data, method };
      }
    }

    return null;
  }

  const api = { extractEntryByExt };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (typeof root !== "undefined") {
    root.StudioZip = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
