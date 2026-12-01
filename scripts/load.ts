/**
 * Prueba de carga del servidor de juego.
 *
 * Uso:
 *   npm run load                 # 30 alumnos durante 20 s
 *   CLIENTS=40 DURATION=30 npm run load
 *   BASE_URL=https://tu-dominio.example npm run load
 *
 * Crea una sala nueva (código único), conecta al alumnado en paralelo, inicia
 * la partida y simula movimiento a 5 Hz. Mide latencia, mensajes recibidos y
 * ancho de banda, y comprueba que una reconexión conserva la partida.
 * Es una prueba de humo de carga: no sustituye a una prueba real de red.
 */
import WebSocket, { type RawData } from 'ws';

type Json = Record<string, any>;

function rawSize(raw: RawData): number {
  if (Array.isArray(raw)) return raw.reduce((sum, chunk) => sum + chunk.byteLength, 0);
  return raw.byteLength;
}

const BASE_URL = (process.env.BASE_URL ?? 'http://127.0.0.1:5173').replace(/\/$/, '');
const WS_URL = BASE_URL.replace(/^http/, 'ws');
const ROOM = (process.env.ROOM ?? `LOAD${Date.now().toString(36).slice(-4)}`).toUpperCase();
const PIN = process.env.TEACHER_PIN ?? 'PROFE2026';
const COUNT = Math.max(2, Math.min(80, Math.round(Number(process.env.CLIENTS ?? 30))));
const DURATION = Math.max(5, Math.min(120, Math.round(Number(process.env.DURATION ?? 20))));

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

class LoadClient {
  readonly name: string;
  readonly ws: WebSocket;
  readonly byType: Record<string, number> = {};
  welcomeBytes = 0;
  totalBytes = 0;
  messages = 0;
  pongs = 0;
  errors = 0;
  welcome: Json | null = null;
  private opener: ((value: Json) => void) | null = null;

  constructor(url: string, name: string) {
    this.name = name;
    this.ws = new WebSocket(url);
    this.ws.on('message', (raw) => {
      this.messages += 1;
      const size = rawSize(raw);
      this.totalBytes += size;
      let message: Json;
      try {
        message = JSON.parse(String(raw)) as Json;
      } catch {
        return;
      }
      this.byType[message.t] = (this.byType[message.t] ?? 0) + 1;
      if (message.t === 'welcome') {
        this.welcomeBytes = size;
        this.welcome = message;
        this.opener?.(message);
        this.opener = null;
      } else if (message.t === 'pong') {
        this.pongs += 1;
      }
    });
    this.ws.on('error', () => {
      this.errors += 1;
    });
  }

