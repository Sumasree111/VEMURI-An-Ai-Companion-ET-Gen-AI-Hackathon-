import { useState, useEffect } from 'react';
import { User } from '../App';
import { motion, AnimatePresence } from 'motion/react';
import { Bookmark, Trash2, Calendar, Search, Filter } from 'lucide-react';

interface MemoryViewProps {
  user: User;
  preferredName: string;
}

export function MemoryView({ user, preferredName }: MemoryViewProps) {
  const [memories, setMemories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchMemories();
  }, []);

  const fetchMemories = async () => {
    const res = await fetch('/api/memories');
    if (res.ok) {
      const data = await res.json();
      setMemories(data);
    }
    setLoading(false);
  };

  const filteredMemories = memories.filter(m => 
    m.content.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="h-full flex flex-col p-8 max-w-4xl mx-auto w-full">
      <header className="mb-10 flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-light tracking-tighter text-white mb-2">{preferredName}'s Memory</h1>
            <p className="text-zinc-500 text-sm">Securely stored personal information and reminders.</p>
          </div>
          <div className="w-16 h-16 bg-emerald-600/10 border border-emerald-500/20 rounded-3xl flex items-center justify-center text-emerald-400">
            <Bookmark size={32} />
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" size={18} />
          <input 
            type="text" 
            placeholder="Search memories..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl pl-12 pr-4 py-4 text-white focus:ring-2 focus:ring-emerald-500/50 transition-all"
          />
        </div>
      </header>

      <div className="flex-1 overflow-y-auto space-y-4 pr-2">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin text-emerald-500">
              <Search size={32} />
            </div>
          </div>
        ) : filteredMemories.length > 0 ? (
          <AnimatePresence>
            {filteredMemories.map((memory, i) => (
              <motion.div 
                key={memory.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-3xl hover:bg-zinc-900 transition-all group"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <p className="text-zinc-100 leading-relaxed mb-4">{memory.content}</p>
                    <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-zinc-500 font-bold">
                      <Calendar size={12} />
                      <span>{new Date(memory.created_at).toLocaleDateString()}</span>
                      <span>•</span>
                      <span>{new Date(memory.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                  <button className="p-2 text-zinc-700 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100">
                    <Trash2 size={16} />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        ) : (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <div className="w-16 h-16 bg-zinc-900 rounded-full flex items-center justify-center text-zinc-700 mb-4">
              <Filter size={24} />
            </div>
            <p className="text-zinc-500 text-sm">No memories found. Say "Hey {preferredName}, remember..." to add one.</p>
          </div>
        )}
      </div>
    </div>
  );
}
