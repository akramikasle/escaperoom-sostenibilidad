import {
  FINAL_PHRASE,
  FLOORS,
  GAME_SUBTITLE,
  GAME_TITLE,
  totalItems,
} from './content';
import type { PublicFloor, PublicGame, PublicStation } from './types';

/**
 * Proyección pública del contenido: nunca incluye `answer` ni `explain`.
 * El cliente recibe este objeto al conectarse y el solucionario se queda
 * exclusivamente en el servidor.
 */
export const PUBLIC_GAME: PublicGame = {
  title: GAME_TITLE,
  subtitle: GAME_SUBTITLE,
  phrase: FINAL_PHRASE,
  totalItems: totalItems(),
  floors: FLOORS.map<PublicFloor>((floor) => ({
    id: floor.id,
    name: floor.name,
    short: floor.short,
    theme: floor.theme,
    word: floor.word,
    intro: floor.intro,
    dossier: floor.dossier,
    hint: floor.hint,
    total: floor.stations.reduce((sum, station) => sum + station.items.length, 0),
    stations: floor.stations.map<PublicStation>((station) => ({
      id: station.id,
      floor: station.floor,
      kind: station.kind,
      title: station.title,
      subtitle: station.subtitle,
      instructions: station.instructions,
      itemLabel: station.itemLabel,
      items: station.items.map((item) => ({
        id: item.id,
        label: item.label,
        detail: item.detail,
        options: item.options,
      })),
      targets: station.targets,
      hint: station.hint,
      points: station.points,
      total: station.items.length,
    })),
  })),
};
