import { create } from 'zustand';

export interface NearbyTarget {
  kind: 'station' | 'elevator' | 'stairs' | 'archive';
  id: string;
}

interface UIState {
  nearby: NearbyTarget | null;
  setNearby: (target: NearbyTarget | null) => void;
  pointerLocked: boolean;
  setPointerLocked: (locked: boolean) => void;
  interacted: boolean;
  setInteracted: () => void;
  elevatorOpen: boolean;
  setElevatorOpen: (open: boolean) => void;
  stairsOpen: boolean;
  setStairsOpen: (open: boolean) => void;
  dossierOpen: boolean;
  setDossierOpen: (open: boolean) => void;
  helpOpen: boolean;
  setHelpOpen: (open: boolean) => void;
  chatOpen: boolean;
  setChatOpen: (open: boolean) => void;
  chatFocusSignal: number;
  focusChat: () => void;
  mapOpen: boolean;
  setMapOpen: (open: boolean) => void;
  introOpen: boolean;
  setIntroOpen: (open: boolean) => void;
}

export const useUI = create<UIState>((set) => ({
  nearby: null,
  setNearby: (nearby) =>
    set((state) => {
      if (state.nearby?.kind === nearby?.kind && state.nearby?.id === nearby?.id) return state;
      return { nearby };
    }),
  pointerLocked: false,
  setPointerLocked: (pointerLocked) => set({ pointerLocked }),
  interacted: false,
  setInteracted: () => set({ interacted: true }),
  elevatorOpen: false,
  setElevatorOpen: (elevatorOpen) => set({ elevatorOpen }),
  stairsOpen: false,
  setStairsOpen: (stairsOpen) => set({ stairsOpen }),
  dossierOpen: false,
  setDossierOpen: (dossierOpen) => set({ dossierOpen }),
  helpOpen: false,
  setHelpOpen: (helpOpen) => set({ helpOpen }),
  chatOpen: true,
  setChatOpen: (chatOpen) => set({ chatOpen }),
  chatFocusSignal: 0,
  focusChat: () => set((state) => ({ chatOpen: true, chatFocusSignal: state.chatFocusSignal + 1 })),
  mapOpen: false,
  setMapOpen: (mapOpen) => set({ mapOpen }),
  introOpen: false,
  setIntroOpen: (introOpen) => set({ introOpen }),
}));
