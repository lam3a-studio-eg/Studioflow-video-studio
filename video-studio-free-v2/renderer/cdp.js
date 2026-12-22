/**
 * Zero-dependency Chrome DevTools Protocol (CDP) client using Node built-ins (http + crypto + net).
 * Works identically on Node 18, 20, 22+ with preinstalled Chromium/Chrome — ZERO npm installs needed.
 */
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";

function findChromiumBinary() {
  const candidates = [
    process.env.CHROME_PATH,
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error("Chromium/Google Chrome binary not found. Install chromium or set CHROME_PATH.");
}

function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      let data = "";
      res.on("data", (c) => (data += c));
      res.on("end", () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(e);
        }
      });
    });
    req.on("error", reject);
  });
}

class MiniWsClient {
  constructor(wsUrl) {
    this.url = new URL(wsUrl);
    this.socket = null;
    this.buffer = Buffer.alloc(0);
    this.nextId = 1;
    this.pending = new Map();
    this.eventHandlers = new Map();
  }

  connect() {
    return new Promise((resolve, reject) => {
      const port = Number(this.url.port) || 80;
      const key = crypto.randomBytes(16).toString("base64");
      const sock = net.createConnection({ host: this.url.hostname, port });
      this.socket = sock;

      let upgraded = false;
      sock.once("error", reject);
      sock.on("connect", () => {
        sock.write(
          `GET ${this.url.pathname}${this.url.search} HTTP/1.1\r\n` +
            `Host: ${this.url.host}\r\n` +
            `Upgrade: websocket\r\n` +
            `Connection: Upgrade\r\n` +
            `Sec-WebSocket-Key: ${key}\r\n` +
            `Sec-WebSocket-Version: 13\r\n\r\n`
        );
      });

      sock.on("data", (chunk) => {
        if (!upgraded) {
          const str = chunk.toString("utf8");
          const sep = str.indexOf("\r\n\r\n");
          if (sep === -1) return;
          upgraded = true;
          const restOffset = Buffer.byteLength(str.slice(0, sep + 4), "utf8");
          if (restOffset < chunk.length) {
            this._handleData(chunk.subarray(restOffset));
          }
          resolve();
          return;
        }
        this._handleData(chunk);
      });
    });
  }

  _handleData(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    while (this.buffer.length >= 2) {
      const byte0 = this.buffer[0];
      const byte1 = this.buffer[1];
      const opcode = byte0 & 0x0f;
      let len = byte1 & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (this.buffer.length < 4) return;
        len = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (this.buffer.length < 10) return;
        len = Number(this.buffer.readBigUInt64BE(2));
        offset = 10;
      }
      if (this.buffer.length < offset + len) return;
      const payload = this.buffer.subarray(offset, offset + len);
      this.buffer = this.buffer.subarray(offset + len);

      if (opcode === 0x08) {
        this.close();
        return;
      }
      if (opcode === 0x01) {
        const msg = JSON.parse(payload.toString("utf8"));
        if (msg.id && this.pending.has(msg.id)) {
          const { resolve, reject } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
          else resolve(msg.result);
        } else if (msg.method && this.eventHandlers.has(msg.method)) {
          for (const fn of this.eventHandlers.get(msg.method)) fn(msg.params);
        }
      }
    }
  }

  send(method, params = {}) {
    const id = this.nextId++;
    const payload = Buffer.from(JSON.stringify({ id, method, params }), "utf8");
    const mask = crypto.randomBytes(4);
    let header;
    if (payload.length < 126) {
      header = Buffer.alloc(6);
      header[0] = 0x81;
      header[1] = 0x80 | payload.length;
      mask.copy(header, 2);
    } else if (payload.length < 65536) {
      header = Buffer.alloc(8);
      header[0] = 0x81;
      header[1] = 0x80 | 126;
      header.writeUInt16BE(payload.length, 2);
      mask.copy(header, 4);
    } else {
      header = Buffer.alloc(14);
      header[0] = 0x81;
      header[1] = 0x80 | 127;
      header.writeBigUInt64BE(BigInt(payload.length), 2);
      mask.copy(header, 10);
    }
    const masked = Buffer.allocUnsafe(payload.length);
    for (let i = 0; i < payload.length; i++) masked[i] = payload[i] ^ mask[i % 4];
    this.socket.write(Buffer.concat([header, masked]));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
  }

  close() {
    if (this.socket) {
      try { this.socket.destroy(); } catch {}
      this.socket = null;
    }
  }
}

export async function launchChromium({ width = 1080, height = 1920 }) {
  const bin = findChromiumBinary();
  const port = 9222 + Math.floor(Math.random() * 600);
  const proc = spawn(
    bin,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--hide-scrollbars",
      `--window-size=${width},${height}`,
      `--remote-debugging-port=${port}`,
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] }
  );

  let targets = null;
  for (let i = 0; i < 40; i++) {
    try {
      targets = await httpGetJson(`http://127.0.0.1:${port}/json`);
      if (Array.isArray(targets) && targets.length > 0) break;
    } catch {
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  if (!targets || targets.length === 0) {
    try { proc.kill("SIGKILL"); } catch {}
    throw new Error("Timed out waiting for Chromium DevTools endpoint");
  }

  const pageTarget = targets.find((t) => t.type === "page") || targets[0];
  const ws = new MiniWsClient(pageTarget.webSocketDebuggerUrl);
  await ws.connect();
  await ws.send("Page.enable");
  await ws.send("Runtime.enable");
  await ws.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  });

  return {
    send: (method, params) => ws.send(method, params),
    async close() {
      ws.close();
      try { proc.kill("SIGKILL"); } catch {}
    },
  };
}
