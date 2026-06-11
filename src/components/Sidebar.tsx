/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  LayoutDashboard, 
  Users, 
  Rocket, 
  Settings, 
  Activity, 
  LogOut,
  ShieldCheck,
  Image as ImageIcon,
  Share2
} from "lucide-react";
import { User } from 'firebase/auth';

interface SidebarProps {
  user: User;
  currentView: 'sources' | 'pipeline' | 'team' | 'campaigns' | 'assets' | 'social';
  setCurrentView: (view: 'sources' | 'pipeline' | 'team' | 'campaigns' | 'assets' | 'social') => void;
  onLogout: () => void;
}

export function Sidebar({ user, currentView, setCurrentView, onLogout }: SidebarProps) {
  return (
    <aside className="w-64 bg-white border-r border-slate-200 flex flex-col shrink-0">
      <div className="p-6 flex items-center gap-3">
        <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
          <Activity className="text-white w-4 h-4" />
        </div>
        <span className="font-bold text-lg tracking-tight">AgentFlow</span>
      </div>
      
      <nav className="flex-1 px-4 py-4 space-y-1">
        <button 
          onClick={() => setCurrentView('sources')}
          className={`w-full flex items-center px-4 py-2.5 rounded-lg font-medium transition-all ${currentView === 'sources' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`}
        >
          <LayoutDashboard className="w-4 h-4 mr-3" />
          Lead Sources
        </button>
        <button 
          onClick={() => setCurrentView('pipeline')}
          className={`w-full flex items-center px-4 py-2.5 rounded-lg font-medium transition-all ${currentView === 'pipeline' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`}
        >
          <Users className="w-4 h-4 mr-3" />
          Pipeline
        </button>
        <button 
          onClick={() => setCurrentView('team')}
          className={`w-full flex items-center px-4 py-2.5 rounded-lg font-medium transition-all ${currentView === 'team' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`}
        >
          <ShieldCheck className="w-4 h-4 mr-3" />
          Team Access
        </button>
        <button 
          onClick={() => setCurrentView('campaigns')}
          className={`w-full flex items-center px-4 py-2.5 rounded-lg font-medium transition-all ${currentView === 'campaigns' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`}
        >
          <Rocket className="w-4 h-4 mr-3" />
          Campaigns
        </button>
        <button 
          onClick={() => setCurrentView('assets')}
          className={`w-full flex items-center px-4 py-2.5 rounded-lg font-medium transition-all ${currentView === 'assets' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`}
        >
          <ImageIcon className="w-4 h-4 mr-3" />
          Creative Assets
        </button>
        <button 
          onClick={() => setCurrentView('social')}
          className={`w-full flex items-center px-4 py-2.5 rounded-lg font-medium transition-all ${currentView === 'social' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`}
        >
          <Share2 className="w-4 h-4 mr-3" />
          Social Posting
        </button>
        <button className="w-full flex items-center px-4 py-2.5 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors">
          <Settings className="w-4 h-4 mr-3" />
          Settings
        </button>
      </nav>

      <div className="p-4 border-t border-slate-100">
        <div className="bg-slate-50 rounded-xl p-4">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-slate-200 overflow-hidden">
              {user.photoURL ? <img src={user.photoURL} alt="" /> : <div className="w-full h-full bg-indigo-100" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold truncate">{user.displayName || 'User'}</p>
              <p className="text-[10px] text-slate-500 truncate">{user.email}</p>
            </div>
          </div>
          <button 
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors bg-white rounded-lg border border-slate-200 hover:border-red-100 hover:bg-red-50"
          >
            <LogOut className="w-3 h-3" /> Logout
          </button>
        </div>
      </div>
    </aside>
  );
}
