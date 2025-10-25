import React, { useState, useCallback } from 'react';
import RunnerGame from './components/RunnerGame';
import LiveConversation from './components/LiveConversation';
import GroundedSearch from './components/GroundedSearch';
import ImageGenerator from './components/ImageGenerator';

type View = 'game' | 'live' | 'search' | 'image';

// --- Icon Components (unchanged) ---
const RunnerIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 16a1 1 0 100-2 1 1 0 000 2z" /></svg>;
const MicIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>;
const SearchIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>;
const ImageIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>;


const NavButton: React.FC<{
  view: View;
  label: string;
  icon: React.ReactNode;
  activeView: View;
  onClick: (view: View) => void;
}> = ({ view, label, icon, activeView, onClick }) => (
  <button
    onClick={() => onClick(view)}
    className={`relative flex flex-col md:flex-row items-center justify-center gap-2 px-4 py-2 rounded-lg transition-all duration-300 group overflow-hidden ${
      activeView === view
        ? 'text-white'
        : 'text-gray-400 hover:text-white'
    }`}
    aria-label={label}
  >
    <span className={`absolute inset-0 bg-theme-accent transition-all duration-300 transform scale-0 rounded-full group-hover:scale-110 ${activeView === view ? 'scale-110' : ''}`}></span>
    <span className="relative z-10 flex flex-col md:flex-row items-center gap-2">
      {icon}
      <span className="hidden md:inline font-semibold">{label}</span>
    </span>
  </button>
);


const App: React.FC = () => {
  const [activeView, setActiveView] = useState<View>('game');
  const [dreamPrompt, setDreamPrompt] = useState<string | null>(null);

  const handleDreamCapture = useCallback((prompt: string) => {
    setDreamPrompt(prompt);
    setActiveView('image');
  }, []);
  
  const handleGenerationStart = useCallback(() => {
    setDreamPrompt(null);
  }, []);

  const renderView = () => {
    switch (activeView) {
      case 'game':
        return <RunnerGame onDreamCapture={handleDreamCapture} />;
      case 'live':
        return <LiveConversation />;
      case 'search':
        return <GroundedSearch />;
      case 'image':
        return <ImageGenerator initialPrompt={dreamPrompt} onGenerationStart={handleGenerationStart} />;
      default:
        return <RunnerGame onDreamCapture={handleDreamCapture} />;
    }
  };

  return (
    <div className="min-h-screen bg-theme-dark text-gray-100 flex flex-col">
      <header className="bg-theme-surface/80 backdrop-blur-sm border-b border-theme-border sticky top-0 z-50">
        <div className="container mx-auto flex justify-between items-center p-4">
          <h1 className="text-2xl md:text-3xl font-display font-bold text-white tracking-wider">
            GEMINI <span className="text-theme-accent">Suite</span>
          </h1>
          <nav className="flex items-center space-x-1 md:space-x-2 bg-theme-surface p-1 rounded-xl border border-theme-border">
            <NavButton view="game" label="Game" icon={<RunnerIcon />} activeView={activeView} onClick={setActiveView} />
            <NavButton view="live" label="Live" icon={<MicIcon />} activeView={activeView} onClick={setActiveView} />
            <NavButton view="search" label="Search" icon={<SearchIcon />} activeView={activeView} onClick={setActiveView} />
            <NavButton view="image" label="Image" icon={<ImageIcon />} activeView={activeView} onClick={setActiveView} />
          </nav>
        </div>
      </header>
      <main className="flex-grow container mx-auto p-4 md:p-6 flex flex-col">
        {renderView()}
      </main>
    </div>
  );
}

export default App;
