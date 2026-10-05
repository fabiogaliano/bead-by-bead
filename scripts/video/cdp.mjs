/**
 * Minimal Chrome DevTools Protocol client for the demo-video capture.
 *
 * Written rather than pulled in, because the capture needs three things a
 * general driver does not give: a flat session so every command is one round
 * trip, event waiters keyed on the command that will cause the event, and no
 * dependency added to the app's package.json for something only the video uses.
 */

const HOST = process.env.CDP_HOST ?? '[::1]';
const PORT = process.env.CDP_PORT ?? '9222';

export async function findPage(urlPart = 'localhost:5173') {
  const res = await fetch(`http://${HOST}:${PORT}/json/list`);
  const targets = await res.json();
  const page = targets.find((t) => t.type === 'page' && t.url.includes(urlPart));
  if (!page) throw new Error(`no page target matching ${urlPart}`);
  return page;
}

export async function browserWs() {
  const res = await fetch(`http://${HOST}:${PORT}/json/version`);
  return (await res.json()).webSocketDebuggerUrl;
}

export class Cdp {
  #ws;
  #id = 0;
  #pending = new Map();
  #listeners = new Map();
  sessionId = null;

  static async attach(urlPart) {
    const cdp = new Cdp();
    await cdp.#connect(await browserWs());
    const page = await findPage(urlPart);
    const { sessionId } = await cdp.send('Target.attachToTarget', {
      targetId: page.targetId ?? page.id,
      flatten: true,
    });
    cdp.sessionId = sessionId;
    return cdp;
  }

  #connect(url) {
    return new Promise((resolve, reject) => {
      this.#ws = new WebSocket(url);
      this.#ws.addEventListener('open', () => resolve());
      this.#ws.addEventListener('error', reject);
      this.#ws.addEventListener('message', (event) => this.#onMessage(event.data));
    });
  }

  #onMessage(raw) {
    const msg = JSON.parse(raw);
    if (msg.id !== undefined) {
      const pending = this.#pending.get(msg.id);
      if (!pending) return;
      this.#pending.delete(msg.id);
      if (msg.error) pending.reject(new Error(`${msg.error.message} ${msg.error.data ?? ''}`));
      else pending.resolve(msg.result);
      return;
    }
    for (const fn of this.#listeners.get(msg.method) ?? []) fn(msg.params);
  }

  send(method, params = {}, { sessionId = this.sessionId } = {}) {
    const id = ++this.#id;
    const payload = { id, method, params };
    if (sessionId && !method.startsWith('Target.')) payload.sessionId = sessionId;
    this.#ws.send(JSON.stringify(payload));
    return new Promise((resolve, reject) => this.#pending.set(id, { resolve, reject }));
  }

  on(method, fn) {
    if (!this.#listeners.has(method)) this.#listeners.set(method, new Set());
    this.#listeners.get(method).add(fn);
    return () => this.#listeners.get(method).delete(fn);
  }

  /** Evaluate in the page and return the value, throwing page exceptions here. */
  async eval(expression, { awaitPromise = true, retries = 2 } = {}) {
    let lastError;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        const { result, exceptionDetails } = await this.send('Runtime.evaluate', {
          expression,
          awaitPromise,
          returnByValue: true,
          userGesture: true,
        });
        if (exceptionDetails) {
          throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        }
        return result.value;
      } catch (error) {
        /* V8 occasionally reaps the awaited promise before the reply is sent
           back, under a page this busy. It is a lost answer, not a failed
           call — anything else is a real page error and rethrows immediately. */
        if (!/Promise was collected/.test(error.message)) throw error;
        lastError = error;
      }
    }
    throw lastError;
  }

  async screenshot({ format = 'png', quality, clip } = {}) {
    const { data } = await this.send('Page.captureScreenshot', {
      format,
      ...(quality === undefined ? {} : { quality }),
      ...(clip ? { clip } : {}),
      captureBeyondViewport: false,
      fromSurface: true,
    });
    return Buffer.from(data, 'base64');
  }

  close() {
    this.#ws.close();
  }
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
