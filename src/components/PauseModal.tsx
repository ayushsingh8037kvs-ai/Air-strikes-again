import React from 'react';
import { Play, RotateCcw, Wrench, Volume2, VolumeX, Sun, CloudRain, Cloud } from 'lucide-react';
import { WeatherType } from '../types/game';

interface PauseModalProps {
  currentWeather: WeatherType;
  isMuted: boolean;
  onResume: () => void;
  onRestart: () => void;
  onHangar: () => void;
  onToggleMute: () => void;
  onSetWeather: (weather: WeatherType) => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  currentWeather,
  isMuted,
  onResume,
  onRestart,
  onHangar,
  onToggleMute,
  onSetWeather,
}) => {
  return (
    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-40 flex items-center justify-center p-4 select-none">
      <div className="bg-slate-900 border border-slate-700 p-6 md:p-8 rounded-xl max-w-md w-full shadow-2xl text-center space-y-6">
        <div>
          <span className="text-xs text-cyan-400 font-mono tracking-widest uppercase font-semibold">TACTICAL FLIGHT PAUSE</span>
          <h2 className="text-2xl font-bold font-display text-white tracking-wide mt-1">SORTIE SUSPENDED</h2>
        </div>

        {/* Environmental Weather Control */}
        <div className="p-3.5 bg-slate-950/80 rounded-lg border border-slate-800 text-left space-y-2">
          <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider block">
            Environmental Weather Simulator
          </label>
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => onSetWeather('sunny')}
              className={`py-2 px-2 rounded-lg border text-xs flex flex-col items-center gap-1 transition-all ${
                currentWeather === 'sunny'
                  ? 'bg-amber-950/60 border-amber-500 text-amber-200'
                  : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:bg-slate-800'
              }`}
            >
              <Sun className="w-4 h-4 text-amber-400" />
              <span>Sunny Day</span>
            </button>

            <button
              onClick={() => onSetWeather('overcast')}
              className={`py-2 px-2 rounded-lg border text-xs flex flex-col items-center gap-1 transition-all ${
                currentWeather === 'overcast'
                  ? 'bg-slate-800 border-slate-400 text-white'
                  : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:bg-slate-800'
              }`}
            >
              <Cloud className="w-4 h-4 text-slate-300" />
              <span>Overcast</span>
            </button>

            <button
              onClick={() => onSetWeather('rainy_storm')}
              className={`py-2 px-2 rounded-lg border text-xs flex flex-col items-center gap-1 transition-all ${
                currentWeather === 'rainy_storm'
                  ? 'bg-cyan-950/60 border-cyan-500 text-cyan-200'
                  : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:bg-slate-800'
              }`}
            >
              <CloudRain className="w-4 h-4 text-cyan-400" />
              <span>Rainy Storm</span>
            </button>
          </div>
        </div>

        {/* Audio Mute Setting */}
        <div className="flex items-center justify-between p-3 bg-slate-950/80 rounded-lg border border-slate-800 text-left">
          <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Audio Synthesizer</span>
          <button
            onClick={onToggleMute}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded border border-slate-700 text-xs flex items-center gap-2 transition-colors"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            <span>{isMuted ? 'Muted' : 'Sound On'}</span>
          </button>
        </div>

        {/* Action Buttons */}
        <div className="space-y-2 pt-2">
          <button
            onClick={onResume}
            className="w-full py-3 px-6 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold font-display tracking-wider rounded-lg shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>RESUME SORTIE</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onRestart}
              className="py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold font-display border border-slate-700 rounded-lg flex items-center justify-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restart Wave</span>
            </button>

            <button
              onClick={onHangar}
              className="py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold font-display border border-slate-700 rounded-lg flex items-center justify-center gap-1.5 transition-colors"
            >
              <Wrench className="w-3.5 h-3.5 text-cyan-400" />
              <span>Hangar</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
