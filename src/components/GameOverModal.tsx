import React from 'react';
import { GameStats } from '../types/game';
import { RotateCcw, Wrench, Trophy, Skull, Award } from 'lucide-react';
import { ENEMY_ROSTER } from '../game/enemyRoster';

interface GameOverModalProps {
  isVictory: boolean;
  stats: GameStats;
  onRestart: () => void;
  onHangar: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  isVictory,
  stats,
  onRestart,
  onHangar,
}) => {
  const isNewHighScore = stats.score >= stats.highScore && stats.score > 0;

  return (
    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-40 flex items-center justify-center p-4 select-none">
      <div className="bg-slate-900 border border-slate-700/80 p-6 md:p-8 rounded-xl max-w-lg w-full shadow-2xl text-center space-y-6">
        {/* Status Icon & Banner */}
        <div className="space-y-2">
          <div className="inline-flex p-3 rounded-full bg-slate-800 border border-slate-700">
            {isVictory ? (
              <Award className="w-8 h-8 text-amber-400" />
            ) : (
              <Skull className="w-8 h-8 text-red-400" />
            )}
          </div>

          <h2 className="text-2xl md:text-3xl font-extrabold font-display tracking-wide text-white uppercase">
            {isVictory ? 'AIR SUPERIORITY ACHIEVED!' : 'AIRCRAFT SHOT DOWN'}
          </h2>
          <p className="text-xs md:text-sm text-slate-400">
            {isVictory
              ? 'All hostile squadrons and aerial fortresses neutralized. Mission complete, Commander!'
              : 'Hull integrity depleted in combat. Black box flight records recovered.'}
          </p>
        </div>

        {/* Score Card */}
        <div className="bg-slate-950/80 p-4 rounded-lg border border-slate-800 space-y-3">
          <div>
            <div className="text-xs uppercase font-mono tracking-wider text-slate-400">FINAL COMBAT SCORE</div>
            <div className="text-3xl md:text-4xl font-black font-mono-num text-white leading-tight">
              {stats.score.toLocaleString()}
            </div>
            {isNewHighScore && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 mt-1 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded text-xs font-mono font-semibold">
                <Trophy className="w-3.5 h-3.5" /> NEW HIGH SCORE RECORD!
              </div>
            )}
          </div>

          <div className="flex items-center justify-around border-t border-slate-800/80 pt-3 text-xs text-slate-300 font-mono">
            <div>
              <span className="text-slate-500 block">SECTOR CLEARED</span>
              <span className="text-white font-bold text-sm">WAVE {stats.wave}</span>
            </div>
            <div className="w-px h-8 bg-slate-800" />
            <div>
              <span className="text-slate-500 block">ALL-TIME BEST</span>
              <span className="text-amber-400 font-bold text-sm">{stats.highScore.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Fleet Kills Breakdown */}
        {Object.keys(stats.killsBreakdown).length > 0 && (
          <div className="space-y-1.5 text-left bg-slate-950/50 p-3 rounded-lg border border-slate-800/60 max-h-36 overflow-y-auto">
            <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-400 font-semibold mb-1">
              HOSTILE LOSSES INFLICTED
            </div>
            {Object.entries(stats.killsBreakdown).map(([id, count]) => {
              const enemy = ENEMY_ROSTER[id];
              return (
                <div key={id} className="flex items-center justify-between text-xs py-0.5">
                  <span className="text-slate-300">{enemy ? enemy.codename : id}</span>
                  <span className="font-mono-num text-white font-bold">× {count}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
          <button
            onClick={onRestart}
            className="w-full sm:flex-1 py-3 px-6 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold font-display tracking-wider rounded-lg shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95"
          >
            <RotateCcw className="w-4 h-4" />
            <span>SORTIE AGAIN</span>
          </button>

          <button
            onClick={onHangar}
            className="w-full sm:flex-1 py-3 px-6 bg-slate-800 hover:bg-slate-700 text-white font-semibold font-display tracking-wide border border-slate-700 rounded-lg flex items-center justify-center gap-2 transition-colors"
          >
            <Wrench className="w-4 h-4 text-cyan-400" />
            <span>MODIFY HANGAR</span>
          </button>
        </div>
      </div>
    </div>
  );
};
