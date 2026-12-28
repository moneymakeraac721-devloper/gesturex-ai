let activeSocket: WebSocket | null = null;

export function registerEngineSocket(ws: WebSocket | null): void {
  activeSocket = ws;
}

export function sendEngineWsMessage(payload: Record<string, unknown>): boolean {
  if (!activeSocket || activeSocket.readyState !== WebSocket.OPEN) {
    return false;
  }
  try {
    activeSocket.send(JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}
