import React, { useState } from 'react';
import { LANGUAGES, Language, UserLocation } from '../types';
import { fileToBase64, getExifLocation } from '../utils/imageHelpers';

interface WelcomeScreenProps {
  onStartCamera: () => void;
  onUploadImage: (imageData: string, imageLocation?: UserLocation, filename?: string) => void;
  selectedLanguage: Language;
  onLanguageChange: (lang: Language) => void;
}

const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ 
  onStartCamera, 
  onUploadImage, 
  selectedLanguage, 
  onLanguageChange 
}) => {
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const filename = file.name;
        const imageLocation = await getExifLocation(file);
        const imageData = await fileToBase64(file);
        
        onUploadImage(imageData, imageLocation, filename);
      } catch (e) {
        console.error("Failed to read file", e);
      }
    }
  };

  return (
    <div className="relative h-full w-full bg-black overflow-hidden flex flex-col items-center justify-end">
      {/* Background Image with Overlay */}
      <div 
        className="absolute inset-0 bg-cover bg-center z-0" 
        style={{ backgroundImage: 'url(https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?q=80&w=2070&auto=format&fit=crop)' }} 
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black/30 z-0" />

      {/* Content Container */}
      <div className="relative z-10 w-full max-w-md px-6 pb-12 flex flex-col gap-8 animate-in slide-in-from-bottom-10 duration-700 fade-in">
        
        {/* Header / Logo Area */}
        <div className="text-center space-y-2 mb-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 mb-4">
                 <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
                 <span className="text-[10px] uppercase tracking-widest font-bold text-blue-200">AI Powered Guide</span>
            </div>
            <h1 className="text-5xl font-bold text-white tracking-tighter drop-shadow-2xl">
              LensLore
            </h1>
            <p className="text-gray-300 text-lg font-light leading-relaxed max-w-xs mx-auto">
              Discover the stories hidden in the world's landmarks. Snap a photo, hear the history.
            </p>
        </div>

        {/* Language Selector */}
        <div className="flex justify-center">
            <button 
                onClick={() => setIsLangMenuOpen(true)}
                className="flex items-center gap-3 px-5 py-3 rounded-2xl bg-white/5 backdrop-blur-lg border border-white/10 hover:bg-white/10 transition-all active:scale-95 group w-full justify-between"
            >
                <div className="flex items-center gap-3">
                    <span className="text-sm text-gray-400 font-medium uppercase tracking-wider">Language</span>
                </div>
                <div className="flex items-center gap-2">
                    <span className="text-2xl">{selectedLanguage.flag}</span>
                    <span className="text-white font-semibold">{selectedLanguage.label}</span>
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-400 group-hover:translate-x-1 transition-transform"><path d="m9 18 6-6-6-6"/></svg>
                </div>
            </button>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-4">
             {/* Camera Option */}
             <button 
                onClick={onStartCamera}
                className="flex flex-col items-center gap-3 p-5 rounded-3xl bg-blue-600 hover:bg-blue-500 transition-colors active:scale-95 shadow-lg shadow-blue-900/50 group"
             >
                <div className="p-3 bg-white/20 rounded-full group-hover:scale-110 transition-transform">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
                </div>
                <span className="text-sm font-bold text-white tracking-wide">Take Photo</span>
             </button>

             {/* Gallery Option */}
             <label className="flex flex-col items-center gap-3 p-5 rounded-3xl bg-white/10 backdrop-blur-md border border-white/10 hover:bg-white/20 transition-colors active:scale-95 shadow-lg cursor-pointer group">
                <div className="p-3 bg-white/10 rounded-full group-hover:scale-110 transition-transform">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
                </div>
                <span className="text-sm font-bold text-white tracking-wide">Open Gallery</span>
                <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
             </label>
        </div>
      </div>

      {/* Language Selector Overlay (Copied/Shared Logic) */}
      {isLangMenuOpen && (
            <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 flex flex-col">
                <div className="flex-1 flex flex-col p-6 max-h-screen">
                    <div className="flex justify-between items-center mb-6 shrink-0">
                        <h2 className="text-xl font-bold text-white">Select Language</h2>
                        <button 
                            onClick={() => setIsLangMenuOpen(false)}
                            className="p-2 bg-white/10 rounded-full text-white hover:bg-white/20"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                        </button>
                    </div>
                    
                    <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 pb-10">
                        {LANGUAGES.map((lang) => (
                            <button
                                key={lang.code}
                                onClick={() => {
                                    onLanguageChange(lang);
                                    setIsLangMenuOpen(false);
                                }}
                                className={`w-full flex items-center justify-between p-4 rounded-xl border transition-all active:scale-[0.98] ${
                                    selectedLanguage.code === lang.code 
                                    ? 'bg-blue-600/20 border-blue-500 shadow-[0_0_15px_rgba(37,99,235,0.2)]' 
                                    : 'bg-white/5 border-white/5 hover:bg-white/10'
                                }`}
                            >
                                <div className="flex items-center gap-4">
                                    <span className="text-3xl">{lang.flag}</span>
                                    <span className="text-lg font-medium text-white">{lang.label}</span>
                                </div>
                                {selectedLanguage.code === lang.code && (
                                    <div className="w-6 h-6 rounded-full bg-blue-500 flex items-center justify-center">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                                    </div>
                                )}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
      )}
    </div>
  );
};

export default WelcomeScreen;