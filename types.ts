
export interface GroundingSource {
  title: string;
  url: string;
}

export interface NearbyPlace {
  name: string;
  distance: string;
  rating: string;
  mapsUrl: string;
}

export interface UserLocation {
  latitude: number;
  longitude: number;
}

export interface AnalysisResult {
  landmarkName: string;
  description: string;
  sources: GroundingSource[];
  audioBuffer: AudioBuffer | null;
  nearbyPlaces: NearbyPlace[];
  coordinates?: {
    lat: number;
    lng: number;
  };
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  isAudioPlaying?: boolean;
}

export enum AppState {
  WELCOME = 'WELCOME',
  IDLE = 'IDLE', // Used for Camera View
  CAPTURING = 'CAPTURING',
  PROCESSING = 'PROCESSING',
  RESULT = 'RESULT',
  ERROR = 'ERROR'
}

export interface ProcessingStep {
  id: string;
  label: string;
  status: 'pending' | 'active' | 'completed';
}

export interface Language {
  code: string;
  label: string;
  flag: string;
}

export const LANGUAGES: Language[] = [
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'fr', label: 'Français', flag: '🇫🇷' },
  { code: 'de', label: 'Deutsch', flag: '🇩🇪' },
  { code: 'es', label: 'Español', flag: '🇪🇸' },
  { code: 'pt', label: 'Português', flag: '🇵🇹' },
  { code: 'zh', label: '中文 (Mandarin)', flag: '🇨🇳' },
  { code: 'ja', label: '日本語', flag: '🇯🇵' },
  { code: 'it', label: 'Italiano', flag: '🇮🇹' },
  { code: 'he', label: 'עברית', flag: '🇮🇱' },
  { code: 'ro', label: 'Română', flag: '🇷🇴' },
  { code: 'sk', label: 'Slovenčina', flag: '🇸🇰' },
  { code: 'sl', label: 'Slovenščina', flag: '🇸🇮' },
  { code: 'sr', label: 'Српски', flag: '🇷🇸' },
  { code: 'hr', label: 'Hrvatski', flag: '🇭🇷' },
  { code: 'cs', label: 'Čeština', flag: '🇨🇿' },
  { code: 'el', label: 'Ελληνικά', flag: '🇬🇷' },
  { code: 'hu', label: 'Magyar', flag: '🇭🇺' }
];