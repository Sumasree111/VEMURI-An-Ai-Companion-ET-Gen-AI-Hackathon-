import { useState, useEffect } from 'react';
import { User } from '../App';
import { Sidebar } from './Sidebar';
import { ChatInterface } from './ChatInterface';
import { MemoryView } from './MemoryView';
import { motion, AnimatePresence } from 'motion/react';
import { Settings, LogOut, User as UserIcon } from 'lucide-react';

interface DashboardProps {
  user: User;
  onLogout: () => void;
}

export function Dashboard({ user, onLogout }: DashboardProps) {
  const [activeTab, setActiveTab] = useState<'chat' | 'memory'>('chat');
  const [sessions, setSessions] = useState<any[]>([]);
  const [selectedSession, setSelectedSession] = useState<any>(null);
  const [showProfile, setShowProfile] = useState(false);
  const [preferredName, setPreferredName] = useState(user.preferred_name);

  useEffect(() => {
    fetchSessions();
  }, []);

  const fetchSessions = async (selectId?: number) => {
    const res = await fetch('/api/sessions');
    if (res.ok) {
      const data = await res.json();
      setSessions(data);
      if (selectId) {
        const newSession = data.find((s: any) => s.id == selectId);
        if (newSession) setSelectedSession(newSession);
      }
    }
  };

  const handleUpdateName = async () => {
    await fetch('/api/user/update-name', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: preferredName }),
    });
    setShowProfile(false);
  };

  const handleDeleteSession = async (id: number) => {
    await fetch(`/api/sessions/${id}`, { method: 'DELETE' });
    if (selectedSession?.id === id) setSelectedSession(null);
    fetchSessions();
  };

  return (
    <div className="flex h-screen w-full">
      <Sidebar 
        sessions={sessions} 
        onSelectSession={(s) => {
          setSelectedSession(s);
          setActiveTab('chat');
        }}
        activeTab={activeTab}
        onSelectMemory={() => setActiveTab('memory')}
        aiName={preferredName}
        userEmail={user.email}
        onDeleteSession={handleDeleteSession}
      />

      <main className="flex-1 relative flex flex-col bg-zinc-950">
        <header className="h-16 border-b border-zinc-900 flex items-center justify-between px-6 z-10">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-medium text-zinc-400">
              {activeTab === 'chat' ? (selectedSession ? selectedSession.title : 'New Conversation') : 'Personal Memory'}
            </h2>
          </div>
          
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setShowProfile(true)}
              className="p-2 hover:bg-zinc-900 rounded-full transition-colors text-zinc-400 hover:text-white"
            >
              <UserIcon size={20} />
            </button>
            <button 
              onClick={onLogout}
              className="p-2 hover:bg-zinc-900 rounded-full transition-colors text-zinc-400 hover:text-red-400"
            >
              <LogOut size={20} />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-hidden relative">
          <AnimatePresence mode="wait">
            {activeTab === 'chat' ? (
              <motion.div 
                key={`chat-${selectedSession?.id || 'new'}`}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="h-full w-full"
              >
                <ChatInterface 
                  user={user} 
                  aiName={preferredName}
                  session={selectedSession}
                  onSessionEnd={fetchSessions}
                />
              </motion.div>
            ) : (
              <motion.div 
                key="memory"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="h-full w-full"
              >
                <MemoryView user={user} preferredName={preferredName} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Profile Modal */}
        <AnimatePresence>
          {showProfile && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-zinc-900 border border-zinc-800 p-8 rounded-3xl w-full max-w-md"
              >
                <h3 className="text-xl font-medium mb-6">AI Companion Settings</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs uppercase tracking-widest text-zinc-500 mb-1">AI Name</label>
                    <input 
                      type="text" 
                      value={preferredName}
                      onChange={(e) => setPreferredName(e.target.value)}
                      className="w-full bg-zinc-800 border-none rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-emerald-500/50"
                    />
                  </div>
                  <div className="pt-4 flex gap-3">
                    <button 
                      onClick={handleUpdateName}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-medium py-3 rounded-xl transition-all"
                    >
                      Save Changes
                    </button>
                    <button 
                      onClick={() => setShowProfile(false)}
                      className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-white font-medium py-3 rounded-xl transition-all"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
