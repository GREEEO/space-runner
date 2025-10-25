import React from 'react';
import { useGeminiLive } from '../hooks/useGeminiLive';

const MicIcon = () => ( <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}> <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /> </svg> );
const StopIcon = () => ( <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}> <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /> <path strokeLinecap="round" strokeLinejoin="round" d="M9 10h6v4H9z" /> </svg> );

const LiveConversation: React.FC = () => {
    const {
        status,
        userTranscription,
        modelTranscription,
        isTurnComplete,
        isConversing,
        startConversation,
        stopConversation
    } = useGeminiLive();

    return (
        <div className="flex-grow flex flex-col items-center justify-between bg-theme-surface/80 backdrop-blur-lg border border-theme-border rounded-xl p-6 w-full max-w-4xl mx-auto shadow-2xl shadow-theme-accent-glow">
            <div className="w-full text-center mb-4">
                <h2 className="text-3xl font-bold font-display text-white mb-2">Live Conversation</h2>
                <p className="text-gray-400">Press the button and start talking. Gemini will respond in real-time.</p>
                <p className="mt-2 text-lg font-semibold text-theme-accent transition-all duration-300">{status}</p>
            </div>
            
            <div className="w-full flex-grow bg-theme-surface rounded-lg p-4 my-4 overflow-y-auto space-y-4 min-h-[300px] border border-theme-border">
                <div className="flex justify-end">
                     <div className="bg-blue-600 rounded-lg p-3 max-w-xs md:max-w-md">
                        <p className={`text-white transition-opacity duration-300 ${isTurnComplete ? 'opacity-50' : ''}`}>{userTranscription || '...'}</p>
                    </div>
                </div>
                <div className="flex justify-start">
                    <div className="bg-gray-700 rounded-lg p-3 max-w-xs md:max-w-md">
                        <p className="text-gray-200">{modelTranscription || '...'}</p>
                    </div>
                </div>
            </div>

            <div className="mt-4">
                <button
                    onClick={isConversing ? stopConversation : startConversation}
                    className={`p-5 rounded-full transition-all duration-300 ease-in-out focus:outline-none focus:ring-4 focus:ring-opacity-50 flex items-center justify-center transform hover:scale-110 relative ${
                        isConversing ? 'bg-red-600 hover:bg-red-700 focus:ring-red-500' : 'bg-theme-accent hover:bg-opacity-80 focus:ring-theme-accent'
                    }`}
                    aria-label={isConversing ? 'Stop conversation' : 'Start conversation'}
                >
                    {isConversing && status === 'Listening...' && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-theme-accent opacity-75"></span>}
                    {isConversing ? <StopIcon /> : <MicIcon />}
                </button>
            </div>
        </div>
    );
}

export default LiveConversation;
