#!/usr/bin/env python3
"""
Claude Code Proxy — Anthropic Messages API  ->  Ollama (OpenAI-compatible) bridge.
Listens on 127.0.0.1:8082 by default.

Routing:
  * The model name in the request is honoured when it is a real Ollama model
    (e.g. "glm-5.2:cloud" from the HackBot lane).
  * Claude model names ("claude-sonnet-4-5" and friends) map to CLAUDE_PROXY_MODEL,
    which on this box is "deepseek-v4.1-flash:cloud" — the same wire model the
    owner's Claude Code session runs on.
  * Backends are tried local-first (127.0.0.1:11434, sub-second on cloud models),
    then the LAN box (10.0.0.251:11434) as fallback, then the fallback model.

Serves: POST /v1/messages (stream + non-stream, with tool_use conversion),
        GET /, /health, /v1/models.
Stdlib only. Threaded, so concurrent callers don't serialise.
"""
import json, os, time, uuid, urllib.request, urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

LOCAL = os.environ.get("DEEK_LOCAL", "http://127.0.0.1:11434/v1")
REMOTE = os.environ.get("DEEK_REMOTE", "http://10.0.0.251:11434/v1")
DEFAULT_MODEL = os.environ.get("CLAUDE_PROXY_MODEL", "deepseek-v4.1-flash:cloud")
FALLBACK_MODEL = os.environ.get("DEEK_FALLBACK", "kimi-k2.7-code:cloud")
PORT = int(os.environ.get("CLAUDE_PROXY_PORT", "8082"))
LOCAL_TIMEOUT = int(os.environ.get("DEEK_LOCAL_TIMEOUT", "300"))
REMOTE_TIMEOUT = int(os.environ.get("DEEK_TIMEOUT", "120"))

# Anthropic model names that are actually Claude -> route to our fast cloud model.
CLAUDE_PREFIXES = ("claude-", "claude", "sonnet", "opus", "haiku")


def resolve_model(requested):
    """Honour real Ollama model names; map Claude names to the configured model."""
    if not requested:
        return DEFAULT_MODEL
    r = requested.strip()
    if r.lower().startswith(CLAUDE_PREFIXES):
        return DEFAULT_MODEL
    return r


def chain(model):
    """Ordered (base_url, model, timeout) attempts. Local first — it answers in <1s."""
    return [
        (LOCAL, model, LOCAL_TIMEOUT),
        (REMOTE, model, REMOTE_TIMEOUT),
        (LOCAL, FALLBACK_MODEL, LOCAL_TIMEOUT),
        (REMOTE, FALLBACK_MODEL, REMOTE_TIMEOUT),
    ]


# ── Anthropic -> OpenAI request conversion ──────────────────────────────
def _text_of(content):
    if isinstance(content, str):
        return content
    parts = []
    if isinstance(content, list):
        for c in content:
            if isinstance(c, dict) and c.get("type") == "text":
                parts.append(c.get("text", ""))
    return "\n".join(parts)


def anthropic_to_openai(data):
    messages = []
    for m in data.get("messages", []):
        role = m.get("role", "user")
        content = m.get("content", "")
        if isinstance(content, str):
            messages.append({"role": role, "content": content})
            continue

        text_parts, tool_calls, tool_msgs = [], [], []
        for c in content if isinstance(content, list) else []:
            if not isinstance(c, dict):
                continue
            t = c.get("type")
            if t == "text":
                text_parts.append(c.get("text", ""))
            elif t == "tool_use":
                tool_calls.append({
                    "id": c.get("id") or ("call_" + uuid.uuid4().hex[:8]),
                    "type": "function",
                    "function": {"name": c.get("name", ""),
                                 "arguments": json.dumps(c.get("input", {}))},
                })
            elif t == "tool_result":
                rc = c.get("content", "")
                if isinstance(rc, list):
                    rc = " ".join(x.get("text", "") for x in rc if isinstance(x, dict))
                tool_msgs.append({"role": "tool",
                                  "tool_call_id": c.get("tool_use_id") or "",
                                  "content": str(rc)})
            elif t == "image":
                text_parts.append("[image omitted]")

        if role == "assistant" and tool_calls:
            msg = {"role": "assistant", "content": "\n".join(text_parts) or None,
                   "tool_calls": tool_calls}
            messages.append(msg)
        elif role == "assistant":
            messages.append({"role": "assistant", "content": "\n".join(text_parts)})
        else:
            # user turn: tool_results become separate "tool" messages
            if text_parts:
                messages.append({"role": "user", "content": "\n".join(text_parts)})
            messages.extend(tool_msgs)

    if data.get("system"):
        sys_c = data["system"]
        sys_c = _text_of(sys_c) if isinstance(sys_c, list) else str(sys_c)
        messages.insert(0, {"role": "system", "content": sys_c})
    return messages


