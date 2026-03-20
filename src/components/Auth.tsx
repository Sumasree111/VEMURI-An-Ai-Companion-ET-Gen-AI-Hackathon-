import React, { useState } from 'react';
import { User } from '../App';
import { motion } from 'motion/react';

interface AuthProps {
  onLogin: (user: User) => void;
}

export function Auth({ onLogin }: AuthProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [preferredName, setPreferredName] = useState('VEMURI');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const endpoint = isLogin ? '/api/auth/login' : '/api/auth/signup';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, preferred_name: preferredName }),
      });
      const data = await res.json();
      if (res.ok) {
        onLogin(data.user || { id: data.userId, email, preferred_name: data.preferred_name || preferredName });
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError('Something went wrong');
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen p-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-zinc-900/50 backdrop-blur-xl border border-zinc-800 p-8 rounded-3xl"
      >
        <div className="text-center mb-8">
          <h1 className="text-3xl font-light tracking-tighter text-white mb-2">VEMURI</h1>
          <p className="text-zinc-500 text-sm">Your multilingual AI companion</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs uppercase tracking-widest text-zinc-500 mb-1 ml-1">Email</label>
            <input 
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-zinc-800 border-none rounded-2xl px-4 py-3 text-white focus:ring-2 focus:ring-emerald-500/50 transition-all"
              placeholder="name@example.com"
              required
            />
          </div>
          {!isLogin && (
            <div>
              <label className="block text-xs uppercase tracking-widest text-zinc-500 mb-1 ml-1">AI Companion Name (e.g. VEMURI)</label>
              <input 
                type="text" 
                value={preferredName}
                onChange={(e) => setPreferredName(e.target.value)}
                className="w-full bg-zinc-800 border-none rounded-2xl px-4 py-3 text-white focus:ring-2 focus:ring-emerald-500/50 transition-all"
                placeholder="VEMURI"
              />
            </div>
          )}
          <div>
            <label className="block text-xs uppercase tracking-widest text-zinc-500 mb-1 ml-1">Password</label>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-zinc-800 border-none rounded-2xl px-4 py-3 text-white focus:ring-2 focus:ring-emerald-500/50 transition-all"
              placeholder="••••••••"
              required
            />
          </div>

          {error && <p className="text-red-400 text-xs text-center">{error}</p>}

          <button 
            type="submit"
            className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-medium py-3 rounded-2xl transition-all shadow-lg shadow-emerald-900/20 mt-4"
          >
            {isLogin ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button 
            onClick={() => setIsLogin(!isLogin)}
            className="text-zinc-400 text-sm hover:text-white transition-colors"
          >
            {isLogin ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
