import { useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Blob } from '@google/genai';
import { createBlob, decode, decodeAudioData } from '../utils/audioUtils';

type LiveSession = {
    close: () => void;
    sendRealtimeInput: (input: { media: Blob }) => void;
};

export const useGeminiLive = () => {
    const [status, setStatus] = useState('Idle');
    const [userTranscription, setUserTranscription] = useState('');
    const [modelTranscription, setModelTranscription] = useState('');
    const [isTurnComplete, setIsTurnComplete] = useState(true);
    const [isConversing, setIsConversing] = useState(false);

    const sessionPromiseRef = useRef<Promise<LiveSession> | null>(null);
    const inputAudioContextRef = useRef<AudioContext | null>(null);
    const outputAudioContextRef = useRef<AudioContext | null>(null);
    const mediaStreamRef = useRef<MediaStream | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
    const nextStartTimeRef = useRef(0);
    const playingSourcesRef = useRef(new Set<AudioBufferSourceNode>());
    const transcriptionRefs = useRef({ user: '', model: '' });

    const cleanup = useCallback(() => {
        mediaStreamRef.current?.getTracks().forEach(track => track.stop());
        mediaStreamRef.current = null;

        scriptProcessorRef.current?.disconnect();
        scriptProcessorRef.current = null;

        if (inputAudioContextRef.current?.state !== 'closed') {
            inputAudioContextRef.current?.close();
        }
        if (outputAudioContextRef.current?.state !== 'closed') {
            playingSourcesRef.current.forEach(source => source.stop());
            playingSourcesRef.current.clear();
            outputAudioContextRef.current?.close();
        }
        sessionPromiseRef.current = null;
    }, []);

    const stopConversation = useCallback(async () => {
        setStatus('Stopping...');
        setIsConversing(false);
        if (sessionPromiseRef.current) {
            try {
                const session = await sessionPromiseRef.current;
                session.close();
            } catch (error) {
                console.error("Error closing session:", error);
            }
        }
        cleanup();
        setStatus('Idle');
    }, [cleanup]);

    const startConversation = useCallback(async () => {
        setStatus('Initializing...');
        try {
            await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (error) {
            setStatus('Microphone access denied.');
            console.error('Microphone access denied:', error);
            return;
        }

        setIsConversing(true);
        setStatus('Connecting...');
        setUserTranscription('');
        setModelTranscription('');
        setIsTurnComplete(true);
        transcriptionRefs.current = { user: '', model: '' };

        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
        inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
        outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

        sessionPromiseRef.current = ai.live.connect({
            model: 'gemini-2.5-flash-native-audio-preview-09-2025',
            config: {
                responseModalities: [Modality.AUDIO],
                inputAudioTranscription: {},
                outputAudioTranscription: {},
                speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } }
            },
            callbacks: {
                onopen: async () => {
                    setStatus('Listening...');
                    mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
                    const source = inputAudioContextRef.current!.createMediaStreamSource(mediaStreamRef.current);
                    scriptProcessorRef.current = inputAudioContextRef.current!.createScriptProcessor(4096, 1, 1);
                    scriptProcessorRef.current.onaudioprocess = (audioProcessingEvent) => {
                        const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                        const pcmBlob = createBlob(inputData);
                        sessionPromiseRef.current?.then((session) => {
                            session.sendRealtimeInput({ media: pcmBlob });
                        });
                    };
                    source.connect(scriptProcessorRef.current);
                    scriptProcessorRef.current.connect(inputAudioContextRef.current!.destination);
                },
                onmessage: async (message: LiveServerMessage) => {
                    if (message.serverContent?.inputTranscription) {
                        setIsTurnComplete(false);
                        transcriptionRefs.current.user += message.serverContent.inputTranscription.text;
                        setUserTranscription(transcriptionRefs.current.user);
                    }
                    if (message.serverContent?.outputTranscription) {
                        setStatus('Speaking...');
                        transcriptionRefs.current.model += message.serverContent.outputTranscription.text;
                        setModelTranscription(transcriptionRefs.current.model);
                    }
                    if (message.serverContent?.turnComplete) {
                        setStatus('Listening...');
                        setIsTurnComplete(true);
                        transcriptionRefs.current = { user: '', model: '' };
                    }
                    const audioData = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
                    if (audioData && outputAudioContextRef.current) {
                        const outputAudioContext = outputAudioContextRef.current;
                        nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputAudioContext.currentTime);
                        const audioBuffer = await decodeAudioData(decode(audioData), outputAudioContext, 24000, 1);
                        const source = outputAudioContext.createBufferSource();
                        source.buffer = audioBuffer;
                        source.connect(outputAudioContext.destination);
                        source.addEventListener('ended', () => playingSourcesRef.current.delete(source));
                        source.start(nextStartTimeRef.current);
                        nextStartTimeRef.current += audioBuffer.duration;
                        playingSourcesRef.current.add(source);
                    }
                },
                onerror: (e: ErrorEvent) => {
                    setStatus(`Error: ${e.message}`);
                    console.error('Session error:', e);
                    stopConversation();
                },
                onclose: () => {
                    setStatus('Connection closed.');
                    cleanup();
                },
            },
        });

        sessionPromiseRef.current.catch(err => {
            setStatus(`Connection failed: ${err.message}`);
            setIsConversing(false);
            console.error('Failed to connect:', err);
            cleanup();
        });
    }, [cleanup, stopConversation]);

    // Ensure cleanup is called when the component unmounts
    useEffect(() => {
        return () => {
            if (isConversing) {
                stopConversation();
            }
        };
    }, [isConversing, stopConversation]);

    return {
        status,
        userTranscription,
        modelTranscription,
        isTurnComplete,
        isConversing,
        startConversation,
        stopConversation,
    };
};
