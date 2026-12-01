import React, { useState, useEffect, useRef, useCallback } from 'react';
import { JetConfiguration, GameStats, WeatherType } from './types/game';
import { GameEngine } from './game/gameEngine';
import { TitleScreen } from './components/TitleScreen';
import { HangarView } from './components/HangarView';
import { GameHUD } from './components/GameHUD';
import { PauseModal } from './components/PauseModal';
import { GameOverModal } from './components/GameOverModal';
import { soundEngine } from './game/audio';

type AppView = 'title' | 'hangar' | 'playing' | 'paused' | 'gameover' | 'victory';

const DEFAULT_CONFIG: JetConfiguration = {
  name: 'XF-29 VALKYRIE',
  hullStyle: 'aerodynamic',
  wingType: 'swept_delta',
  missilePod: 'sidewinder_dual',
  livery: 'tactical_navy',
  afterburnerColor: '#00f0ff',
};

export default function App() {
  const [view, setView] = useState<AppView>('title');
  const [config, setConfig] = useState<JetConfiguration>(() => {
    const saved = localStorage.getItem('airstrike_jet_config');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // use default
      }
    }
    return DEFAULT_CONFIG;
  });

  const [isMuted, setIsMuted] = useState<boolean>(() => soundEngine.getMuted());
  const [stats, setStats] = useState<GameStats>({
    score: 0,
    highScore: parseInt(localStorage.getItem('airstrike_highscore') || '0', 10),
    wave: 1,
    health: 100,
    maxHealth: 100,
    shield: 100,
    maxShield: 100,
    vulcanHeat: 0,
    isOverheated: false,
    missiles: 6,
    maxMissiles: 6,
    currentWeather: 'sunny',
    enemiesRemaining: 0,
    killsBreakdown: {},
  });

  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const gameEngineRef = useRef<GameEngine | null>(null);

  // Save config changes to localStorage
  const handleConfigChange = useCallback((newConfig: JetConfiguration) => {
    setConfig(newConfig);
    localStorage.setItem('airstrike_jet_config', JSON.stringify(newConfig));
    if (gameEngineRef.current) {
      gameEngineRef.current.updateConfig(newConfig);
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = soundEngine.toggleMute();
    setIsMuted(next);
  }, []);

  // Initialize background 3D canvas once
  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    const engine = new GameEngine(
      container,
      config,
      (newStats) => setStats(newStats),
      () => setView('gameover'),
      () => setView('victory')
    );

    gameEngineRef.current = engine;
    engine.start();

    return () => {
      engine.dispose();
      gameEngineRef.current = null;
    };
  }, []);

  // Keyboard navigation for Pause & Start
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (view === 'playing') {
          setView('paused');
          if (gameEngineRef.current) gameEngineRef.current.stop();
        } else if (view === 'paused') {
          setView('playing');
          if (gameEngineRef.current) gameEngineRef.current.start();
        }
      } else if (e.code === 'Enter' || e.code === 'Space') {
        if (view === 'title') {
          handleStartGame();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [view]);

  const handleStartGame = () => {
    soundEngine.resumeContext();
    setView('playing');
    if (gameEngineRef.current) {
      gameEngineRef.current.start();
    }
  };

  const handleResumeGame = () => {
    setView('playing');
    if (gameEngineRef.current) {
      gameEngineRef.current.start();
    }
  };

  const handleRestartSortie = () => {
    soundEngine.resumeContext();
    if (gameEngineRef.current) {
      gameEngineRef.current.dispose();
      const container = canvasContainerRef.current;
      if (container) {
        const engine = new GameEngine(
          container,
          config,
          (newStats) => setStats(newStats),
          () => setView('gameover'),
          () => setView('victory')
        );
        gameEngineRef.current = engine;
        engine.start();
      }
    }
    setView('playing');
  };

  const handleFireMissile = () => {
    if (gameEngineRef.current) {
      gameEngineRef.current.triggerMissileLaunch();
    }
  };

  const handleCycleWeather = () => {
    if (gameEngineRef.current) {
      const next = gameEngineRef.current.weatherSystem.toggleWeather();
      setStats((prev) => ({ ...prev, currentWeather: next }));
    }
  };

  const handleSetWeather = (w: WeatherType) => {
    if (gameEngineRef.current) {
      gameEngineRef.current.weatherSystem.setWeather(w);
      setStats((prev) => ({ ...prev, currentWeather: w }));
    }
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 font-sans">
      {/* 3D WebGL Canvas Viewport (stable ref outside re-rendering UI) */}
      <div
        ref={canvasContainerRef}
        className={`absolute inset-0 w-full h-full ${view === 'hangar' ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
      />

      {/* Screen Views */}
      {view === 'title' && (
        <TitleScreen
          config={config}
          highScore={stats.highScore}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          onStartGame={handleStartGame}
          onOpenHangar={() => setView('hangar')}
        />
      )}

      {view === 'hangar' && (
        <HangarView
          config={config}
          onChangeConfig={handleConfigChange}
          onLaunch={handleStartGame}
          onBackToMenu={() => setView('title')}
        />
      )}

      {view === 'playing' && (
        <GameHUD
          stats={stats}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          onPause={() => {
            setView('paused');
            if (gameEngineRef.current) gameEngineRef.current.stop();
          }}
          onFireMissile={handleFireMissile}
          onCycleWeather={handleCycleWeather}
          onHangarClick={() => {
            setView('hangar');
            if (gameEngineRef.current) gameEngineRef.current.stop();
          }}
        />
      )}

      {view === 'paused' && (
        <PauseModal
          currentWeather={stats.currentWeather}
          isMuted={isMuted}
          onResume={handleResumeGame}
          onRestart={handleRestartSortie}
          onHangar={() => setView('hangar')}
          onToggleMute={handleToggleMute}
          onSetWeather={handleSetWeather}
        />
      )}

      {(view === 'gameover' || view === 'victory') && (
        <GameOverModal
          isVictory={view === 'victory'}
          stats={stats}
          onRestart={handleRestartSortie}
          onHangar={() => setView('hangar')}
        />
      )}
    </div>
  );
}
