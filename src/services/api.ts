/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Campaign } from "../types";

export async function fetchMetaPages(token: string) {
  const res = await fetch(`/api/meta/pages?accessToken=${token}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to fetch pages");
  return data.pages || [];
}

export async function fetchMetaAdAccounts(token: string, businessId?: string) {
  const url = businessId 
    ? `/api/meta/ad-accounts?accessToken=${token}&businessId=${businessId}`
    : `/api/meta/ad-accounts?accessToken=${token}`;
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to fetch ad accounts");
  return data.accounts || [];
}

export async function fetchMetaCampaigns(token: string, adAccountId: string) {
  const res = await fetch(`/api/meta/campaigns?accessToken=${token}&adAccountId=${adAccountId}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to fetch Meta campaigns");
  return data.campaigns || [];
}

export async function testMetaConnection(token: string, adAccountId: string) {
  const res = await fetch("/api/meta/test-connection", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accessToken: token, adAccountId })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to test connection");
  return data;
}

export async function syncCampaignToMeta(campaign: Campaign, metaToken: string | null, adAccountId: string | null, pageId?: string) {
  const body: any = { campaign };
  if (metaToken) body.accessToken = metaToken;
  if (adAccountId) body.adAccountId = adAccountId;
  if (pageId) body.pageId = pageId;

  const res = await fetch("/api/meta/sync-campaign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to sync with Meta");
  return data;
}

export async function fetchLeadsFromMeta(token: string, pageId: string) {
  const res = await fetch("/api/meta/fetch-leads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accessToken: token, pageId })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to fetch leads");
  return data.leads || [];
}

export async function getMetaAuthUrl() {
  const res = await fetch("/api/meta/auth/url");
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to get auth URL");
  return data.url;
}

export async function getConfigStatus() {
  const res = await fetch("/api/config-status");
  return res.json();
}

export async function suggestTags(content: string) {
  const res = await fetch("/api/meta/suggest-tags", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to generate recommended tags");
  return data.tags || [];
}

export async function publishSocialPost(params: {
  pageId: string;
  accessToken: string;
  type: "text" | "image";
  message: string;
  mediaUrl?: string;
}) {
  const res = await fetch("/api/meta/publish-post", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to publish post");
  return data;
}