  async connect(): Promise<Json> {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Tiempo de espera conectando ${this.name}`)), 8000);
      this.ws.once('open', () => {
        clearTimeout(timer);
        resolve();
      });
      this.ws.once('error', (error) => {
        clearTimeout(timer);
        reject(error);
      });
    });
    return new Promise<Json>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Sin welcome para ${this.name}`)), 8000);
      this.opener = (value) => {
        clearTimeout(timer);
        resolve(value);
      };
    });
  }

  send(message: Json): void {
    try {
      this.ws.send(JSON.stringify(message));
    } catch {
      this.errors += 1;
    }
  }

  sendMove(x: number, z: number, yaw: number): void {
    this.send({ t: 'move', x: Number(x.toFixed(3)), z: Number(z.toFixed(3)), yaw, floor: 0, moving: true });
  }

  close(): void {
    try {
      this.ws.close();
    } catch {
      // Ya estaba cerrado.
    }
  }
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[index];
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${Math.round(bytes)} B`;
}

async function main(): Promise<void> {
  console.log(`\nPrueba de carga · sala ${ROOM} · ${COUNT} alumnos · ${DURATION}s · ${BASE_URL}\n`);

  const health = await fetch(`${BASE_URL}/api/health`);
  if (!health.ok) throw new Error(`/api/health respondió ${health.status}`);

  const teacher = new LoadClient(
    `${WS_URL}/api/ws/${ROOM}?role=teacher&name=Profesor%20de%20carga&pin=${encodeURIComponent(PIN)}`,
    'Profesor',
  );
  await teacher.connect();

  const startedAt = performance.now();
  const students: LoadClient[] = [];
  const welcomed = await Promise.all(
    Array.from({ length: COUNT }, async (_, index) => {
      const client = new LoadClient(
        `${WS_URL}/api/ws/${ROOM}?role=student&name=${encodeURIComponent(`Alumno ${String(index + 1).padStart(2, '0')}`)}&avatar=${index % 6}`,
        `Alumno ${index + 1}`,
      );
      students.push(client);
      try {
        await client.connect();
        return client;
      } catch (error) {
        console.error(`  fallo al conectar a ${client.name}:`, error);
        return null;
      }
    }),
  );
  const connected = welcomed.filter((client): client is LoadClient => Boolean(client));
  console.log(`  conectados ${connected.length}/${COUNT} en ${Math.round(performance.now() - startedAt)} ms`);

  // Espera a que la partida esté en marcha y todos reciban el estado inicial.
  teacher.send({ t: 'teacher', action: { kind: 'start' } });
  await sleep(1200);

  const startedFloors = connected.filter((client) => client.byType.room > 0).length;
  console.log(`  ${startedFloors}/${connected.length} han recibido el estado de la sala`);

  let moves = 0;
  const position = connected.map(() => ({
    x: (Math.random() - 0.5) * 16,
    z: (Math.random() - 0.5) * 12,
    angle: Math.random() * Math.PI * 2,
  }));

  const moveTimer = setInterval(() => {
    connected.forEach((client, index) => {
      const state = position[index];
      state.angle += (Math.random() - 0.5) * 1.2;
      state.x += Math.cos(state.angle) * 0.45;
      state.z += Math.sin(state.angle) * 0.45;
      if (Math.abs(state.x) > 15.5) state.angle = Math.PI - state.angle;
      if (Math.abs(state.z) > 10.2) state.angle = -state.angle;
      state.x = Math.max(-15.5, Math.min(15.5, state.x));
      state.z = Math.max(-10.2, Math.min(10.2, state.z));
      client.sendMove(state.x, state.z, state.angle);
      moves += 1;
    });
  }, 200);

  const pingTimer = setInterval(() => {
    const ts = Date.now();
    for (const client of connected) client.send({ t: 'ping', ts });
  }, 1000);

  const roundTrips: number[] = [];
  await sleep(DURATION * 1000);
  clearInterval(moveTimer);
  clearInterval(pingTimer);
  await sleep(800);

  // RTT medido con pings: se envía uno más y se espera su pong con fecha.
  await Promise.all(
    connected.map(async (client) => {
      const started = performance.now();
      const before = client.pongs;
      client.send({ t: 'ping', ts: Date.now() });
      while (client.pongs === before && performance.now() - started < 2000) {
        await sleep(10);
      }
      roundTrips.push(performance.now() - started);
    }),
  );

  const totalBytes = connected.reduce((sum, client) => sum + client.totalBytes, 0);
  const totalWires = connected.reduce((sum, client) => sum + (client.byType.wires ?? 0), 0);
  const totalPongs = connected.reduce((sum, client) => sum + client.pongs, 0);
  const errors = connected.reduce((sum, client) => sum + client.errors, 0);
  const avgBytes = connected.length ? totalBytes / connected.length : 0;
  const avgWires = connected.length ? totalWires / connected.length : 0;
  const avgWelcome = connected.length
    ? connected.reduce((sum, client) => sum + client.welcomeBytes, 0) / connected.length
    : 0;
  const seconds = DURATION;
  const perClientRate = avgBytes / seconds;

  console.log('\n  Resultados');
  console.log(`  mensajes de movimiento enviados: ${moves} (${(moves / seconds).toFixed(0)}/s)`);
  console.log(`  mensajes wires recibidos por cliente: ${avgWires.toFixed(1)} (${(avgWires / seconds).toFixed(1)}/s)`);
  console.log(`  bytes recibidos por cliente: ${formatBytes(avgBytes)} (${formatBytes(perClientRate)}/s)`);
  console.log(`  tamaño del welcome: ${formatBytes(avgWelcome)}`);
  console.log(`  egress agregado aproximado: ${formatBytes(totalBytes)} (${formatBytes(totalBytes / seconds)}/s)`);
  console.log(`  pongs: ${totalPongs} · errores de socket: ${errors}`);
  if (roundTrips.length) {
    console.log(
      `  RTT final: p50 ${Math.round(percentile(roundTrips, 50))} ms · p95 ${Math.round(percentile(roundTrips, 95))} ms · máx ${Math.round(Math.max(...roundTrips))} ms`,
    );
  }

  // Reconexión: misma identidad, misma planta y puntuación.
  const first = connected[0];
  let reconnectOk = false;
  if (first?.welcome) {
    const pid = first.welcome.you.id as string;
    const floor = first.welcome.you.floor as number;
    const name = first.name;
    first.close();
    await sleep(400);
    const again = new LoadClient(
      `${WS_URL}/api/ws/${ROOM}?role=student&name=${encodeURIComponent(name)}&pid=${encodeURIComponent(pid)}&avatar=0`,
      name,
    );
    const reconnectStarted = performance.now();
    try {
      const welcome = await again.connect();
      const elapsed = performance.now() - reconnectStarted;
      reconnectOk =
        welcome.you.id === pid &&
        welcome.you.floor === floor &&
        welcome.room.phase === 'playing';
      console.log(`  reconexión: ${reconnectOk ? 'ok' : 'fallida'} · welcome en ${Math.round(elapsed)} ms`);
      again.close();
    } catch (error) {
      console.error('  reconexión fallida:', error);
    }
  }

  teacher.send({ t: 'teacher', action: { kind: 'reset' } });
  await sleep(250);
  teacher.close();
  for (const client of students) client.close();

  const problems: string[] = [];
  if (connected.length < COUNT) problems.push(`solo ${connected.length}/${COUNT} conectados`);
  if (startedFloors < connected.length) problems.push('no todos recibieron el estado de la sala');
  if (errors > 0) problems.push(`${errors} errores de socket`);
  if (avgWires < DURATION * 5 * 0.6) problems.push('muy pocos mensajes de posición');
  if (totalPongs < connected.length) problems.push('los pings no respondieron');
  if (!reconnectOk) problems.push('la reconexión no conservó la identidad y la partida');
  if (perClientRate > 250 * 1024) problems.push(`ancho de banda por cliente demasiado alto: ${formatBytes(perClientRate)}/s`);

  console.log(
    problems.length === 0
      ? '\n  Carga correcta.\n'
      : `\n  Revisar: ${problems.join('; ')}.\n`,
  );
  if (problems.length > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error('\nLa prueba de carga ha fallado:', error);
  process.exitCode = 1;
});
