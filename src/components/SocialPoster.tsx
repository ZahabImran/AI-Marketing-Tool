/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  Share2, 
  Plus, 
  Trash, 
  Check, 
  Image as ImageIcon, 
  FileText, 
  Sparkles, 
  Facebook, 
  ExternalLink, 
  AlertTriangle, 
  Loader2,
  Calendar,
  Layers,
  HelpCircle
} from "lucide-react";
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  setDoc,
  doc, 
  deleteDoc,
  getDocs
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { User } from "firebase/auth";
import { Workspace, SocialPost, GeneratedAsset } from "../types";
import * as api from "../services/api";
import { toast } from "sonner";
import { motion, AnimatePresence } from "motion/react";

interface SocialPosterProps {
  user: User;
  workspace: Workspace;
  metaToken: string | null;
  pages: any[];
  defaultPageId?: string;
}

export function SocialPoster({ user, workspace, metaToken, pages, defaultPageId = "61590373381605" }: SocialPosterProps) {
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [assets, setAssets] = useState<GeneratedAsset[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);

  // Form State
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [postType, setPostType] = useState<"text" | "image">("text");
  const [customImageUrl, setCustomImageUrl] = useState("");
  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [base64Image, setBase64Image] = useState<string | null>(null);
  const [selectedPageId, setSelectedPageId] = useState(defaultPageId);
  const [customPageId, setCustomPageId] = useState(defaultPageId);
  const [useCustomPage, setUseCustomPage] = useState(true);
  const [manualPageToken, setManualPageToken] = useState("");
  
  // Tags State
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [isGeneratingTags, setIsGeneratingTags] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  // Load social posts from Firestore
  useEffect(() => {
    if (!workspace) return;
    setLoadingPosts(true);
    const q = query(
      collection(db, "socialPosts"), 
      where("workspaceId", "==", workspace.id)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const postsData: SocialPost[] = [];
      snapshot.forEach((doc) => {
        postsData.push({ id: doc.id, ...doc.data() } as SocialPost);
      });
      setPosts(postsData.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setLoadingPosts(false);
    }, (error) => {
      console.error("Error loading social posts:", error);
      setLoadingPosts(false);
    });

    return () => unsubscribe();
  }, [workspace]);

  // Load generated assets for the image selector
  useEffect(() => {
    if (!workspace) return;
    const q = query(
      collection(db, "generatedAssets"),
      where("workspaceId", "==", workspace.id)
    );
    getDocs(q).then((snapshot) => {
      const assetsData: GeneratedAsset[] = [];
      snapshot.forEach((doc) => {
        assetsData.push({ id: doc.id, ...doc.data() } as GeneratedAsset);
      });
      setAssets(assetsData);
    }).catch((err) => {
      console.error("Error loading generated assets:", err);
    });
  }, [workspace]);

  // Handle Tag Addition
  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTag = tagInput.trim().replace(/^#+/, "");
    if (!cleanTag) return;
    const finalTag = `#${cleanTag}`;
    if (!tags.includes(finalTag)) {
      setTags([...tags, finalTag]);
    }
    setTagInput("");
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(t => t !== tagToRemove));
  };

  // AI Tagging Generator
  const handleAiAutoTag = async () => {
    if (!content.trim()) {
      toast.warning("Please enter some post content first so the AI can analyze it!");
      return;
    }
    setIsGeneratingTags(true);
    try {
      const generatedTags = await api.suggestTags(content);
      if (generatedTags.length === 0) {
        toast.info("AI suggested no extra tags for this post.");
      } else {
        // Merge suggested tags with unique checking
        const existingSet = new Set(tags);
        generatedTags.forEach((t: string) => existingSet.add(t));
        setTags(Array.from(existingSet));
        toast.success(`Success! Suggested ${generatedTags.length} hashtags added.`);
      }
    } catch (err: any) {
      toast.error("Failed to generate tags: " + err.message);
    } finally {
      setIsGeneratingTags(false);
    }
  };

  // Handle local file uploads
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Invalid file: Please upload an image file.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setBase64Image(reader.result as string);
      setSelectedAssetId("");
      setCustomImageUrl("");
      toast.success(`Image "${file.name}" loaded successfully.`);
    };
    reader.readAsDataURL(file);
  };

  // Determine which image URL to actually use
  const getActiveImageUrl = () => {
    if (base64Image) return base64Image;
    if (customImageUrl) return customImageUrl;
    if (selectedAssetId) {
      const asset = assets.find(a => a.id === selectedAssetId);
      return asset ? asset.imageUrl : "";
    }
    return "";
  };

  // Format content for preview / publish (combining content and tags)
  const getFullContent = () => {
    const tagSuffix = tags.join(" ");
    return tagSuffix ? `${content}\n\n${tagSuffix}` : content;
  };

  // Create / Save a social post local draft
  const handleSaveDraft = async () => {
    if (!title.trim() || !content.trim()) {
      toast.warning("Title and content are required to save a draft.");
      return;
    }

    const newPostId = "post_" + Date.now();
    const mediaUrl = postType === "image" ? getActiveImageUrl() : undefined;

    const postData: Partial<SocialPost> = {
      id: newPostId,
      workspaceId: workspace.id,
      title: title.trim(),
      content: content.trim(),
      tags,
      type: postType,
      mediaUrl,
      fbPageId: useCustomPage ? customPageId.trim() : selectedPageId,
      status: "draft",
      createdAt: new Date().toISOString(),
      createdBy: user.uid
    };

    try {
      await setDoc(doc(db, "socialPosts", newPostId), postData);
      toast.success(`Draft "${title}" saved to database.`);
      resetForm();
    } catch (e: any) {
      toast.error("Failed to save draft in Firestore: " + e.message);
    }
  };

  // Reset form
  const resetForm = () => {
    setTitle("");
    setContent("");
    setTags([]);
    setBase64Image(null);
    setCustomImageUrl("");
    setSelectedAssetId("");
    setPostType("text");
  };

  // Handle Publish directly to Meta Page Feed
  const handlePublishPost = async () => {
    if (!content.trim()) {
      toast.warning("Please write some post content first.");
      return;
    }

    // Determine Page details
    const targetPageId = useCustomPage ? customPageId.trim() : selectedPageId;
    if (!targetPageId) {
      toast.error("Please enter or select a Target Facebook Page ID.");
      return;
    }

    // Retrieve active access token
    let tokenToUse = "";
    if (useCustomPage) {
      tokenToUse = manualPageToken.trim() || metaToken || "";
    } else {
      const foundPage = pages.find(p => p.id === selectedPageId);
      tokenToUse = foundPage?.access_token || metaToken || "";
    }

    if (!tokenToUse) {
      toast.error("A valid Access Token is required to post on a Facebook Page. Please configure Meta logins or type your Page Token.");
      return;
    }

    setIsPublishing(true);
    const mediaUrl = postType === "image" ? getActiveImageUrl() : undefined;
    const fullMessage = getFullContent();

    const publishToastId = toast.loading(`Publishing post to Facebook Page ${targetPageId}...`);

    try {
      const response = await api.publishSocialPost({
        pageId: targetPageId,
        accessToken: tokenToUse,
        type: postType,
        message: fullMessage,
        mediaUrl
      });

      if (response.success) {
        toast.dismiss(publishToastId);
        toast.success("Hooray! Post published to Facebook successfully!", {
          description: `Post ID: ${response.postId}`
        });

        // Save a permanent socialPost audit record in Firestore
        const newPostId = "post_" + Date.now();
        const auditData: SocialPost = {
          id: newPostId,
          workspaceId: workspace.id,
          title: title.trim() || `Published Post - ${new Date().toLocaleDateString()}`,
          content: content.trim(),
          tags,
          type: postType,
          mediaUrl,
          fbPageId: targetPageId,
          fbPostId: response.postId,
          status: "published",
          publishedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          createdBy: user.uid
        };

        await setDoc(doc(db, "socialPosts", newPostId), auditData);
        resetForm();
      } else {
        throw new Error(response.message || "Failed to publish.");
      }
    } catch (e: any) {
      toast.dismiss(publishToastId);
      console.error("Publishing failed:", e);
      toast.error("Publishing Failed", {
        description: e.message || "Network issue, please verify credentials."
      });

      // Save a local record as failed so the user can easily see and retry later
      const newPostId = "post_" + Date.now();
      const errorAuditData: SocialPost = {
        id: newPostId,
        workspaceId: workspace.id,
        title: title.trim() || `Failed Publish - ${new Date().toLocaleDateString()}`,
        content: content.trim(),
        tags,
        type: postType,
        mediaUrl,
        fbPageId: targetPageId,
        status: "failed",
        errorMessage: e.message || "Unknown publishing error",
        createdAt: new Date().toISOString(),
        createdBy: user.uid
      };
      await setDoc(doc(db, "socialPosts", newPostId), errorAuditData).catch(console.error);
    } finally {
      setIsPublishing(false);
    }
  };

  // Delete social post record
  const handleDeletePostRecord = async (postId: string) => {
    if (!window.confirm("Delete this social post history record? This will not remove the post from your live Facebook account.")) return;

    try {
      await deleteDoc(doc(db, "socialPosts", postId));
      toast.success("Post record removed from history log.");
    } catch (e: any) {
      toast.error("Failed to delete record: " + e.message);
    }
  };

  // Quick helper to insert template content for demo posting
  const handleQuickLoadTemplate = () => {
    setTitle("Grand Opening Promotion");
    setContent("Announcing the launch of our newest Campaign! 🚀 We can't wait to help you automate leads, convert customers, and master your marketing targets.");
    setTags(["#BusinessTech", "#LeadGen", "#FastGrowth", "#MarketingSuccess"]);
    setPostType("text");
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-16">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Share2 className="text-indigo-600 w-8 h-8" />
            Social Media Posting
          </h1>
          <p className="text-slate-500 mt-1">
            Publish written updates and stunning graphics to your associated Facebook Pages directly from AgentFlow.
          </p>
        </div>
        <button 
          onClick={handleQuickLoadTemplate}
          className="px-4 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors self-start md:self-center"
        >
          Load Promo Template
        </button>
      </div>

      {/* Main Grid: Form Left, Preview Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form Container */}
        <div id="poster-form" className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="font-bold text-lg text-slate-800">Draft Your Post</h2>
            <p className="text-xs text-slate-500">Provide standard copywriting and images below.</p>
          </div>

          <div className="space-y-4">
            {/* Title / Topic */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Internal Title
              </label>
              <input
                id="post-title-input"
                type="text"
                placeholder="e.g. June Product Launch Update"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
              />
            </div>

            {/* Type selection tabs */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.55">
                Post Format Type
              </label>
              <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1.5 rounded-xl">
                <button
                  id="tab-text-post"
                  type="button"
                  onClick={() => setPostType("text")}
                  className={`flex items-center justify-center py-2 text-xs font-semibold rounded-lg transition-all ${postType === "text" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
                >
                  <FileText className="w-4 h-4 mr-2" />
                  Written Post
                </button>
                <button
                  id="tab-image-post"
                  type="button"
                  onClick={() => setPostType("image")}
                  className={`flex items-center justify-center py-2 text-xs font-semibold rounded-lg transition-all ${postType === "image" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
                >
                  <ImageIcon className="w-4 h-4 mr-2" />
                  Image Photo Post
                </button>
              </div>
            </div>

            {/* Content Message */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Post Content (Message)
                </label>
                <button
                  type="button"
                  onClick={handleAiAutoTag}
                  disabled={isGeneratingTags || !content.trim()}
                  className="flex items-center gap-1.5 px-2.5 py-1 bg-violet-50 hover:bg-violet-100 text-violet-700 text-[11px] font-bold rounded-lg border border-violet-150 transition-all disabled:opacity-50 disabled:bg-slate-50 disabled:text-slate-400 disabled:border-slate-200"
                >
                  {isGeneratingTags ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  🤖 AI Auto-Tag
                </button>
              </div>
              <textarea
                id="post-content-textarea"
                rows={5}
                placeholder="Write your beautiful post copy here. What's on your audience's mind today?"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 text-sm focus:outline-none focus:border-indigo-500 transition-colors font-sans"
              />
            </div>

            {/* Tags and Hashtags Selection */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Hashtags & Categorization Tags
              </label>
              
              <form onSubmit={handleAddTag} className="flex gap-2 mb-3">
                <div className="relative flex-1">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">#</span>
                  <input
                    type="text"
                    placeholder="add-tag-here (Hit Enter)"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    className="w-full pl-7 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-900 border border-slate-850 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl flex items-center justify-center transition-all shadow-sm active:scale-[0.98]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </form>

              {/* Tags Display list */}
              <div className="flex flex-wrap gap-2">
                {tags.length === 0 ? (
                  <span className="text-xs text-slate-400 italic">No tags added yet. Click AI Auto-Tag or type above.</span>
                ) : (
                  tags.map((tag) => (
                    <span 
                      key={tag}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-50 border border-indigo-100 rounded-lg text-indigo-700 text-xs font-medium cursor-pointer hover:bg-indigo-100 hover:text-indigo-800 transition-all shadow-sm"
                      onClick={() => handleRemoveTag(tag)}
                    >
                      {tag}
                      <span className="text-indigo-400 font-bold text-[10px] hover:text-indigo-900">×</span>
                    </span>
                  ))
                )}
              </div>
            </div>

            {/* Image Details (Conditional) */}
            {postType === "image" && (
              <div className="bg-slate-50 p-4 border border-slate-200 rounded-xl space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2 mb-2">
                  <ImageIcon className="text-indigo-600 w-4.5 h-4.5" />
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">Image Source Configuration</span>
                </div>

                {/* Option 1: Choose from Generated Assets */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-widest mb-1.5 flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5" /> 
                    Option A: Choose from Workspace Generated Assets ({assets.length} available)
                  </label>
                  {assets.length === 0 ? (
                    <p className="text-xs text-slate-400 bg-white p-3 border border-dashed border-slate-200 rounded-lg italic">
                      No generated assets found in this workspace yet. Generate one in "Creative Assets" page first, or use choices below!
                    </p>
                  ) : (
                    <select
                      value={selectedAssetId}
                      onChange={(e) => {
                        setSelectedAssetId(e.target.value);
                        setBase64Image(null);
                        setCustomImageUrl("");
                      }}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800 text-xs focus:outline-none focus:border-indigo-500 transition-colors"
                    >
                      <option value="">-- Choose generated image asset --</option>
                      {assets.map((asset) => (
                        <option key={asset.id} value={asset.id}>
                          {asset.name || `Asset ${asset.id.slice(-6)}`} ({asset.style} Style)
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Divider */}
                <div className="flex items-center my-3 text-[10px] font-semibold uppercase tracking-widest text-slate-400 text-center">
                  <div className="flex-1 h-[1px] bg-slate-200"></div>
                  <span className="px-2">OR</span>
                  <div className="flex-1 h-[1px] bg-slate-200"></div>
                </div>

                {/* Option 2: Upload local file */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-widest mb-1.5">
                    Option B: Upload New File / Drag & Drop
                  </label>
                  <label className="flex flex-col items-center justify-center w-full h-24 bg-white border border-dashed border-slate-200 rounded-xl cursor-pointer hover:bg-indigo-50/50 hover:border-indigo-300 transition-all p-3 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <ImageIcon className="w-6 h-6 text-slate-400 mb-1" />
                      <p className="text-xs font-medium text-slate-600">Select standard image from files</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">Drag and drop also supported</p>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Option 3: Custom image URL */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-widest mb-1.5">
                    Option C: Specify Image Public URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://example.com/beautiful-graphic.jpg"
                    value={customImageUrl}
                    onChange={(e) => {
                      setCustomImageUrl(e.target.value);
                      setBase64Image(null);
                      setSelectedAssetId("");
                    }}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800 text-xs focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
              </div>
            )}

            {/* Target Page Details */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                  <Facebook className="text-blue-600 w-4 h-4" />
                  Facebook Page Integration Settings
                </span>
                <label className="flex items-center gap-1 text-[11px] text-indigo-700 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useCustomPage}
                    onChange={(e) => setUseCustomPage(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5"
                  />
                  Manual Overrides (Page ID ID: {defaultPageId})
                </label>
              </div>

              {useCustomPage ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Page ID manually specified */}
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Facebook Page ID
                    </label>
                    <input
                      type="text"
                      placeholder="61590373381605 (Target Page)"
                      value={customPageId}
                      onChange={(e) => setCustomPageId(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800 text-xs focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  {/* Manual Page Access Token */}
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center justify-between">
                      Manual Page Access Token
                      <span className="text-[9px] text-slate-400 capitalize font-medium flex items-center gap-0.5 whitespace-nowrap">
                        <HelpCircle className="w-3 h-3 text-slate-300 pointer-events-none" />
                        (Uses App Meta Token if empty)
                      </span>
                    </label>
                    <input
                      type="password"
                      placeholder="Paste Page Access Token (secret)"
                      value={manualPageToken}
                      onChange={(e) => setManualPageToken(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800 text-xs focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Select FB Page
                  </label>
                  {pages.length === 0 ? (
                    <div className="text-xs text-amber-700 bg-amber-50 rounded-lg p-3 flex gap-2 items-start border border-amber-200/50">
                      <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      <div>
                        No Meta-connected pages found. Please login to Meta in "Lead Sources" dashboard first, or use standard "Manual Override" option.
                      </div>
                    </div>
                  ) : (
                    <select
                      value={selectedPageId}
                      onChange={(e) => setSelectedPageId(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800 text-xs focus:outline-none focus:border-indigo-500"
                    >
                      {pages.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} (ID: {p.id})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Action Row */}
          <div className="flex gap-3 justify-end border-t border-slate-100 pt-4">
            <button
              onClick={handleSaveDraft}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all shadow-sm flex items-center gap-1.5"
            >
              Save Local Draft
            </button>
            <button
              onClick={handlePublishPost}
              disabled={isPublishing}
              className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-xl transition-all shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isPublishing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Publishing Live...
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4" />
                  Post to Facebook Page
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live Mockup Preview Column */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-slate-100/50 rounded-2xl border border-slate-200 p-4">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-3 block">
              💻 Desktop Facebook News Feed Mockup
            </span>

            {/* Standard Facebook Feed Card */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden font-sans">
              <div className="p-4">
                {/* FB Poster Profile Header */}
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center overflow-hidden border border-slate-100">
                    <div className="w-full h-full bg-indigo-600 flex items-center justify-center text-white text-base font-extrabold uppercase">
                      {workspace.name.slice(0, 1) || "A"}
                    </div>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#1c1e21] hover:underline cursor-pointer flex items-center gap-1">
                      {useCustomPage && customPageId === defaultPageId ? "Target FB Page" : (pages.find(p => p.id === selectedPageId)?.name || workspace.name)}
                      <svg className="w-3.5 h-3.5 text-blue-500" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M9 16.17l-4.17-4.17-1.42 1.41 5.59 5.59 12-12-1.41-1.41z" />
                      </svg>
                    </h3>
                    <p className="text-[12px] text-[#606770] flex items-center gap-1">
                      Just now • 🌐 Public
                    </p>
                  </div>
                </div>

                {/* Content message displays here */}
                <div className="mt-4 text-[#1c1e21] text-sm leading-relaxed whitespace-pre-wrap select-text">
                  {content ? (
                    <>
                      {content}
                      {tags.length > 0 && (
                        <span className="text-[#1877f2] font-semibold block mt-4 gap-1 flex flex-wrap">
                          {tags.join(" ")}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-slate-400 italic font-medium">Post description preview is empty. Write copy on the left pane to fill.</span>
                  )}
                </div>
              </div>

              {/* Image box if type is image */}
              {postType === "image" && (
                <div className="bg-[#f2f3f5] aspect-square flex items-center justify-center relative border-t border-slate-100 overflow-hidden select-none">
                  {getActiveImageUrl() ? (
                    <img 
                      src={getActiveImageUrl()} 
                      alt="News feed post asset mockup preview" 
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="text-center p-6 text-slate-400">
                      <ImageIcon className="w-12 h-12 stroke-[1.25] mx-auto opacity-50 mb-2" />
                      <p className="text-xs font-semibold">Asset Photo Placeholder</p>
                      <p className="text-[10px] mt-1 italic">Select generated canvas or paste public image link</p>
                    </div>
                  )}
                </div>
              )}

              {/* Facebook Reactions Footer UI */}
              <div className="px-4 py-2 border-t border-[#ebedf0] bg-[#fcfcfc] flex items-center justify-between text-xs font-semibold text-[#606770]">
                <div className="flex gap-4">
                  <span className="hover:bg-[#f2f3f5] px-2 py-1 rounded cursor-pointer transition-colors flex items-center gap-1">
                    👍 Like
                  </span>
                  <span className="hover:bg-[#f2f3f5] px-2 py-1 rounded cursor-pointer transition-colors flex items-center gap-1">
                    💬 Comment
                  </span>
                  <span className="hover:bg-[#f2f3f5] px-2 py-1 rounded cursor-pointer transition-colors flex items-center gap-1">
                    📣 Share
                  </span>
                </div>
                <span>1 view</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Social Posts History Log */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
        <div className="border-b border-slate-100 pb-4 flex justify-between items-center">
          <div>
            <h2 className="font-bold text-lg text-slate-800">Publish History & Log Logs</h2>
            <p className="text-xs text-slate-500">List of all social posts saved, published, or failed in this workspace.</p>
          </div>
          <span className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-full text-xs font-bold font-mono">
            {posts.length} Document{posts.length !== 1 ? 's' : ''}
          </span>
        </div>

        {loadingPosts ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-400 text-xs">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-500 mb-2" />
            Loading post history log...
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-12 text-slate-400 border border-dashed border-slate-150 rounded-2xl">
            <HelpCircle className="w-12 h-12 mx-auto stroke-[1.25] opacity-40 mb-3" />
            <p className="text-sm font-semibold">No social posts tracked yet</p>
            <p className="text-xs mt-1">Select "Load Promo Template" or create custom post to launch first post.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {posts.map((post) => (
              <div 
                key={post.id}
                className="py-4 first:pt-0 last:pb-0 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 transition-colors hover:bg-slate-50/50 px-2 rounded-xl"
              >
                {/* Meta details */}
                <div className="flex gap-3.5 items-start">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 shadow-sm ${post.type === "image" ? "bg-emerald-50 text-emerald-700" : "bg-blue-50 text-blue-700"}`}>
                    {post.type === "image" ? <ImageIcon className="w-4.5 h-4.5" /> : <FileText className="w-4.5 h-4.5" />}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-slate-800 truncate">{post.title || "Untitled Post"}</h4>
                      
                      {/* Status Badges */}
                      {post.status === "published" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 border border-emerald-150 rounded text-[10px] font-bold text-emerald-700">
                          <Check className="w-3 h-3" /> Published
                        </span>
                      )}
                      {post.status === "draft" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 border border-amber-100 rounded text-[10px] font-bold text-amber-700">
                          Draft
                        </span>
                      )}
                      {post.status === "failed" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-50 border border-rose-100 rounded text-[10px] font-bold text-rose-700">
                          <AlertTriangle className="w-3 h-3" /> Failed
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed mt-1 line-clamp-2 pr-4 bg-transparent max-w-2xl select-text">
                      {post.content}
                    </p>

                    <div className="flex items-center gap-3.5 text-[10px] font-semibold text-slate-400 mt-2">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {new Date(post.createdAt).toLocaleString()}
                      </span>
                      <span>• Page: <span className="font-mono text-xs text-slate-500 bg-slate-50 px-1 py-0.5 rounded border border-slate-100">{post.fbPageId}</span></span>
                      {post.tags && post.tags.length > 0 && (
                        <span className="text-indigo-500 italic font-medium truncate max-w-[200px]">
                          {post.tags.join(" ")}
                        </span>
                      )}
                    </div>
                    
                    {post.errorMessage && (
                      <p className="text-xs font-bold text-rose-600 bg-rose-50/50 p-2 border border-rose-100 rounded-lg mt-2 font-mono">
                        Cause: {post.errorMessage}
                      </p>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  {post.fbPostId && (
                    <a
                      href={`https://www.facebook.com/${post.fbPostId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg text-slate-700 text-xs font-semibold flex items-center gap-1 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      View Live Link
                    </a>
                  )}
                  <button
                    onClick={() => handleDeletePostRecord(post.id)}
                    className="p-1.5 hover:bg-rose-50 border border-transparent hover:border-rose-100 rounded-lg text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    <Trash className="w-4.5 h-4.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
