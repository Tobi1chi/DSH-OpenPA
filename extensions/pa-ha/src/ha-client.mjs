export class HaError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "HaError";
    this.code = code;
  }
}

function parseJson(text) {
  if (!text.trim()) return null;
  try { return JSON.parse(text); }
  catch { throw new HaError("protocol", "Home Assistant 返回了无法解析的响应。"); }
}

function combineSignal(timeoutMs, signal) {
  const timeout = AbortSignal.timeout(timeoutMs);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

function classifyFetchError(error, signal) {
  if (signal?.aborted) return signal.reason instanceof Error ? signal.reason : new HaError("aborted", "操作已取消。");
  if (error?.name === "TimeoutError" || error?.name === "AbortError")
    return Object.assign(new HaError("network", "Home Assistant 请求超时。"), { timedOut: true });
  return new HaError("network", "无法连接 Home Assistant，请检查地址和网络。");
}

// Home Assistant explains a rejected service call in a JSON message field.
async function failureReason(response) {
  try {
    const { message } = JSON.parse(await response.text());
    return typeof message === "string" ? message.replace(/\s+/g, " ").trim().slice(0, 300).replace(/[。.]$/, "") : "";
  } catch { return ""; }
}

export function websocketUrl(baseUrl) {
  const url = new URL(baseUrl);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = `${url.pathname.replace(/\/+$/, "")}/api/websocket`;
  return url.href;
}

export function createHaClient({ url, token, timeoutMs = 10_000, fetchImpl = globalThis.fetch }) {
  const base = url.replace(/\/+$/, "");
  const wsUrl = websocketUrl(base);
  if (typeof fetchImpl !== "function") throw new HaError("config", "当前环境缺少 fetch。");

  async function request(path, { method = "GET", body, signal, allowEmpty = false, explain = false } = {}) {
    const headers = { Authorization: `Bearer ${token}`, Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    let response;
    try {
      response = await fetchImpl(`${base}${path}`, {
        method, headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: combineSignal(timeoutMs, signal),
      });
    } catch (error) {
      throw classifyFetchError(error, signal);
    }
    if (response.status === 401 || response.status === 403)
      throw new HaError("auth", "Home Assistant 认证失败，请检查访问令牌。");
    if (response.status === 404)
      throw new HaError("not_found", `Home Assistant 中找不到请求的资源。`);
    if (!response.ok) {
      const reason = explain ? await failureReason(response) : "";
      throw new HaError("http", `Home Assistant 请求失败（HTTP ${response.status}）${reason && `：${reason}`}。`);
    }
    let text;
    try { text = await response.text(); }
    catch (error) { throw classifyFetchError(error, signal); }
    if (allowEmpty && !text.trim()) return null;
    return parseJson(text);
  }

  return {
    url: base,
    wsUrl,
    async getState(entityId, { signal } = {}) {
      try {
        const value = await request(`/api/states/${encodeURIComponent(entityId)}`, { signal });
        if (!value || typeof value !== "object" || Array.isArray(value))
          throw new HaError("protocol", "Home Assistant 返回了无效的实体状态。");
        return value;
      } catch (error) {
        if (error instanceof HaError && error.code === "not_found") return null;
        throw error;
      }
    },
    async getStates({ signal } = {}) {
      const value = await request("/api/states", { signal });
      if (!Array.isArray(value)) throw new HaError("protocol", "Home Assistant 返回了无效的实体列表。");
      return value.filter(item => typeof item?.entity_id === "string");
    },
    /** Returns the states this call changed, and the reply of a service that has one. */
    async callService(domain, service, data, { signal, reply = false } = {}) {
      const path = `/api/services/${encodeURIComponent(domain)}/${encodeURIComponent(service)}${reply ? "?return_response" : ""}`;
      const result = await request(path, { method: "POST", body: data, signal, allowEmpty: true, explain: true });
      const changed = reply ? result?.changed_states : result;
      return { changed: Array.isArray(changed) ? changed : [], ...(reply ? { response: result?.service_response ?? null } : {}) };
    },
    async callLightService(action, entityId, { signal } = {}) {
      if (action !== "turn_on" && action !== "turn_off")
        throw new HaError("config", "不支持的灯光动作。");
      const result = await request(`/api/services/light/${action}`, {
        method: "POST", body: { entity_id: entityId }, signal, allowEmpty: true,
      });
      return Array.isArray(result) ? result : result ? [result] : [];
    },
  };
}
