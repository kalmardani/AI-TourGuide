import { GoogleGenAI, Modality, Type } from "@google/genai";
import { GroundingSource, NearbyPlace, UserLocation, ChatMessage } from "../types";

// Helper to decode base64 to byte array
function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// Helper to decode audio data for Web Audio API
async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number = 24000,
  numChannels: number = 1,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

// Helper to handle API errors
const handleApiError = (error: any, fallbackMessage: string) => {
  console.error(fallbackMessage, error);
  if (error.status === 429 || error.message?.includes('429') || error.message?.includes('quota')) {
    throw new Error("Service is busy (Quota Exceeded). Please try again in a minute.");
  }
  // Internal errors (500)
  if (error.status === 500 || error.message?.includes('500') || error.message?.includes('Internal')) {
    throw new Error("AI Service temporary error. Please try again.");
  }
  throw new Error(fallbackMessage);
};

/**
 * Step 1: Identify the landmark using gemini-3-flash-preview
 * Uses location context (device or EXIF) and filename if available
 */
export const identifyLandmark = async (
  base64Image: string, 
  userLocation?: UserLocation,
  imageLocation?: UserLocation,
  filename?: string
): Promise<string> => {
  const ai = newGenAI();
  
  // Remove data URL prefix if present for the SDK
  const cleanBase64 = base64Image.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, '');

  let promptText = "Identify the specific landmark, building, or sculpture in this image. Return ONLY the specific name (e.g. 'Eiffel Tower', NOT 'Iron Tower'). Look for unique architectural details, signage, or surroundings.";
  
  // Prioritize Image Metadata Location (EXIF), then Device Location
  const loc = imageLocation || userLocation;

  if (loc) {
    promptText += `\n\nCONTEXT: The image location is Latitude: ${loc.latitude}, Longitude: ${loc.longitude}. Use this precise location to disambiguate the landmark.`;
  }

  if (filename) {
    promptText += `\n\nCONTEXT: The image filename is "${filename}". If the filename contains words related to a city or place, use them as a hint.`;
  }
  
  if (!loc && !filename) {
    promptText += `\n\nNote: Be as specific as possible. If it is a generic street view, name the district or street if identifiable.`;
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: cleanBase64
            }
          },
          {
            text: promptText
          }
        ]
      }
    });
    
    return response.text?.trim() || "Unknown Location";
  } catch (error) {
    handleApiError(error, "Could not identify the image.");
    return "Unknown"; // Unreachable due to throw, but satisfies TS
  }
};

/**
 * Step 2: Get history and facts using gemini-3-flash-preview with Google Search
 * Switched from strict responseSchema to prompt-based JSON to avoid 500 errors with Google Search tool.
 */
export const getLandmarkDetails = async (landmarkName: string, language: string): Promise<{ title: string, text: string, sources: GroundingSource[], nearbyPlaces: NearbyPlace[], coordinates?: {lat: number, lng: number} }> => {
  const ai = newGenAI();

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `
        Task: You are an expert local tour guide. Create a narration for the landmark "${landmarkName}" in the language: ${language}.
        
        You MUST return a valid JSON object. Do not include markdown code blocks (like \`\`\`json). Just the raw JSON object.
        
        JSON Schema structure:
        {
          "title": "The name of the landmark in ${language}",
          "script": "The engaging tour guide script (80-100 words) in ${language}. Includes visuals, history, and one anecdote.",
          "coordinates": { "lat": 12.34, "lng": 56.78 },
          "nearbyPlaces": [
             {
               "name": "Name of nearby place",
               "distance": "Physical distance (e.g. 300m)",
               "rating": "4.5",
               "mapsUrl": "https://google.com/maps/search/?api=1&query=..."
             }
          ]
        }

        Requirements:
        1. Coordinates: Precise Lat/Lng for "${landmarkName}".
        2. Recommendations: exactly 5 nearby places (2 closest, 3 famous).
        3. Script: Engaging, mentioning specific visual details.
      `,
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json"
      }
    });

    const jsonText = response.text || "{}";
    let data;
    try {
      // Clean potential markdown blocks just in case
      const cleanJson = jsonText.replace(/```json\n?|\n?```/g, '').trim();
      data = JSON.parse(cleanJson);
    } catch (e) {
      console.warn("Failed to parse JSON", e);
      // Fallback for parsing error
      data = { title: landmarkName, script: "Information temporarily unavailable.", nearbyPlaces: [] };
    }

    const title = data.title || landmarkName;
    const text = data.script || "Information not available in this language.";
    const nearbyPlaces = data.nearbyPlaces || [];
    const coordinates = data.coordinates || undefined;
    
    // Extract grounding chunks for sources
    const sources: GroundingSource[] = [];
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    
    if (chunks) {
      chunks.forEach((chunk: any) => {
        if (chunk.web?.uri && chunk.web?.title) {
          sources.push({
            title: chunk.web.title,
            url: chunk.web.uri
          });
        }
      });
    }

    return { title, text, sources, nearbyPlaces, coordinates };
  } catch (error) {
    handleApiError(error, "Search failed.");
    return { title: landmarkName, text: "Error fetching details.", sources: [], nearbyPlaces: [] };
  }
};

/**
 * Step 3: Generate Audio using gemini-2.5-flash-preview-tts
 */
export const generateNarratedAudio = async (text: string): Promise<AudioBuffer | null> => {
  const ai = newGenAI();

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Aoede' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    
    if (!base64Audio) return null;

    const outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({sampleRate: 24000});
    const audioBuffer = await decodeAudioData(
      decode(base64Audio),
      outputAudioContext,
      24000,
      1,
    );

    return audioBuffer;

  } catch (error) {
    // TTS errors are non-critical, just log and return null
    console.error("TTS failed:", error);
    return null;
  }
};

/**
 * Chat with the guide about the landmark
 */
export const getChatResponse = async (
  landmarkName: string, 
  previousContext: string, 
  userMessage: string, 
  history: ChatMessage[]
): Promise<string> => {
  const ai = newGenAI();
  
  // Convert app history to string format for context
  const historyText = history.map(msg => `${msg.role === 'user' ? 'User' : 'Guide'}: ${msg.text}`).join('\n');

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `
        You are a friendly, knowledgeable local tour guide. 
        Current Context: We are at "${landmarkName}".
        Initial Description: "${previousContext}".
        
        Conversation History:
        ${historyText}
        
        User's New Question: "${userMessage}"
        
        Reply to the user's question directly. Keep it conversational, helpful, and concise (under 50 words). 
        If you don't know the answer, suggest something else interesting about the landmark.
      `
    });
    
    return response.text || "I'm having trouble hearing you clearly. Could you repeat that?";
  } catch (error) {
    console.error("Chat failed:", error);
    return "Sorry, I lost my connection for a moment.";
  }
}

function newGenAI() {
  return new GoogleGenAI({ apiKey: process.env.API_KEY });
}