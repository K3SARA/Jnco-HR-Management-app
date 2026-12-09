import type { Request, Response } from 'express';
import { AuthSession } from '../src/types';

/**
 * Live sync over Server-Sent Events. After any change the server tells every
 * connected client that may be affected; clients then re-fetch /api/state.
 * Single-instance only (keep the Railway service at 1 replica).
 */
interface Client {
  res: Response;
  session: AuthSession;
}

const clients = new Set<Client>();

export function subscribe(req: Request, res: Response, session: AuthSession) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 3000\n\n');
  res.write('event: ready\ndata: {}\n\n');

  const client: Client = { res, session };
  clients.add(client);

  // Heartbeat keeps proxies (Railway's edge) from closing idle connections.
  const heartbeat = setInterval(() => res.write(': ping\n\n'), 25_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    clients.delete(client);
  });
}

/**
 * Notify clients of a change. `employeeIds` = staff whose data changed;
 * pass 'all' when every staff member may be affected (e.g. workspace reset).
 * HR admins are always notified.
 */
export function broadcast(employeeIds: string[] | 'all' = []) {
  for (const c of clients) {
    const affected =
      c.session.role === 'admin' || employeeIds === 'all' || employeeIds.includes(c.session.employeeId);
    if (affected) c.res.write('event: change\ndata: {}\n\n');
  }
}

/** Force-refresh (and so re-validate) every client, e.g. after logins are changed. */
export function broadcastAll() {
  broadcast('all');
}
