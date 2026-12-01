import React, { useState } from 'react';
import { JetConfiguration } from '../types/game';
import { Play, Wrench, Shield, Volume2, VolumeX, Info, Sun, CloudRain } from 'lucide-react';
import { ENEMY_ROSTER } from '../game/enemyRoster';

interface TitleScreenProps {
  config: JetConfiguration;
  highScore: number;
  isMuted: boolean;
  onToggleMute: () => void;
  onStartGame: () => void;
  onOpenHangar: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  config,
  highScore,
  isMuted,
  onToggleMute,
  onStartGame,
  onOpenHangar,
}) => {
  const [showIntel, setShowIntel] = useState(false);

  return (
    <div className="relative w-full h-full flex flex-col justify-between items-center p-6 md:p-12 z-30 select-none">
      {/* Top Header Bar */}
      <div className="w-full flex items-center justify-between max-w-6xl">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 bg-cyan-400 rotate-45" />
          <span className="text-xs font-mono font-semibold text-slate-300 tracking-wider">TACTICAL AIR DEFENSE INITIATIVE</span>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowIntel(!showIntel)}
            className="px-3 py-1.5 bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-700 rounded-md text-xs font-display flex items-center gap-1.5 transition-colors"
          >
            <Info className="w-3.5 h-3.5 text-cyan-400" />
            <span>Target Intel</span>
          </button>

          <button
            onClick={onToggleMute}
            className="p-1.5 bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-md transition-colors"
            title="Toggle Audio"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
        </div>
      </div>

      {/* Hero Centerpiece: Bespoke Title Lockup */}
      <div className="flex flex-col items-center text-center max-w-3xl my-auto">
        {/* Decorative Aerospace SVG Lockup */}
        <div className="mb-4">
          <svg className="w-24 h-16 text-cyan-400 mx-auto" viewBox="0 0 100 60" fill="none" stroke="currentColor">
            <path d="M50 5 L85 45 L70 45 L62 35 L50 48 L38 35 L30 45 L15 45 Z" strokeWidth="2.5" strokeLinejoin="round" fill="currentColor" fillOpacity="0.15" />
            <circle cx="50" cy="24" r="3" fill="#38bdf8" />
            <line x1="10" y1="52" x2="90" y2="52" strokeWidth="1.5" strokeDasharray="4 4" strokeOpacity="0.6" />
          </svg>
        </div>

        <h1 className="text-4xl md:text-6xl font-extrabold font-display tracking-tight text-white mb-2 uppercase drop-shadow-lg">
          AIR STRIKE
        </h1>
        <div className="text-sm md:text-base font-semibold tracking-widest text-cyan-400 uppercase font-mono mb-6">
          SKIES OF VALOR · 3D COMBAT
        </div>

        <p className="text-sm md:text-base text-slate-300 max-w-xl leading-relaxed mb-8">
          Pilot your custom strike jet into high-velocity dogfights against distinct hostile aircraft squadrons across dynamic sunny skies and thunderous rainstorms.
        </p>

        {/* Primary Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-4 w-full justify-center max-w-md">
          <button
            onClick={onStartGame}
            className="w-full sm:w-auto flex-1 py-4 px-8 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold font-display tracking-wider rounded-lg shadow-xl shadow-cyan-500/25 flex items-center justify-center gap-2 text-base transition-all active:scale-95"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>LAUNCH SORTIE</span>
          </button>

          <button
            onClick={onOpenHangar}
            className="w-full sm:w-auto py-4 px-6 bg-slate-900/90 hover:bg-slate-800 text-white font-semibold font-display tracking-wide border border-slate-700 rounded-lg flex items-center justify-center gap-2 text-sm transition-colors"
          >
            <Wrench className="w-4 h-4 text-cyan-400" />
            <span>HANGAR & WINGS</span>
          </button>
        </div>

        {/* High Score & Active Configuration Badge */}
        <div className="flex items-center gap-4 mt-6 text-xs text-slate-400 font-mono">
          <span>CALLSIGN: <span className="text-white font-semibold">{config.name}</span></span>
          <span>·</span>
          <span>HIGH SCORE: <span className="text-amber-400 font-bold font-mono-num">{highScore.toLocaleString()}</span></span>
        </div>
      </div>

      {/* Target Intel Drawer / Modal */}
      {showIntel && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 p-6 rounded-xl max-w-2xl w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="text-xs text-cyan-400 font-mono font-semibold tracking-wider">TACTICAL DATABASE</span>
                <h3 className="text-lg font-bold font-display text-white">Enemy Aircraft Roster</h3>
              </div>
              <button
                onClick={() => setShowIntel(false)}
                className="text-xs px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded border border-slate-700"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto pr-1">
              {Object.values(ENEMY_ROSTER).map((enemy) => (
                <div key={enemy.id} className="p-3 bg-slate-950/80 rounded-lg border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold font-display text-white">{enemy.name}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-amber-400 uppercase">
                      {enemy.sizeCategory}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400">{enemy.codename}</div>
                  <div className="text-[11px] text-slate-400 flex items-center gap-3 pt-1 border-t border-slate-800/80 font-mono">
                    <span>HP: <span className="text-emerald-400 font-bold">{enemy.maxHealth}</span></span>
                    <span>SPD: <span className="text-cyan-400 font-bold">{enemy.speed}</span></span>
                    <span>PTS: <span className="text-amber-400 font-bold">{enemy.scoreValue}</span></span>
                  </div>
                </div>
              ))}
            </div>

            {/* Weather Briefing */}
            <div className="p-3 bg-slate-950/60 rounded-lg border border-slate-800 flex items-center gap-3 text-xs text-slate-300">
              <div className="flex items-center gap-1.5 text-amber-400 font-semibold">
                <Sun className="w-4 h-4" /> Sunny Days
              </div>
              <span>&</span>
              <div className="flex items-center gap-1.5 text-cyan-400 font-semibold">
                <CloudRain className="w-4 h-4" /> Rainy Thunderstorms
              </div>
              <span className="text-slate-400">dynamically shift over the ocean battleground.</span>
            </div>
          </div>
        </div>
      )}

      {/* Flat Control-Hint Line (Core Game Craft Guideline) */}
      <div className="text-xs text-slate-400 font-mono text-center">
        WASD Move · Space Fire Vulcan · Shift / E Missiles · Esc Pause
      </div>
    </div>
  );
};