def anthropic_tools(tools):
    out = []
    for t in tools or []:
        if not isinstance(t, dict):
            continue
        name = t.get("name")
        if not name:
            continue
        out.append({
            "type": "function",
            "function": {
                "name": name,
                "description": t.get("description", ""),
                "parameters": t.get("input_schema") or {"type": "object", "properties": {}},
            },
        })
    return out


def call_backend(base_url, model, messages, max_tokens, stream, tools, timeout):
    url = base_url.rstrip("/") + "/chat/completions"
    body = {"model": model, "messages": messages, "max_tokens": max_tokens,
            "stream": stream}
    if tools:
        body["tools"] = tools
    req = urllib.request.Request(url, data=json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json"})
    return urllib.request.urlopen(req, timeout=timeout)


def stop_reason_of(finish):
    return {"tool_calls": "tool_use", "length": "max_tokens",
            "stop": "end_turn", None: "end_turn"}.get(finish, "end_turn")


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def _json(self, code, obj):
        b = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        if self.path in ("/", "/health", "/v1/models"):
            try:
                with urllib.request.urlopen(LOCAL.rstrip("/") + "/models",
                                            timeout=5) as r:
                    models = [m.get("id") for m in json.loads(r.read()).get("data", [])]
            except Exception:
                models = []
            self._json(200, {
                "ok": True, "service": "claude-code-proxy", "port": PORT,
                "local": LOCAL, "remote": REMOTE,
                "model": DEFAULT_MODEL, "fallback": FALLBACK_MODEL,
                "models": models, "object": "list", "data": [],
            })
        else:
            self._json(404, {"error": "not found"})

    def do_POST(self):
        if "/messages" not in self.path:
            return self._json(404, {"error": "not found"})
        try:
            length = int(self.headers.get("Content-Length", 0))
            data = json.loads(self.rfile.read(length) or b"{}")
        except Exception as e:
            return self._json(400, {"error": f"bad request: {e}"})

        requested = data.get("model", "claude-sonnet-4-5")
        model = resolve_model(requested)
        messages = anthropic_to_openai(data)
        tools = anthropic_tools(data.get("tools"))
        max_tokens = min(int(data.get("max_tokens", 4096)), 32768)
        stream = bool(data.get("stream", False))

        resp = None
        used = None
        last_err = None
        for base_url, up_model, timeout in chain(model):
            try:
                resp = call_backend(base_url, up_model, messages, max_tokens,
                                    stream, tools, timeout)
                used = (base_url, up_model)
                break
            except Exception as e:
                last_err = e
                continue
        if resp is None:
            return self._json(502, {"error": f"all backends failed: {last_err}"})

        if not stream:
            return self._non_stream(resp, requested, used)
        return self._stream(resp, requested, used)

    # ── non-streaming ────────────────────────────────────────────────
    def _non_stream(self, resp, requested, used):
        try:
            out = json.loads(resp.read().decode())
            msg = (out.get("choices") or [{}])[0].get("message", {}) or {}
            finish = (out.get("choices") or [{}])[0].get("finish_reason")
            text = msg.get("content") or ""
            if isinstance(text, list):
                text = "".join(p.get("text", "") for p in text if isinstance(p, dict))
            content = []
            if text:
                content.append({"type": "text", "text": text})
            for tc in msg.get("tool_calls") or []:
                fn = tc.get("function", {}) or {}
                try:
                    args = json.loads(fn.get("arguments") or "{}")
                except Exception:
                    args = {"_raw": fn.get("arguments")}
                content.append({"type": "tool_use", "id": tc.get("id") or ("call_" + uuid.uuid4().hex[:8]),
                                "name": fn.get("name", ""), "input": args})
            if not content:
                reason = msg.get("reasoning") or ""
                content = [{"type": "text", "text": reason}]
            sr = "tool_use" if any(c["type"] == "tool_use" for c in content) else stop_reason_of(finish)
            usage = out.get("usage") or {}
            return self._json(200, {
                "id": "msg_" + uuid.uuid4().hex[:24], "type": "message",
                "role": "assistant", "model": requested,
                "content": content, "stop_reason": sr,
                "usage": {"input_tokens": usage.get("prompt_tokens", 0),
                          "output_tokens": usage.get("completion_tokens", 0)},
            })
        except Exception as e:
            return self._json(502, {"error": f"parse failed: {e}"})

    # ── streaming ───────────────────────────────────────────────────
    def _stream(self, resp, requested, used):
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Connection", "close")
        self.end_headers()
        msg_id = "msg_" + uuid.uuid4().hex[:24]

        def ev(t, d):
            self.wfile.write(f"event: {t}\ndata: {json.dumps(d)}\n\n".encode())
            self.wfile.flush()

        text_open = False
        next_index = 0
        tool_blocks = {}   # oai tool index -> anthropic block index
        stop_reason = "end_turn"
        try:
            ev("message_start", {"type": "message_start", "message": {
                "id": msg_id, "type": "message", "role": "assistant",
                "model": requested, "content": [],
                "usage": {"input_tokens": 0, "output_tokens": 0}}})
            ev("ping", {"type": "ping"})

            for raw in resp:
                line = raw.decode("utf-8", "replace").strip()
                if not line.startswith("data: "):
                    continue
                payload = line[6:]
                if payload == "[DONE]":
                    break
                try:
                    chunk = json.loads(payload)
                except Exception:
                    continue
                choice = (chunk.get("choices") or [{}])[0]
                delta = choice.get("delta", {}) or {}
                if choice.get("finish_reason"):
                    stop_reason = stop_reason_of(choice["finish_reason"])

                text = delta.get("content") or (delta.get("reasoning") if not text_open else "")
                if text:
                    if not text_open and not tool_blocks:
                        ev("content_block_start", {"type": "content_block_start",
                                                   "index": next_index,
                                                   "content_block": {"type": "text", "text": ""}})
                        text_open = True
                    if text_open:
                        ev("content_block_delta", {"type": "content_block_delta",
                                                   "index": next_index,
                                                   "delta": {"type": "text_delta", "text": text}})

                for tc in delta.get("tool_calls") or []:
                    oai_i = tc.get("index", 0)
                    fn = tc.get("function", {}) or {}
                    if oai_i not in tool_blocks:
                        if text_open:
                            ev("content_block_stop", {"type": "content_block_stop",
                                                      "index": next_index})
                            text_open = False
                            next_index += 1
                        idx = next_index
                        tool_blocks[oai_i] = idx
                        next_index += 1
                        ev("content_block_start", {"type": "content_block_start", "index": idx,
                                                   "content_block": {"type": "tool_use",
                                                                     "id": tc.get("id") or ("call_" + uuid.uuid4().hex[:8]),
                                                                     "name": fn.get("name", ""),
                                                                     "input": {}}})
                    idx = tool_blocks[oai_i]
                    if fn.get("arguments"):
                        ev("content_block_delta", {"type": "content_block_delta", "index": idx,
                                                   "delta": {"type": "input_json_delta",
                                                             "partial_json": fn["arguments"]}})

            if text_open:
                ev("content_block_stop", {"type": "content_block_stop", "index": next_index})
            for idx in tool_blocks.values():
                ev("content_block_stop", {"type": "content_block_stop", "index": idx})

            if tool_blocks:
                stop_reason = "tool_use"
            ev("message_delta", {"type": "message_delta",
                                 "delta": {"stop_reason": stop_reason},
                                 "usage": {"output_tokens": 0}})
            ev("message_stop", {"type": "message_stop"})
        except Exception:
            pass


def warm():
    """Warm the default cloud model so the first real turn is fast."""
    try:
        call_backend(LOCAL, DEFAULT_MODEL, [{"role": "user", "content": "hi"}],
                     5, False, None, 60).read()
        print("warm ok:", DEFAULT_MODEL, flush=True)
    except Exception as e:
        print("warm failed:", e, flush=True)


if __name__ == "__main__":
    import threading
    threading.Thread(target=warm, daemon=True).start()
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    srv.daemon_threads = True
    print(f"claude-code-proxy on 127.0.0.1:{PORT} local={LOCAL} remote={REMOTE} "
          f"model={DEFAULT_MODEL} fallback={FALLBACK_MODEL}", flush=True)
    srv.serve_forever()
