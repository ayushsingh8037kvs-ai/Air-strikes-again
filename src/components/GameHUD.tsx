import React from 'react';
import { GameStats, WeatherType } from '../types/game';
import { Shield, Heart, Rocket, Volume2, VolumeX, Pause, Sun, CloudRain, Cloud, Flame } from 'lucide-react';
import { soundEngine } from '../game/audio';

interface GameHUDProps {
  stats: GameStats;
  isMuted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onFireMissile: () => void;
  onCycleWeather: () => void;
  onHangarClick: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  stats,
  isMuted,
  onToggleMute,
  onPause,
  onFireMissile,
  onCycleWeather,
  onHangarClick,
}) => {
  const healthPercent = Math.max(0, Math.min(100, (stats.health / stats.maxHealth) * 100));
  const shieldPercent = Math.max(0, Math.min(100, (stats.shield / stats.maxShield) * 100));

  const weatherIcons: Record<WeatherType, React.ReactNode> = {
    sunny: <Sun className="w-4 h-4 text-amber-400" />,
    overcast: <Cloud className="w-4 h-4 text-slate-300" />,
    rainy_storm: <CloudRain className="w-4 h-4 text-cyan-400 animate-bounce" />,
  };

  const weatherLabels: Record<WeatherType, string> = {
    sunny: 'SUNNY DAY',
    overcast: 'OVERCAST',
    rainy_storm: 'RAINY STORM',
  };

  return (
    <div className="absolute inset-0 pointer-events-none z-20 flex flex-col justify-between p-4 md:p-6 select-none">
      {/* Top Bar Perimeter */}
      <div className="flex items-start justify-between w-full">
        {/* Top-Left: Player Hull & Shield Status */}
        <div className="flex flex-col gap-2 pointer-events-auto bg-slate-950/85 border border-slate-800 p-3 rounded-lg shadow-xl min-w-[210px]">
          {/* Hull Integrity */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="flex items-center gap-1.5 font-semibold text-emerald-400 font-display">
                <Heart className="w-3.5 h-3.5 fill-current" /> HULL INTEGRITY
              </span>
              <span className="font-mono-num text-slate-200">{Math.round(stats.health)}%</span>
            </div>
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  healthPercent > 50 ? 'bg-emerald-500' : healthPercent > 25 ? 'bg-amber-500' : 'bg-red-500'
                }`}
                style={{ width: `${healthPercent}%` }}
              />
            </div>
          </div>

          {/* Energy Shield */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="flex items-center gap-1.5 font-semibold text-cyan-400 font-display">
                <Shield className="w-3.5 h-3.5 fill-current" /> ENERGY SHIELD
              </span>
              <span className="font-mono-num text-slate-200">{Math.round(stats.shield)}%</span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-cyan-400 transition-all duration-150"
                style={{ width: `${shieldPercent}%` }}
              />
            </div>
          </div>

          {/* Vulcan Heat Indicator */}
          <div className="pt-1 border-t border-slate-800/80">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className={`flex items-center gap-1 font-mono ${stats.isOverheated ? 'text-red-400 font-bold' : 'text-slate-400'}`}>
                <Flame className="w-3 h-3" /> {stats.isOverheated ? 'OVERHEATED' : 'CANNON HEAT'}
              </span>
              <span className="font-mono-num text-slate-400">{Math.round(stats.vulcanHeat * 100)}%</span>
            </div>
            <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${
                  stats.isOverheated ? 'bg-red-500 animate-pulse' : stats.vulcanHeat > 0.7 ? 'bg-amber-500' : 'bg-slate-400'
                }`}
                style={{ width: `${stats.vulcanHeat * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* Top-Center: Boss Alert / Health Bar */}
        {stats.bossHealth && (
          <div className="pointer-events-auto bg-slate-950/90 border border-red-500/80 p-3 rounded-lg shadow-2xl flex flex-col items-center min-w-[320px] max-w-[90vw]">
            <div className="text-xs uppercase font-mono tracking-widest text-red-400 font-bold flex items-center gap-1.5 mb-1">
              <span className="w-2 h-2 rounded-full bg-red-500" />
              THREAT LEVEL OMEGA: {stats.bossHealth.name}
            </div>
            <div className="w-full h-3 bg-slate-900 border border-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 transition-all duration-150"
                style={{ width: `${Math.max(0, (stats.bossHealth.current / stats.bossHealth.max) * 100)}%` }}
              />
            </div>
            <div className="text-[10px] text-slate-400 font-mono mt-1">
              ARMOR CORE: {Math.max(0, Math.round(stats.bossHealth.current))} / {stats.bossHealth.max}
            </div>
          </div>
        )}

        {/* Top-Right: Score, Wave & Global Controls */}
        <div className="flex flex-col items-end gap-2 pointer-events-auto">
          {/* Controls Bar */}
          <div className="flex items-center gap-2">
            <button
              onClick={onCycleWeather}
              title="Cycle Sunny/Rainy Weather"
              className="px-2.5 py-1.5 bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-md text-xs font-display flex items-center gap-1.5 shadow-md transition-colors"
            >
              {weatherIcons[stats.currentWeather]}
              <span className="hidden sm:inline text-[11px] font-mono">{weatherLabels[stats.currentWeather]}</span>
            </button>

            <button
              onClick={onToggleMute}
              className="p-1.5 bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-md shadow-md transition-colors"
              title="Toggle Audio"
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>

            <button
              onClick={onHangarClick}
              className="px-2.5 py-1.5 bg-slate-900/90 hover:bg-slate-800 text-cyan-400 border border-slate-700 rounded-md text-xs font-display shadow-md transition-colors"
            >
              Hangar
            </button>

            <button
              onClick={onPause}
              className="p-1.5 bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-md shadow-md transition-colors"
              title="Pause Game"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Tactical Score Card */}
          <div className="bg-slate-950/85 border border-slate-800 p-3 rounded-lg shadow-xl text-right min-w-[170px]">
            <div className="text-[10px] text-cyan-400 uppercase font-mono tracking-wider font-semibold">COMBAT SCORE</div>
            <div className="text-2xl font-bold font-mono-num text-white leading-tight">{stats.score.toLocaleString()}</div>
            <div className="flex items-center justify-end gap-3 text-xs text-slate-400 mt-1 border-t border-slate-800 pt-1">
              <span>WAVE <span className="font-mono-num text-white font-bold">{stats.wave}</span></span>
              <span>BEST <span className="font-mono-num text-amber-400 font-semibold">{stats.highScore.toLocaleString()}</span></span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Perimeter */}
      <div className="flex items-end justify-between w-full pointer-events-auto">
        {/* Bottom-Left: Missile Weapon Launch Bay */}
        <div className="flex items-center gap-3 bg-slate-950/85 border border-slate-800 p-3 rounded-lg shadow-xl">
          <div className="relative">
            <button
              onClick={() => {
                soundEngine.resumeContext();
                onFireMissile();
              }}
              disabled={stats.missiles <= 0}
              className={`w-14 h-14 rounded-lg border flex flex-col items-center justify-center gap-0.5 transition-all shadow-md active:scale-95 ${
                stats.missiles > 0
                  ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-500 text-amber-300'
                  : 'bg-slate-800/40 border-slate-700 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Rocket className="w-5 h-5 fill-current" />
              <span className="text-[10px] font-mono font-bold">FIRE</span>
            </button>
          </div>

          <div>
            <div className="text-[10px] text-amber-400 uppercase font-mono tracking-wider font-semibold">MISSILE ORDNANCE</div>
            <div className="text-lg font-bold font-mono-num text-white flex items-center gap-1.5">
              <span>{stats.missiles}</span>
              <span className="text-xs text-slate-400 font-normal">/ {stats.maxMissiles} ARMED</span>
            </div>
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <span className="px-1 py-0.5 bg-slate-800 rounded font-mono text-[9px] text-slate-300">Shift</span>
              <span>or</span>
              <span className="px-1 py-0.5 bg-slate-800 rounded font-mono text-[9px] text-slate-300">E</span>
              <span>to launch</span>
            </div>
          </div>
        </div>

        {/* Bottom-Center / Right: Controls Helper & Weather Status */}
        <div className="hidden md:flex items-center gap-4 bg-slate-950/80 border border-slate-800 px-4 py-2 rounded-lg text-xs text-slate-400">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-slate-200 bg-slate-800 px-1.5 py-0.5 rounded">WASD</span>
            <span>Maneuver</span>
          </div>
          <span className="text-slate-600">·</span>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-slate-200 bg-slate-800 px-1.5 py-0.5 rounded">Space</span>
            <span>Vulcan Gun</span>
          </div>
          <span className="text-slate-600">·</span>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-slate-200 bg-slate-800 px-1.5 py-0.5 rounded">Click / Drag</span>
            <span>Aim & Fire</span>
          </div>
        </div>
      </div>
    </div>
  );
};
