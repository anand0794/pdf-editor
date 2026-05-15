import { WebSocketServer } from "ws";

const rooms = new Map();

let nextUserId = 1;
const COLORS = ["#3b82f6", "#ef4444", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#f97316"];

export function setupCollaboration(server) {
  const wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (ws) => {
    const userId = nextUserId++;
    const color = COLORS[(userId - 1) % COLORS.length];
    const userName = `User ${userId}`;
    let currentRoom = null;

    ws.on("message", (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }

      if (msg.type === "join") {
        currentRoom = msg.room || "default";
        if (!rooms.has(currentRoom)) {
          rooms.set(currentRoom, { users: new Map(), annotations: {} });
        }
        const room = rooms.get(currentRoom);
        room.users.set(userId, { ws, name: userName, color, cursor: null });

        ws.send(JSON.stringify({
          type: "init",
          userId,
          userName,
          color,
          users: Array.from(room.users.entries())
            .filter(([id]) => id !== userId)
            .map(([id, u]) => ({ id, name: u.name, color: u.color, cursor: u.cursor })),
          annotations: room.annotations,
        }));

        broadcast(currentRoom, { type: "user-joined", userId, userName, color }, userId);
      }

      else if (msg.type === "cursor") {
        if (!currentRoom) return;
        const room = rooms.get(currentRoom);
        const user = room?.users.get(userId);
        if (user) user.cursor = { x: msg.x, y: msg.y, page: msg.page };
        broadcast(currentRoom, { type: "cursor", userId, userName, color, x: msg.x, y: msg.y, page: msg.page }, userId);
      }

      else if (msg.type === "annotation-update") {
        if (!currentRoom) return;
        const room = rooms.get(currentRoom);
        if (room) room.annotations[msg.page] = msg.data;
        broadcast(currentRoom, { type: "annotation-update", userId, page: msg.page, data: msg.data }, userId);
      }
    });

    ws.on("close", () => {
      if (currentRoom && rooms.has(currentRoom)) {
        const room = rooms.get(currentRoom);
        room.users.delete(userId);
        broadcast(currentRoom, { type: "user-left", userId }, userId);
        if (room.users.size === 0) rooms.delete(currentRoom);
      }
    });
  });
}

function broadcast(roomId, msg, excludeId) {
  const room = rooms.get(roomId);
  if (!room) return;
  const data = JSON.stringify(msg);
  for (const [id, user] of room.users) {
    if (id !== excludeId && user.ws.readyState === 1) {
      user.ws.send(data);
    }
  }
}
