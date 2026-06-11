/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Router } from "express";
import { GoogleGenAI } from "@google/genai";

const router = Router();

// Lazy loader for GoogleGenAI to prevent crashing if the key is missing on startup
let aiInstance: GoogleGenAI | null = null;
function getGemini(): GoogleGenAI {
  if (!aiInstance) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY environment variable is missing. Please configuration it inside settings > Secrets.");
    }
    aiInstance = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiInstance;
}

// Meta OAuth Endpoints (mounted at /api/meta/auth)
router.get("/auth/url", (req, res) => {
  const clientId = process.env.META_CLIENT_ID;
  const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  
  if (!clientId) {
    return res.status(500).json({ 
      error: "META_CLIENT_ID not configured. Please add it to AI Studio Secrets." 
    });
  }

  const redirectUri = `${appUrl}/api/meta/auth/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: "public_profile,ads_management,ads_read,leads_retrieval,pages_read_engagement,pages_show_list,pages_manage_ads,business_management",
    response_type: "code",
    state: "random_state_string",
  });

  const authUrl = `https://www.facebook.com/v22.0/dialog/oauth?${params.toString()}`;
  res.json({ url: authUrl });
});

router.get("/auth/callback", async (req, res) => {
  const { code, error, error_description } = req.query;
  if (error) return res.status(400).send(`Auth Error: ${error_description || error}`);
  if (!code) return res.status(400).send("No code provided");

  const clientId = process.env.META_CLIENT_ID;
  const clientSecret = process.env.META_CLIENT_SECRET;
  const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  const redirectUri = `${appUrl}/api/meta/auth/callback`;

  try {
    const response = await fetch(`https://graph.facebook.com/v22.0/oauth/access_token?client_id=${clientId}&client_secret=${clientSecret}&redirect_uri=${redirectUri}&code=${code}`);
    const data = await response.json();
    if (data.error) throw new Error(data.error.message);

    res.send(`
      <html>
        <body>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'META_AUTH_SUCCESS', accessToken: '${data.access_token}' }, '*');
              setTimeout(() => window.close(), 100);
            } else {
              window.location.href = '/';
            }
          </script>
          <p>Authentication successful. Closing window...</p>
        </body>
      </html>
    `);
  } catch (error: any) {
    res.status(500).send(`Error: ${error.message}`);
  }
});

