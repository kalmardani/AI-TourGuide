import React, { useState } from 'react';
import { AppState, AnalysisResult, ProcessingStep, LANGUAGES, Language, UserLocation } from './types';
import CameraCapture from './components/CameraCapture';
import ProcessingView from './components/ProcessingView';
import ARResultView from './components/ARResultView';
import WelcomeScreen from './components/WelcomeScreen';
import { identifyLandmark, getLandmarkDetails, generateNarratedAudio } from './services/geminiService';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.WELCOME);
  const [capturedImage, setCapturedImage] = useState<string>('');
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState<Language>(LANGUAGES[0]); // Default to English
  
  const [processingSteps, setProcessingSteps] = useState<ProcessingStep[]>([
    { id: 'vision', label: 'Analyzing image features...', status: 'pending' },
    { id: 'search', label: 'Fetching history & facts...', status: 'pending' },
    { id: 'tts', label: 'Generating audio narration...', status: 'pending' }
  ]);

  const updateStepStatus = (id: string, status: 'pending' | 'active' | 'completed') => {
    setProcessingSteps(prev => prev.map(step => 
      step.id === id ? { ...step, status } : step
    ));
  };

  const startAnalysisChain = async (
      imageData: string, 
      userLocation?: UserLocation, 
      imageLocation?: UserLocation,
      filename?: string
    ) => {
      setCapturedImage(imageData);
      setAppState(AppState.PROCESSING);

      // Reset steps
      setProcessingSteps([
        { id: 'vision', label: 'Analyzing image features...', status: 'active' },
        { id: 'search', label: `Fetching facts in ${selectedLanguage.label}...`, status: 'pending' },
        { id: 'tts', label: 'Generating audio narration...', status: 'pending' }
      ]);

      try {
        // Step 1: Vision (Gemini Flash) - Now passing metadata
        const detectedName = await identifyLandmark(imageData, userLocation, imageLocation, filename);
        updateStepStatus('vision', 'completed');
        
        // Step 2: Search (Gemini Flash + Google Search + Translation)
        updateStepStatus('search', 'active');
        const details = await getLandmarkDetails(detectedName, selectedLanguage.label);
        updateStepStatus('search', 'completed');

        // Step 3: TTS (Gemini Flash TTS)
        updateStepStatus('tts', 'active');
        const audioBuffer = await generateNarratedAudio(details.text);
        updateStepStatus('tts', 'completed');

        setAnalysisResult({
          landmarkName: details.title, // Use the localized title
          description: details.text,
          sources: details.sources,
          audioBuffer,
          nearbyPlaces: details.nearbyPlaces,
          coordinates: details.coordinates
        });

        // Brief delay to show completion before switching view
        setTimeout(() => {
          setAppState(AppState.RESULT);
        }, 800);

      } catch (error: any) {
        console.error("Workflow failed:", error);
        alert(error.message || "Something went wrong analyzing the scene. Please try again.");
        setAppState(AppState.IDLE); // Fallback to camera if error
      }
  };

  // Called when the user corrects the landmark name manually
  const handleCorrection = async (correctName: string) => {
    setAppState(AppState.PROCESSING);

    // Skip vision step, start directly with search
    setProcessingSteps([
      { id: 'vision', label: 'Applying correction...', status: 'completed' },
      { id: 'search', label: `Fetching facts for "${correctName}"...`, status: 'active' },
      { id: 'tts', label: 'Generating audio narration...', status: 'pending' }
    ]);

    try {
      const details = await getLandmarkDetails(correctName, selectedLanguage.label);
      updateStepStatus('search', 'completed');

      updateStepStatus('tts', 'active');
      const audioBuffer = await generateNarratedAudio(details.text);
      updateStepStatus('tts', 'completed');

      setAnalysisResult({
        landmarkName: details.title,
        description: details.text,
        sources: details.sources,
        audioBuffer,
        nearbyPlaces: details.nearbyPlaces,
        coordinates: details.coordinates
      });

      setTimeout(() => {
        setAppState(AppState.RESULT);
      }, 800);

    } catch (error: any) {
      console.error("Correction workflow failed:", error);
      alert(error.message || "Could not update details. Please try again.");
      // If failed, return to the previous result view if possible, or idle
      if (analysisResult) {
        setAppState(AppState.RESULT);
      } else {
        setAppState(AppState.IDLE);
      }
    }
  };

  // Called when taking a photo from the Camera view
  const handleCameraCapture = (imageData: string, userLocation?: UserLocation, imageLocation?: UserLocation, filename?: string) => {
    startAnalysisChain(imageData, userLocation, imageLocation, filename);
  };

  // Called when uploading a photo directly from Welcome Screen
  const handleWelcomeUpload = (imageData: string, imageLocation?: UserLocation, filename?: string) => {
      // Uploads from welcome screen don't have user device location context yet
      startAnalysisChain(imageData, undefined, imageLocation, filename);
  };

  const handleReset = () => {
    setAppState(AppState.WELCOME); // Return to Welcome screen on reset
    setCapturedImage('');
    setAnalysisResult(null);
  };

  return (
    <div className="h-full w-full bg-black text-white">
      {appState === AppState.WELCOME && (
        <WelcomeScreen 
            onStartCamera={() => setAppState(AppState.IDLE)} 
            onUploadImage={handleWelcomeUpload}
            selectedLanguage={selectedLanguage}
            onLanguageChange={setSelectedLanguage}
        />
      )}

      {appState === AppState.IDLE && (
        <CameraCapture 
            onCapture={handleCameraCapture} 
            selectedLanguage={selectedLanguage}
            onLanguageChange={setSelectedLanguage}
            onBack={handleReset}
        />
      )}

      {appState === AppState.PROCESSING && (
        <ProcessingView 
            image={capturedImage} 
            steps={processingSteps} 
            onCancel={handleReset}
        />
      )}

      {appState === AppState.RESULT && analysisResult && (
        <ARResultView 
          image={capturedImage} 
          result={analysisResult} 
          onReset={handleReset}
          onCorrect={handleCorrection}
        />
      )}
    </div>
  );
};

export default App;