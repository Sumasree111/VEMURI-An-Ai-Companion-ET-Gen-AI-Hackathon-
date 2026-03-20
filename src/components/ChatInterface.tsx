import { useState, useEffect, useRef } from 'react';
import { User } from '../App';
import { generateResponse, generateNotes } from '../services/geminiService';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, MicOff, Square, Play, Pause, Save, Loader2, Volume2, VolumeX, Send, Plus } from 'lucide-react';

interface ChatInterfaceProps {
  user: User;
  aiName: string;
  session: any;
  onSessionEnd: (id?: number) => void;
}

export function ChatInterface({ user, aiName, session, onSessionEnd }: ChatInterfaceProps) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [inputMessage, setInputMessage] = useState('');
  const [messages, setMessages] = useState<any[]>(() => {
    if (session && session.transcript) {
      try {
        return JSON.parse(session.transcript);
      } catch (e) {
        return [{ role: 'user', text: session.transcript }];
      }
    }
    return [];
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [notes, setNotes] = useState<string | null>(session?.notes || null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isAwake, setIsAwake] = useState(false);
  const awakeTimeoutRef = useRef<any>(null);

  const recognitionRef = useRef<any>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const messagesRef = useRef<any[]>([]);
  const currentSessionIdRef = useRef<number | null>(session?.id || null);
  const shouldBeListeningRef = useRef(false);

  useEffect(() => {
    // Sync ref with initial state from session
    if (session && session.transcript) {
      try {
        messagesRef.current = JSON.parse(session.transcript);
      } catch (e) {
        messagesRef.current = [{ role: 'user', text: session.transcript }];
      }
    } else {
      messagesRef.current = [];
    }
  }, []);

  // Wake word background listening
  useEffect(() => {
    const startBackgroundListening = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (stream) {
          startListening();
        }
      } catch (e) {
        console.log('Background listening not possible without initial permission');
      }
    };
    
    startBackgroundListening();
    
    return () => stopListening();
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const startListening = async () => {
    setError(null);
    
    try {
      // Explicitly request microphone permission
      await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      console.error('Microphone permission error:', err);
      setError('Microphone access denied. Please check your browser permissions.');
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Speech recognition not supported in this browser.');
      return;
    }

    recognitionRef.current = new SpeechRecognition();
    recognitionRef.current.continuous = true;
    recognitionRef.current.interimResults = true;
    recognitionRef.current.lang = 'en-US'; // Will be updated by Gemini's multilingual logic if needed, but browser STT needs a base

    recognitionRef.current.onresult = (event: any) => {
      let currentTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          const text = event.results[i][0].transcript;
          handleFinalTranscript(text);
        } else {
          currentTranscript += event.results[i][0].transcript;
        }
      }
      setTranscript(currentTranscript);
    };

    recognitionRef.current.onerror = (event: any) => {
      console.error('Speech recognition error', event.error);
      if (event.error === 'not-allowed') {
        setError('Microphone access denied. Please check your browser permissions.');
      } else {
        setError(`Speech recognition error: ${event.error}`);
      }
      stopListening();
    };

    recognitionRef.current.onend = () => {
      // Restart listening if it was supposed to be on (background mode)
      if (shouldBeListeningRef.current) {
        try {
          recognitionRef.current.start();
        } catch (e) {
          console.error('Failed to restart recognition', e);
        }
      }
    };

    recognitionRef.current.start();
    setIsListening(true);
    setIsAwake(true);
    shouldBeListeningRef.current = true;
    setError(null);
  };

  const stopListening = () => {
    shouldBeListeningRef.current = false;
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
    setTranscript('');
  };

  const handleFinalTranscript = async (text: string) => {
    if (!text.trim()) return;

    const lowerText = text.toLowerCase();
    const trigger = `hey ${aiName.toLowerCase()}`;
    
    // Check for AI Name trigger
    if (lowerText.includes(trigger)) {
      setIsAwake(true);
      resetAwakeTimeout();
      
      const parts = lowerText.split(trigger);
      const command = parts[1]?.trim();
      
      if (command) {
        // If it's a "remember" command
        if (command.startsWith('remember')) {
          const memoryContent = command.replace('remember', '').trim();
          if (memoryContent) {
            await fetch('/api/memories', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ content: memoryContent }),
            });
            speak(`I've added that to your memory vault: ${memoryContent}`);
            return;
          }
        }
        
        // If it's just a general question after the wake word
        await processMessage(command);
        return;
      }
      
      // If just the wake word was said, maybe acknowledge?
      speak(`Yes, I'm listening.`);
      return;
    }

    // If no wake word, only process if we are "Awake"
    if (isAwake) {
      await processMessage(text);
      resetAwakeTimeout();
    }
  };

  const resetAwakeTimeout = () => {
    if (awakeTimeoutRef.current) clearTimeout(awakeTimeoutRef.current);
    awakeTimeoutRef.current = setTimeout(() => {
      setIsAwake(false);
    }, 15000); // Stay awake for 15 seconds of silence
  };

  const processMessage = async (text: string) => {
    if (!text.trim() || isProcessing) return;

    setIsProcessing(true);
    const userMessage = { role: 'user', text };
    const updatedMessagesWithUser = [...messagesRef.current, userMessage];
    setMessages(updatedMessagesWithUser);
    messagesRef.current = updatedMessagesWithUser;

    try {
      const responseText = await generateResponse(text, updatedMessagesWithUser.slice(0, -1), aiName);
      const finalMessages = [...updatedMessagesWithUser, { role: 'model', text: responseText }];
      setMessages(finalMessages);
      messagesRef.current = finalMessages;
      speak(responseText);

      // Incremental Save
      const transcriptData = JSON.stringify(finalMessages);
      try {
        if (currentSessionIdRef.current) {
          const putRes = await fetch(`/api/sessions/${currentSessionIdRef.current}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ transcript: transcriptData }),
          });
          if (!putRes.ok) console.error('Failed to update session transcript');
        } else {
          const postRes = await fetch('/api/sessions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
              title: text.substring(0, 30) + (text.length > 30 ? '...' : ''),
              transcript: transcriptData,
              notes: ''
            }),
          });
          if (postRes.ok) {
            const data = await postRes.json();
            if (data.success) {
              currentSessionIdRef.current = data.id;
              onSessionEnd(data.id); // Refresh sidebar and select the new session
            }
          } else {
            console.error('Failed to create initial session');
          }
        }
      } catch (saveErr) {
        console.error('Error auto-saving session:', saveErr);
      }
    } catch (err) {
      console.error('Gemini error', err);
      setError('Failed to get response from AI.');
    } finally {
      setIsProcessing(false);
    }
  };

  const speak = (text: string) => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    
    // Attempt to match language
    // Simple heuristic: if contains Hindi/Telugu characters, use appropriate voice if available
    // For prototype, we'll use default but Gemini's response will be in the correct language text
    
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const handleEndSession = async () => {
    stopListening();
    if (messagesRef.current.length === 0) {
      setError('No conversation to save.');
      return;
    }
    
    setIsSaving(true);
    setError(null);
    const transcriptData = JSON.stringify(messagesRef.current);
    try {
      const generatedNotes = await generateNotes(messagesRef.current.map(m => `${m.role}: ${m.text}`).join('\n'));
      setNotes(generatedNotes);
      
      // If for some reason currentSessionIdRef is still null, try to create it here
      if (!currentSessionIdRef.current) {
        const postRes = await fetch('/api/sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            title: messagesRef.current[0]?.text.substring(0, 30) || 'New Conversation',
            transcript: transcriptData,
            notes: generatedNotes
          }),
        });
        if (postRes.ok) {
          const data = await postRes.json();
          onSessionEnd(data.id);
        } else {
          throw new Error('Failed to create session on end');
        }
      } else {
        const putRes = await fetch(`/api/sessions/${currentSessionIdRef.current}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            notes: generatedNotes,
            transcript: transcriptData
          }),
        });
        if (!putRes.ok) throw new Error('Failed to update session on end');
        onSessionEnd(currentSessionIdRef.current);
      }
    } catch (err) {
      console.error('Error ending session', err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="h-full flex flex-col p-6">
      <div className="flex-1 overflow-y-auto space-y-6 pr-4 scroll-smooth" ref={scrollRef}>
        <AnimatePresence>
          {messages.map((msg, i) => (
            <motion.div 
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[80%] p-4 rounded-2xl ${
                msg.role === 'user' 
                ? 'bg-emerald-600 text-white rounded-tr-none' 
                : 'bg-zinc-900 text-zinc-100 rounded-tl-none border border-zinc-800'
              }`}>
                <p className="text-sm leading-relaxed">{msg.text}</p>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {isProcessing && (
          <div className="flex justify-start">
            <div className="bg-zinc-900 p-4 rounded-2xl rounded-tl-none border border-zinc-800 flex gap-2">
              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" />
              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce [animation-delay:0.2s]" />
              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce [animation-delay:0.4s]" />
            </div>
          </div>
        )}

        {notes && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-emerald-950/20 border border-emerald-500/20 p-6 rounded-3xl mt-8"
          >
            <div className="flex items-center gap-2 mb-4">
              <Save size={16} className="text-emerald-400" />
              <h3 className="text-xs uppercase tracking-widest font-bold text-emerald-400">Session Summary & Notes</h3>
            </div>
            <div className="text-sm text-zinc-300 prose prose-invert max-w-none">
              {notes.split('\n').map((line, i) => <p key={i} className="mb-2">{line}</p>)}
            </div>
          </motion.div>
        )}
      </div>

      <div className="mt-6 flex flex-col gap-4 w-full max-w-3xl mx-auto">
        {isListening && (
          <div className="flex items-center justify-center gap-1 h-8 mb-2">
            {[...Array(12)].map((_, i) => (
              <motion.div 
                key={i}
                animate={{ height: [8, Math.random() * 32 + 8, 8] }}
                transition={{ repeat: Infinity, duration: 0.5, delay: i * 0.05 }}
                className="w-1 bg-emerald-500 rounded-full"
              />
            ))}
          </div>
        )}

        <div className="relative flex items-end gap-2 bg-zinc-900 border border-zinc-800 rounded-2xl p-2 focus-within:ring-2 focus-within:ring-emerald-500/50 transition-all">
          <button 
            onClick={isListening ? stopListening : startListening}
            className={`p-3 rounded-xl transition-all ${isListening ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white hover:bg-zinc-800'}`}
          >
            {isListening ? <MicOff size={20} /> : <Mic size={20} />}
          </button>
          
          <textarea 
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                processMessage(inputMessage);
                setInputMessage('');
              }
            }}
            placeholder={`Message ${aiName}...`}
            className="flex-1 bg-transparent border-none focus:ring-0 text-zinc-100 py-3 px-2 resize-none max-h-32 min-h-[44px] text-sm"
            rows={1}
          />

          <button 
            onClick={() => {
              processMessage(inputMessage);
              setInputMessage('');
            }}
            disabled={!inputMessage.trim() || isProcessing}
            className="p-3 bg-emerald-600 text-white rounded-xl hover:bg-emerald-500 transition-all disabled:opacity-50 disabled:hover:bg-emerald-600"
          >
            {isProcessing ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
          </button>
        </div>

        <div className="flex items-center justify-between px-2">
          <p className="text-[10px] uppercase tracking-widest text-zinc-600 font-medium">
            {isListening ? (isAwake ? `${aiName} is active` : `${aiName} is waiting for wake word...`) : isProcessing ? `${aiName} is thinking...` : `Chat with ${aiName}`}
          </p>

          {messages.length > 0 && !session && (
            <button 
              onClick={handleEndSession}
              disabled={isSaving}
              className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white rounded-xl flex items-center gap-2 transition-all disabled:opacity-50 border border-zinc-700"
            >
              {isSaving ? <Loader2 className="animate-spin" size={14} /> : <Square size={14} />}
              <span className="text-[10px] uppercase tracking-widest font-bold">Save & End Session</span>
            </button>
          )}
        </div>

        {error && (
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-xs text-red-400 text-center"
          >
            {error}
          </motion.p>
        )}
      </div>
    </div>
  );
}