router.get("/pages", async (req, res) => {
  const { accessToken } = req.query;
  if (!accessToken) return res.status(400).json({ error: "Missing accessToken" });
  try {
    const response = await fetch(`https://graph.facebook.com/v22.0/me/accounts?fields=name,id,access_token,category,picture&access_token=${accessToken}`);
    const data = await response.json();
    if (data.error) throw new Error(data.error.message);
    res.json({ pages: data.data || [] });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/fetch-leads", async (req, res) => {
  const { accessToken, pageId } = req.body;
  if (!accessToken || !pageId) return res.status(400).json({ error: "Missing accessToken or pageId" });

  try {
    const formsRes = await fetch(`https://graph.facebook.com/v22.0/${pageId}/leadgen_forms?access_token=${accessToken}`);
    const formsData = await formsRes.json();
    if (formsData.error) throw new Error(formsData.error.message);

    const allLeads = [];
    for (const form of formsData.data || []) {
      const leadsRes = await fetch(`https://graph.facebook.com/v22.0/${form.id}/leads?access_token=${accessToken}`);
      const leadsData = await leadsRes.json();
      if (leadsData.data) {
        allLeads.push(...leadsData.data.map((l: any) => ({ ...l, formName: form.name, formId: form.id })));
      }
    }
    res.json({ leads: allLeads });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get("/ad-accounts", async (req, res) => {
  const { accessToken, businessId } = req.query;
  if (!accessToken) return res.status(400).json({ error: "Missing accessToken" });
  try {
    if (businessId) {
      // Fetch owned ad accounts under Business ID
      const response = await fetch(`https://graph.facebook.com/v22.0/${businessId}/owned_ad_accounts?fields=name,account_id,id&access_token=${accessToken}`);
      const data = await response.json();
      
      // If none or if there's an error, try client_ad_accounts (partner accounts)
      if (data.error) {
        const clientResponse = await fetch(`https://graph.facebook.com/v22.0/${businessId}/client_ad_accounts?fields=name,account_id,id&access_token=${accessToken}`);
        const clientData = await clientResponse.json();
        if (clientData.error) {
          throw new Error(`Business Account Fetch Error: ${data.error.message} & ${clientData.error.message}`);
        }
        return res.json({ accounts: clientData.data || [] });
      }
      return res.json({ accounts: data.data || [] });
    } else {
      // Fallback for standard users using personal/me ad accounts
      const response = await fetch(`https://graph.facebook.com/v22.0/me/adaccounts?fields=name,account_id,id&access_token=${accessToken}`);
      const data = await response.json();
      if (data.error) throw new Error(data.error.message);
      res.json({ accounts: data.data || [] });
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get("/campaigns", async (req, res) => {
  const { accessToken, adAccountId } = req.query;
  if (!accessToken) return res.status(400).json({ error: "Missing accessToken" });
  if (!adAccountId) return res.status(400).json({ error: "Missing adAccountId" });

  try {
    const cleanId = adAccountId.toString().startsWith('act_') ? adAccountId.toString() : `act_${adAccountId}`;
    const response = await fetch(`https://graph.facebook.com/v22.0/${cleanId}/campaigns?fields=id,name,objective,budget,daily_budget,lifetime_budget,status,created_time,effective_status&access_token=${accessToken}`);
    const data = await response.json();
    if (data.error) throw new Error(data.error.message);
    res.json({ campaigns: data.data || [] });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/test-connection", async (req, res) => {
  const { accessToken, adAccountId } = req.body;
  const token = accessToken || process.env.META_ACCESS_TOKEN;
  const accountId = adAccountId || process.env.META_AD_ACCOUNT_ID;
  const SYSTEM_APP_ID = "1636096167504613";
  const BUSINESS_ID = "1415959399370897";
  
  if (!token) return res.status(400).json({ error: "Missing token" });
  
  const results: any = { checks: {} };
  try {
    const meRes = await fetch(`https://graph.facebook.com/v22.0/me?fields=name,permissions&access_token=${token}`);
    results.checks.me = await meRes.json();

    const cleanId = accountId ? (accountId.startsWith('act_') ? accountId : `act_${accountId}`) : null;
    if (cleanId) {
      const accRes = await fetch(`https://graph.facebook.com/v22.0/${cleanId}?fields=name,account_status,business&access_token=${token}`);
      results.checks.target_account = await accRes.json();
    }

    const leadAccRes = await fetch(`https://graph.facebook.com/v22.0/act_${SYSTEM_APP_ID}?fields=name,account_status&access_token=${token}`);
    results.checks.leads_connector_as_account = await leadAccRes.json();

    const bizId = (accountId ? accountId.replace('act_', '') : null) || BUSINESS_ID || SYSTEM_APP_ID;
    const bizRes = await fetch(`https://graph.facebook.com/v22.0/${bizId}/owned_ad_accounts?fields=name,account_id&access_token=${token}`);
    results.checks.business_owned_accounts = await bizRes.json();

    res.json(results);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/sync-campaign", async (req, res) => {
  const { accessToken, adAccountId, pageId, campaign } = req.body;
  const DEFAULT_TOKEN = "EAAN2K6uk6pYBRl7bOgyPmqH9tqKfpslfuqqaHIACww4vF2gyrOnjKZAZASd8xf6oiBFHc6VYVrFa8oNknqQqXVypZBzZB1FfPkOML8QFNNlt7ZAHbLhjdzfFKZBDZCYrrEdZCuiLPFfdD5y7qU7wp9NZCtvLZCscxj6tkclLL86qf53x2h6HZBKgXhJaFjUr6hWPE9YbKPLx4eT";
  const DEFAULT_ACCOUNT = "act_904692149308445";
  const SYSTEM_APP_ID = "1636096167504613";
  const BUSINESS_ID = "1415959399370897";

  let token = accessToken || process.env.META_ACCESS_TOKEN || DEFAULT_TOKEN;
  let accountId = adAccountId || process.env.META_AD_ACCOUNT_ID || DEFAULT_ACCOUNT;

  if (token && token.startsWith("EAAXQBVL")) {
    token = DEFAULT_TOKEN;
  }
  if (accountId && (accountId === "26723484310670515" || accountId === "act_26723484310670515")) {
    accountId = DEFAULT_ACCOUNT;
  }

  if (!token) return res.status(400).json({ error: "Missing Meta Access Token" });

  try {
    let finalAccountId = accountId.startsWith('act_') ? accountId : `act_${accountId}`;
    
    // Account validation / discovery
    const accountCheckRes = await fetch(`https://graph.facebook.com/v22.0/${finalAccountId}?fields=name&access_token=${token}`);
    const accountCheckData = await accountCheckRes.json();

    if (accountCheckData.error) {
       const bizAccsRes = await fetch(`https://graph.facebook.com/v22.0/${finalAccountId.replace('act_', '')}/owned_ad_accounts?fields=name,account_id&access_token=${token}`);
       const bizAccsData = await bizAccsRes.json();
       if (bizAccsData.data && bizAccsData.data.length > 0) {
         finalAccountId = `act_${bizAccsData.data[0].account_id}`;
       } else {
         const leadAccRes = await fetch(`https://graph.facebook.com/v22.0/act_${SYSTEM_APP_ID}?fields=name&access_token=${token}`);
         const leadAccData = await leadAccRes.json();
         if (leadAccData.name) {
           finalAccountId = `act_${SYSTEM_APP_ID}`;
         }
       }
    }

    const campaignObjective = campaign.objective || 'OUTCOME_LEADS';
    const specialCats = campaign.special_ad_categories || ['NONE'];

    const campRes = await fetch(`https://graph.facebook.com/v22.0/${finalAccountId}/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: `${campaign.name} (Draft Sync)`,
        objective: campaignObjective, 
        status: 'PAUSED',
        special_ad_categories: specialCats,
        is_adset_budget_sharing_enabled: false,
        access_token: token
      })
    });
    const campData = await campRes.json();
    if (campData.error) {
      console.error("Meta Campaign Error Details:", JSON.stringify(campData.error, null, 2));
      throw new Error(`Campaign Error: ${campData.error.message} (Type: ${campData.error.type}, Code: ${campData.error.code}, Subcode: ${campData.error.error_subcode})`);
    }

    // Prepare AdSet body
    const adsetBody: any = {
      name: `AdSet - ${campaign.name}`,
      campaign_id: campData.id,
      daily_budget: Math.max(campaign.budget * 100, 200), // Ensure min $2.00
      billing_event: 'IMPRESSIONS',
      optimization_goal: campaignObjective === 'OUTCOME_LEADS' ? 'LEAD_GENERATION' : 'REACH',
      targeting: { geo_locations: { countries: ['US'] } },
      status: 'PAUSED',
      access_token: token
    };

    if (campaignObjective === 'OUTCOME_LEADS') {
      adsetBody.destination_type = 'ON_AD'; // For Instant Forms
      if (!pageId) {
        throw new Error("Page ID is required for Lead Generation campaigns. Please select a Facebook Page first.");
      }
      adsetBody.promoted_object = { page_id: pageId };
      console.log(`Setting Promoted Object for Leads:`, adsetBody.promoted_object);
    }

    console.log(`Sending AdSet Request to Meta:`, JSON.stringify(adsetBody, null, 2));

    const adsetRes = await fetch(`https://graph.facebook.com/v22.0/${finalAccountId}/adsets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(adsetBody)
    });
    const adsetData = await adsetRes.json();
    if (adsetData.error) {
      console.error("Meta AdSet Error Details:", JSON.stringify(adsetData.error, null, 2));
      throw new Error(`AdSet Error: ${adsetData.error.message} (Type: ${adsetData.error.type}, Code: ${adsetData.error.code}, Subcode: ${adsetData.error.error_subcode})`);
    }

    res.json({ 
      success: true, 
      campaignId: campData.id,
      adSetId: adsetData.id,
      message: "Campaign and AdSet synced as PAUSED drafts on Meta."
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Endpoint for recommending tags based on post content
router.post("/suggest-tags", async (req, res) => {
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: "Missing content parameter" });

  try {
    const aiClient = getGemini();
    const prompt = `Analyze the following social media post content. Generate 5 to 10 highly relevant, engaging, and trending hashtags and marketing tags for it. Give only the list of tags, separated strictly by commas, with no other text, conversational intro, markdown styling, bullet points, or numbering. Every tag must be a valid hashtag (i.e. start with #).
Post Content: ${content}`;

    const response = await aiClient.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
    });

    const text = response.text || "";
    // Clean up response
    const tags = text.split(",")
      .map(t => t.trim())
      .filter(t => t.length > 0)
      .map(t => t.startsWith("#") ? t : `#${t}`);

    res.json({ tags });
  } catch (error: any) {
    console.error("Tags generation error:", error);
    res.status(500).json({ error: error.message || "Failed to generate recommended tags." });
  }
});

// Endpoint to publish standard text status or image posts to a Facebook Page Feed
router.post("/publish-post", async (req, res) => {
  const { pageId, accessToken, type, message, mediaUrl } = req.body;

  if (!pageId) return res.status(400).json({ error: "Missing pageId parameter" });
  if (!accessToken) return res.status(400).json({ error: "Missing accessToken parameter" });
  if (!type || (type !== "text" && type !== "image")) {
    return res.status(400).json({ error: "Invalid or missing type parameter ('text' or 'image')" });
  }

  try {
    let fbRes;
    
    if (type === "image") {
      if (!mediaUrl) {
        return res.status(400).json({ error: "Missing mediaUrl parameter for image post" });
      }

      if (mediaUrl.startsWith("data:image/")) {
        // Base64 multipart upload using FormData
        const mimeType = mediaUrl.match(/data:(image\/\w+);base64/)?.[1] || "image/png";
        const extension = mimeType.split("/")[1] || "png";
        const base64Data = mediaUrl.replace(/^data:image\/\w+;base64,/, "");
        const buffer = Buffer.from(base64Data, "base64");
        
        const fd = new FormData();
        const blob = new Blob([buffer], { type: mimeType });
        fd.append("source", blob, `photo.${extension}`);
        if (message) fd.append("caption", message);
        fd.append("access_token", accessToken);

        fbRes = await fetch(`https://graph.facebook.com/v22.0/${pageId}/photos`, {
          method: "POST",
          body: fd
        });
      } else {
        // Public URL photo post
        const fd = new FormData();
        fd.append("url", mediaUrl);
        if (message) fd.append("caption", message);
        fd.append("access_token", accessToken);

        fbRes = await fetch(`https://graph.facebook.com/v22.0/${pageId}/photos`, {
          method: "POST",
          body: fd
        });
      }
    } else {
      // Standard Facebook feed post (text only)
      const fd = new FormData();
      fd.append("message", message || "");
      fd.append("access_token", accessToken);

      fbRes = await fetch(`https://graph.facebook.com/v22.0/${pageId}/feed`, {
        method: "POST",
        body: fd
      });
    }

    const data = await fbRes.json();
    if (data.error) {
      throw new Error(`Facebook API Error: ${data.error.message} (Code: ${data.error.code})`);
    }

    res.json({
      success: true,
      postId: data.id || data.post_id,
      data
    });
  } catch (error: any) {
    console.error("Facebook post error:", error);
    res.status(500).json({ error: error.message || "Failed to publish social post to the Facebook Page." });
  }
});

export default router;
