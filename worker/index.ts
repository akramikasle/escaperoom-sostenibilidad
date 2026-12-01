import { GameRoom } from './room';
import type { Env } from './env';

export { GameRoom };

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) {
      return new Response('Not found', { status: 404 });
    }

    if (url.pathname === '/api/health') {
      return Response.json({
        ok: true,
        service: 'torre-lavado-verde',
        teacherPinConfigured: Boolean(env.TEACHER_PIN),
        time: Date.now(),
      });
    }

    if (url.pathname === '/api/teacher/check') {
      const pin = url.searchParams.get('pin') ?? '';
      if (pin !== (env.TEACHER_PIN || 'PROFE2026')) {
        return Response.json({ ok: false, error: 'PIN incorrecto' }, { status: 401 });
      }
      return Response.json({ ok: true });
    }

    if (url.pathname.startsWith('/api/ws/')) {
      const code = url.pathname.split('/').filter(Boolean).pop()?.toUpperCase() ?? '';
      if (!/^[A-Z0-9]{3,8}$/.test(code)) {
        return Response.json({ error: 'Código de sala no válido' }, { status: 400 });
      }
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
        return Response.json({ error: 'Se esperaba una conexión WebSocket' }, { status: 426 });
      }

      const origin = request.headers.get('Origin');
      if (origin) {
        try {
          const originUrl = new URL(origin);
          const isLocal = ['localhost', '127.0.0.1', '::1'].includes(originUrl.hostname);
          if (!isLocal && originUrl.host !== url.host) {
            return Response.json({ error: 'Origen no permitido' }, { status: 403 });
          }
        } catch {
          return Response.json({ error: 'Origen no válido' }, { status: 403 });
        }
      }

      const id = env.GAME_ROOM.idFromName(code);
      const stub = env.GAME_ROOM.get(id);
      return stub.fetch(request);
    }

    return Response.json({ error: 'Ruta no encontrada' }, { status: 404 });
  },
} satisfies ExportedHandler<Env>;
