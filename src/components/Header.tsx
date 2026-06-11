/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { RefreshCcw } from "lucide-react";
import { Workspace } from '../types';

interface HeaderProps {
  selectedWorkspace: Workspace | null;
  dbTest: () => void;
  fetchLeadsFromMeta: () => void;
  isFetching: boolean;
  metaToken: string | null;
}

export function Header({ selectedWorkspace, dbTest, fetchLeadsFromMeta, isFetching, metaToken }: HeaderProps) {
  return (
    <header className="h-20 bg-white border-b border-slate-200 px-8 flex items-center justify-between shrink-0">
      <h1 className="text-xl font-bold text-slate-900">{selectedWorkspace?.name || 'Traffic & Leads'}</h1>
      <div className="flex items-center gap-4">
        <div className="flex items-center px-3 py-1.5 bg-green-50 text-green-700 rounded-full text-xs font-medium">
          <span className="w-1.5 h-1.5 bg-green-500 rounded-full mr-2 animate-pulse" />
          Connected
        </div>
        <button 
          onClick={dbTest}
          className="px-3 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors border border-slate-200"
        >
          Test DB
        </button>
        <button 
          onClick={fetchLeadsFromMeta}
          disabled={isFetching || !metaToken}
          className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-xl font-medium shadow-sm hover:bg-slate-800 transition-all disabled:opacity-50 text-sm"
        >
          <RefreshCcw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
          Sync Meta Leads
        </button>
      </div>
    </header>
  );
}
