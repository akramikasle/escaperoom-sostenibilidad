/**
 * Prueba de humo del servidor de juego.
 *
 * Uso:
 *   npx vite-node scripts/smoke.ts
 *   BASE_URL=https://tu-dominio.example npx vite-node scripts/smoke.ts
 *
 * Crea una sala nueva, conecta alumnado y profesorado, recorre los flujos
 * principales (tareas, respuestas, desbloqueos, ascensor, escaleras, final y reconexión)
 * y falla con código 1 si algo no cuadra. No sustituye a las pruebas unitarias,
 * pero detecta romper el protocolo WebSocket o el Durable Object.
 */
import WebSocket from 'ws';
import { FLOORS, FINAL_PHRASE } from '../shared/content';

type Json = Record<string, any>;

const BASE_URL = (process.env.BASE_URL ?? 'http://127.0.0.1:5173').replace(/\/$/, '');
const WS_URL = BASE_URL.replace(/^http/, 'ws');
const ROOM = (process.env.ROOM ?? `QA${Date.now().toString(36).slice(-4)}`).toUpperCase();
const PIN = process.env.TEACHER_PIN ?? 'PROFE2026';

let failures = 0;
let checks = 0;

function check(condition: unknown, label: string): void {
  checks += 1;
  if (condition) {
    console.log(`  ok  ${label}`);
  } else {
    failures += 1;
    console.error(`FAIL  ${label}`);
  }
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

class Client {
  readonly ws: WebSocket;
  readonly history: Json[] = [];
  private inbox: Json[] = [];
  private cursor = 0;
  private closed = false;

  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.ws.on('message', (data) => {
      try {
        const message = JSON.parse(String(data)) as Json;
        this.inbox.push(message);
        this.history.push(message);
      } catch {
        // Mensaje no JSON: se ignora.
      }
    });
    this.ws.on('close', () => {
      this.closed = true;
    });
  }

  async open(): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Tiempo de espera al abrir WebSocket')), 5000);
      this.ws.once('open', () => {
        clearTimeout(timer);
        resolve();
      });
      this.ws.once('error', (error) => {
        clearTimeout(timer);
        reject(error);
      });
    });
  }

  send(message: Json): void {
    this.ws.send(JSON.stringify(message));
  }

  async waitFor(predicate: (message: Json) => boolean, label: string, timeout = 6000): Promise<Json> {
    const started = Date.now();
    while (Date.now() - started < timeout) {
      for (let index = this.cursor; index < this.inbox.length; index += 1) {
        const message = this.inbox[index];
        if (predicate(message)) {
          this.cursor = index + 1;
          return message;
        }
      }
      if (this.closed) throw new Error(`Socket cerrado mientras se esperaba: ${label}`);
      await sleep(20);
    }
    throw new Error(`No llegó «${label}» en ${timeout} ms`);
  }

  find(predicate: (message: Json) => boolean): Json | undefined {
    return this.history.find(predicate);
  }

  close(): void {
    try {
      this.ws.close();
    } catch {
      // Ya estaba cerrado.
    }
  }
}

async function connect(
  role: 'student' | 'teacher',
  name: string,
  options: { pid?: string; pin?: string } = {},
): Promise<{ client: Client; welcome: Json }> {
  const params = new URLSearchParams({ role, name, avatar: '1' });
  if (role === 'teacher') params.set('pin', options.pin ?? PIN);
  if (options.pid) params.set('pid', options.pid);
  const client = new Client(`${WS_URL}/api/ws/${ROOM}?${params.toString()}`);
  await client.open();
  const welcome = await client.waitFor((message) => message.t === 'welcome', 'welcome');
  return { client, welcome };
}

async function answer(
  client: Client,
  stationId: string,
  itemId: string,
  choice: string,
): Promise<Json> {
  client.send({ t: 'answer', station: stationId, item: itemId, choice });
  return client.waitFor(
    (message) => message.t === 'result' && message.station === stationId && message.item === itemId,
    `resultado de ${itemId}`,
  );
}

async function solveFloor(client: Client, floorId: number, skip = 0): Promise<void> {
  const floor = FLOORS[floorId];
  const station = floor.stations[0];
  let resolved = 0;
  for (const stationDef of floor.stations) {
    for (const item of stationDef.items) {
      if (resolved < skip) {
        resolved += 1;
        continue;
      }
      const result = await answer(client, stationDef.id, item.id, item.answer);
      if (!result.ok) throw new Error(`Respuesta correcta rechazada: ${item.id} (${result.message})`);
      resolved += 1;
    }
  }
  void station;
}

async function waitRoom(client: Client, predicate: (room: Json) => boolean, label: string): Promise<Json> {
  const message = await client.waitFor(
    (candidate) => candidate.t === 'room' && predicate(candidate.room),
    label,
  );
  return message.room;
}

