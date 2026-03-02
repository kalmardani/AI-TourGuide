import React, { useEffect, useRef, useState } from 'react';
import { AnalysisResult, ChatMessage } from '../types';
import { getChatResponse } from '../services/geminiService';

interface ARResultViewProps {
  image: string;
  result: AnalysisResult;
  onReset: () => void;
  onCorrect: (name: string) => void;
}

const ARResultView: React.FC<ARResultViewProps> = ({ image, result, onReset, onCorrect }) => {
  // Audio Playback State
  const [isPlaying, setIsPlaying] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  
  // Name Editing State (Local cosmetic edit)
  const [currentLandmarkName, setCurrentLandmarkName] = useState(result.landmarkName);
  const [isEditingName, setIsEditingName] = useState(false);

  // Correction Modal State (Triggers re-fetch)
  const [isCorrectionOpen, setIsCorrectionOpen] = useState(false);
  const [correctionInput, setCorrectionInput] = useState('');
  
  // Chat State
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (result.audioBuffer) {
      playAudio();
    }
    return () => stopAudio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result.audioBuffer]);

  useEffect(() => {
    if (messages.length > 0) {
      scrollToBottom();
    }
  }, [messages]);

  const scrollToBottom = () => {
    // Small delay to allow DOM update
    setTimeout(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const playAudio = () => {
    if (!result.audioBuffer) return;

    if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({sampleRate: 24000});
    }

    if (sourceRef.current) {
        try { sourceRef.current.stop(); } catch (e) { /* ignore */ }
    }

    const ctx = audioContextRef.current;
    if (ctx) {
        if (ctx.state === 'suspended') ctx.resume();
        
        const source = ctx.createBufferSource();
        source.buffer = result.audioBuffer;
        source.connect(ctx.destination);
        source.onended = () => setIsPlaying(false);
        source.start();
        sourceRef.current = source;
        setIsPlaying(true);
    }
  };

  const stopAudio = () => {
    if (sourceRef.current) {
      try { sourceRef.current.stop(); } catch (e) { /* ignore */ }
      sourceRef.current = null;
    }
    setIsPlaying(false);
  };

  const toggleAudio = () => {
    if (isPlaying) stopAudio();
    else playAudio();
  };

  const handleCorrectionSubmit = () => {
      if (correctionInput.trim()) {
          stopAudio();
          onCorrect(correctionInput.trim());
          setIsCorrectionOpen(false);
      }
  };

  const handleSendMessage = async () => {
    if (!inputMessage.trim()) return;

    const newUserMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: inputMessage
    };

    setMessages(prev => [...prev, newUserMsg]);
    setInputMessage('');
    setIsChatLoading(true);

    try {
      // Use currentLandmarkName (which might have been edited by user)
      const responseText = await getChatResponse(
        currentLandmarkName,
        result.description,
        newUserMsg.text,
        messages
      );

      const newAiMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: responseText
      };
      setMessages(prev => [...prev, newAiMsg]);
    } catch (e) {
      console.error(e);
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleVoiceInput = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      alert("Voice input is not supported in this browser.");
      return;
    }

    if (isListening) return;

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US'; // Ideally match app language
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setIsListening(true);
    // Automatically stop main audio if user wants to speak
    if (isPlaying) stopAudio();

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInputMessage(transcript);
      // Optional: Auto-send if desired, but user might want to edit
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error", event.error);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
  };

  return (
    <div className="relative h-full w-full bg-gray-900 overflow-hidden flex flex-col">
      {/* Background Content (Photo) */}
      <div className="absolute inset-0 bg-black">
         <div 
            className="absolute inset-0 bg-cover bg-center transition-transform duration-[30s] ease-linear scale-110" 
            style={{ backgroundImage: `url(${image})` }} 
         />
      </div>
      
      {/* Overlay Gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/90 pointer-events-none" />

      {/* Top Bar Area */}
      <div className="absolute top-0 left-0 right-0 p-safe-offset-4 pt-6 px-6 z-10 flex justify-between items-start pointer-events-none">
        {/* Left: Home Button */}
        <button 
          onClick={onReset}
          className="pointer-events-auto w-10 h-10 rounded-full bg-black/40 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-black/60 transition active:scale-95 shadow-lg"
          title="Home"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
        </button>
        
        {/* Right: Controls Stack */}
        <div className="flex flex-col gap-3 pointer-events-auto items-end">
            {/* Street View Toggle */}
            {result.coordinates && (
                <a
                  href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${result.coordinates.lat},${result.coordinates.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group relative flex items-center justify-center w-12 h-12 bg-black/40 backdrop-blur-md border border-white/20 rounded-full hover:bg-white hover:border-yellow-400 hover:scale-105 transition-all shadow-lg active:scale-95 overflow-hidden"
                  title="Open Street View"
                >
                    <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-gray-100">
                        <div className="absolute top-1/2 left-0 right-0 h-1 bg-gray-300 -translate-y-1/2"></div>
                        <div className="absolute left-1/2 top-0 bottom-0 w-1 bg-gray-300 -translate-x-1/2"></div>
                    </div>
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-7 h-7 text-white/90 group-hover:text-yellow-500 z-10 transition-colors drop-shadow-md">
                        <path d="M12 2C9.5 2 7.5 4 7.5 6.5C7.5 8.7 9.1 10.5 11.2 10.9V13H9V21H11V15H13V21H15V13H12.8V10.9C14.9 10.5 16.5 8.7 16.5 6.5C16.5 4 14.5 2 12 2ZM12 3.5C13.66 3.5 15 4.84 15 6.5C15 8.16 13.66 9.5 12 9.5C10.34 9.5 9 8.16 9 6.5C9 4.84 10.34 3.5 12 3.5Z"/>
                    </svg>
                </a>
            )}

            {/* Incorrect Button */}
            <button
                onClick={() => setIsCorrectionOpen(true)}
                className="group relative flex items-center justify-center w-12 h-12 bg-black/40 backdrop-blur-md border border-white/20 rounded-full hover:bg-red-900/80 hover:border-red-500 hover:scale-105 transition-all shadow-lg active:scale-95 overflow-hidden"
                title="Incorrect result? Teach the AI."
            >
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white/90 group-hover:text-red-200 transition-colors"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            </button>
        </div>
      </div>

      {/* Main Bottom Sheet Card */}
      <div className="absolute bottom-0 left-0 right-0 z-20 pointer-events-none animate-in slide-in-from-bottom-5 fade-in duration-300">
        <div className="pointer-events-auto glass-panel rounded-t-[32px] p-6 pb-safe-bottom shadow-[0_-10px_40px_rgba(0,0,0,0.6)] border-t border-white/20 bg-gradient-to-b from-gray-900/90 to-black/95 backdrop-blur-xl">
            
            {/* Drag Handle */}
            <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto mb-6" />

            <div className="flex gap-4 items-start mb-6">
                 {/* Play Button */}
                 {result.audioBuffer && (
                    <div className="relative shrink-0">
                        {isPlaying && (
                            <>
                                <div className="absolute inset-0 rounded-full bg-white/20 animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite]"></div>
                                <div className="absolute inset-0 rounded-full bg-white/10 animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite_1s]"></div>
                            </>
                        )}
                        <button 
                            onClick={toggleAudio}
                            className={`
                                relative z-10 w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300 shadow-xl border border-white/10
                                ${isPlaying ? 'bg-white text-black scale-105 shadow-[0_0_30px_rgba(255,255,255,0.3)]' : 'bg-blue-600 text-white hover:scale-105 hover:bg-blue-500'}
                            `}
                        >
                            {isPlaying ? (
                                <div className="flex gap-1 items-end h-6">
                                    <span className="w-1 bg-black h-3 animate-[bounce_1s_infinite]"></span>
                                    <span className="w-1 bg-black h-6 animate-[bounce_1.2s_infinite]"></span>
                                    <span className="w-1 bg-black h-4 animate-[bounce_0.8s_infinite]"></span>
                                </div>
                            ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="currentColor" stroke="none" className="ml-1"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                            )}
                        </button>
                    </div>
                )}

                <div className="flex-1 pt-1 min-w-0">
                    {/* Editable Title (Local) */}
                    <div className="flex items-center gap-2 mb-1 group">
                        {isEditingName ? (
                            <input
                                autoFocus
                                type="text"
                                value={currentLandmarkName}
                                onChange={(e) => setCurrentLandmarkName(e.target.value)}
                                onBlur={() => setIsEditingName(false)}
                                onKeyDown={(e) => {
                                    if(e.key === 'Enter') setIsEditingName(false);
                                }}
                                className="w-full bg-white/10 border border-blue-500 rounded px-2 py-0.5 text-2xl font-bold text-white focus:outline-none"
                            />
                        ) : (
                            <h1 
                                onClick={() => setIsEditingName(true)}
                                className="text-2xl font-bold text-white leading-tight truncate cursor-pointer hover:underline decoration-dashed decoration-white/30"
                            >
                                {currentLandmarkName}
                            </h1>
                        )}
                        {!isEditingName && (
                            <button 
                                onClick={() => setIsEditingName(true)}
                                className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-white/10 rounded-full"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-400"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>
                            </button>
                        )}
                    </div>

                    <div className="flex items-center gap-1.5 text-blue-300">
                         <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
                         <span className="text-xs font-semibold tracking-wide uppercase">Recognized Landmark</span>
                    </div>
                </div>
            </div>

            {/* Scrollable Content */}
            <div className="max-h-[60vh] overflow-y-auto no-scrollbar pr-1 pb-8">
                <p className="text-base text-gray-300 leading-relaxed font-light border-l-2 border-white/10 pl-4 mb-8">
                    {result.description}
                </p>

                {/* Embedded Chat Section */}
                <div className="mb-8 p-4 bg-white/5 rounded-2xl border border-white/10">
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-2">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-blue-400"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                        Ask the Guide
                    </h3>
                    
                    {/* Message History */}
                    {messages.length > 0 && (
                        <div className="space-y-3 mb-4 max-h-40 overflow-y-auto no-scrollbar bg-black/20 p-2 rounded-lg">
                            {messages.map((msg) => (
                                <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                    <div className={`
                                        max-w-[90%] px-3 py-2 rounded-xl text-sm leading-relaxed
                                        ${msg.role === 'user' 
                                            ? 'bg-blue-600 text-white rounded-br-none' 
                                            : 'bg-gray-700 text-gray-200 border border-white/5 rounded-bl-none'}
                                    `}>
                                        {msg.text}
                                    </div>
                                </div>
                            ))}
                            {isChatLoading && (
                                <div className="flex justify-start">
                                    <div className="bg-gray-700 px-3 py-2 rounded-xl rounded-bl-none border border-white/5 flex gap-1 items-center h-8">
                                        <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></span>
                                        <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-100"></span>
                                        <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-200"></span>
                                    </div>
                                </div>
                            )}
                            <div ref={chatEndRef} />
                        </div>
                    )}

                    {/* Chat Input */}
                    <div className="space-y-2">
                        <label className="text-xs text-gray-400 font-medium ml-1">Have you any questions about this place?</label>
                        <div className="flex items-center gap-2">
                             <button 
                                onClick={handleVoiceInput}
                                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all shrink-0 ${isListening ? 'bg-red-500 animate-pulse text-white' : 'bg-white/10 text-white hover:bg-white/20'}`}
                            >
                                {isListening ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="2" x2="12" y2="6"></line><line x1="12" y1="18" x2="12" y2="22"></line><line x1="4.93" y1="4.93" x2="7.76" y2="7.76"></line><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"></line><line x1="2" y1="12" x2="6" y2="12"></line><line x1="18" y1="12" x2="22" y2="12"></line><line x1="4.93" y1="19.07" x2="7.76" y2="16.24"></line><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"></line></svg>
                                ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
                                )}
                            </button>
                            <input 
                                type="text" 
                                value={inputMessage}
                                onChange={(e) => setInputMessage(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                                placeholder="Type your question..."
                                className="flex-1 bg-white/10 border border-white/10 rounded-full px-4 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 focus:bg-white/20 transition-all"
                            />
                            <button 
                                onClick={handleSendMessage}
                                disabled={!inputMessage.trim() || isChatLoading}
                                className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Nearby Recommendations */}
                {result.nearbyPlaces && result.nearbyPlaces.length > 0 && (
                    <div className="mb-8">
                         <div className="flex items-center justify-between mb-4">
                            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Nearby Attractions</h3>
                         </div>
                         
                         <div className="flex overflow-x-auto gap-4 pb-4 -mx-6 px-6 no-scrollbar snap-x">
                            {result.nearbyPlaces.map((place, idx) => (
                                <a
                                    key={idx}
                                    href={place.mapsUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="snap-center shrink-0 w-48 bg-white/5 border border-white/10 rounded-2xl overflow-hidden hover:bg-white/10 transition-colors group active:scale-95"
                                >
                                    {/* Generated Placeholder Image based on Name */}
                                    <div className="h-28 w-full bg-gray-800 overflow-hidden relative">
                                        <img 
                                            src={`https://image.pollinations.ai/prompt/${encodeURIComponent(place.name + " landmark photorealistic")}`}
                                            alt={place.name}
                                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                                            loading="lazy"
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                                        
                                        {/* Distance Badge (Updated Icon) */}
                                        <div className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-black/60 backdrop-blur-md rounded-md text-[10px] font-bold text-white border border-white/10 flex items-center gap-1">
                                            {/* Walking Person Icon */}
                                            <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M14.12 10h-2.25V7.87l2.25-2.25c.37-.37.96-.37 1.33 0l1.37 1.38c.68.68 1.8.68 2.48 0 .68-.68.68-1.79 0-2.48l-1.37-1.37c-.75-.76-1.99-.76-2.74 0L12.55 5.8 9.92 8.44C9.55 8.81 9.55 9.4 9.92 9.77l2.6 2.6V17h3v-4.5h-1.5l.1.1zM9 13H7v5h2v-5zM15 13h-1.5l-1.5-1.5v-3H9v5h1.5l1.5 1.5v5h3v-7z"/><circle cx="13.5" cy="2.5" r="1.5"/></svg>
                                            {place.distance}
                                        </div>
                                    </div>

                                    <div className="p-3">
                                        <div className="flex items-start justify-between gap-2 mb-1">
                                            <h4 className="text-sm font-semibold text-white leading-tight line-clamp-2">{place.name}</h4>
                                        </div>
                                        <div className="flex items-center gap-1 text-yellow-400">
                                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                                            <span className="text-xs font-bold text-white/90">{place.rating}</span>
                                            <span className="text-[10px] text-gray-500 font-medium ml-1">Google</span>
                                        </div>
                                    </div>
                                </a>
                            ))}
                         </div>
                    </div>
                )}
            </div>
        </div>
      </div>
      
      {/* Correction Modal */}
      {isCorrectionOpen && (
          <div className="absolute inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-md animate-in fade-in">
              <div className="w-full max-w-sm bg-gray-900 border border-white/20 rounded-3xl p-6 shadow-2xl relative">
                  <button 
                      onClick={() => setIsCorrectionOpen(false)}
                      className="absolute top-4 right-4 p-2 text-gray-400 hover:text-white"
                  >
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                  </button>
                  
                  <div className="text-center mb-6">
                      <div className="w-14 h-14 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-500/20">
                           <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-red-400"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                      </div>
                      <h3 className="text-xl font-bold text-white mb-2">Help us improve</h3>
                      <p className="text-gray-400 text-sm">Wrong landmark? Tell us the correct name and we will update the guide.</p>
                  </div>

                  <div className="space-y-4">
                      <input 
                          type="text"
                          value={correctionInput}
                          onChange={(e) => setCorrectionInput(e.target.value)}
                          placeholder="E.g., Eiffel Tower"
                          className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500 focus:bg-white/10 transition-colors"
                          autoFocus
                      />
                      <button 
                          onClick={handleCorrectionSubmit}
                          disabled={!correctionInput.trim()}
                          className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition-all active:scale-[0.98] shadow-lg shadow-blue-900/20"
                      >
                          Teach & Update
                      </button>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};

export default ARResultView;