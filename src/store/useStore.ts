import { create } from 'zustand';

export interface BeadConfig {
  id: string;
  color: string;
}

interface AppState {
  activeColor: string;
  mirrorMode: boolean;
  leftBeads: BeadConfig[];
  rightBeads: BeadConfig[];
  centerBead: BeadConfig | null;
  
  clickMode: 'replace' | 'insert' | 'remove';

  setActiveColor: (color: string) => void;
  setClickMode: (mode: 'replace' | 'insert' | 'remove') => void;
  toggleMirrorMode: () => void;
  addBead: (side: 'left' | 'right', color: string) => void;
  setCenterBead: (color: string | null) => void;
  replaceBead: (side: 'left' | 'right', index: number, color: string) => void;
  insertBead: (side: 'left' | 'right', index: number, color: string) => void;
  removeBead: (side: 'left' | 'right' | 'center', index: number) => void;
}

const generateId = () => Math.random().toString(36).substr(2, 9);

export const useStore = create<AppState>((set) => ({
  activeColor: '#ef4444', // default red
  mirrorMode: true,
  clickMode: 'replace',
  leftBeads: [],
  rightBeads: [],
  centerBead: null,

  setActiveColor: (color) => set({ activeColor: color }),
  setClickMode: (mode) => set({ clickMode: mode }),
  toggleMirrorMode: () => set((state) => ({ mirrorMode: !state.mirrorMode })),
  
  addBead: (side, color) => set((state) => {
    if (state.mirrorMode) {
      return {
        leftBeads: [...state.leftBeads, { id: generateId(), color }],
        rightBeads: [...state.rightBeads, { id: generateId(), color }]
      };
    }
    
    if (side === 'left') {
      return { leftBeads: [...state.leftBeads, { id: generateId(), color }] };
    } else {
      return { rightBeads: [...state.rightBeads, { id: generateId(), color }] };
    }
  }),
  
  setCenterBead: (color) => set({ centerBead: color ? { id: generateId(), color } : null }),
  
  replaceBead: (side, index, color) => set((state) => {
    if (state.mirrorMode) {
      const newLeft = [...state.leftBeads];
      const newRight = [...state.rightBeads];
      if (newLeft[index]) newLeft[index] = { ...newLeft[index], color };
      if (newRight[index]) newRight[index] = { ...newRight[index], color };
      return { leftBeads: newLeft, rightBeads: newRight };
    }
    
    if (side === 'left') {
      const newBeads = [...state.leftBeads];
      newBeads[index] = { ...newBeads[index], color };
      return { leftBeads: newBeads };
    } else {
      const newBeads = [...state.rightBeads];
      newBeads[index] = { ...newBeads[index], color };
      return { rightBeads: newBeads };
    }
  }),
  
  insertBead: (side, index, color) => set((state) => {
    if (state.mirrorMode) {
      const newLeft = [...state.leftBeads];
      const newRight = [...state.rightBeads];
      newLeft.splice(index, 0, { id: generateId(), color });
      newRight.splice(index, 0, { id: generateId(), color });
      return { leftBeads: newLeft, rightBeads: newRight };
    }
    
    if (side === 'left') {
      const newLeft = [...state.leftBeads];
      newLeft.splice(index, 0, { id: generateId(), color });
      return { leftBeads: newLeft };
    } else {
      const newRight = [...state.rightBeads];
      newRight.splice(index, 0, { id: generateId(), color });
      return { rightBeads: newRight };
    }
  }),

  removeBead: (side, index) => set((state) => {
    if (side === 'center') {
      return { centerBead: null };
    }

    if (state.mirrorMode) {
      const newLeft = [...state.leftBeads];
      const newRight = [...state.rightBeads];
      newLeft.splice(index, 1);
      newRight.splice(index, 1);
      return { leftBeads: newLeft, rightBeads: newRight };
    }
    
    if (side === 'left') {
      const newLeft = [...state.leftBeads];
      newLeft.splice(index, 1);
      return { leftBeads: newLeft };
    } else {
      const newRight = [...state.rightBeads];
      newRight.splice(index, 1);
      return { rightBeads: newRight };
    }
  }),
}));
