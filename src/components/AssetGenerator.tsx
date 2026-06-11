/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  deleteDoc,
  doc 
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { User } from "firebase/auth";
import { Workspace, Campaign, GeneratedAsset } from "../types";
import { 
  Image as ImageIcon, 
  Sparkles, 
  Download, 
  Trash2, 
  Copy, 
  History, 
  Plus, 
  FileImage, 
  Info,
  Loader2,
  Check,
  FileText,
  PenTool,
  HelpCircle,
  TrendingDown,
  ExternalLink
} from "lucide-react";
import { toast } from "sonner";
import Markdown from "react-markdown";

interface AssetGeneratorProps {
  user: User;
  workspace: Workspace;
  campaigns: Campaign[];
}

export interface GeneratedCopy {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  tone: string;
  content: string;
  createdAt: string;
  createdBy: string;
}

export function AssetGenerator({ user, workspace, campaigns }: AssetGeneratorProps) {
  // Tabs: 'visuals' (for image generation) or 'copywriting' (for ad copies)
  const [activeTab, setActiveTab] = useState<"visuals" | "copywriting">("visuals");

  // Visuals Tab State
  const [prompt, setPrompt] = useState("");
  const [assetName, setAssetName] = useState("");
  const [aspectRatio, setAspectRatio] = useState("1:1");
  const [style, setStyle] = useState("photorealistic");
  const [imageModel, setImageModel] = useState("gemini-2.5-flash-image");
  const [useClaudeRefiner, setUseClaudeRefiner] = useState(false);
  const [claudeRefinerModel, setClaudeRefinerModel] = useState("claude-3-5-sonnet-latest");
  const [refinedPromptResult, setRefinedPromptResult] = useState<string | null>(null);
  const [selectedCampaignId, setSelectedCampaignId] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentResult, setCurrentResult] = useState<string | null>(null);
  const [savedAssets, setSavedAssets] = useState<GeneratedAsset[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Copywriting Tab State
  const [copyName, setCopyName] = useState("");
  const [copyPrompt, setCopyPrompt] = useState("");
  const [copyTone, setCopyTone] = useState("Professional");
  const [copyProvider, setCopyProvider] = useState<"gemini" | "claude">("gemini");
  const [copyModel, setCopyModel] = useState("gemini-3.5-flash");
  const [selectedCopyCampaignId, setSelectedCopyCampaignId] = useState("");
  const [isGeneratingCopy, setIsGeneratingCopy] = useState(false);
  const [currentCopyResult, setCurrentCopyResult] = useState<string | null>(null);
  const [savedCopies, setSavedCopies] = useState<GeneratedCopy[]>([]);

  // Real-time synchronization of saved assets for this workspace
  useEffect(() => {
    if (!workspace) return;
    
    const assetsRef = collection(db, "assets");
    const q = query(assetsRef, where("workspaceId", "==", workspace.id));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const assetsData: GeneratedAsset[] = [];
      snapshot.forEach((doc) => {
        assetsData.push({ id: doc.id, ...doc.data() } as GeneratedAsset);
      });
      assetsData.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setSavedAssets(assetsData);
    }, (error) => {
      console.error("Error loading assets:", error);
      toast.error("Failed to load assets: " + error.message);
    });

    return unsubscribe;
  }, [workspace]);

  // Real-time synchronization of saved copywriting briefs/structures
  useEffect(() => {
    if (!workspace) return;
    
    const copiesRef = collection(db, "copies");
    const q = query(copiesRef, where("workspaceId", "==", workspace.id));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const copiesData: GeneratedCopy[] = [];
      snapshot.forEach((doc) => {
        copiesData.push({ id: doc.id, ...doc.data() } as GeneratedCopy);
      });
      copiesData.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setSavedCopies(copiesData);
    }, (error) => {
      console.error("Error loading copies:", error);
      toast.error("Failed to load saved copies: " + error.message);
    });

    return unsubscribe;
  }, [workspace]);

  // Handle pre-populating prompt from a selected campaign (Visuals)
  useEffect(() => {
    if (selectedCampaignId) {
      const camp = campaigns.find(c => c.id === selectedCampaignId);
      if (camp) {
        const headline = camp.creative?.headline || "";
        const body = camp.creative?.body || "";
        const briefTopic = camp.brief ? camp.brief.split("\n")[0].replace(/[#*]/g, "").trim() : "";
        
        let builtPrompt = `Produce a highly engaging graphic. `;
        if (headline) builtPrompt += `Headline Concept: "${headline}". `;
        if (body) builtPrompt += `Ad Details: "${body}". `;
        if (briefTopic && briefTopic.length < 150) builtPrompt += `Topic Focus: "${briefTopic}". `;
        builtPrompt += `Commercial tier marketing visual.`;
        
        setPrompt(builtPrompt);
        setAssetName(`${camp.name} Visual Variant`);
      }
    }
  }, [selectedCampaignId, campaigns]);

  // Handle pre-populating context details from a selected campaign (Copywriting)
  useEffect(() => {
    if (selectedCopyCampaignId) {
      const camp = campaigns.find(c => c.id === selectedCopyCampaignId);
      if (camp) {
        let details = `Product/Service: ${camp.name}\nObjective context: ${camp.objective}\n`;
        if (camp.creative?.body) {
          details += `Original Core Message: "${camp.creative.body}"\n`;
        }
        if (camp.creative?.headline) {
          details += `Current Draft Title: "${camp.creative.headline}"`;
        }
        setCopyPrompt(details);
        setCopyName(`Ad Copy for ${camp.name}`);
      }
    }
  }, [selectedCopyCampaignId, campaigns]);

  // Handle Image generation and DB save
  const handleGenerateAndSave = async () => {
    if (!prompt.trim()) {
      toast.error("Please enter an image prompt or description.");
      return;
    }

    const finalName = assetName.trim() || `Visual-${Date.now().toString().slice(-4)}`;
    setIsGenerating(true);
    setCurrentResult(null);
    setRefinedPromptResult(null);

    try {
      const enrichedPrompt = `${prompt.trim()}, ${style} style, beautifully commercial grade visual layout, professional advertising aesthetic.`;
      
      const response = await fetch("/api/campaigns/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: enrichedPrompt,
          aspectRatio: aspectRatio,
          model: imageModel,
          useClaudeRefiner: useClaudeRefiner,
          claudeModel: claudeRefinerModel
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to generate image.");
      }

      const generatedImageUrl = data.imageUrl;
      setCurrentResult(generatedImageUrl);
      if (data.refinedPrompt) {
        setRefinedPromptResult(data.refinedPrompt);
      }

      // Save to Firebase Firestore immediately
      const newAsset: any = {
        workspaceId: workspace.id,
        name: finalName,
        prompt: prompt.trim(),
        aspectRatio: aspectRatio,
        style: style,
        imageUrl: generatedImageUrl,
        model: imageModel,
        createdAt: new Date().toISOString(),
        createdBy: user.displayName || user.email || "Unknown"
      };

      if (data.refinedPrompt) {
        newAsset.refinedPrompt = data.refinedPrompt;
      }

      await addDoc(collection(db, "assets"), newAsset);
      toast.success(`"${finalName}" creative successfully generated & recorded!`);
      
    } catch (e: any) {
      console.error(e);
      toast.error("Generation failed: " + e.message);
    } finally {
      setIsGenerating(false);
    }
  };

  // Handle Copywriting Text generating and DB save
  const handleGenerateCopy = async () => {
    if (!copyPrompt.trim()) {
      toast.error("Please provide some product/service descriptions to write of.");
      return;
    }

    const finalName = copyName.trim() || `Copy-${Date.now().toString().slice(-4)}`;
    setIsGeneratingCopy(true);
    setCurrentCopyResult(null);

    try {
      const response = await fetch("/api/campaigns/generate-copy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignName: finalName,
          description: copyPrompt.trim(),
          tone: copyTone,
          provider: copyProvider,
          model: copyModel
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to generate ad copy copy.");
      }

      setCurrentCopyResult(data.copy);

      // Save output structure to Firestore
      const newCopy = {
        workspaceId: workspace.id,
        name: finalName,
        description: copyPrompt.trim(),
        tone: copyTone,
        content: data.copy,
        provider: copyProvider,
        model: copyModel,
        createdAt: new Date().toISOString(),
        createdBy: user.displayName || user.email || "Unknown"
      };

      await addDoc(collection(db, "copies"), newCopy);
      toast.success(`"${finalName}" copy structure successfully crafted!`);

    } catch (e: any) {
      console.error(e);
      toast.error("Copy generation failed: " + e.message);
    } finally {
      setIsGeneratingCopy(false);
    }
  };

  const handleDeleteAsset = async (assetId: string, name: string) => {
    if (!confirm(`Are you sure you want to permanently delete "${name}" from space library?`)) return;
    try {
      await deleteDoc(doc(db, "assets", assetId));
      toast.success(`Deleted ${name}`);
    } catch (e: any) {
      toast.error("Failed to delete asset: " + e.message);
    }
  };

  const handleDeleteCopy = async (copyId: string, name: string) => {
    if (!confirm(`Are you sure you want to delete "${name}" copy from historical storage?`)) return;
    try {
      await deleteDoc(doc(db, "copies", copyId));
      toast.success(`Deleted saved ad copywriting entry "${name}"`);
    } catch (e: any) {
      toast.error("Failed to delete copy: " + e.message);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Copied to clipboard!");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const downloadImage = (base64Url: string, filename: string) => {
    const link = document.createElement("a");
    link.href = base64Url;
    link.download = `${filename.toLowerCase().replace(/\s+/g, "_")}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadCopyMarkdown = (content: string, filename: string) => {
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${filename.toLowerCase().replace(/\s+/g, "_")}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Downloaded copy suggestions as elegant .md file!");
  };

  return (
    <div className="space-y-6">
      
      {/* Tab Switcher */}
      <div className="flex border-b border-slate-200 bg-white p-1 rounded-xl shadow-xs inline-flex gap-1">
        <button
          onClick={() => setActiveTab("visuals")}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all ${
            activeTab === "visuals"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 hover:text-indigo-600 hover:bg-slate-50/70"
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          🌠 AI Graphic Creatives
        </button>
        <button
          onClick={() => setActiveTab("copywriting")}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all ${
            activeTab === "copywriting"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 hover:text-indigo-600 hover:bg-slate-50/70"
          }`}
        >
          <PenTool className="w-3.5 h-3.5" />
          ✍️ AI Copywriting Helper
        </button>
      </div>

      {activeTab === "visuals" ? (
        /* VISUAL ASSETS GENERATION WORKSPACE */
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Visual Panel Control Inputs */}
          <div className="md:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-5 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-indigo-50 border border-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900">AI Graphic Generation</h3>
                  <p className="text-[10px] text-slate-500">Produce visual ad banners powered by GenAI Image</p>
                </div>
              </div>

              {campaigns.length > 0 && (
                <div>
                  <label className="text-[9px] text-slate-400 mb-1 font-bold uppercase tracking-wider block">Context Prefill Target</label>
                  <select
                    value={selectedCampaignId}
                    onChange={(e) => setSelectedCampaignId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none transition-all text-slate-700"
                  >
                    <option value="">-- Choose to parse workspace campaign --</option>
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.objective})</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-[9px] text-slate-400 mb-1 font-bold uppercase tracking-wider block">Asset File Name</label>
                <input 
                  type="text"
                  placeholder="e.g. Summer Special Post Visual"
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none transition-all text-slate-700"
                />
              </div>

              <div>
                <label className="text-[9px] text-slate-400 mb-1 font-bold uppercase tracking-wider block">Image Prompt (Descriptive Scene)</label>
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="A sleek, close-up photograph of a professional cold brew can sitting on a warm wooden table during sunset. Warm amber colors, ambient bokeh background, professional depth of field..."
                  rows={4}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none transition-all resize-none text-slate-700 leading-relaxed"
                />
              </div>

              <div>
                <label className="text-[9px] text-slate-400 mb-1 font-bold uppercase tracking-wider block">Image Generation Model</label>
                <select
                  value={imageModel}
                  onChange={(e) => setImageModel(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none transition-all text-slate-700"
                >
                  <optgroup label="Standard Models (Fast / Standard Tier)">
                    <option value="gemini-2.5-flash-image">Gemini 2.5 Flash Image (Fast & Reliable)</option>
                  </optgroup>
                  <optgroup label="Bing Image Creator & OpenAI DALL-E">
                    <option value="bing-dall-e-3">Bing Image Creator (Azure DALL-E 3)</option>
                    <option value="dall-e-3">OpenAI DALL-E 3 (High Detail & Composition)</option>
                    <option value="dall-e-2">OpenAI DALL-E 2 (Fast Classic)</option>
                  </optgroup>
                  <optgroup label="Premium Imagen Models">
                    <option value="imagen-4.0-generate-001">Imagen 4.0 Pro (High-Fidelity Canvas)</option>
                  </optgroup>
                  <optgroup label="High Quality Custom Formats (Requires Billing)">
                    <option value="gemini-3.1-flash-image">Gemini 3.1 Flash Image (512px–4K High-Res)</option>
                    <option value="gemini-3-pro-image">Gemini 3 Pro Image (Advanced Creative Scene)</option>
                  </optgroup>
                </select>
              </div>

              {/* Claude Refinement Integration block */}
              <div className="bg-amber-50/50 border border-amber-200/50 rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-amber-900 flex items-center gap-1">
                    ✨ Use Claude Prompt Architect
                  </span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useClaudeRefiner}
                      onChange={(e) => setUseClaudeRefiner(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-8 h-4 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-amber-600"></div>
                  </label>
                </div>
                
                {useClaudeRefiner ? (
                  <div className="space-y-1.5 transition-all">
                    <p className="text-[10px] text-amber-700/90 leading-normal">
                      Claude will rewrite & expand your visual description into a gorgeous advertising aesthetic recipe prior to image rendering.
                    </p>
                    <div>
                      <select
                        value={claudeRefinerModel}
                        onChange={(e) => setClaudeRefinerModel(e.target.value)}
                        className="w-full px-2 py-1 bg-white border border-amber-200 rounded text-[10px] outline-none text-slate-700 font-mono"
                      >
                        <option value="claude-3-5-sonnet-latest">claude-3-5-sonnet</option>
                        <option value="claude-3-5-haiku-latest">claude-3-5-haiku</option>
                      </select>
                    </div>
                  </div>
                ) : (
                  <p className="text-[9px] text-slate-400">Generate directly using standard Gemini/Imagen prompt parameters.</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[9px] text-slate-400 mb-1 font-bold uppercase tracking-wider block">Aspect Ratio</label>
                  <select
                    value={aspectRatio}
                    onChange={(e) => setAspectRatio(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none transition-all text-slate-700"
                  >
                    <option value="1:1">1:1 (Square - Feed)</option>
                    <option value="16:9">16:9 (Landscape - Video)</option>
                    <option value="9:16">9:16 (Portrait - Stories)</option>
                    <option value="4:3">4:3 (Traditional Ads)</option>
                    <option value="3:4">3:4 (Vertical Card - Feed)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[9px] text-slate-400 mb-1 font-bold uppercase tracking-wider block">Creative Theme / Style</label>
                  <select
                    value={style}
                    onChange={(e) => setStyle(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none transition-all text-slate-700"
                  >
                    <option value="photorealistic">Photorealistic</option>
                    <option value="minimalist text-led">Minimalist & Clean</option>
                    <option value="flat vector design">Flat Vector Art</option>
                    <option value="high contrast isometric 3D">Isometric 3D Render</option>
                    <option value="neon cyberpunk glowing colors">Neon Cyberpunk</option>
                    <option value="clean vector glassmorphism style">Glassmorphism Tech</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <button
                onClick={handleGenerateAndSave}
                disabled={isGenerating || !prompt.trim()}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 rounded-xl text-xs font-bold transition-all active:scale-95 flex items-center justify-center gap-2"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Generating & Storing...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    Generate Graphic Creative
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Visual Canvas Output Screen */}
          <div className="md:col-span-7 bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col min-h-[350px]">
            <p className="text-[9px] text-slate-400 mb-2 font-bold uppercase tracking-wider">Live Visual Canvas</p>
            
            <div className="flex-1 border-2 border-dashed border-slate-100 bg-slate-50/50 rounded-lg flex items-center justify-center relative p-5 overflow-hidden">
              {isGenerating ? (
                <div className="text-center space-y-3 z-10">
                  <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mx-auto" />
                  <div>
                    <p className="text-xs font-semibold text-slate-700">Gemini is rendering your creative visual...</p>
                    <p className="text-[10px] text-slate-400 mt-1 max-w-sm">Generating premium marketing asset from descriptors and saving in database storage</p>
                  </div>
                </div>
              ) : currentResult ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3">
                  <div className="max-h-[280px] w-full flex items-center justify-center rounded-lg overflow-hidden shadow-xs bg-white border border-slate-100">
                    <img 
                      src={currentResult} 
                      alt={assetName || "Generated Asset"} 
                      referrerPolicy="no-referrer"
                      className="max-h-[260px] object-contain transition-all duration-300"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => downloadImage(currentResult, assetName || "generated_creative")}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white rounded-lg text-[10px] font-bold hover:bg-slate-800 transition-all"
                    >
                      <Download className="w-3 h-3" /> Download JPEG
                    </button>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(currentResult, "current_vis")}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[10px] font-bold transition-all"
                    >
                      {copiedId === "current_vis" ? <Check className="w-3 h-3 text-green-600" /> : <Copy className="w-3 h-3" />}
                      Copy URI String
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center p-6 text-slate-400">
                  <ImageIcon className="w-10 h-10 mx-auto text-slate-300 mb-2.5" />
                  <p className="text-xs font-semibold text-slate-500">Your Generated Visual Preview</p>
                  <p className="text-[10px] text-slate-400 mt-1 max-w-xs mx-auto">Fill visual prompt specifications, choose your aspect ratio, and click Create.</p>
                </div>
              )}
            </div>

            {refinedPromptResult && (
              <div className="mt-4 bg-amber-50/40 border border-amber-200/50 rounded-lg p-3 space-y-1.5 animate-fadeIn select-all">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-amber-800 text-[9px] uppercase tracking-wider block">✨ Claude Prompt Architect Expanded Script</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(refinedPromptResult);
                      toast.success("Claude prompt copied to clipboard!");
                    }}
                    className="text-[9px] text-amber-700 hover:text-amber-900 font-bold transition-all underline"
                  >
                    Copy Script
                  </button>
                </div>
                <p className="text-slate-700 font-mono text-[10px] break-words bg-white/60 p-2 rounded border border-amber-100/50 uppercase-none leading-relaxed">{refinedPromptResult}</p>
              </div>
            )}
          </div>

          {/* Saved Visual Asset Library Storage */}
          <div className="col-span-12 bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-indigo-600" />
                <span className="font-bold text-xs tracking-tight">Saved Graphic Creatives Library ({savedAssets.length})</span>
              </div>
              <span className="text-[9px] bg-slate-50 text-slate-500 border border-slate-200/60 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">Firestore Collection: `assets`</span>
            </div>

            {savedAssets.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <FileImage className="w-8 h-8 mx-auto text-slate-200 mb-2" />
                <p className="text-xs font-medium">No graphic assets saved in database storage yet.</p>
                <p className="text-[10px] text-slate-400">Generations save automatically directly inside Firestore.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {savedAssets.map((asset) => (
                  <div 
                    key={asset.id} 
                    className="group border border-slate-200 rounded-lg overflow-hidden flex flex-col bg-white hover:shadow-xs transition-all relative"
                  >
                    <div className="aspect-square bg-slate-50 border-b border-slate-100 relative overflow-hidden flex items-center justify-center">
                      <img 
                        src={asset.imageUrl} 
                        alt={asset.name} 
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300"
                      />
                      
                      {/* Interactive hover controls */}
                      <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <button
                          onClick={() => downloadImage(asset.imageUrl, asset.name)}
                          title="Download Image"
                          className="p-1.5 bg-white rounded-lg text-slate-800 hover:bg-slate-100 transition-all shadow-xs"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => copyToClipboard(asset.imageUrl, asset.id)}
                          title="Copy Base64 Data URI"
                          className="p-1.5 bg-white rounded-lg text-slate-800 hover:bg-slate-100 transition-all shadow-xs"
                        >
                          {copiedId === asset.id ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          onClick={() => handleDeleteAsset(asset.id, asset.name)}
                          title="Delete permanently"
                          className="p-1.5 bg-red-600 rounded-lg text-white hover:bg-red-700 transition-all shadow-xs"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="p-2.5 space-y-1 bg-white flex-1 flex flex-col justify-between">
                      <div>
                        <h4 className="text-[11px] font-bold text-slate-800 truncate" title={asset.name}>{asset.name}</h4>
                        <div className="flex justify-between items-center text-[8px] text-slate-400 font-mono">
                          <span>{asset.aspectRatio}</span>
                          <span className="italic">{asset.style}</span>
                        </div>
                        <div className="flex flex-wrap gap-1 items-center">
                          {(asset as any).model && (
                            <div className="text-[8px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded border border-indigo-100/40 font-mono font-bold w-fit mt-1 transform scale-90 origin-left">
                              {(asset as any).model}
                            </div>
                          )}
                          {(asset as any).refinedPrompt && (
                            <div className="text-[8px] bg-amber-50 text-amber-800 px-1.5 py-0.5 rounded border border-amber-200/50 font-mono font-bold w-fit mt-1 transform scale-90 origin-left" title={(asset as any).refinedPrompt}>
                              CLAUDE REFINED
                            </div>
                          )}
                        </div>
                        <p className="text-[9px] text-slate-500 line-clamp-2 h-6 mt-1 leading-normal" title={asset.prompt}>{asset.prompt}</p>
                      </div>
                      <div className="pt-2 border-t border-slate-50 flex justify-between items-center text-[8px] text-slate-400">
                        <span className="truncate max-w-[55px]">by: {asset.createdBy.split("@")[0]}</span>
                        <span>{new Date(asset.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* AD COPYWRITING GENERATION WORKSPACE */
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Copywriter Panel Control Inputs */}
          <div className="md:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-5 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-emerald-50 border border-emerald-100 text-emerald-600 rounded-lg flex items-center justify-center">
                  <PenTool className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900">AI Copywriting Assigner</h3>
                  <p className="text-[10px] text-slate-500">Draft high-conversion headlines, body texts & CTAs</p>
                </div>
              </div>

              {campaigns.length > 0 && (
                <div>
                  <label className="text-[9px] text-slate-400 mb-1 font-bold uppercase tracking-wider block">Campaign Context Parser</label>
                  <select
                    value={selectedCopyCampaignId}
                    onChange={(e) => setSelectedCopyCampaignId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none transition-all text-slate-700"
                  >
                    <option value="">-- Choose to parse workspace campaign --</option>
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.objective})</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-[9px] text-slate-400 mb-1 font-bold uppercase tracking-wider block">Draft Entry Title</label>
                <input 
                  type="text"
                  placeholder="e.g. Zahab Coffee Promo Copy"
                  value={copyName}
                  onChange={(e) => setCopyName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none transition-all text-slate-700"
                />
              </div>

              <div>
                <label className="text-[9px] text-slate-400 mb-1 font-bold uppercase tracking-wider block">Product/Service/Promo Information</label>
                <textarea
                  value={copyPrompt}
                  onChange={(e) => setCopyPrompt(e.target.value)}
                  placeholder="Introduce the product or service here. Describe key benefits, special discount pricing, call-to-actions, and pain points resolved..."
                  rows={4}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none transition-all resize-none text-slate-700 leading-relaxed"
                />
              </div>

              <div>
                <label className="text-[9px] text-slate-400 mb-1 font-bold uppercase tracking-wider block">Target Copy Tone</label>
                <select
                  value={copyTone}
                  onChange={(e) => setCopyTone(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none transition-all text-slate-700"
                >
                  <option value="Professional & Confident">Professional & Confident</option>
                  <option value="Casual & Friendly">Casual, Friendly & Relatable</option>
                  <option value="Direct Response click-focused">Direct Response (Punchy/FOMO)</option>
                  <option value="Witty & Smart">Witty, Smart & Fun</option>
                  <option value="Pain-Agitate-Solve marketing framework">Problem-Solver (PAS Structure)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[9px] text-slate-400 mb-1 font-bold uppercase tracking-wider block">Copywriter AI Provider</label>
                  <select
                    value={copyProvider}
                    onChange={(e) => {
                      const val = e.target.value as "gemini" | "claude";
                      setCopyProvider(val);
                      if (val === "claude") {
                        setCopyModel("claude-3-5-sonnet-latest");
                      } else {
                        setCopyModel("gemini-3.5-flash");
                      }
                    }}
                    className="w-full px-3 py-2 bg-indigo-50/50 border border-indigo-200 text-slate-800 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none transition-all font-bold"
                  >
                    <option value="gemini">Google Gemini AI</option>
                    <option value="claude">Anthropic Claude</option>
                  </select>
                </div>

                <div>
                  <label className="text-[9px] text-slate-400 mb-1 font-bold uppercase tracking-wider block">Model Version</label>
                  <select
                    value={copyModel}
                    onChange={(e) => setCopyModel(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none transition-all text-slate-700 font-mono"
                  >
                    {copyProvider === "gemini" ? (
                      <>
                        <option value="gemini-3.5-flash">gemini-3.5-flash (Standard)</option>
                        <option value="gemini-3.1-pro-preview">gemini-3.1-pro-preview (Advanced)</option>
                      </>
                    ) : (
                      <>
                        <option value="claude-3-5-sonnet-latest">claude-3-5-sonnet (Recom.)</option>
                        <option value="claude-3-5-haiku-latest">claude-3-5-haiku (Fast)</option>
                        <option value="claude-3-opus-latest">claude-3-opus (Pro Reasoning)</option>
                      </>
                    )}
                  </select>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <button
                onClick={handleGenerateCopy}
                disabled={isGeneratingCopy || !copyPrompt.trim()}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 rounded-xl text-xs font-bold transition-all active:scale-95 flex items-center justify-center gap-2"
              >
                {isGeneratingCopy ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Generating copy structures...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    Generate Ad Copy Pack
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Copywriter Markdown Output Screen */}
          <div className="md:col-span-7 bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col min-h-[350px]">
            <p className="text-[9px] text-slate-400 mb-2 font-bold uppercase tracking-wider">Generated Copy structures</p>
            
            <div className="flex-1 border-2 border-slate-100 bg-slate-50/50 rounded-lg relative overflow-y-auto max-h-[350px] p-5">
              {isGeneratingCopy ? (
                <div className="h-full flex items-center justify-center text-center">
                  <div className="space-y-3">
                    <Loader2 className="w-8 h-8 text-emerald-600 animate-spin mx-auto" />
                    <div>
                      <p className="text-xs font-semibold text-slate-700">Writing ad variations...</p>
                      <p className="text-[10px] text-slate-400 mt-1 max-w-sm">Generating high converting variations using Gemini AI copywriting models</p>
                    </div>
                  </div>
                </div>
              ) : currentCopyResult ? (
                <div className="space-y-4">
                  {/* Copy toolbar controls */}
                  <div className="flex justify-end gap-2 border-b border-slate-200 pb-2">
                    <button
                      type="button"
                      onClick={() => copyToClipboard(currentCopyResult, "current_copy")}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white rounded-lg text-[10px] font-bold hover:bg-slate-800 transition-all font-sans"
                    >
                      {copiedId === "current_copy" ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                      Copy Copywright Suggesters
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadCopyMarkdown(currentCopyResult, copyName || "ad_copy_variations")}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[10px] font-bold transition-all"
                    >
                      <Download className="w-3 h-3" /> Download .MD
                    </button>
                  </div>

                  {/* Rendered Copy Details */}
                  <div className="prose prose-slate max-w-none text-xs text-slate-700 space-y-4 font-sans select-text">
                    <Markdown
                      components={{
                        h1: ({ ...props }) => <h1 className="text-sm font-extrabold text-slate-900 border-b border-slate-100 pb-1.5 mt-4 mb-2 first:mt-0" {...props} />,
                        h2: ({ ...props }) => <h2 className="text-xs font-bold text-slate-800 mt-3 mb-1.5" {...props} />,
                        h3: ({ ...props }) => <h3 className="text-xs font-semibold text-slate-700 mt-2.5 mb-1" {...props} />,
                        p: ({ ...props }) => <p className="text-xs leading-relaxed text-slate-600 mb-2 leading-relaxed" {...props} />,
                        ul: ({ ...props }) => <ul className="list-disc list-inside space-y-1 mb-3 text-slate-600 pl-2" {...props} />,
                        ol: ({ ...props }) => <ol className="list-decimal list-inside space-y-1 mb-3 text-slate-600 pl-2" {...props} />,
                        li: ({ ...props }) => <li className="text-xs leading-relaxed" {...props} />,
                        strong: ({ ...props }) => <strong className="font-bold text-slate-900" {...props} />,
                        code: ({ ...props }) => <code className="bg-slate-50 border border-slate-100 rounded px-1 py-0.5 font-mono text-[10px] text-indigo-600" {...props} />,
                        hr: () => <hr className="border-t border-slate-100 my-4" />
                      }}
                    >
                      {currentCopyResult}
                    </Markdown>
                  </div>
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
                  <FileText className="w-10 h-10 mx-auto text-slate-300 mb-2.5" />
                  <p className="text-xs font-semibold text-slate-500">Your Copywriting Preview</p>
                  <p className="text-[10px] text-slate-400 mt-1 max-w-xs mx-auto">Input brief points or link a campaign and click Create to draft variations.</p>
                </div>
              )}
            </div>
          </div>

          {/* Saved Ad Copy History Display block */}
          <div className="col-span-12 bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-emerald-600" />
                <span className="font-bold text-xs tracking-tight">Saved Ad Copy Suggestions ({savedCopies.length})</span>
              </div>
              <span className="text-[9px] bg-slate-50 text-slate-500 border border-slate-200/60 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">Firestore Collection: `copies`</span>
            </div>

            {savedCopies.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <FileText className="w-8 h-8 mx-auto text-slate-200 mb-2" />
                <p className="text-xs font-medium">No copywriting assets saved on Workspace Firestore yet.</p>
                <p className="text-[10px] text-slate-400">Successfully generated copy packages save automatically inside database.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {savedCopies.map((copy) => (
                  <div 
                    key={copy.id}
                    className="border border-slate-200 rounded-lg p-4 bg-white flex flex-col justify-between hover:shadow-xs transition-all relative overflow-hidden space-y-3"
                  >
                    <div>
                      <div className="flex justify-between items-start gap-4">
                        <div>
                          <h4 className="text-[11px] font-bold text-slate-800 line-clamp-1">{copy.name}</h4>
                          <div className="flex flex-wrap gap-1 items-center mt-1">
                            <span className="text-[9px] px-1.5 py-0.5 bg-emerald-50 text-emerald-700 font-mono rounded inline-block">{copy.tone}</span>
                            {(copy as any).provider && (
                              <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold inline-block ${
                                (copy as any).provider === "claude" ? "bg-amber-50 text-amber-800 border border-amber-200/50" : "bg-indigo-50 text-indigo-700 border border-indigo-100"
                              }`}>
                                {((copy as any).provider as string).toUpperCase()}: {((copy as any).model as string || "").replace("-latest", "")}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => copyToClipboard(copy.content, copy.id)}
                            title="Copy Copy SUGGESTION to clipboard"
                            className="p-1 bg-slate-50 border border-slate-200 text-slate-600 hover:text-indigo-600 rounded"
                          >
                            {copiedId === copy.id ? <Check className="w-3 h-3 text-green-600" /> : <Copy className="w-3 h-3" />}
                          </button>
                          <button
                            onClick={() => downloadCopyMarkdown(copy.content, copy.name)}
                            title="Download markdown suggestion file"
                            className="p-1 bg-slate-50 border border-slate-200 text-slate-600 hover:text-indigo-600 rounded"
                          >
                            <Download className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => handleDeleteCopy(copy.id, copy.name)}
                            title="Delete entry"
                            className="p-1 bg-red-50 border border-red-100 text-red-600 hover:bg-red-100 rounded"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {/* Display preview clip */}
                      <div className="mt-3 bg-slate-50/50 p-2.5 rounded border border-slate-100 max-h-[140px] overflow-y-auto select-text text-[10px] text-slate-600 leading-relaxed font-sans prose prose-slate">
                        <Markdown
                          components={{
                            h1: ({ ...props }) => <h1 className="text-[10px] font-bold text-slate-800 mt-2 border-b border-slate-100 pb-0.5" {...props} />,
                            p: ({ ...props }) => <p className="text-[10px] mb-1.5" {...props} />,
                            li: ({ ...props }) => <li className="text-[10px]" {...props} />
                          }}
                        >
                          {copy.content}
                        </Markdown>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex justify-between items-center text-[8px] text-slate-400">
                      <span className="truncate max-w-[120px]">by: {copy.createdBy}</span>
                      <span>{new Date(copy.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* API Configuration Help Alert */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex gap-3 text-xs text-slate-600">
        <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-slate-800 text-[10px] uppercase tracking-wider">Troubleshooting & Configuration FAQ</p>
          <p className="text-[11px] leading-relaxed">
            The **AI Copywriting Helper** uses free-tier text generation models which work immediately with standard workspace setups.
            The **AI Graphic Generator** uses high-power models which may require upgraded Gemini access. If you receive image generation errors, please make sure your premium key details are correctly listed inside **Settings &gt; Secrets**.
          </p>
        </div>
      </div>

    </div>
  );
}
