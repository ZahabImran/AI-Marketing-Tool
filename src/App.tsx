/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from "react";
import { 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  User, 
  signOut,
  signInWithPopup
} from "firebase/auth";
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  setDoc,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc
} from "firebase/firestore";
import { auth, db, handleFirestoreError, OperationType } from "./lib/firebase";
import { CampaignModule } from "./components/CampaignModule";
import { Sidebar } from "./components/Sidebar";
import { Header } from "./components/Header";
import { LeadSources } from "./components/LeadSources";
import { Pipeline } from "./components/Pipeline";
import { TeamAccess } from "./components/TeamAccess";
import { WorkspaceModal } from "./components/WorkspaceModal";
import { AssetGenerator } from "./components/AssetGenerator";
import { SocialPoster } from "./components/SocialPoster";
import { 
  RefreshCcw, 
  Activity
} from "lucide-react";
import { DropResult } from '@hello-pangea/dnd';
import { motion, AnimatePresence } from "motion/react";
import { Toaster, toast } from "sonner";
import { Lead, Workspace, Campaign, Member } from "./types";
import * as api from "./services/api";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [metaToken, setMetaToken] = useState<string | null>(null);
  const [pageId, setPageId] = useState("");
  const [adAccountId, setAdAccountId] = useState("");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedFormId, setSelectedFormId] = useState<string>("all");
  const [availableForms, setAvailableForms] = useState<Array<{ id: string, name: string }>>([]);
  const [isFetching, setIsFetching] = useState(false);
  const [pages, setPages] = useState<any[]>([]);
  const [configStatus, setConfigStatus] = useState<any>(null);
  const [currentView, setCurrentView] = useState<'sources' | 'pipeline' | 'team' | 'campaigns' | 'assets' | 'social'>('sources');
  const [members, setMembers] = useState<Member[]>([]);
  const [invitingEmail, setInvitingEmail] = useState("");
  const [isInviting, setIsInviting] = useState(false);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [metaCampaigns, setMetaCampaigns] = useState<Campaign[]>([]);
  const [isFetchingMetaCampaigns, setIsFetchingMetaCampaigns] = useState(false);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedWorkspace, setSelectedWorkspace] = useState<Workspace | null>(null);
  const [showWorkspaceModal, setShowWorkspaceModal] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);
  const [manualTokenInput, setManualTokenInput] = useState("");
  const [manualIdInput, setManualIdInput] = useState("");
  const [businessId, setBusinessId] = useState("");
  const [manualBusinessIdInput, setManualBusinessIdInput] = useState("");
  const [adAccounts, setAdAccounts] = useState<any[]>([]);
  const [isFetchingAdAccounts, setIsFetchingAdAccounts] = useState(false);

  const fetchAdAccountsFromMeta = async (token?: string, bizId?: string) => {
    const activeToken = token || metaToken || manualTokenInput;
    const activeBizId = typeof bizId === "string" ? bizId : (businessId || manualBusinessIdInput);
    if (!activeToken) {
      console.log("No token available to fetch ad accounts");
      return;
    }
    setIsFetchingAdAccounts(true);
    try {
      const accounts = await api.fetchMetaAdAccounts(activeToken, activeBizId);
      setAdAccounts(accounts);
    } catch (e: any) {
      console.error("Failed to fetch ad accounts from Meta:", e);
      throw e;
    } finally {
      setIsFetchingAdAccounts(false);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setLoading(false);
      if (u) {
        try {
          await setDoc(doc(db, "users", u.uid), {
            uid: u.uid,
            email: u.email,
            displayName: u.displayName,
            lastSeen: new Date().toISOString()
          }, { merge: true });
        } catch (e) {
          console.error("Error syncing user profile:", e);
        }
        loadWorkspaces(u.uid);
      }
    });

    api.getConfigStatus().then(setConfigStatus).catch(console.error);

    return unsubscribe;
  }, []);

  const loadWorkspaces = async (uid: string) => {
    try {
      const qOwned = query(collection(db, "workspaces"), where("ownerId", "==", uid));
      const ownedSnapshot = await getDocs(qOwned);
      const wsData: Workspace[] = [];
      ownedSnapshot.forEach(doc => wsData.push({ id: doc.id, ...doc.data() } as Workspace));
      
      const qShared = query(collection(db, "members"), where("userId", "==", uid));
      const sharedSnapshot = await getDocs(qShared);
      const sharedIds = sharedSnapshot.docs.map(d => d.data().workspaceId);
      
      for (const wsId of sharedIds) {
        if (!wsData.find(w => w.id === wsId)) {
          const wsDoc = await getDoc(doc(db, "workspaces", wsId));
          if (wsDoc.exists()) {
            wsData.push({ id: wsDoc.id, ...wsDoc.data() } as Workspace);
          }
        }
      }

      setWorkspaces(wsData);
      
      if (wsData.length > 0) {
        setSelectedWorkspace(wsData[0]);
        loadUserConfig(uid, wsData[0].id);
      } else {
        setShowWorkspaceModal(true);
      }
    } catch (e) {
      console.error("Error loading workspaces:", e);
    }
  };

  const createWorkspace = async () => {
    if (!user || !newWorkspaceName.trim()) return;
    setCreatingWorkspace(true);
    try {
      const wsRef = doc(collection(db, "workspaces"));
      const newWs = {
        id: wsRef.id,
        name: newWorkspaceName.trim(),
        ownerId: user.uid,
        createdAt: new Date().toISOString()
      };
      await setDoc(wsRef, newWs);
      setWorkspaces([newWs as Workspace]);
      setSelectedWorkspace(newWs as Workspace);
      setShowWorkspaceModal(false);
      loadUserConfig(user.uid, wsRef.id);
    } catch (e) {
      console.error("Error creating workspace:", e);
      toast.error("Failed to create DB: " + (e as Error).message);
    } finally {
      setCreatingWorkspace(false);
    }
  };

  const loadUserConfig = async (uid: string, workspaceId: string) => {
    try {
      const configDoc = await getDoc(doc(db, "userConfigs", `${uid}_${workspaceId}`));
      const defaultToken = "EAAN2K6uk6pYBRl7bOgyPmqH9tqKfpslfuqqaHIACww4vF2gyrOnjKZAZASd8xf6oiBFHc6VYVrFa8oNknqQqXVypZBzZB1FfPkOML8QFNNlt7ZAHbLhjdzfFKZBDZCYrrEdZCuiLPFfdD5y7qU7wp9NZCtvLZCscxj6tkclLL86qf53x2h6HZBKgXhJaFjUr6hWPE9YbKPLx4eT";
      const defaultAdAccount = "904692149308445";
      const defaultPageId = "1176448362212511";

      if (configDoc.exists()) {
        const data = configDoc.data();
        
        // Upgrade legacy default values automatically in the interface
        const updatedToken = (!data.fbAccessToken || data.fbAccessToken.startsWith("EAAXQBVL")) ? defaultToken : data.fbAccessToken;
        const updatedAdAccount = (!data.fbAdAccountId || data.fbAdAccountId === "26723484310670515") ? defaultAdAccount : data.fbAdAccountId;
        const updatedPageId = (!data.fbPageId) ? defaultPageId : data.fbPageId;
        const updatedBusinessId = data.fbBusinessId || "";

        setMetaToken(updatedToken);
        setManualTokenInput(updatedToken);
        setPageId(updatedPageId);
        setAdAccountId(updatedAdAccount);
        setManualIdInput(updatedAdAccount);
        setBusinessId(updatedBusinessId);
        setManualBusinessIdInput(updatedBusinessId);

        // Fetch ad accounts list automatically on load
        if (updatedToken) {
          api.fetchMetaAdAccounts(updatedToken, updatedBusinessId).then(setAdAccounts).catch(console.error);
        }
      } else {
        setMetaToken(defaultToken);
        setManualTokenInput(defaultToken);
        setPageId(defaultPageId);
        setAdAccountId(defaultAdAccount);
        setManualIdInput(defaultAdAccount);
        setBusinessId("");
        setManualBusinessIdInput("");

        // Fetch ad accounts list automatically for defaults
        api.fetchMetaAdAccounts(defaultToken, "").then(setAdAccounts).catch(console.error);
      }
    } catch (e) {
      console.error("Error loading config:", e);
    }
  };

  useEffect(() => {
    let unsubLeads: any;
    let unsubCampaigns: any;

    if (user && selectedWorkspace) {
      unsubLeads = onSnapshot(query(
        collection(db, "leads"), 
        where("workspaceId", "==", selectedWorkspace.id)
      ), (snapshot) => {
        const leadsData: Lead[] = [];
        snapshot.forEach((doc) => leadsData.push({ id: doc.id, ...doc.data() } as Lead));
        setLeads(leadsData.sort((a, b) => new Date(b.created_time).getTime() - new Date(a.created_time).getTime()));
        
        const formsMap = new Map();
        leadsData.forEach(lead => {
          if (lead.formName) formsMap.set(lead.formName, lead.formName);
        });
        setAvailableForms(Array.from(formsMap).map(([name, id]) => ({ id: name, name })));
      });

      const q = query(collection(db, "campaigns"), where("workspaceId", "==", selectedWorkspace.id));
      unsubCampaigns = onSnapshot(q, (snapshot) => {
        const data: Campaign[] = [];
        snapshot.forEach(doc => data.push({ id: doc.id, ...doc.data() } as Campaign));
        setCampaigns(data.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      });
    }

    return () => {
      unsubLeads?.();
      unsubCampaigns?.();
    };
  }, [user, selectedWorkspace]);

  useEffect(() => {
    if (selectedWorkspace && currentView === 'team') {
       const q = query(collection(db, "members"), where("workspaceId", "==", selectedWorkspace.id));
       const unsub = onSnapshot(q, (snapshot) => {
          const membersData: Member[] = [];
          snapshot.forEach(doc => membersData.push({ id: doc.id, ...doc.data() } as Member));
          setMembers(membersData);
       });
       return unsub;
    }
  }, [selectedWorkspace, currentView]);

  useEffect(() => {
    if (metaToken) {
      api.fetchMetaPages(metaToken).then(setPages).catch(console.error);
    }
  }, [metaToken]);

  const connectMeta = async () => {
    if (!selectedWorkspace) return;
    try {
      const url = await api.getMetaAuthUrl();
      const authWindow = window.open(url, "meta_auth", "width=600,height=700");
      if (!authWindow) {
        alert("Popup blocked! Please allow popups for this site.");
        return;
      }
      
      const handleMessage = async (event: MessageEvent) => {
        if (event.data?.type === "META_AUTH_SUCCESS") {
          const token = event.data.accessToken;
          setMetaToken(token);
          if (user) {
            await setDoc(doc(db, "userConfigs", `${user.uid}_${selectedWorkspace.id}`), {
              fbAccessToken: token,
              workspaceId: selectedWorkspace.id,
              updatedAt: new Date().toISOString()
            }, { merge: true });
          }
          window.removeEventListener("message", handleMessage);
        }
      };
      window.addEventListener("message", handleMessage);
    } catch (e: any) {
      toast.error("Auth Failed: " + e.message);
    }
  };

  const fetchLeadsFromMeta = async () => {
    if (!metaToken || !pageId || !selectedWorkspace) return;

    const selectedPage = pages.find(p => p.id === pageId);
    const tokenToUse = selectedPage?.access_token || metaToken;

    setIsFetching(true);
    try {
      const metaLeads = await api.fetchLeadsFromMeta(tokenToUse, pageId);
      
      let successCount = 0;
      for (const lead of metaLeads) {
        try {
          const leadRef = doc(db, "leads", lead.id);
          await setDoc(leadRef, {
            ...lead,
            userId: user?.uid,
            workspaceId: selectedWorkspace.id,
            fetchedAt: new Date().toISOString()
          }, { merge: true });
          successCount++;
        } catch (e) {
          console.error(`Firestore Write Error for lead: ${lead.id}`, e);
        }
      }
      
      toast.success(`Synced ${successCount} leads!`);
    } catch (e: any) {
      toast.error(`Sync failed: ${e.message}`);
    } finally {
      setIsFetching(false);
    }
  };

  const saveMetaConfig = async (token: string, adAccount: string, pageId: string, businessId?: string) => {
    if (!user || !selectedWorkspace) return;
    try {
      await setDoc(doc(db, "userConfigs", `${user.uid}_${selectedWorkspace.id}`), {
        fbAccessToken: token,
        fbAdAccountId: adAccount,
        fbPageId: pageId,
        fbBusinessId: businessId || "",
        updatedAt: new Date().toISOString()
      }, { merge: true });
      setMetaToken(token);
      setAdAccountId(adAccount);
      setPageId(pageId);
      setBusinessId(businessId || "");
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, "userConfigs/" + user.uid);
    }
  };

  const updateLeadStatus = async (leadId: string, newStatus: string) => {
    try {
      await updateDoc(doc(db, "leads", leadId), {
        status: newStatus,
        updatedAt: new Date().toISOString()
      });
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, "leads/" + leadId);
    }
  };

  const handleCreateCampaign = async (campaignData: Partial<Campaign>) => {
    if (!selectedWorkspace || !user) return;
    try {
      await addDoc(collection(db, "campaigns"), {
        ...campaignData,
        workspaceId: selectedWorkspace.id,
        createdBy: user.uid,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      toast.success("Campaign Created", { description: `Campaign "${campaignData.name}" has been drafted.` });
    } catch (e: any) {
      toast.error("Failed to create campaign", { description: e.message });
    }
  };

  const handleUpdateCampaign = async (id: string, campaignData: Partial<Campaign>) => {
    try {
      await updateDoc(doc(db, "campaigns", id), {
        ...campaignData,
        updatedAt: new Date().toISOString()
      });
      toast.success("Campaign Updated");
    } catch (e: any) {
      toast.error("Failed to update campaign", { description: e.message });
    }
  };

  const handleDeleteCampaign = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this campaign?")) return;
    try {
      await deleteDoc(doc(db, "campaigns", id));
      toast.warning("Campaign Deleted");
    } catch (e: any) {
      toast.error("Failed to delete campaign", { description: e.message });
    }
  };

  const handleSyncCampaignToMeta = async (campaign: Campaign) => {
    try {
      await api.syncCampaignToMeta(campaign, metaToken, adAccountId, pageId);
      toast.success("Synced to Meta", { description: "Campaign created as draft." });
    } catch (e: any) {
      toast.error("Meta Sync Failed", { description: e.message });
    }
  };

  const handleUpdateCampaignStatus = async (id: string, status: Campaign['status']) => {
    try {
      await updateDoc(doc(db, "campaigns", id), {
        status,
        updatedAt: new Date().toISOString()
      });
      toast.info(`Status updated to ${status}`);
    } catch (e: any) {
      toast.error("Failed to update status", { description: e.message });
    }
  };

  const fetchMetaCampaignsFromApi = async () => {
    if (!metaToken || !adAccountId) {
      console.log("Missing metaToken or adAccountId to fetch campaigns");
      return;
    }
    setIsFetchingMetaCampaigns(true);
    try {
      const metaCamps = await api.fetchMetaCampaigns(metaToken, adAccountId);
      const mapped: Campaign[] = metaCamps.map((mc: any) => {
        const dailyBudget = Number(mc.daily_budget || 0) / 100;
        const lifetimeBudget = Number(mc.lifetime_budget || 0) / 100;
        const budget = dailyBudget || lifetimeBudget || 0;
        const budgetType = mc.daily_budget ? 'DAILY' : 'LIFETIME';

        return {
          id: mc.id,
          workspaceId: selectedWorkspace?.id || "default",
          name: mc.name,
          objective: mc.objective || "OUTCOME_LEADS",
          budget,
          budgetType,
          targeting: {
            locations: ['US'],
            ageMin: 18,
            ageMax: 65,
            genders: ['ALL'],
            interests: []
          },
          creative: {
            headline: 'Live Ads Manager Campaign',
            body: 'This campaign was fetched dynamically from Facebook Ads Manager.',
            cta: 'LEARN_MORE'
          },
          status: mc.status || 'ACTIVE',
          brief: `### Meta Ads Manager Live Campaign\n\n- **Campaign ID:** \`${mc.id}\`\n- **Effective Status:** \`${mc.effective_status || mc.status}\`\n- **Objective:** \`${mc.objective}\`\n- **Budget:** \$${budget.toFixed(2)} (${budgetType === 'DAILY' ? 'Daily' : 'Lifetime'})\n- **Created time:** \`${mc.created_time ? new Date(mc.created_time).toLocaleString() : 'N/A'}\`\n\nThis campaign exists in your Meta Ads Manager account. High-level configuration has been retrieved securely.`,
          createdBy: 'Ads Manager',
          createdAt: mc.created_time || new Date().toISOString(),
          updatedAt: new Date().toISOString()
        } as Campaign;
      });

      setMetaCampaigns(mapped);
      toast.success(`Successfully fetched ${mapped.length} campaigns from Ads Manager!`);
    } catch (e: any) {
      console.error("Failed to fetch campaigns from Ads Manager:", e);
      toast.error("Could not fetch from Ads Manager: " + e.message);
    } finally {
      setIsFetchingMetaCampaigns(false);
    }
  };

  useEffect(() => {
    if (currentView === 'campaigns' && metaToken && adAccountId) {
      fetchMetaCampaignsFromApi();
    }
  }, [currentView, metaToken, adAccountId]);

  const onDragEnd = (result: DropResult) => {
    const { destination, source, draggableId } = result;
    if (!destination || (destination.droppableId === source.droppableId && destination.index === source.index)) return;
    updateLeadStatus(draggableId, destination.droppableId);
  };

  const addMember = async () => {
    if (!selectedWorkspace || !invitingEmail.trim() || !user) return;
    setIsInviting(true);
    try {
      const q = query(collection(db, "users"), where("email", "==", invitingEmail.trim()));
      const snapshot = await getDocs(q);
      
      if (snapshot.empty) {
        toast.error("User not found. They must log in at least once.");
        return;
      }

      const foundUser = snapshot.docs[0].data();
      const memberId = `${selectedWorkspace.id}_${foundUser.uid}`;
      
      await setDoc(doc(db, "members", memberId), {
        workspaceId: selectedWorkspace.id,
        userId: foundUser.uid,
        email: invitingEmail.trim(),
        role: "editor",
        invitedAt: new Date().toISOString()
      });

      setInvitingEmail("");
      toast.success("Teammate added!");
    } catch (e: any) {
      toast.error("Failed to add member: " + e.message);
    } finally {
      setIsInviting(false);
    }
  };

  const dbTest = async () => {
    try {
      const testRef = doc(db, "test_permissions", "test_" + Date.now());
      await setDoc(testRef, { test: true, time: new Date().toISOString(), userId: user?.uid });
      toast.success("Write successful!");
    } catch (e: any) {
      toast.error("Write failed: " + e.message);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center h-screen bg-slate-50 text-slate-500 font-mono text-xs uppercase tracking-widest">
      <RefreshCcw className="w-5 h-5 animate-spin mr-3" />
      Loading System...
    </div>
  );

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50 font-sans p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-sm bg-white p-8 rounded-2xl border border-slate-200 shadow-xl shadow-slate-200/50"
        >
          <div className="flex justify-center mb-8">
            <div className="w-12 h-12 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200">
              <Activity className="text-white w-6 h-6" />
            </div>
          </div>
          <div className="text-center mb-8">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">AI Lead Manager</h1>
            <p className="text-slate-500 mt-2">Sign in to manage your marketing pipeline</p>
          </div>
          <button 
            onClick={() => signInWithPopup(auth, new GoogleAuthProvider())}
            className="w-full h-12 bg-slate-900 text-white rounded-xl font-semibold hover:bg-slate-800 transition-all flex items-center justify-center gap-3 active:scale-[0.98]"
          >
            Connect with Google
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-50 font-sans text-slate-900 overflow-hidden">
      <Toaster position="bottom-right" richColors />
      
      <WorkspaceModal 
        show={showWorkspaceModal}
        newWorkspaceName={newWorkspaceName}
        setNewWorkspaceName={setNewWorkspaceName}
        createWorkspace={createWorkspace}
        creatingWorkspace={creatingWorkspace}
      />

      <Sidebar 
        user={user}
        currentView={currentView}
        setCurrentView={setCurrentView}
        onLogout={() => signOut(auth)}
      />

      <main className="flex-1 flex flex-col overflow-hidden">
        <Header 
          selectedWorkspace={selectedWorkspace}
          dbTest={dbTest}
          fetchLeadsFromMeta={fetchLeadsFromMeta}
          isFetching={isFetching}
          metaToken={metaToken}
        />

        <div className="flex-1 overflow-auto p-8 bg-slate-50/50">
          <AnimatePresence mode="wait">
            {currentView === 'sources' && (
              <LeadSources 
                key="sources"
                metaToken={metaToken}
                leads={leads}
                connectMeta={connectMeta}
                configStatus={configStatus}
                manualTokenInput={manualTokenInput}
                setManualTokenInput={setManualTokenInput}
                manualIdInput={manualIdInput}
                setManualIdInput={setManualIdInput}
                manualBusinessIdInput={manualBusinessIdInput}
                setManualBusinessIdInput={setManualBusinessIdInput}
                saveMetaConfig={saveMetaConfig}
                adAccountId={adAccountId}
                pages={pages}
                pageId={pageId}
                setPageId={setPageId}
                onSyncToMeta={handleSyncCampaignToMeta}
                adAccounts={adAccounts}
                isFetchingAdAccounts={isFetchingAdAccounts}
                onFetchAdAccounts={fetchAdAccountsFromMeta}
              />
            )}

            {currentView === 'pipeline' && (
              <Pipeline 
                key="pipeline"
                leads={leads}
                onDragEnd={onDragEnd}
                selectedFormId={selectedFormId}
                setSelectedFormId={setSelectedFormId}
                availableForms={availableForms}
              />
            )}

            {currentView === 'team' && (
              <TeamAccess 
                key="team"
                members={members}
                invitingEmail={invitingEmail}
                setInvitingEmail={setInvitingEmail}
                isInviting={isInviting}
                addMember={addMember}
                user={user}
              />
            )}

            {currentView === 'campaigns' && (
              <div className="max-w-7xl mx-auto w-full">
                <CampaignModule 
                  campaigns={(() => {
                    const combined = [...campaigns];
                    metaCampaigns.forEach(mc => {
                      if (!combined.some(c => c.id === mc.id)) {
                        combined.push(mc);
                      }
                    });
                    return combined;
                  })()}
                  onCreateCampaign={handleCreateCampaign}
                  onUpdateCampaign={handleUpdateCampaign}
                  onDeleteCampaign={handleDeleteCampaign}
                  onUpdateStatus={handleUpdateCampaignStatus}
                  onSyncToMeta={handleSyncCampaignToMeta}
                  onRefreshMetaCampaigns={fetchMetaCampaignsFromApi}
                  isFetchingMetaCampaigns={isFetchingMetaCampaigns}
                  user={user}
                />
              </div>
            )}

            {currentView === 'assets' && selectedWorkspace && (
              <div className="max-w-7xl mx-auto w-full">
                <AssetGenerator 
                  user={user}
                  workspace={selectedWorkspace}
                  campaigns={campaigns}
                />
              </div>
            )}

            {currentView === 'social' && selectedWorkspace && (
              <div className="max-w-7xl mx-auto w-full">
                <SocialPoster 
                  user={user}
                  workspace={selectedWorkspace}
                  metaToken={metaToken}
                  pages={pages}
                />
              </div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
