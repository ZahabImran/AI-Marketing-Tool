/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion, AnimatePresence } from "motion/react";
import { RefreshCcw } from "lucide-react";

interface WorkspaceModalProps {
  show: boolean;
  newWorkspaceName: string;
  setNewWorkspaceName: (val: string) => void;
  createWorkspace: () => void;
  creatingWorkspace: boolean;
}

export function WorkspaceModal({ show, newWorkspaceName, setNewWorkspaceName, createWorkspace, creatingWorkspace }: WorkspaceModalProps) {
  return (
    <AnimatePresence>
      {show && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-8"
          >
            <h2 className="text-xl font-bold mb-2">Setup Your Database</h2>
            <p className="text-slate-500 text-sm mb-6">Give your lead sync project a name to get started.</p>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">DB Name</label>
                <input 
                  type="text" 
                  value={newWorkspaceName}
                  onChange={(e) => setNewWorkspaceName(e.target.value)}
                  placeholder="e.g. My Real Estate Leads"
                  className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all"
                />
              </div>
              <button 
                onClick={createWorkspace}
                disabled={creatingWorkspace || !newWorkspaceName.trim()}
                className="w-full h-12 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {creatingWorkspace ? <RefreshCcw className="w-4 h-4 animate-spin" /> : 'Create DB & Continue'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
