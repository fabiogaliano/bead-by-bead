import React from 'react';
import { Scene } from './components/Scene';
import { useStore } from './store/useStore';
import { Settings2, Save, RotateCcw } from 'lucide-react';

const PALETTE = [
  '#ef4444', // Red
  '#3b82f6', // Blue
  '#eab308', // Yellow
  '#22c55e', // Green
  '#a855f7', // Purple
  '#f97316', // Orange
  '#ec4899', // Pink
  '#f8fafc', // White
  '#0f172a', // Black
  '#fbbf24', // Gold (fake)
];

function App() {
  const { activeColor, setActiveColor, mirrorMode, toggleMirrorMode, clickMode, setClickMode } = useStore();

  return (
    <>
      <Scene />
      
      {/* UI Overlay */}
      <div style={{
        position: 'absolute',
        top: 0, left: 0,
        width: '100%', height: '100%',
        pointerEvents: 'none',
        zIndex: 10,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '24px'
      }}>
        
        {/* Top Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', pointerEvents: 'auto' }}>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button 
              onClick={toggleMirrorMode}
              style={{
                background: 'var(--bg-panel)',
                border: `1px solid ${mirrorMode ? 'var(--accent)' : 'var(--border)'}`,
                color: mirrorMode ? 'var(--accent)' : 'var(--text-primary)',
                padding: '8px 16px',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontWeight: 500,
                transition: 'all 0.2s ease'
              }}
            >
              <Settings2 size={18} />
              Mirror Mode {mirrorMode ? 'ON' : 'OFF'}
            </button>
            
            <div style={{ display: 'flex', background: 'var(--bg-panel)', borderRadius: '8px', border: '1px solid var(--border)', overflow: 'hidden' }}>
              <button 
                onClick={() => setClickMode('replace')}
                style={{
                  background: clickMode === 'replace' ? 'var(--accent)' : 'transparent',
                  border: 'none',
                  color: clickMode === 'replace' ? '#fff' : 'var(--text-secondary)',
                  padding: '8px 16px',
                  cursor: 'pointer',
                  fontWeight: 500,
                  transition: 'all 0.2s ease'
                }}
              >
                Replace
              </button>
              <button 
                onClick={() => setClickMode('insert')}
                style={{
                  background: clickMode === 'insert' ? 'var(--accent)' : 'transparent',
                  border: 'none',
                  color: clickMode === 'insert' ? '#fff' : 'var(--text-secondary)',
                  padding: '8px 16px',
                  cursor: 'pointer',
                  fontWeight: 500,
                  transition: 'all 0.2s ease'
                }}
              >
                Insert
              </button>
              <button 
                onClick={() => setClickMode('remove')}
                style={{
                  background: clickMode === 'remove' ? 'var(--accent)' : 'transparent',
                  border: 'none',
                  color: clickMode === 'remove' ? '#fff' : 'var(--text-secondary)',
                  padding: '8px 16px',
                  cursor: 'pointer',
                  fontWeight: 500,
                  transition: 'all 0.2s ease'
                }}
              >
                Remove
              </button>
            </div>
          </div>
          
          <div style={{ display: 'flex', gap: '12px' }}>
            <button 
              style={{
                background: 'var(--bg-panel)',
                border: '1px solid var(--border)',
                color: 'var(--text-primary)',
                padding: '8px 16px',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontWeight: 500,
              }}
            >
              <RotateCcw size={18} /> Undo
            </button>
            <button 
              style={{
                background: 'var(--accent)',
                border: 'none',
                color: '#fff',
                padding: '8px 16px',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontWeight: 500,
              }}
            >
              <Save size={18} /> Save Variation
            </button>
          </div>
        </div>

        {/* Bottom Palette */}
        <div style={{ 
          pointerEvents: 'auto', 
          background: 'var(--bg-panel)',
          padding: '16px',
          borderRadius: '16px',
          border: '1px solid var(--border)',
          display: 'flex',
          gap: '12px',
          alignSelf: 'center',
          boxShadow: '0 4px 24px rgba(0,0,0,0.5)'
        }}>
          {PALETTE.map((color) => (
            <button
              key={color}
              onClick={() => setActiveColor(color)}
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                backgroundColor: color,
                border: activeColor === color ? '3px solid white' : '1px solid rgba(255,255,255,0.2)',
                cursor: 'pointer',
                transform: activeColor === color ? 'scale(1.1)' : 'scale(1)',
                transition: 'all 0.15s ease-out',
                boxShadow: activeColor === color ? '0 0 12px rgba(255,255,255,0.3)' : 'none'
              }}
              aria-label={`Select color ${color}`}
            />
          ))}
        </div>
      </div>
    </>
  );
}

export default App;
