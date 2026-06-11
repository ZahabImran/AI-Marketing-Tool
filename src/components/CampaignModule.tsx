import React, { useState, useEffect } from 'react';
import { 
  Rocket, 
  Plus, 
  FileText, 
  AlertCircle, 
  RefreshCcw, 
  CheckCircle2, 
  X,
  Target,
  DollarSign,
  Palette,
  Eye,
  ChevronRight,
  TrendingUp,
  Layout,
  Settings,
  Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';

import { AdSet, Campaign } from '../types';

const CAMPAIGN_STATUS_COLORS: Record<string, string> = {
  'Draft': 'bg-slate-100 text-slate-600 border-slate-200',
  'Review Required': 'bg-amber-50 text-amber-600 border-amber-100',
  'Approved': 'bg-emerald-50 text-emerald-600 border-emerald-100',
  'Rejected': 'bg-red-50 text-red-600 border-red-100',
  'ACTIVE': 'bg-emerald-50 text-emerald-600 border-emerald-100',
  'PAUSED': 'bg-amber-50 text-amber-600 border-amber-100',
  'ARCHIVED': 'bg-slate-100 text-slate-600 border-slate-200'
};

interface CampaignModuleProps {
  campaigns: Campaign[];
  onCreateCampaign: (campaign: Partial<Campaign>) => Promise<void>;
  onUpdateCampaign: (id: string, campaign: Partial<Campaign>) => Promise<void>;
  onDeleteCampaign: (id: string) => Promise<void>;
  onUpdateStatus: (id: string, status: Campaign['status']) => Promise<void>;
  onSyncToMeta: (campaign: Campaign) => Promise<void>;
  user: any;
  onRefreshMetaCampaigns?: () => Promise<void>;
  isFetchingMetaCampaigns?: boolean;
}

export function CampaignModule({ 
  campaigns, 
  onCreateCampaign, 
  onUpdateCampaign, 
  onDeleteCampaign, 
  onUpdateStatus, 
  onSyncToMeta, 
  user,
  onRefreshMetaCampaigns,
  isFetchingMetaCampaigns = false
}: CampaignModuleProps) {
  const [showForm, setShowForm] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [isGeneratingBrief, setIsGeneratingBrief] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | Campaign['status']>('all');

  const filteredCampaigns = campaigns.filter(c => 
    statusFilter === 'all' || c.status === statusFilter
  );

  useEffect(() => {
    if (selectedCampaign && !campaigns.some(c => c.id === selectedCampaign.id)) {
      setSelectedCampaign(null);
    }
  }, [campaigns, selectedCampaign]);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    objective: 'OUTCOME_LEADS',
    budget: 50,
    budgetType: 'DAILY' as 'DAILY' | 'LIFETIME',
    locations: 'United States',
    interests: '',
    headline: '',
    body: '',
    cta: 'LEARN_MORE',
    adsets: [] as AdSet[],
    images: [] as string[]
  });

  const openCreateForm = () => {
    setFormMode('create');
    setFormData({
      name: '',
      objective: 'OUTCOME_LEADS',
      budget: 50,
      budgetType: 'DAILY',
      locations: 'United States',
      interests: '',
      headline: '',
      body: '',
      cta: 'LEARN_MORE',
      adsets: [],
      images: []
    });
    setShowForm(true);
  };

  const openEditForm = (campaign: Campaign) => {
    setFormMode('edit');
    setFormData({
      name: campaign.name,
      objective: campaign.objective,
      budget: campaign.budget,
      budgetType: campaign.budgetType,
      locations: campaign.targeting.locations[0] || '',
      interests: campaign.targeting.interests.join(', '),
      headline: campaign.creative.headline,
      body: campaign.creative.body,
      cta: campaign.creative.cta,
      adsets: campaign.adsets || [],
      images: campaign.images || []
    });
    setShowForm(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGeneratingBrief(true);
    try {
      // 1. Generate brief via API (only if creating OR if they want a re-brief)
      // For simplicity, we re-brief on every save to keep it accurate
      const res = await fetch('/api/campaigns/generate-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          objective: formData.objective,
          budget: formData.budget,
          budgetType: formData.budgetType,
          targeting: {
            locations: [formData.locations],
            interests: formData.interests.split(',').map(i => i.trim()),
            ageMin: 18,
            ageMax: 65,
            genders: ['ALL']
          },
          creative: {
            headline: formData.headline,
            body: formData.body,
            cta: formData.cta
          },
          adsets: formData.adsets,
          images: formData.images
        })
      });
      const data = await res.json();

      const campaignPayload = {
        name: formData.name,
        objective: formData.objective,
        budget: formData.budget,
        budgetType: formData.budgetType,
        targeting: {
          locations: [formData.locations],
          interests: formData.interests.split(',').map(i => i.trim()),
          ageMin: 18,
          ageMax: 65,
          genders: ['ALL']
        },
        creative: {
          headline: formData.headline,
          body: formData.body,
          cta: formData.cta
        },
        images: formData.images,
        adsets: formData.adsets,
        brief: data.brief || 'Brief generation failed.'
      };

      if (formMode === 'create') {
        await onCreateCampaign({
          ...campaignPayload,
          status: 'Draft',
        });
      } else if (selectedCampaign) {
        await onUpdateCampaign(selectedCampaign.id, campaignPayload);
        setSelectedCampaign({ ...selectedCampaign, ...campaignPayload } as Campaign);
      }

      setShowForm(false);
    } catch (e) {
      console.error(e);
      alert('Failed to save campaign');
    } finally {
      setIsGeneratingBrief(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Campaign Management</h2>
          <p className="text-slate-500 text-sm mt-1">Design and launch your Meta Ads campaigns with AI-powered strategy.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {onRefreshMetaCampaigns && (
            <button
              onClick={onRefreshMetaCampaigns}
              disabled={isFetchingMetaCampaigns}
              className="flex items-center gap-2 px-5 py-3 bg-white text-slate-700 border border-slate-200 rounded-xl font-bold shadow-sm hover:bg-slate-50 transition-all active:scale-95 disabled:opacity-60"
            >
              <RefreshCcw className={`w-4 h-4 ${isFetchingMetaCampaigns ? 'animate-spin' : ''}`} />
              Fetch from Ads Manager
            </button>
          )}
          <button 
            onClick={openCreateForm}
            className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition-all active:scale-95"
          >
            <Plus className="w-5 h-5" />
            New Campaign
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Campaign List */}
        <div className="lg:col-span-1 flex flex-col gap-4">
          {/* Status Tabs */}
          <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-xl">
            {(['all', 'Draft', 'Review Required', 'Approved'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setStatusFilter(tab)}
                className={`flex-1 px-2 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-tight transition-all ${
                  statusFilter === tab 
                    ? 'bg-white text-indigo-600 shadow-sm' 
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {tab === 'all' ? 'All' : tab === 'Review Required' ? 'In Review' : tab === 'Approved' ? 'Live' : tab}
              </button>
            ))}
          </div>

          <div className="flex-1 space-y-4 max-h-[600px] overflow-auto pr-2 custom-scrollbar">
            {filteredCampaigns.length === 0 ? (
              <div className="bg-white border-2 border-dashed border-slate-200 rounded-2xl p-8 text-center">
                <Rocket className="w-8 h-8 text-slate-200 mx-auto mb-3" />
                <p className="text-xs font-bold text-slate-400 tracking-widest uppercase">No {statusFilter !== 'all' ? statusFilter : ''} Campaigns</p>
              </div>
            ) : (
              filteredCampaigns.map(campaign => (
              <button
                key={campaign.id}
                onClick={() => setSelectedCampaign(campaign)}
                className={`w-full text-left p-4 rounded-2xl border transition-all ${selectedCampaign?.id === campaign.id ? 'bg-indigo-50 border-indigo-200 shadow-sm' : 'bg-white border-slate-200 hover:bg-slate-50'}`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${CAMPAIGN_STATUS_COLORS[campaign.status]}`}>
                    {campaign.status}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono italic">{new Date(campaign.createdAt).toLocaleDateString()}</span>
                </div>
                <h4 className="font-bold text-slate-900 text-sm truncate">{campaign.name}</h4>
                <p className="text-[10px] text-slate-500 mt-1 uppercase tracking-wider font-bold">{campaign.objective.replace('OUTCOME_', '')}</p>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Campaign Details / Dashboard */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden min-h-[500px] flex flex-col">
          {selectedCampaign ? (
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Tool Bar */}
              <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <h3 className="font-bold text-slate-900">{selectedCampaign.name}</h3>
                  <div className="w-1 h-1 bg-slate-300 rounded-full" />
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${CAMPAIGN_STATUS_COLORS[selectedCampaign.status]}`}>
                    {selectedCampaign.status}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center bg-slate-100 rounded-xl p-1 gap-1">
                    <button 
                      onClick={() => openEditForm(selectedCampaign)}
                      className="flex items-center gap-2 px-3 py-1.5 hover:bg-white rounded-lg text-slate-600 text-xs font-bold transition-all shadow-sm border border-transparent hover:border-slate-200"
                    >
                      <Settings className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button 
                      onClick={() => {
                        onDeleteCampaign(selectedCampaign.id);
                        setSelectedCampaign(null);
                      }}
                      className="flex items-center gap-2 px-3 py-1.5 hover:bg-red-500 hover:text-white rounded-lg text-red-500 text-xs font-bold transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                  <div className="w-px h-6 bg-slate-200 mx-1" />
                  {selectedCampaign.status === 'Draft' && (
                    <button 
                      onClick={() => onUpdateStatus(selectedCampaign.id, 'Review Required')}
                      className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-slate-800 transition-all"
                    >
                      Submit for Review
                    </button>
                  )}
                  {selectedCampaign.status === 'Review Required' && user?.uid === selectedCampaign.createdBy && (
                    <div className="flex gap-2">
                       <button 
                        onClick={() => onUpdateStatus(selectedCampaign.id, 'Approved')}
                        className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 transition-all"
                      >
                        Approve
                      </button>
                       <button 
                        onClick={() => onUpdateStatus(selectedCampaign.id, 'Rejected')}
                        className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs font-bold hover:bg-red-700 transition-all"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                  {selectedCampaign.status === 'Approved' && (
                    <button 
                      disabled={isSyncing}
                      className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold flex items-center gap-2 hover:bg-indigo-700 transition-all disabled:opacity-50"
                      onClick={async () => {
                        setIsSyncing(true);
                        try {
                          await onSyncToMeta(selectedCampaign);
                        } finally {
                          setIsSyncing(false);
                        }
                      }}
                    >
                      {isSyncing ? (
                        <RefreshCcw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Rocket className="w-3.5 h-3.5" />
                      )}
                      Sync to Meta (Draft)
                    </button>
                  )}
                </div>
              </div>

              {/* Main Content Areas */}
              <div className="flex-1 overflow-auto p-8 bg-white grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Strategic Brief */}
                <div className="space-y-6">
                   <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 bg-indigo-50 text-indigo-600 rounded-lg flex items-center justify-center">
                      <FileText className="w-4 h-4" />
                    </div>
                    <h4 className="font-bold text-slate-900">AI Strategic Brief</h4>
                  </div>
                  <div className="prose prose-sm prose-slate max-w-none border border-slate-100 rounded-2xl p-6 bg-slate-50/30">
                    <Markdown>{selectedCampaign.brief}</Markdown>
                  </div>
                </div>

                {/* Setup Details */}
                <div className="space-y-8">
                   {/* Targeting & AdSets Card */}
                   <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-amber-50 text-amber-600 rounded-lg flex items-center justify-center">
                        <Target className="w-4 h-4" />
                      </div>
                      <h4 className="font-bold text-slate-900">Targeting & AdSets</h4>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                        <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Locations</p>
                        <p className="text-sm font-semibold">{selectedCampaign.targeting.locations.join(', ')}</p>
                      </div>
                      <div className="p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                        <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Budget</p>
                        <p className="text-sm font-semibold text-indigo-600">${selectedCampaign.budget} / {selectedCampaign.budgetType}</p>
                      </div>
                      <div className="col-span-2 p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                        <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Interests</p>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {selectedCampaign.targeting.interests.map((interest, i) => (
                             <span key={i} className="px-2 py-0.5 bg-white border border-slate-200 rounded text-[10px] text-slate-600 font-medium">
                               {interest}
                             </span>
                          ))}
                        </div>
                      </div>
                      {selectedCampaign.adsets && selectedCampaign.adsets.length > 0 && (
                        <div className="col-span-2 space-y-2 mt-2">
                          <p className="text-[10px] font-bold text-slate-400 uppercase">Specific AdSets</p>
                          {selectedCampaign.adsets.map(adset => (
                            <div key={adset.id} className="p-3 rounded-lg border border-slate-100 bg-white flex justify-between items-center text-xs">
                              <span className="font-bold text-slate-700">{adset.name}</span>
                              <span className="text-indigo-600 font-medium">${adset.budget} / {adset.budgetType}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Creative Card */}
                   <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-emerald-50 text-emerald-600 rounded-lg flex items-center justify-center">
                        <Palette className="w-4 h-4" />
                      </div>
                      <h4 className="font-bold text-slate-900">Ad Creative Concept</h4>
                    </div>
                    <div className="p-6 rounded-2xl border border-slate-100 bg-slate-50/50 space-y-4 relative overflow-hidden group">
                      <div className="absolute top-4 right-4 text-[10px] font-bold text-slate-300 tracking-widest uppercase">Mockup View</div>
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-indigo-600">{selectedCampaign.creative.headline}</p>
                        <p className="text-sm text-slate-600 line-clamp-3">{selectedCampaign.creative.body}</p>
                      </div>
                      
                      {selectedCampaign.images && selectedCampaign.images.length > 0 ? (
                        <div className="grid grid-cols-2 gap-2">
                          {selectedCampaign.images.map((img, i) => (
                            <img 
                              key={i} 
                              src={img} 
                              alt="Ad Concept" 
                              className="w-full h-24 object-cover rounded-lg border border-slate-200"
                              referrerPolicy="no-referrer"
                            />
                          ))}
                        </div>
                      ) : (
                        <div className="w-full h-32 bg-slate-200 rounded-lg flex items-center justify-center border-2 border-dashed border-slate-300">
                          <Eye className="w-6 h-6 text-slate-400" />
                        </div>
                      )}
                      
                      <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-200">
                        <span className="text-[10px] font-bold text-slate-400 uppercase">{selectedCampaign.creative.cta.replace('_', ' ')}</span>
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center opacity-50">
              <TrendingUp className="w-16 h-16 text-slate-200 mb-6" />
              <h3 className="text-xl font-bold text-slate-900">Select a Campaign</h3>
              <p className="text-slate-500 max-w-sm mt-2">Manage your assets, review AI briefs, and approve marketing strategies for launch.</p>
            </div>
          )}
        </div>
      </div>

      {/* Campaign Form Modal */}
      <AnimatePresence>
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white w-full max-w-5xl h-[90vh] rounded-3xl shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center">
                    <Rocket className="text-white w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xl">{formMode === 'create' ? 'Draft Meta Campaign' : 'Edit Campaign'}</h3>
                    <p className="text-slate-500 text-xs mt-0.5 font-medium tracking-tight">AI will generate your strategic brief after submission</p>
                  </div>
                </div>
                <button onClick={() => setShowForm(false)} className="p-2 hover:bg-slate-100 rounded-xl transition-colors">
                  <X className="w-6 h-6 text-slate-400" />
                </button>
              </div>

              <form onSubmit={handleFormSubmit} className="flex-1 overflow-auto p-8 grid grid-cols-1 lg:grid-cols-2 gap-12">
                {/* Left Side: Goal & Targeting */}
                <div className="space-y-8">
                  <div className="space-y-6">
                    <h4 className="font-bold text-slate-900 flex items-center gap-2">
                       <Layout className="w-4 h-4 text-indigo-600" />
                       Basic Config
                    </h4>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Campaign Name</label>
                        <input 
                          required
                          type="text" 
                          placeholder="e.g. Q2 Real Estate Leads - Miami"
                          value={formData.name}
                          onChange={e => setFormData({...formData, name: e.target.value})}
                          className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                         <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Objective</label>
                          <select 
                            value={formData.objective}
                            onChange={e => setFormData({...formData, objective: e.target.value})}
                            className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all appearance-none"
                          >
                            <option value="OUTCOME_LEADS">Leads (Forms)</option>
                            <option value="OUTCOME_SALES">Sales/Conversions</option>
                            <option value="OUTCOME_AWARENESS">Awareness/Reach</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Budget Type</label>
                          <select 
                             value={formData.budgetType}
                             onChange={e => setFormData({...formData, budgetType: e.target.value as any})}
                             className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all appearance-none"
                          >
                            <option value="DAILY">Daily Budget</option>
                            <option value="LIFETIME">Lifetime Budget</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Budget Amount ($)</label>
                        <div className="relative">
                          <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                          <input 
                            type="number" 
                            value={formData.budget}
                            onChange={e => setFormData({...formData, budget: Number(e.target.value)})}
                            className="w-full h-12 pl-10 pr-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <h4 className="font-bold text-slate-900 flex items-center gap-2">
                       <Target className="w-4 h-4 text-indigo-600" />
                       Audience Targeting
                    </h4>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Locations</label>
                        <input 
                          type="text" 
                          placeholder="e.g. Miami, Florida"
                          value={formData.locations}
                          onChange={e => setFormData({...formData, locations: e.target.value})}
                          className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Interests (Comma separated)</label>
                        <textarea 
                          rows={3}
                          placeholder="Real Estate, Luxury, Investment, Relatability..."
                          value={formData.interests}
                          onChange={e => setFormData({...formData, interests: e.target.value})}
                          className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Side: Creative & AdSets */}
                <div className="space-y-8">
                  <div className="space-y-6">
                    <h4 className="font-bold text-slate-900 flex items-center gap-2">
                       <Palette className="w-4 h-4 text-indigo-600" />
                       Ad Creative
                    </h4>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Headline</label>
                        <input 
                          required
                          maxLength={40}
                          type="text" 
                          placeholder="Short, catchy headline..."
                          value={formData.headline}
                          onChange={e => setFormData({...formData, headline: e.target.value})}
                          className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Primary Text / Ad Copy</label>
                        <textarea 
                          required
                          rows={4}
                          placeholder="The main story that will sell the lead..."
                          value={formData.body}
                          onChange={e => setFormData({...formData, body: e.target.value})}
                          className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Ad Images (URLs, one per line)</label>
                        <textarea 
                          rows={3}
                          placeholder="https://example.com/image1.jpg&#10;https://example.com/image2.jpg"
                          value={formData.images.join('\n')}
                          onChange={e => setFormData({...formData, images: e.target.value.split('\n').filter(url => url.trim())})}
                          className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Call to Action</label>
                        <select 
                          value={formData.cta}
                          onChange={e => setFormData({...formData, cta: e.target.value})}
                          className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all appearance-none"
                        >
                          <option value="LEARN_MORE">Learn More</option>
                          <option value="GET_QUOTE">Get Quote</option>
                          <option value="SIGN_UP">Sign Up</option>
                          <option value="BOOK_NOW">Book Now</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* AdSets Section */}
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-slate-900 flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-indigo-600" />
                        AdSets
                      </h4>
                      <button 
                        type="button"
                        onClick={() => {
                          const newAdSet: AdSet = {
                            id: Math.random().toString(36).substr(2, 9),
                            name: `AdSet ${formData.adsets.length + 1}`,
                            budget: formData.budget,
                            budgetType: formData.budgetType,
                            targeting: {
                              locations: [formData.locations],
                              ageMin: 18,
                              ageMax: 65,
                              genders: ['ALL'],
                              interests: formData.interests.split(',').map(i => i.trim())
                            }
                          };
                          setFormData({...formData, adsets: [...formData.adsets, newAdSet]});
                        }}
                        className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest hover:text-indigo-700 transition-colors"
                      >
                        + Add Adset
                      </button>
                    </div>
                    
                    <div className="space-y-3">
                      {formData.adsets.length === 0 ? (
                        <div className="p-4 rounded-xl border border-dashed border-slate-200 text-center text-slate-400 text-xs py-8">
                          No specific adsets defined. Using campaign defaults.
                        </div>
                      ) : (
                        formData.adsets.map((adset, idx) => (
                          <div key={adset.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between group">
                            <div className="flex-1 min-w-0">
                              <input 
                                className="font-bold text-sm bg-transparent border-none p-0 outline-none w-full"
                                value={adset.name}
                                onChange={e => {
                                  const newAdsets = [...formData.adsets];
                                  newAdsets[idx].name = e.target.value;
                                  setFormData({...formData, adsets: newAdsets});
                                }}
                              />
                              <p className="text-[10px] text-slate-400 mt-0.5">${adset.budget} {adset.budgetType}</p>
                            </div>
                            <button 
                              type="button"
                              onClick={() => setFormData({...formData, adsets: formData.adsets.filter((_, i) => i !== idx)})}
                              className="p-2 opacity-0 group-hover:opacity-100 hover:bg-red-50 text-red-500 rounded-lg transition-all"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="pt-8 flex flex-col gap-4 sticky bottom-0 bg-white">
                    <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-2xl flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-indigo-600 shrink-0" />
                      <p className="text-[11px] text-indigo-800 font-medium">By submitting, Gemini AI will analyze your inputs and generate a comprehensive strategic brief to help you refine your meta ad strategy.</p>
                    </div>
                    <button 
                      type="submit"
                      disabled={isGeneratingBrief}
                      className="w-full h-14 bg-indigo-600 text-white rounded-2xl font-bold text-lg hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-100 flex items-center justify-center gap-3 disabled:opacity-50"
                    >
                      {isGeneratingBrief ? <RefreshCcw className="w-5 h-5 animate-spin" /> : <><Rocket className="w-5 h-5" /> {formMode === 'create' ? 'Generate Brief & Project' : 'Save Changes & Update Brief'}</>}
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
