// TypeScript interfaces matching Rust models

export interface PasswordEntry {
  id: string;
  title: string;
  username?: string;
  password?: string;
  url?: string;
  notes?: string;
  category: string;
  folder_id?: string;
  is_favorite: boolean;
  is_pinned: boolean;
  strength_score: number;
  access_count: number;
  created_at: string;
  updated_at: string;
  last_accessed_at?: string;
  expires_at?: string;
  tags: string[];
  totp_secret?: string;
}

export interface EntryListItem {
  id: string;
  title: string;
  category: string;
  folder_id?: string;
  is_favorite: boolean;
  is_pinned: boolean;
  strength_score: number;
  access_count: number;
  created_at: string;
  updated_at: string;
  expires_at?: string;
  tags: string[];
}

export interface CreateEntryInput {
  title: string;
  username?: string;
  password?: string;
  url?: string;
  notes?: string;
  category?: string;
  folder_id?: string;
  expires_at?: string;
  totp_secret?: string;
}

export interface UpdateEntryInput {
  title?: string;
  username?: string;
  password?: string;
  url?: string;
  notes?: string;
  category?: string;
  folder_id?: string;
  is_favorite?: boolean;
  is_pinned?: boolean;
  expires_at?: string;
  totp_secret?: string;
}

export interface Folder {
  id: string;
  name: string;
  icon: string;
  color: string;
  parent_id?: string;
  sort_order: number;
  created_at: string;
  entry_count?: number;
}

export interface CreateFolderInput {
  name: string;
  icon?: string;
  color?: string;
  parent_id?: string;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
  created_at: string;
  entry_count?: number;
}

export interface CreateTagInput {
  name: string;
  color?: string;
}

export interface UnlockResponse {
  entries_count: number;
  folders: Folder[];
  tags: Tag[];
}

export type GlobalSearchResultType = 'password' | 'api_key' | 'image' | 'secure_note';

export interface GlobalSearchResult {
  id: string;
  title: string;
  category: string;
  result_type: GlobalSearchResultType;
  score: number;
  updated_at: string;
}

export interface GeneratorOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  digits: boolean;
  symbols: boolean;
  exclude_ambiguous: boolean;
}

export type StrengthLevel = 'Very Weak' | 'Weak' | 'Fair' | 'Strong' | 'Excellent';

export interface AppSettings {
  autoLockTimeout: number; // minutes
  clipboardClearTimeout: number; // seconds
  theme: 'light' | 'dark' | 'system';
  defaultPasswordLength: number;
  defaultGeneratorOptions: Omit<GeneratorOptions, 'length'>;
}

// ============ API Keys ============

export interface ApiKey {
  id: string;
  title: string;
  api_key?: string;
  base_url?: string;
  organization?: string;
  notes?: string;
  folder_id?: string;
  is_favorite: boolean;
  is_pinned: boolean;
  expires_at?: string;
  created_at: string;
  updated_at: string;
  tags: string[];
}

export interface ApiKeyListItem {
  id: string;
  title: string;
  organization?: string;
  folder_id?: string;
  is_favorite: boolean;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
  expires_at?: string;
  tags: string[];
}

export interface CreateApiKeyInput {
  title: string;
  api_key?: string;
  base_url?: string;
  organization?: string;
  notes?: string;
  folder_id?: string;
  expires_at?: string;
}

export interface UpdateApiKeyInput {
  title?: string;
  api_key?: string;
  base_url?: string;
  organization?: string;
  notes?: string;
  folder_id?: string;
  is_favorite?: boolean;
  is_pinned?: boolean;
  expires_at?: string;
}

// ============ Images ============

export interface ImageAsset {
  id: string;
  title: string;
  category: string;
  file_name: string;
  file_path: string;
  thumbnail_data?: string;
  file_size: number;
  mime_type?: string;
  notes?: string;
  folder_id?: string;
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
  tags: string[];
}

export interface ImageAssetListItem {
  id: string;
  title: string;
  category: string;
  file_name: string;
  thumbnail_data?: string;
  file_size: number;
  folder_id?: string;
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
  tags: string[];
}

export interface CreateImageInput {
  title: string;
  category?: string;
  source_path: string;
  notes?: string;
  folder_id?: string;
}

export interface UpdateImageInput {
  title?: string;
  category?: string;
  notes?: string;
  folder_id?: string;
  is_favorite?: boolean;
}

// ============ Secure Notes ============

export interface SecureNote {
  id: string;
  title: string;
  category: string;
  content?: string;
  folder_id?: string;
  is_favorite: boolean;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
  tags: string[];
}

export interface SecureNoteListItem {
  id: string;
  title: string;
  category: string;
  folder_id?: string;
  is_favorite: boolean;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
  tags: string[];
}

export interface CreateSecureNoteInput {
  title: string;
  category?: string;
  content?: string;
  folder_id?: string;
}

export interface UpdateSecureNoteInput {
  title?: string;
  category?: string;
  content?: string;
  folder_id?: string;
  is_favorite?: boolean;
  is_pinned?: boolean;
}

// ============ Active Module ============

export type ActiveModule = 'passwords' | 'api_keys' | 'images' | 'secure_notes';
