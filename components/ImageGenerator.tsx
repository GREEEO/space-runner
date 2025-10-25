import React, { useState, useEffect, useCallback } from 'react';
import { generateImage } from '../services/geminiService';

const aspectRatios = [
    { label: 'Square', value: '1:1' },
    { label: 'Portrait', value: '9:16' },
    { label: 'Landscape', value: '16:9' },
    { label: 'Wide', value: '4:3' },
    { label: 'Tall', value: '3:4' },
];

interface ImageGeneratorProps {
    initialPrompt: string | null;
    onGenerationStart: () => void;
}

const ImageGenerator: React.FC<ImageGeneratorProps> = ({ initialPrompt, onGenerationStart }) => {
    const [prompt, setPrompt] = useState('');
    const [aspectRatio, setAspectRatio] = useState('16:9');
    const [generatedImage, setGeneratedImage] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const handleGenerate = useCallback(async () => {
        if (!prompt.trim()) return;

        setIsLoading(true);
        setError('');
        setGeneratedImage(null);

        try {
            const imageB64 = await generateImage(prompt, aspectRatio);
            setGeneratedImage(`data:image/jpeg;base64,${imageB64}`);
        } catch (e: any) {
            setError(`Image generation failed: ${e.message}`);
        } finally {
            setIsLoading(false);
        }
    }, [prompt, aspectRatio]);

    useEffect(() => {
        if (initialPrompt) {
            setPrompt(initialPrompt);
            // We use a separate state for the initial prompt to trigger generation only once
            // The handleGenerate function is wrapped in useCallback, so it's safe to use here.
            // We use a temporary async function inside useEffect to call the async handleGenerate.
            const generateFromPrompt = async () => {
              if (!initialPrompt.trim()) return;
              setIsLoading(true);
              setError('');
              setGeneratedImage(null);
              try {
                const imageB64 = await generateImage(initialPrompt, '16:9'); // Default to 16:9 for dream capture
                setGeneratedImage(`data:image/jpeg;base64,${imageB64}`);
              } catch (e: any) {
                setError(`Image generation failed: ${e.message}`);
              } finally {
                setIsLoading(false);
                onGenerationStart(); // Notify parent that we've consumed the prompt
              }
            };
            generateFromPrompt();
        }
    }, [initialPrompt, onGenerationStart]);
    
    const AspectRatioButton: React.FC<{ label: string; value: string }> = ({ label, value }) => (
      <button
        onClick={() => setAspectRatio(value)}
        className={`px-4 py-2 text-sm font-medium rounded-md transition-colors duration-300 ${
          aspectRatio === value
            ? 'bg-theme-accent text-white'
            : 'bg-theme-border text-gray-300 hover:bg-opacity-80'
        }`}
      >
        {label}
      </button>
    );

    return (
        <div className="flex-grow flex flex-col bg-theme-surface/80 backdrop-blur-lg border border-theme-border rounded-xl p-6 w-full max-w-4xl mx-auto shadow-2xl shadow-theme-accent-glow">
          <h2 className="text-3xl font-bold font-display text-white mb-4 text-center">Image Generation</h2>
          <div className="mb-4">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="A futuristic cityscape at dusk, neon lights reflecting on wet streets..."
              className="w-full bg-theme-surface text-white rounded-md p-3 focus:outline-none focus:ring-2 focus:ring-theme-accent h-24 resize-none border border-theme-border"
              disabled={isLoading}
            />
          </div>
          <div className="flex flex-wrap justify-center gap-2 mb-4 bg-theme-surface p-2 rounded-lg border border-theme-border">
            {aspectRatios.map(ratio => (
                <AspectRatioButton key={ratio.value} label={ratio.label} value={ratio.value} />
            ))}
          </div>
          <button
            onClick={handleGenerate}
            disabled={isLoading || !prompt.trim()}
            className="w-full bg-theme-accent text-white px-6 py-3 rounded-md hover:bg-opacity-80 disabled:bg-gray-500 disabled:cursor-not-allowed text-lg font-semibold font-display"
          >
            {isLoading ? 'Generating...' : 'GENERATE'}
          </button>
          {error && <p className="text-red-400 text-center my-4">{error}</p>}
          <div className="flex-grow bg-theme-surface rounded-lg p-2 mt-4 flex items-center justify-center min-h-[300px] border border-theme-border">
            {isLoading && (
                <div className="text-center text-gray-400">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-theme-accent mx-auto mb-4"></div>
                    {initialPrompt ? 'Dreaming of your run...' : 'Creating your masterpiece...'}
                </div>
            )}
            {!isLoading && generatedImage && (
              <img src={generatedImage} alt={prompt} className="max-w-full max-h-full object-contain rounded-md" />
            )}
            {!isLoading && !generatedImage && !error && (
              <div className="text-center text-gray-500">
                Your generated image will appear here.
              </div>
            )}
             {!isLoading && error && (
              <div className="text-center text-red-500 p-4">
                <p>{error}</p>
              </div>
            )}
          </div>
        </div>
    );
}

export default ImageGenerator;
