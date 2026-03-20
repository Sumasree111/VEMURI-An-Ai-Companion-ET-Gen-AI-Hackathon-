import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

export async function generateResponse(prompt: string, history: any[], aiName: string) {
  const model = "gemini-3-flash-preview";
  
  const systemInstruction = `
    You are ${aiName}, a multilingual personal AI companion.
    You are helpful, empathetic, and remember personal details.
    
    CRITICAL RULES:
    1. Detect the user's language (English, Hindi, or Telugu) and respond in the SAME language.
    2. If the user says something like "Hey ${aiName}, remember that...", acknowledge that you will remember it.
    3. If the user asks about something you should know from their memory, answer based on the context provided.
    4. Keep responses concise and conversational, suitable for text-to-speech.
  `;

  const contents = [
    ...history.map(h => ({
      role: h.role,
      parts: [{ text: h.text }]
    })),
    {
      role: 'user',
      parts: [{ text: prompt }]
    }
  ];

  const response = await ai.models.generateContent({
    model,
    contents,
    config: {
      systemInstruction,
      temperature: 0.7,
    },
  });

  return response.text;
}

export async function generateNotes(transcript: string) {
  const model = "gemini-3-flash-preview";
  const prompt = `
    Summarize the following conversation transcript into structured notes.
    Include:
    - Main topics discussed
    - Key action items or reminders
    - Any personal information the user shared
    
    Transcript:
    ${transcript}
  `;

  const response = await ai.models.generateContent({
    model,
    contents: [{ parts: [{ text: prompt }] }],
  });

  return response.text;
}
