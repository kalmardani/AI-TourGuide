import React, { useRef, useEffect, useState } from 'react';
import { LANGUAGES, Language, UserLocation } from '../types';
import { fileToBase64, getExifLocation } from '../utils/imageHelpers';

interface CameraCaptureProps {
  onCapture: (imageData: string, userLocation?: UserLocation, imageLocation?: UserLocation, filename?: string) => void;
  selectedLanguage: Language;
  onLanguageChange: (lang: Language) => void;
  onBack: () => void;
}

const CameraCapture: React.FC<CameraCaptureProps> = ({ onCapture, selectedLanguage, onLanguageChange, onBack }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // We keep track of the stream in a ref for cleanup, and state for UI if needed
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);
  
  // Location state
  const [location, setLocation] = useState<UserLocation | undefined>(undefined);
  const [locationStatus, setLocationStatus] = useState<'searching' | 'found' | 'denied'>('searching');

  useEffect(() => {
    let isMounted = true;

    const startCamera = async () => {
      // Check if browser supports mediaDevices
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (isMounted) setError("Camera not supported on this device/browser.");
        return;
      }

      try {
        let stream: MediaStream;
        
        try {
          // Attempt to get back camera
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment' },
            audio: false
          });
        } catch (err) {
           console.warn("Back camera failed, trying any camera", err);
           // Fallback to default camera (e.g. desktop webcam)
           stream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false
           });
        }

        if (!isMounted) {
          // Component unmounted during the await, stop stream immediately
          stream.getTracks().forEach(track => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setError(null);

      } catch (err: any) {
        console.error("Error accessing camera:", err);
        if (isMounted) {
            if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
                setError("Camera permission denied. Please verify your browser settings.");
            } else if (err.name === 'NotFoundError') {
                setError("No camera found on this device.");
            } else {
                setError("Unable to access camera. Please try uploading a photo.");
            }
        }
      }
    };

    // Initialize Camera
    startCamera();
    
    // Initialize Location
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (isMounted) {
            setLocation({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude
            });
            setLocationStatus('found');
          }
        },
        (err) => {
          console.warn("Location access denied or failed", err);
          if (isMounted) setLocationStatus('denied');
        },
        { enableHighAccuracy: true, timeout: 5000 }
      );
    } else {
      setLocationStatus('denied');
    }

    return () => {
      isMounted = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const handleCapture = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = canvas.toDataURL('image/jpeg', 0.85);
        
        // Stop camera before passing data up
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
        
        // Pass imageData AND location
        onCapture(imageData, location);
      }
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        // Stop camera if running
        if (streamRef.current) {
          streamRef.current.getTracks().forEach(track => track.stop());
          streamRef.current = null;
        }

        // Get File metadata
        const filename = file.name;
        const imageLocation = await getExifLocation(file);
        const imageData = await fileToBase64(file);

        // Pass user's device location as fallback for context, but also specific image data
        onCapture(imageData, location, imageLocation, filename);

      } catch (err) {
        console.error("Error processing file", err);
        // Fallback to simple logic if complex processing fails
      }
    }
  };

  return (
    <div className="relative h-full w-full flex flex-col items-center bg-black overflow-hidden">
      {error ? (
        <div className="flex flex-col items-center justify-center h-full px-6 text-center space-y-6 animate-in fade-in duration-300">
          <div className="w-20 h-20 bg-gray-800 rounded-full flex items-center justify-center text-red-400 mb-2 border border-white/10">
             <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m21 21-4.3-4.3"/><path d="M1 1l4.3 4.3"/><path d="M16 16a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z"/></svg>
          </div>
          <div className="space-y-2">
            <p className="text-white font-semibold text-lg">Camera Unavailable</p>
            <p className="text-gray-400 max-w-xs text-sm">{error}</p>
          </div>
          
          <div className="flex flex-col gap-4">
            <label className="flex items-center gap-3 px-8 py-4 bg-white text-black rounded-full font-bold shadow-xl active:scale-95 transition-transform cursor-pointer hover:bg-gray-100">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
                Select Photo from Gallery
                <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
            </label>
            <button onClick={onBack} className="text-gray-400 hover:text-white underline text-sm">Return Home</button>
          </div>
        </div>
      ) : (
        <>
          {/* Video Feed */}
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="absolute inset-0 w-full h-full object-cover"
          />
          
          {/* Top Gradient Overlay */}
          <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-black/60 to-transparent pointer-events-none z-10" />
          
          {/* Header */}
          <div className="absolute top-0 left-0 right-0 p-6 z-20 flex justify-between items-center pointer-events-none">
             <div className="flex items-center gap-2 pointer-events-auto">
                <button 
                  onClick={onBack}
                  className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-white/20 active:scale-95 transition-all mr-2"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
                </button>

                {/* GPS Status Indicator */}
                <div className={`flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold tracking-wider uppercase transition-colors duration-500
                    ${locationStatus === 'found' ? 'bg-green-500/20 text-green-300 border-green-500/30' : 
                      locationStatus === 'searching' ? 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30' : 'bg-red-500/20 text-red-300 border-red-500/30'}
                `}>
                    {locationStatus === 'searching' && <svg className="animate-spin w-2.5 h-2.5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>}
                    {locationStatus === 'found' && <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>}
                    {locationStatus === 'denied' && <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="1" y1="1" x2="23" y2="23"></line><path d="M21 21l-4.35-4.35"></path><path d="M9 4.13a8 8 0 0 1 12 7.87"></path><path d="M13.5 13.5L16 16"></path><path d="M4.5 9a8 8 0 0 0 13.5 13.5"></path></svg>}
                    <span>{locationStatus === 'found' ? 'GPS ON' : locationStatus === 'searching' ? 'GPS...' : 'NO GPS'}</span>
                </div>
             </div>

             {/* Language Button */}
             <button 
                onClick={() => setIsLangMenuOpen(true)}
                className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 bg-white/10 backdrop-blur-md rounded-full border border-white/20 active:bg-white/20 transition-colors"
             >
                <span className="text-lg">{selectedLanguage.flag}</span>
                <span className="text-xs font-bold uppercase tracking-wider">{selectedLanguage.code}</span>
             </button>
          </div>

          {/* Center Viewfinder */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
            <div className="relative w-64 h-64 md:w-80 md:h-80 border border-white/30 rounded-[32px] overflow-hidden shadow-[0_0_0_9999px_rgba(0,0,0,0.4)]">
               <div className="absolute top-0 left-0 w-12 h-12 border-t-4 border-l-4 border-white rounded-tl-[28px] drop-shadow-md"></div>
               <div className="absolute top-0 right-0 w-12 h-12 border-t-4 border-r-4 border-white rounded-tr-[28px] drop-shadow-md"></div>
               <div className="absolute bottom-0 left-0 w-12 h-12 border-b-4 border-l-4 border-white rounded-bl-[28px] drop-shadow-md"></div>
               <div className="absolute bottom-0 right-0 w-12 h-12 border-b-4 border-r-4 border-white rounded-br-[28px] drop-shadow-md"></div>
               
               {/* Center Point */}
               <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-white/80 rounded-full"></div>
            </div>
            <p className="absolute mt-80 pt-6 text-white/90 text-sm font-medium drop-shadow-lg tracking-wide bg-black/20 backdrop-blur-sm px-4 py-1.5 rounded-full border border-white/10">
              Align landmark & tap shutter
            </p>
          </div>

          {/* Bottom Controls */}
          <div className="absolute bottom-0 left-0 right-0 h-48 bg-gradient-to-t from-black via-black/80 to-transparent flex flex-col justify-end pb-12 z-20">
            <div className="flex items-center justify-around px-10 max-w-md mx-auto w-full">
               
               {/* Gallery Button */}
               <label className="group flex flex-col items-center gap-1 cursor-pointer active:scale-95 transition-transform">
                 <div className="w-12 h-12 rounded-full bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center group-hover:bg-white/20 transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
                 </div>
                 <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
               </label>
               
               {/* Shutter Button */}
               <button 
                onClick={handleCapture}
                className="relative w-20 h-20 rounded-full border-4 border-white flex items-center justify-center active:scale-90 transition-transform duration-150 shadow-lg shadow-black/30"
                aria-label="Capture Photo"
              >
                <div className="w-[68px] h-[68px] rounded-full bg-white transition-all duration-300"></div>
              </button>
              
              {/* Placeholder */}
              <div className="w-12 flex flex-col items-center gap-1 opacity-50 cursor-not-allowed">
                 <div className="w-12 h-12 rounded-full bg-transparent flex items-center justify-center">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
                 </div>
              </div>
            </div>
          </div>
          
          <canvas ref={canvasRef} className="hidden" />

          {/* Language Selector Overlay */}
          {isLangMenuOpen && (
            <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
                <div className="h-full flex flex-col p-6">
                    <div className="flex justify-between items-center mb-6">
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
        </>
      )}
    </div>
  );
};

export default CameraCapture;