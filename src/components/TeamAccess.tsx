/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  ShieldCheck, 
  Plus, 
  Mail, 
  RefreshCcw, 
  Clock, 
  ChevronRight,
  LogOut,
  Users
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface TeamAccessProps {
  members: any[];
  invitingEmail: string;
  setInvitingEmail: (val: string) => void;
  isInviting: boolean;
  addMember: () => void;
  user: any;
}

export function TeamAccess({ 
  members, 
  invitingEmail, 
  setInvitingEmail, 
  isInviting, 
  addMember, 
  user 
}: TeamAccessProps) {
  return (
    <motion.div 
      key="team"
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      className="max-w-4xl mx-auto space-y-8"
    >
      <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h3 className="text-xl font-bold text-slate-900 tracking-tight">Team Ownership</h3>
            <p className="text-slate-500 text-sm mt-1">Manage who can sync and view lead data across your workspace.</p>
          </div>
          <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-100">
            <ShieldCheck className="w-6 h-6" />
          </div>
        </div>

        <div className="flex gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-200/60 mb-8 items-end">
          <div className="flex-1 space-y-2">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Teammate Email</label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                type="email" 
                value={invitingEmail}
                onChange={(e) => setInvitingEmail(e.target.value)}
                placeholder="colleague@example.com"
                className="w-full h-12 pl-11 pr-4 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
              />
            </div>
          </div>
          <button 
            disabled={isInviting || !invitingEmail.trim()}
            onClick={addMember}
            className="h-12 px-6 bg-indigo-600 text-white rounded-xl font-bold flex items-center gap-2 hover:bg-indigo-700 transition-all shadow-md shadow-indigo-100 disabled:opacity-50"
          >
            {isInviting ? <RefreshCcw className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Grant Access
          </button>
        </div>

        <div className="space-y-3">
          <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1 mb-2">Workspace Members</h4>
          {members.length === 0 ? (
            <div className="py-12 text-center bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl">
              <p className="text-sm font-medium text-slate-400">No teammates added yet.</p>
            </div>
          ) : (
            members.map((member) => (
              <div key={member.id} className="group p-4 bg-white border border-slate-200 rounded-2xl flex items-center justify-between hover:border-indigo-200 hover:shadow-md hover:shadow-indigo-50 transition-all">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center">
                    <Users className="w-5 h-5 text-slate-400" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 leading-none mb-1">{member.email}</p>
                    <div className="flex items-center gap-2">
                       <span className="px-1.5 py-0.5 bg-indigo-50 text-indigo-600 rounded text-[9px] font-bold uppercase tracking-wider">{member.role}</span>
                       <span className="text-[10px] text-slate-400 flex items-center font-medium">
                         <Clock className="w-3 h-3 mr-1" />
                         {new Date(member.invitedAt).toLocaleDateString()}
                       </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                   <ChevronRight className="w-4 h-4 text-slate-200 group-hover:text-indigo-300 transition-colors" />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </motion.div>
  );
}
