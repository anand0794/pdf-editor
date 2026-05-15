import { useEffect, useRef, useState, useCallback } from "react";

export default function useCollaboration(roomId, enabled) {
  const wsRef = useRef(null);
  const [peers, setPeers] = useState([]);
  const [cursors, setCursors] = useState({});
  const [myInfo, setMyInfo] = useState(null);
  const onRemoteAnnotationRef = useRef(null);

  useEffect(() => {
    if (!enabled || !roomId) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.hostname}:3001/ws`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: "join", room: roomId }));
    };

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);

      if (msg.type === "init") {
        setMyInfo({ id: msg.userId, name: msg.userName, color: msg.color });
        setPeers(msg.users);
        if (onRemoteAnnotationRef.current && msg.annotations) {
          for (const [page, data] of Object.entries(msg.annotations)) {
            onRemoteAnnotationRef.current(parseInt(page), data);
          }
        }
      }

      else if (msg.type === "user-joined") {
        setPeers((p) => [...p, { id: msg.userId, name: msg.userName, color: msg.color }]);
      }

      else if (msg.type === "user-left") {
        setPeers((p) => p.filter((u) => u.id !== msg.userId));
        setCursors((c) => { const n = { ...c }; delete n[msg.userId]; return n; });
      }

      else if (msg.type === "cursor") {
        setCursors((c) => ({
          ...c,
          [msg.userId]: { x: msg.x, y: msg.y, page: msg.page, name: msg.userName, color: msg.color },
        }));
      }

      else if (msg.type === "annotation-update") {
        if (onRemoteAnnotationRef.current) {
          onRemoteAnnotationRef.current(msg.page, msg.data);
        }
      }
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [roomId, enabled]);

  const sendCursor = useCallback((x, y, page) => {
    const ws = wsRef.current;
    if (ws?.readyState === 1) {
      ws.send(JSON.stringify({ type: "cursor", x, y, page }));
    }
  }, []);

  const sendAnnotationUpdate = useCallback((page, data) => {
    const ws = wsRef.current;
    if (ws?.readyState === 1) {
      ws.send(JSON.stringify({ type: "annotation-update", page, data }));
    }
  }, []);

  return {
    peers,
    cursors,
    myInfo,
    sendCursor,
    sendAnnotationUpdate,
    onRemoteAnnotationRef,
  };
}
