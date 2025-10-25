import React, { useState, useCallback } from 'react';
import { groundedSearch, mapsGroundedSearch, textToSpeech } from '../services/geminiService';
import { decode, decodeAudioData } from '../utils/audioUtils';

interface GroundingChunk {
  web?: { uri: string; title: string; };
  maps?: { uri: string; title: string; placeAnswerSources?: { reviewSnippets?: { uri: string; title: string; snippet: string; }[]; }; };
}

const getUserLocation = (): Promise<{ latitude: number; longitude: number }> => {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            return reject(new Error("Geolocation is not supported by this browser."));
        }
        navigator.geolocation.getCurrentPosition(
            (position) => resolve({
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
            }),
            (error) => {
                let message = "Could not get your location. Please enable location services.";
                if (error.code === error.PERMISSION_DENIED) {
                    message = "Location access denied. Please enable it in your browser settings to use local search.";
                }
                reject(new Error(message));
            }
        );
    });
};

const GroundedSearch: React.FC = () => {
    const [query, setQuery] = useState('');
    const [searchType, setSearchType] = useState<'web' | 'maps'>('web');
    const [response, setResponse] = useState('');
    const [sources, setSources] = useState<GroundingChunk[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [error, setError] = useState('');

    const handleSearch = useCallback(async () => {
        if (!query.trim()) return;
        setIsLoading(true);
        setError('');
        setResponse('');
        setSources([]);

        try {
            let result;
            if (searchType === 'web') {
                result = await groundedSearch(query);
            } else { // searchType === 'maps'
                try {
                    const userLocation = await getUserLocation();
                    result = await mapsGroundedSearch(query, userLocation);
                } catch (locationError: any) {
                    setError(locationError.message);
                    setIsLoading(false);
                    return;
                }
            }
            
            const metadata = result.candidates?.[0]?.groundingMetadata;
            setResponse(result.text);
            setSources(metadata?.groundingChunks || []);
        } catch (e: any) {
            setError('Search failed. Please check your connection or API key.');
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    }, [query, searchType]);

    const handleSpeak = useCallback(async () => {
        if (!response || isSpeaking) return;
        setIsSpeaking(true);
        setError('');
        try {
            const audioData = await textToSpeech(response);
            const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
            const audioBuffer = await decodeAudioData(decode(audioData), audioContext, 24000, 1);
            const source = audioContext.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(audioContext.destination);
            source.start();
            source.onended = () => setIsSpeaking(false);
        } catch (e: any) {
            setError(`Text-to-speech failed: ${e.message}`);
            setIsSpeaking(false);
        }
    }, [response, isSpeaking]);

    const SearchTypeButton: React.FC<{ type: 'web' | 'maps'; label: string }> = ({ type, label }) => (
        <button
            onClick={() => setSearchType(type)}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors duration-300 ${
                searchType === type ? 'bg-theme-accent text-white' : 'bg-theme-border text-gray-300 hover:bg-opacity-80'
            }`}
        >
            {label}
        </button>
    );

    return (
        <div className="flex-grow flex flex-col bg-theme-surface/80 backdrop-blur-lg border border-theme-border rounded-xl p-6 w-full max-w-4xl mx-auto shadow-2xl shadow-theme-accent-glow">
            <h2 className="text-3xl font-bold font-display text-white mb-4 text-center">Grounded Search</h2>
            <div className="flex justify-center mb-4 gap-2 bg-theme-surface p-1 rounded-lg border border-theme-border">
                <SearchTypeButton type="web" label="Web Search" />
                <SearchTypeButton type="maps" label="Local Search" />
            </div>
            <div className="flex mb-4">
                <input type="text" value={query} onChange={(e) => setQuery(e.target.value)}
                    placeholder={searchType === 'web' ? 'Ask the web...' : 'Find a place... e.g., cozy cafes nearby'}
                    className="flex-grow bg-theme-surface text-white rounded-l-md p-3 focus:outline-none focus:ring-2 focus:ring-theme-accent border border-theme-border"
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()} disabled={isLoading} />
                <button onClick={handleSearch} disabled={isLoading || !query.trim()} className="bg-theme-accent text-white px-6 py-3 rounded-r-md hover:bg-opacity-80 disabled:bg-gray-500 disabled:cursor-not-allowed font-semibold">
                    {isLoading ? '...' : 'Search'}
                </button>
            </div>
            {error && <p className="text-red-400 text-center mb-4">{error}</p>}
            <div className="flex-grow bg-theme-surface rounded-lg p-4 overflow-y-auto border border-theme-border min-h-[200px]">
                {response ? (
                    <div>
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-xl font-semibold font-display text-theme-accent">Response</h3>
                            <button onClick={handleSpeak} disabled={isSpeaking} className="px-4 py-2 bg-theme-secondary text-white rounded-md hover:bg-opacity-80 disabled:bg-gray-500 text-sm font-semibold">
                                {isSpeaking ? 'Speaking...' : 'Read Aloud'}
                            </button>
                        </div>
                        <p className="text-gray-300 whitespace-pre-wrap leading-relaxed">{response}</p>
                        {sources.length > 0 && (
                            <div className="mt-6">
                                <h4 className="text-lg font-semibold font-display text-cyan-400 mb-2 border-b-2 border-theme-border pb-2">Sources</h4>
                                <ul className="space-y-3 mt-3">
                                    {sources.map((source, index) => {
                                        if (source.web) { return ( <li key={`web-${index}`} className="bg-theme-border/50 p-3 rounded-md"> <a href={source.web.uri} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">{source.web.title || source.web.uri}</a> </li> ); }
                                        if (source.maps) { return ( <li key={`maps-${index}`} className="bg-theme-border/50 p-3 rounded-md"> <a href={source.maps.uri} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline font-semibold">{source.maps.title || 'View on Google Maps'}</a> {source.maps.placeAnswerSources?.reviewSnippets?.map((review, rIndex) => ( <div key={`review-${rIndex}`} className="pl-4 mt-2 border-l-2 border-gray-600"> <blockquote className="text-gray-400 italic">"{review.snippet}"</blockquote> <a href={review.uri} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-500 hover:underline">{review.title || 'Read full review'}</a> </div> ))} </li> ); }
                                        return null;
                                    })}
                                </ul>
                            </div>
                        )}
                    </div>
                ) : ( <div className="text-center text-gray-500 h-full flex items-center justify-center">{isLoading ? "Searching the cosmos..." : "Your search results will appear here."}</div> )}
            </div>
        </div>
    );
};

export default GroundedSearch;
