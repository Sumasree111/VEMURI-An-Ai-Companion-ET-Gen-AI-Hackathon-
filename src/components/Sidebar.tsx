import { motion } from 'motion/react';
import { MessageSquare, History, User, PlusCircle, Bookmark, Trash2 } from 'lucide-react';

interface SidebarProps {
  sessions: any[];
  onSelectSession: (session: any) => void;
  activeTab: 'chat' | 'memory';
  onSelectMemory: () => void;
  aiName: string;
  userEmail: string;
  onDeleteSession: (id: number) => void;
}

export function Sidebar({ sessions, onSelectSession, activeTab, onSelectMemory, aiName, userEmail, onDeleteSession }: SidebarProps) {
  return (
    <aside className="w-72 h-full bg-zinc-900/50 border-r border-zinc-900 flex flex-col z-20">
      <div className="p-6 flex items-center justify-between">
        <h1 className="text-xl font-light tracking-tighter text-white">VEMURI</h1>
        <button 
          onClick={() => onSelectSession(null)}
          className="p-2 hover:bg-zinc-800 rounded-full transition-colors text-zinc-400 hover:text-emerald-400"
          title="New Chat"
        >
          <PlusCircle size={20} />
        </button>
      </div>

      <div className="px-4 mb-6">
        <button 
          onClick={onSelectMemory}
          className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all ${
            activeTab === 'memory' 
            ? 'bg-emerald-600/10 text-emerald-400 border border-emerald-500/20 shadow-lg shadow-emerald-900/10' 
            : 'text-zinc-400 hover:bg-zinc-800 hover:text-white'
          }`}
        >
          <Bookmark size={18} />
          <div className="text-left">
            <p className="text-sm font-medium">{aiName}</p>
            <p className="text-[10px] uppercase tracking-widest opacity-50">Memory Vault</p>
          </div>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 space-y-2 pb-6">
        <div className="flex items-center gap-2 px-4 mb-2">
          <History size={14} className="text-zinc-500" />
          <span className="text-[10px] uppercase tracking-widest text-zinc-500 font-medium">Recent History</span>
        </div>
        
        {sessions.map((session) => (
          <button 
            key={session.id}
            onClick={() => onSelectSession(session)}
            className="w-full text-left px-4 py-3 rounded-xl hover:bg-zinc-800/50 transition-all group border border-transparent hover:border-zinc-800"
          >
            <div className="flex items-center gap-3">
              <MessageSquare size={16} className="text-zinc-500 group-hover:text-emerald-400 transition-colors" />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-zinc-300 group-hover:text-white truncate font-medium">{session.title || 'Untitled Session'}</p>
                <p className="text-[10px] text-zinc-500 truncate">{new Date(session.created_at).toLocaleDateString()}</p>
              </div>
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  if (confirm('Delete this session?')) {
                    onDeleteSession(session.id);
                  }
                }}
                className="opacity-0 group-hover:opacity-100 p-1 hover:text-red-400 transition-all"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </button>
        ))}

        {sessions.length === 0 && (
          <div className="px-4 py-8 text-center">
            <p className="text-xs text-zinc-600 font-light italic">No sessions yet. Start a conversation!</p>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-zinc-900">
        <div className="bg-zinc-800/30 rounded-2xl p-4 flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white font-bold text-xs">
            {userEmail[0].toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-white truncate">{userEmail.split('@')[0]}</p>
            <p className="text-[10px] text-zinc-500 truncate">{userEmail}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