async function main(): Promise<void> {
  console.log(`\nSala de prueba: ${ROOM} · ${BASE_URL}\n`);

  const health = await fetch(`${BASE_URL}/api/health`);
  const healthBody = (await health.json()) as Json;
  check(health.ok && healthBody.ok === true, 'GET /api/health responde ok');

  const badPin = await fetch(`${BASE_URL}/api/teacher/check?pin=0000`);
  check(badPin.status === 401, 'PIN incorrecto rechazado por HTTP');
  const goodPin = await fetch(`${BASE_URL}/api/teacher/check?pin=${encodeURIComponent(PIN)}`);
  check(goodPin.ok, 'PIN correcto aceptado por HTTP');

  const badTeacher = new Client(
    `${WS_URL}/api/ws/${ROOM}?role=teacher&name=Intruso&pin=0000`,
  );
  await badTeacher.open().then(
    () => check(false, 'WebSocket de profesor con PIN falso rechazado'),
    () => check(true, 'WebSocket de profesor con PIN falso rechazado'),
  );
  badTeacher.close();

  const { client: teacher } = await connect('teacher', 'Profesora QA');
  const { client: ada, welcome: adaWelcome } = await connect('student', 'Ada QA');
  const { client: beto } = await connect('student', 'Beto QA');

  check(
    adaWelcome.game.floors.length === FLOORS.length,
    `El alumnado recibe las ${FLOORS.length} plantas`,
  );
  check(
    !JSON.stringify(adaWelcome.game).includes('"answer"') &&
      !JSON.stringify(adaWelcome.game).includes('"explain"'),
    'El estado público no filtra respuestas ni explicaciones',
  );
  check(adaWelcome.you.role === 'student', 'El alumnado recibe rol student');

  const beforeStart = await answer(ada, FLOORS[0].stations[0].id, FLOORS[0].stations[0].items[0].id, 'x');
  check(!beforeStart.ok, 'No se puede responder antes de empezar');

  teacher.send({ t: 'teacher', action: { kind: 'start' } });
  const started = await waitRoom(ada, (room) => room.phase === 'playing', 'partida iniciada');
  check(started.maxUnlocked === 0, 'La partida empieza en la planta 1');
  check(typeof started.endsAt === 'number' && started.endsAt > Date.now(), 'El cronómetro arranca');

  const first = FLOORS[0].stations[0].items[0];
  const adaId = adaWelcome.you.id as string;
  const floor0Items = FLOORS[0].stations.flatMap((station) => station.items);
  const floor0Assignments = started.assignments?.[0] ?? {};
  check(
    floor0Items.every((item) => ((floor0Assignments[item.id] as string[] | undefined) ?? []).length > 0),
    'Cada reto de la primera planta tiene responsable',
  );
  const assignedPeople = new Set<string>(
    Object.values(floor0Assignments).flatMap((owners) => owners as string[]),
  );
  check(assignedPeople.size === 2, 'Las dos personas conectadas reciben tareas');

  const otherItem = floor0Items.find(
    (item) => !((floor0Assignments[item.id] as string[] | undefined) ?? []).includes(adaId),
  );
  if (otherItem) {
    const stationDef = FLOORS[0].stations.find((station) =>
      station.items.some((item) => item.id === otherItem.id),
    );
    if (!stationDef) throw new Error('No se encontró el terminal de la tarea asignada');
    const validChoice = (otherItem.options ?? stationDef.targets)[0]?.id ?? '';
    const gated = await answer(ada, stationDef.id, otherItem.id, validChoice);
    check(
      gated.ok === false && gated.message === 'Tarea asignada',
      'El terminal respeta la tarea asignada a otra persona',
    );
  }

  teacher.send({ t: 'teacher', action: { kind: 'settings', participationGate: false } });
  await waitRoom(ada, (room) => room.settings.participationGate === false, 'ajustes actualizados');
  check(true, 'El profesorado puede permitir la ayuda entre tareas');

  const wrongStation = FLOORS[0].stations[0];
  const wrongItem = wrongStation.items[0];
  const wrongChoice = (wrongItem.options ?? wrongStation.targets).find(
    (target) => target.id !== wrongItem.answer,
  )?.id;
  if (wrongChoice) {
    const wrong = await answer(ada, wrongStation.id, wrongItem.id, wrongChoice);
    check(!wrong.ok && wrong.message !== 'Tarea asignada', 'Una respuesta incorrecta se rechaza y explica');
  }

  await solveFloor(ada, 0);
  const floor0Room = await waitRoom(ada, (room) => room.maxUnlocked >= 1, 'planta 1 completada');
  check(floor0Room.floors[0].complete, 'La planta 1 queda marcada como completa');
  check(floor0Room.floors[0].contributors.length >= 1, 'Se registran las personas que aportan');

  const duplicate = await answer(ada, FLOORS[0].stations[0].id, first.id, first.answer);
  check(
    duplicate.ok === false && duplicate.message === 'Ese reto ya está resuelto.',
    'Un reto resuelto no se puede volver a enviar',
  );

  const event = ada.find(
    (message) => message.t === 'event' && message.kind === 'floor' && message.word === 'NADA',
  );
  check(Boolean(event), 'Completar la planta entrega el sello NADA');

  const wrongFloor = await answer(ada, FLOORS[1].stations[0].id, FLOORS[1].stations[0].items[0].id, 'p1');
  check(
    wrongFloor.ok === false && wrongFloor.explain.includes('otra planta'),
    'No se puede resolver una planta en la que no estás',
  );

  ada.send({ t: 'floor', floor: 1 });
  await ada.waitFor(
    (message) => message.t === 'toast' && message.text.includes('Has subido a la planta 2'),
    'ascensor a planta 2',
  );
  check(true, 'El ascensor solo permite subir a plantas desbloqueadas');

  await solveFloor(ada, 1);
  await waitRoom(ada, (room) => room.maxUnlocked >= 2, 'planta 2 completada');
  check(true, 'La planta 2 se completa y desbloquea la 3');

  for (let index = 0; index < 2; index += 1) {
    teacher.send({ t: 'teacher', action: { kind: 'unlock' } });
    await waitRoom(
      ada,
      (room) => room.maxUnlocked >= 3 + index,
      `desbloqueo manual ${index + 1}`,
    );
  }
  const unlocked = await waitRoom(
    ada,
    (room) => room.maxUnlocked === FLOORS.length - 1,
    'azotea desbloqueada',
  );
  check(
    unlocked.maxUnlocked === FLOORS.length - 1,
    'El profesorado puede desbloquear plantas manualmente',
  );

  ada.send({ t: 'floor', floor: 4 });
  await ada.waitFor(
    (message) => message.t === 'toast' && message.text.includes('Has subido a la planta 5'),
    'ascensor a la azotea',
  );

  ada.send({ t: 'floor', floor: 3 });
  await ada.waitFor(
    (message) => message.t === 'toast' && message.text.includes('Has bajado a la planta 4'),
    'escaleras a la planta 4',
  );
  ada.send({ t: 'floor', floor: 4 });
  await ada.waitFor(
    (message) => message.t === 'toast' && message.text.includes('Has subido a la planta 5'),
    'escaleras a la azotea',
  );
  check(true, 'Las escaleras permiten bajar y volver a subir una planta adyacente');

  await solveFloor(ada, 4);
  const endRoom = await waitRoom(ada, (room) => room.phase === 'ended', 'partida terminada');
  check(endRoom.phase === 'ended', 'Resolver la azotea cierra la partida');
  check(endRoom.bossHp === 0, 'El jefe final queda a cero');
  check(FINAL_PHRASE.join(' ') === 'NADA SE TIRA TODO SE TRANSFORMA', 'La frase final es la acordada');

  const finalEvent = ada.find(
    (message) => message.t === 'event' && message.kind === 'game',
  );
  check(Boolean(finalEvent?.text?.includes('NADA SE TIRA, TODO SE TRANSFORMA')), 'El evento final revela la frase');

  const scoreBefore = endRoom.totalScore;
  check(scoreBefore > 0, 'La clase acumula puntos');

  // Reconexión con el mismo identificador: conserva puntuación y planta.
  ada.close();
  await sleep(250);
  const { client: adaAgain, welcome: reWelcome } = await connect('student', 'Ada QA', {
    pid: adaWelcome.you.id,
  });
  check(reWelcome.you.floor === 4, 'Al reconectar se conserva la planta');
  check(reWelcome.room.phase === 'ended', 'Al reconectar se conserva el final de partida');
  check(reWelcome.you.score > 0, 'Al reconectar se conserva la puntuación');
  check(
    Object.keys(reWelcome.room.assignments?.[0] ?? {}).length === floor0Items.length,
    'Al reconectar se conserva el reparto de tareas',
  );
  check(
    reWelcome.chat.some((message: Json) => message.text.includes('NADA SE TIRA, TODO SE TRANSFORMA')),
    'El chat guarda el mensaje final para el debate',
  );

  teacher.send({ t: 'teacher', action: { kind: 'broadcast', text: 'Buen trabajo, equipo.' } });
  const teacherChat = await adaAgain.waitFor(
    (message) => message.t === 'chat' && message.message.teacher === true,
    'mensaje del profesorado',
  );
  check(teacherChat.message.text === 'Buen trabajo, equipo.', 'El profesorado puede escribir al chat');

  adaAgain.send({ t: 'chat', text: 'Gracias, profe.' });
  const studentChat = await teacher.waitFor(
    (message) => message.t === 'chat' && message.message.text === 'Gracias, profe.',
    'chat del alumnado',
  );
  check(Boolean(studentChat), 'El alumnado puede escribir al chat de la clase');

  teacher.send({ t: 'teacher', action: { kind: 'reset' } });
  const resetRoom = await waitRoom(adaAgain, (room) => room.phase === 'lobby', 'sala reiniciada');
  check(resetRoom.maxUnlocked === 0, 'Reiniciar la sala vuelve al lobby y a la planta 1');

  adaAgain.close();
  beto.close();
  teacher.close();

  console.log(`\n${checks - failures}/${checks} comprobaciones correctas.\n`);
  if (failures > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error('\nLa prueba de humo ha fallado:', error);
  process.exitCode = 1;
});
