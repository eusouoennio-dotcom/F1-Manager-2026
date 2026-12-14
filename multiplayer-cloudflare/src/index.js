import { DurableObject } from "cloudflare:workers";

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_PLAYERS = 2;

function makeCode() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => CODE_CHARS[b % CODE_CHARS.length]).join("");
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/health") return json({ ok: true, service: "f1-manager-multiplayer" });
    if (url.pathname !== "/ws") return json({ error: "Endpoint não encontrado." }, 404);
    if (request.headers.get("Upgrade") !== "websocket") {
      return json({ error: "Esta rota exige WebSocket." }, 426);
    }

    const mode = url.searchParams.get("mode") === "create" ? "create" : "join";
    const name = (url.searchParams.get("name") || "Jogador").trim().slice(0, 20) || "Jogador";
    let room = (url.searchParams.get("room") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);

    if (mode === "create") {
      // A room object rejects collisions, so retry with a fresh short code.
      for (let attempt = 0; attempt < 8; attempt++) {
        room = makeCode();
        const id = env.ROOMS.idFromName(room);
        const stub = env.ROOMS.get(id);
        const forwarded = new URL(request.url);
        forwarded.searchParams.set("room", room);
        forwarded.searchParams.set("name", name);
        forwarded.searchParams.set("mode", "create");
        const response = await stub.fetch(new Request(forwarded, request));
        if (response.status !== 409) return response;
      }
      return json({ error: "Não foi possível gerar uma sala. Tente novamente." }, 503);
    }

    if (room.length !== 6) return json({ error: "Digite um código de sala válido." }, 400);
    const id = env.ROOMS.idFromName(room);
    return env.ROOMS.get(id).fetch(request);
  }
};

export class Room {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket") return new Response("WebSocket obrigatório", { status: 426 });
    const url = new URL(request.url);
    const mode = url.searchParams.get("mode") || "join";
    const name = (url.searchParams.get("name") || "Jogador").trim().slice(0, 20) || "Jogador";
    let room = await this.ctx.storage.get("room");

    if (mode === "create") {
      if (room) return new Response("Sala já existe", { status: 409 });
      room = { code: url.searchParams.get("room"), createdAt: Date.now(), players: [] };
    } else if (!room) {
      return json({ type: "error", message: "Sala não encontrada. Confira o código." }, 404);
    }

    const connected = this.ctx.getWebSockets();
    if (connected.length >= MAX_PLAYERS) {
      return json({ type: "error", message: "Esta sala já está cheia." }, 409);
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ name, ready: false, joinedAt: Date.now() });
    if (!room.players.some(p => p.name === name)) room.players.push({ name, ready: false });
    await this.ctx.storage.put("room", room);

    server.send(JSON.stringify({
      type: "room",
      room: room.code,
      role: mode === "create" ? "host" : "guest",
      players: this.snapshotPlayers()
    }));
    this.broadcast({ type: "state", players: this.snapshotPlayers() });
    return new Response(null, { status: 101, webSocket: client });
  }

  snapshotPlayers() {
    return this.ctx.getWebSockets().map(ws => {
      const a = ws.deserializeAttachment() || {};
      return { name: a.name || "Jogador", ready: !!a.ready };
    });
  }

  broadcast(data) {
    const message = JSON.stringify(data);
    for (const ws of this.ctx.getWebSockets()) {
      try { ws.send(message); } catch (_) {}
    }
  }

  async webSocketMessage(ws, raw) {
    let message;
    try { message = JSON.parse(typeof raw === "string" ? raw : await raw.text()); }
    catch (_) { ws.send(JSON.stringify({ type: "error", message: "Mensagem inválida." })); return; }

    const attachment = ws.deserializeAttachment() || { name: "Jogador", ready: false };
    if (message.type === "ready") {
      attachment.ready = !!message.ready;
      ws.serializeAttachment(attachment);
      const players = this.snapshotPlayers();
      this.broadcast({ type: "state", players });
      if (players.length === MAX_PLAYERS && players.every(p => p.ready)) {
        this.broadcast({ type: "start", players });
      }
    } else if (message.type === "leave") {
      ws.close(1000, "left");
    } else if (message.type === "ping") {
      ws.send(JSON.stringify({ type: "pong", at: Date.now() }));
    } else {
      ws.send(JSON.stringify({ type: "error", message: "Ação ainda não disponível." }));
    }
  }

  async webSocketClose() {
    const sockets = this.ctx.getWebSockets();
    if (sockets.length === 0) {
      await this.ctx.storage.delete("room");
      return;
    }
    this.broadcast({ type: "state", players: this.snapshotPlayers() });
  }

  async webSocketError(ws) {
    try { ws.close(1011, "connection error"); } catch (_) {}
  }
}
