import React, { useState, useRef, useEffect, useCallback, memo } from 'react';
import * as THREE from 'three';
import { useGameLoop } from '../hooks/useGameLoop';
import { characters, GameState } from '../utils/gameConfig';

// --- UI Components (Memoized for performance) ---
const CharacterPreview: React.FC<{ char: typeof characters[0], isSelected: boolean, onClick: () => void }> = memo(({ char, isSelected, onClick }) => (
    <button
        onClick={onClick}
        className={`w-24 h-24 rounded-lg flex flex-col items-center justify-center transition-all duration-300 transform hover:scale-105 ${
            isSelected ? 'border-4 border-theme-accent shadow-lg' : 'border-2 border-theme-border'
        }`}
        style={{ backgroundColor: 'rgba(255, 255, 255, 0.05)' }}
    >
        <div className="w-10 h-10 mb-2 rounded" style={{ backgroundColor: char.color }} />
        <span className="text-white font-semibold text-sm">{char.name}</span>
    </button>
));

const GameOverlay: React.FC<{
    gameState: GameState;
    score: number;
    selectedCharacter: number;
    onCharacterSelect: (index: number) => void;
    onStartGame: () => void;
    onDream: () => void;
}> = memo(({ gameState, score, selectedCharacter, onCharacterSelect, onStartGame, onDream }) => {
    if (gameState === 'running') return null;

    return (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 backdrop-blur-md z-20 p-4">
            <div className="text-center bg-theme-surface/80 border border-theme-border rounded-xl p-8 shadow-2xl shadow-theme-accent-glow">
                <h2 className="text-5xl font-bold font-display mb-2 text-white">
                    {gameState === 'gameOver' ? 'GAME OVER' : 'GEMINI RUNNER'}
                </h2>
                {gameState === 'gameOver' && <p className="text-2xl font-semibold mb-6 text-gray-300">Final Score: {score}</p>}
                <div className="flex justify-center gap-4 mb-8">
                    {characters.map((char, index) => (
                        <CharacterPreview
                            key={char.name}
                            char={char}
                            isSelected={selectedCharacter === index}
                            onClick={() => onCharacterSelect(index)}
                        />
                    ))}
                </div>
                <div className="flex gap-4">
                    <button onClick={onStartGame} className="w-full bg-theme-accent text-white px-8 py-4 rounded-lg hover:bg-opacity-80 font-bold text-xl font-display transition-transform transform hover:scale-105">
                        {gameState === 'gameOver' ? 'TRY AGAIN' : 'START GAME'}
                    </button>
                    {gameState === 'gameOver' && (
                        <button onClick={onDream} className="w-full bg-theme-secondary text-white px-8 py-4 rounded-lg hover:bg-opacity-80 font-bold text-xl font-display transition-transform transform hover:scale-105">
                            Dream of this Run
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
});

// --- Main Game Component ---
interface RunnerGameProps {
    onDreamCapture: (prompt: string) => void;
}

const RunnerGame: React.FC<RunnerGameProps> = ({ onDreamCapture }) => {
    const mountRef = useRef<HTMLDivElement>(null);
    const [selectedCharacter, setSelectedCharacter] = useState(0);
    const [gameState, setGameState] = useState<GameState>('idle');
    
    // The useGameLoop hook encapsulates all Three.js logic and state.
    const { score, multiplier } = useGameLoop({ mountRef, gameState, setGameState, selectedCharacter });

    const handleStartGame = useCallback(() => {
        setGameState('running');
    }, []);

    const handleDream = useCallback(() => {
        const char = characters[selectedCharacter];
        const prompt = `An epic, cinematic, photorealistic action shot of a glowing neon ${char.name} character running through a dark, cloudy, star-filled cyberpunk city. The runner just achieved a high score of ${score}. The mood is triumphant and electric. 8k, highly detailed, dramatic lighting.`;
        onDreamCapture(prompt);
    }, [score, selectedCharacter, onDreamCapture]);

    // Rebuild player model in Three.js scene when selection changes in UI
    useEffect(() => {
      // This effect is a placeholder to show how the hook could listen to UI changes.
      // The actual logic is now inside useGameLoop's own useEffect.
    }, [selectedCharacter]);

    return (
        <div className="flex-grow flex flex-col relative w-full">
            <div ref={mountRef} className="absolute top-0 left-0 w-full h-full" />
            
            <div className="absolute top-0 left-0 w-full p-4 text-white z-10 pointer-events-none">
                <div className="flex justify-between items-center bg-black/20 backdrop-blur-sm rounded-lg p-2">
                    <div className="font-display text-2xl font-bold">SCORE: {score}</div>
                    <div className="font-display text-xl font-bold">x{multiplier}</div>
                </div>
            </div>
            
            <GameOverlay
                gameState={gameState}
                score={score}
                selectedCharacter={selectedCharacter}
                onCharacterSelect={setSelectedCharacter}
                onStartGame={handleStartGame}
                onDream={handleDream}
            />
        </div>
    );
};

export default RunnerGame;
