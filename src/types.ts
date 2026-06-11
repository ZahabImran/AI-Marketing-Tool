/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Lead {
  id: string;
  formName: string;
  created_time: string;
  field_data: Array<{ name: string; values: string[] }>;
  status?: string;
  workspaceId: string;
  userId?: string;
  fetchedAt?: string;
  updatedAt?: string;
}

export interface Workspace {
  id: string;
  name: string;
  ownerId: string;
  createdAt?: string;
}

export interface AdSet {
  id: string;
  name: string;
  budget: number;
  budgetType: 'DAILY' | 'LIFETIME';
  targeting: {
    locations: string[];
    ageMin: number;
    ageMax: number;
    genders: string[];
    interests: string[];
  };
}

export interface Campaign {
  id: string;
  workspaceId: string;
  name: string;
  objective: string;
  budget: number;
  budgetType: 'DAILY' | 'LIFETIME';
  targeting: {
    locations: string[];
    ageMin: number;
    ageMax: number;
    genders: string[];
    interests: string[];
  };
  creative: {
    headline: string;
    body: string;
    cta: string;
    mediaUrl?: string;
  };
  adsets?: AdSet[];
  images?: string[];
  status: 'Draft' | 'Review Required' | 'Approved' | 'Rejected';
  brief: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppConfig {
  fbAccessToken?: string;
  fbPageId?: string;
  fbAdAccountId?: string;
  fbBusinessId?: string;
  workspaceId: string;
  updatedAt: string;
}

export interface Member {
  id: string;
  workspaceId: string;
  userId: string;
  email: string;
  role: 'owner' | 'editor';
  invitedAt: string;
}

export interface GeneratedAsset {
  id: string;
  workspaceId: string;
  name: string;
  prompt: string;
  aspectRatio: string;
  style: string;
  imageUrl: string; 
  createdAt: string;
  createdBy: string;
}

export interface SocialPost {
  id: string;
  workspaceId: string;
  title: string;
  content: string;
  tags: string[];
  type: 'text' | 'image';
  mediaUrl?: string;
  fbPageId: string;
  fbPostId?: string;
  status: 'draft' | 'published' | 'failed';
  errorMessage?: string;
  publishedAt?: string;
  createdAt: string;
  createdBy: string;
}
