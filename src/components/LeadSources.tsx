/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  Facebook, 
  Users, 
  Activity, 
  Settings, 
  CheckCircle2, 
  ExternalLink 
} from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { Lead } from '../types';
import { testMetaConnection } from '../services/api';

interface LeadSourcesProps {
  metaToken: string | null;
  leads: Lead[];
  connectMeta: () => void;
  configStatus: any;
  manualTokenInput: string;
  setManualTokenInput: (val: string) => void;
  manualIdInput: string;
  setManualIdInput: (val: string) => void;
  manualBusinessIdInput: string;
  setManualBusinessIdInput: (val: string) => void;
  saveMetaConfig: (token: string, adAccount: string, pageId: string, businessId?: string) => Promise<void>;
  adAccountId: string;
  pages: any[];
  pageId: string;
  setPageId: (id: string) => void;
  onSyncToMeta: (campaign: any) => Promise<void>;
  adAccounts?: any[];
  isFetchingAdAccounts?: boolean;
  onFetchAdAccounts?: (token?: string, bizId?: string) => Promise<void>;
}

export function LeadSources({ 
  metaToken, 
  leads, 
  connectMeta, 
  configStatus, 
  manualTokenInput, 
  setManualTokenInput,
  manualIdInput,
  setManualIdInput,
  manualBusinessIdInput,
  setManualBusinessIdInput,
  saveMetaConfig,
  adAccountId,
  pages,
  pageId,
  setPageId,
  onSyncToMeta,
  adAccounts = [],
  isFetchingAdAccounts = false,
  onFetchAdAccounts
}: LeadSourcesProps) {
  
  const [isManualPageId, setIsManualPageId] = React.useState(!pages || pages.length === 0 || !pages.find(p => p.id === pageId));
  const [isManualAdAccount, setIsManualAdAccount] = React.useState(!adAccounts || adAccounts.length === 0);
  const [showToken, setShowToken] = React.useState(false);

  React.useEffect(() => {
    if (pages && pages.length > 0 && !pageId) {
      setIsManualPageId(false);
    }
  }, [pages]);

  React.useEffect(() => {
    if (adAccounts && adAccounts.length > 0) {
      setIsManualAdAccount(false);
    }
  }, [adAccounts]);

  const handleTestConnection = async () => {
    try {
      const data = await testMetaConnection(metaToken || manualTokenInput, adAccountId || manualIdInput);
      console.log("Meta Diagnostics:", data);
      if (data.error) {
        toast.error("Test Failed: " + data.error);
      } else {
        const perms = data.checks?.me?.permissions?.data?.map((p: any) => p.permission) || [];
        const hasAdsMgmt = perms.includes('ads_management');
        const accName = data.checks?.target_account?.name;
        const leadAccName = data.checks?.leads_connector_as_account?.name;
        const bizAccs = data.checks?.business_owned_accounts?.data || [];
        
        if (accName) {
          toast.success(`Connected to: ${accName}`);
        } else if (leadAccName) {
          toast.success(`Connected via Leads Connector: ${leadAccName}`);
        } else if (bizAccs.length > 0) {
          toast.success(`Found ${bizAccs.length} accounts in Business`);
        } else if (hasAdsMgmt) {
          toast.success("Token Valid (ads_management OK)");
        } else {
          toast.warning("Token Valid but lacks ads_management permission");
        }
        
        if (data.checks?.me?.name) {
          console.log(`Authenticated as User: ${data.checks.me.name}`);
        }
      }
    } catch (e: any) {
      toast.error("Test Failed: " + e.message);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="max-w-6xl mx-auto space-y-8"
    >
      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm transition-hover hover:shadow-md">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center">
              <Facebook className="w-5 h-5" />
            </div>
            {metaToken ? (
              <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded-md text-[10px] font-bold uppercase tracking-wider">Sync Active</span>
            ) : (
              <button onClick={connectMeta} className="text-indigo-600 text-xs font-bold hover:underline">Connect</button>
            )}
          </div>
          <h3 className="text-slate-500 text-sm font-medium">Meta Ads Connector</h3>
          <p className="text-2xl font-bold mt-1">{leads.length > 0 ? 'LeadSync.js' : 'Pending Setup'}</p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm transition-hover hover:shadow-md">
          <div className="w-10 h-10 bg-slate-50 text-slate-400 rounded-xl flex items-center justify-center mb-4">
            <Users className="w-5 h-5" />
          </div>
          <h3 className="text-slate-500 text-sm font-medium">Total Captured</h3>
          <div className="flex items-baseline gap-2">
            <p className="text-3xl font-bold">{leads.length}</p>
            <span className="text-xs text-green-600 font-medium tracking-tight">Active</span>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm transition-hover hover:shadow-md">
          <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center mb-4">
            <Activity className="w-5 h-5" />
          </div>
          <h3 className="text-slate-500 text-sm font-medium">Pipeline Velocity</h3>
          <p className="text-2xl font-bold mt-1">High</p>
          <div className="mt-2 w-full bg-slate-100 h-1 rounded-full overflow-hidden">
            <div className="bg-indigo-600 h-full w-[65%] transition-all duration-1000" />
          </div>
        </div>
      </div>

      {/* Config & Leads */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 overflow-hidden">
            <h3 className="font-bold text-slate-900 mb-6 flex items-center gap-2">
              <Settings className="w-4 h-4 text-slate-400" />
              Setup Guide
            </h3>
            
            <div className="space-y-8">
              <div className="relative pl-8">
                <div className={`absolute left-0 top-0 w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold border-2 transition-colors ${metaToken ? 'bg-green-500 border-green-500 text-white' : 'bg-white border-slate-200 text-slate-400'}`}>
                  {metaToken ? <CheckCircle2 className="w-3.5 h-3.5" /> : '1'}
                </div>
                <div className="absolute left-3 top-6 w-[2px] h-10 bg-slate-100" />
                <div className="space-y-2">
                  <p className={`text-sm font-bold ${metaToken ? 'text-slate-900' : 'text-slate-400'}`}>Link Meta Ads</p>
                  
                  {!metaToken && configStatus && (!configStatus.meta.clientId || !configStatus.meta.clientSecret) && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
                      <p className="text-[10px] text-amber-800 font-medium">Missing Meta API Credentials</p>
                      <p className="text-[9px] text-amber-700 leading-tight">
                        Go to <b>Settings &rsaquo; Secrets</b> and add:<br/>
                        <code className="bg-amber-100 px-1 rounded">META_CLIENT_ID</code><br/>
                        <code className="bg-amber-100 px-1 rounded">META_CLIENT_SECRET</code>
                      </p>
                    </div>
                  )}

                  {!metaToken && (
                    <button 
                      onClick={connectMeta}
                      className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider hover:bg-indigo-700 shadow-md shadow-indigo-100 transition-all"
                    >
                      <Facebook className="w-3 h-3" /> Connect Account
                    </button>
                  )}
                  {metaToken && <p className="text-[10px] text-green-600 font-medium tracking-tight">Connected successfully</p>}
                  
                  {!metaToken && (
                    <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                      <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Meta Redirect URI</p>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 text-[9px] text-slate-600 break-all bg-slate-100 p-2 block rounded border border-slate-200">
                          {(configStatus?.meta?.appUrl || window.location.origin)}/api/meta/auth/callback
                        </code>
                        <button 
                          onClick={() => {
                            const url = `${(configStatus?.meta?.appUrl || window.location.origin)}/api/meta/auth/callback`;
                            navigator.clipboard.writeText(url);
                            toast.success("Copied to clipboard!");
                          }}
                          className="p-2 hover:bg-slate-100 rounded-lg text-indigo-600 transition-colors border border-slate-200"
                          title="Copy to clipboard"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      </div>
                      <p className="text-[8px] text-slate-500 mt-1 italic leading-tight">Copy this to your Meta App Settings under "Valid OAuth Redirect URIs".</p>
                    </div>
                  )}

                  <div className="pt-4 border-t border-slate-100 mt-3 space-y-4">
                    {/* Access Token Section */}
                    <div>
                      <p className="text-[10px] text-slate-400 mb-1 font-bold uppercase tracking-wider">Access Token / System User Token</p>
                      <div className="flex gap-2">
                        <input 
                          type={showToken ? "text" : "password"} 
                          placeholder="EAAXQBVL..."
                          className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-indigo-500 outline-none transition-all"
                          value={manualTokenInput}
                          onChange={(e) => setManualTokenInput(e.target.value)}
                        />
                        <button 
                          type="button"
                          onClick={() => setShowToken(!showToken)}
                          className="px-2 py-1 bg-slate-100 text-slate-600 rounded-lg text-[10px] font-bold hover:bg-slate-200"
                        >
                          {showToken ? "Hide" : "Show"}
                        </button>
                      </div>
                    </div>

                    {/* Business ID Selection Section */}
                    <div>
                      <p className="text-[10px] text-slate-400 mb-1 font-bold uppercase tracking-wider">Business ID (Optional)</p>
                      <input 
                        type="text" 
                        placeholder="e.g. 1415959399370897"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-indigo-500 outline-none transition-all"
                        value={manualBusinessIdInput}
                        onChange={(e) => setManualBusinessIdInput(e.target.value)}
                      />
                      <p className="text-[8px] text-slate-450 mt-1">If using a System User token, enter Business ID to automatically fetch its Ad Accounts.</p>
                    </div>

                    {/* Ad Account Selection */}
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Ad Account ID</p>
                        <div className="flex gap-2">
                          {adAccounts && adAccounts.length > 0 && (
                            <button 
                              type="button"
                              onClick={() => setIsManualAdAccount(!isManualAdAccount)}
                              className="text-[9px] text-indigo-600 font-bold hover:underline"
                            >
                              {isManualAdAccount ? "Select from list" : "Enter manually"}
                            </button>
                          )}
                          {manualTokenInput && onFetchAdAccounts && (
                            <button 
                              type="button"
                              onClick={() => {
                                toast.promise(
                                  onFetchAdAccounts(manualTokenInput, manualBusinessIdInput),
                                  {
                                    loading: "Fetching Ad Accounts from Meta...",
                                    success: "Ad Accounts loaded successfully!",
                                    error: "Failed to fetch. Please check Business ID/Token."
                                  }
                                );
                              }}
                              disabled={isFetchingAdAccounts}
                              className="text-[9px] text-indigo-600 font-bold hover:underline"
                            >
                              {isFetchingAdAccounts ? "Fetching..." : "Fetch Ad Accounts"}
                            </button>
                          )}
                        </div>
                      </div>
                      
                      {!isManualAdAccount && adAccounts && adAccounts.length > 0 ? (
                        <select 
                          value={manualIdInput}
                          onChange={(e) => setManualIdInput(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none transition-all font-mono"
                        >
                          <option value="">Select connected Ad Account...</option>
                          {adAccounts.map((acc: any) => (
                            <option key={acc.id} value={acc.account_id || acc.id}>
                              {acc.name} ({acc.account_id || acc.id})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input 
                          type="text" 
                          placeholder="e.g. act_904692149308445"
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-indigo-500 outline-none transition-all"
                          value={manualIdInput}
                          onChange={(e) => setManualIdInput(e.target.value)}
                        />
                      )}
                    </div>

                    {/* Facebook Page Selection / Input */}
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Facebook Page Selection</p>
                        <button 
                          type="button"
                          onClick={() => setIsManualPageId(!isManualPageId)}
                          className="text-[9px] text-indigo-600 font-bold hover:underline"
                        >
                          {isManualPageId ? "Select relative Page" : "Enter Page ID manually"}
                        </button>
                      </div>

                      {isManualPageId ? (
                        <input 
                          type="text" 
                          placeholder="e.g. 106342898394432 font-mono"
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-indigo-500 outline-none transition-all"
                          value={pageId}
                          onChange={(e) => setPageId(e.target.value)}
                        />
                      ) : (
                        <select 
                          value={pageId}
                          onChange={(e) => setPageId(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none transition-all"
                        >
                          <option value="">Select a Page...</option>
                          {pages.map(page => (
                            <option key={page.id} value={page.id}>{page.name}</option>
                          ))}
                        </select>
                      )}
                    </div>

                    {/* Save Config and Test Action Panel */}
                    <div className="pt-2 flex flex-col gap-2">
                      <button 
                        disabled={!manualTokenInput.trim()}
                        onClick={async () => {
                          toast.promise(
                            saveMetaConfig(manualTokenInput, manualIdInput, pageId, manualBusinessIdInput),
                            {
                              loading: "Saving Meta configuration to database...",
                              success: "Connected config updated successfully!",
                              error: "Failed to save config"
                            }
                          );
                        }}
                        className="w-full py-2 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-slate-800 disabled:opacity-30 transition-all active:scale-95"
                      >
                        Save Configuration
                      </button>

                      <div className="grid grid-cols-2 gap-2 mt-1">
                        <button 
                          onClick={handleTestConnection}
                          className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 rounded-lg text-[10px] font-bold transition-all active:scale-95"
                        >
                          Diagnose Token
                        </button>
                        <button 
                          onClick={async () => {
                            if (!pageId) {
                              toast.error("Please select a Facebook Page or enter a Page ID manually before testing.");
                              return;
                            }
                            const dummyCampaign = {
                              id: "test_" + Date.now(),
                              name: "Zahab Test 3:26 PM",
                              objective: "OUTCOME_LEADS",
                              budget: 5,
                              budgetType: "DAILY",
                              brief: "Internal test campaign for connectivity verification.",
                              targeting: { locations: ["US"], ageMin: 18, ageMax: 65, genders: ["ALL"], interests: [] },
                              creative: { headline: "Test Ad", body: "This is a test ad creation.", cta: "LEARN_MORE" }
                            };
                            toast.promise(onSyncToMeta(dummyCampaign), {
                              loading: "Creating test campaign on Meta...",
                              success: "Test Campaign Created successfully directly on Meta!",
                              error: (err) => `Failed: ${err.message}`
                            });
                          }}
                          className="px-3 py-1.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg text-[10px] font-bold hover:bg-indigo-100 transition-all active:scale-95 text-center"
                        >
                          Test Campaign Upload
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        {/* Ad Accounts & Pages (Simplified placeholder or extracted logic) */}
        <div className="lg:col-span-2 space-y-6">
           <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6">
             <h3 className="font-bold text-slate-900 mb-4 tracking-tight">Available Leads</h3>
             {leads.length === 0 ? (
               <div className="py-20 text-center space-y-3 opacity-40">
                 <Facebook className="w-12 h-12 mx-auto text-slate-300" />
                 <p className="text-sm font-medium">No leads captured yet.</p>
               </div>
             ) : (
               <div className="space-y-3">
                 {leads.slice(0, 5).map(lead => (
                    <div key={lead.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50/50 flex justify-between items-center">
                       <div>
                         <p className="text-xs font-bold text-slate-900">{lead.formName}</p>
                         <p className="text-[10px] text-slate-500">{new Date(lead.created_time).toLocaleDateString()}</p>
                       </div>
                       <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-tight ${lead.status === 'qualified' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>
                         {lead.status || 'new'}
                       </span>
                    </div>
                 ))}
               </div>
             )}
           </div>
        </div>
      </div>
    </motion.div>
  );
}
