import { invoke } from '@tauri-apps/api/core';
import type {
  ApiKey,
  ApiKeyListItem,
  CreateApiKeyInput,
  CreateEntryInput,
  CreateFolderInput,
  CreateImageInput,
  CreateSecureNoteInput,
  CreateTagInput,
  EntryListItem,
  Folder,
  GeneratorOptions,
  GlobalSearchResult,
  ImageAsset,
  ImageAssetListItem,
  PasswordEntry,
  SecureNote,
  SecureNoteListItem,
  Tag,
  UnlockResponse,
  UpdateApiKeyInput,
  UpdateEntryInput,
  UpdateImageInput,
  UpdateSecureNoteInput,
} from '@/types';

// ============ Auth ============

export async function isSetup(): Promise<boolean> {
  return invoke<boolean>('is_setup');
}

export async function setupMasterPassword(password: string, confirm: string): Promise<void> {
  return invoke('setup_master_password', { password, confirm });
}

export async function unlock(password: string): Promise<UnlockResponse> {
  return invoke<UnlockResponse>('unlock', { password });
}

export async function lock(): Promise<void> {
  return invoke('lock');
}

export async function changeMasterPassword(
  currentPassword: string,
  newPassword: string,
  confirm: string
): Promise<void> {
  return invoke('change_master_password', { currentPassword, newPassword, confirm });
}

export async function resetVault(): Promise<void> {
  return invoke('reset_vault');
}

export async function getDbPath(): Promise<string> {
  return invoke('get_db_path');
}

export async function createBackup(destination: string): Promise<void> {
  return invoke('create_backup', { destination });
}

export async function restoreBackup(source: string): Promise<void> {
  return invoke('restore_backup', { source });
}

// ============ Import/Export ============

export async function exportJson(destination: string): Promise<number> {
  return invoke('export_json', { destination });
}

export async function importJson(source: string): Promise<number> {
  return invoke('import_json', { source });
}

export async function exportCsv(destination: string): Promise<number> {
  return invoke('export_csv', { destination });
}

export async function importCsv(source: string): Promise<number> {
  return invoke('import_csv', { source });
}

// ============ Trash ============

export async function listTrash(): Promise<EntryListItem[]> {
  return invoke<EntryListItem[]>('list_trash');
}

export async function restoreEntry(id: string): Promise<void> {
  return invoke('restore_entry', { id });
}

export async function permanentDeleteEntry(id: string): Promise<void> {
  return invoke('permanent_delete_entry', { id });
}

export async function cleanupTrash(): Promise<number> {
  return invoke('cleanup_trash');
}

// ============ Entries ============

export async function createEntry(input: CreateEntryInput): Promise<PasswordEntry> {
  return invoke<PasswordEntry>('create_entry', { input });
}

export async function getEntry(id: string): Promise<PasswordEntry> {
  return invoke<PasswordEntry>('get_entry', { id });
}

export async function updateEntry(id: string, input: UpdateEntryInput): Promise<PasswordEntry> {
  return invoke<PasswordEntry>('update_entry', { id, input });
}

export async function deleteEntry(id: string): Promise<void> {
  return invoke('delete_entry', { id });
}

export async function listEntries(folderId?: string): Promise<EntryListItem[]> {
  return invoke<EntryListItem[]>('list_entries', { folderId: folderId || null });
}

export async function toggleFavorite(id: string): Promise<boolean> {
  return invoke<boolean>('toggle_favorite', { id });
}

export async function togglePin(id: string): Promise<boolean> {
  return invoke<boolean>('toggle_pin', { id });
}

// ============ Folders ============

export async function createFolder(input: CreateFolderInput): Promise<Folder> {
  return invoke<Folder>('create_folder', { input });
}

export async function renameFolder(id: string, name: string): Promise<void> {
  return invoke('rename_folder', { id, name });
}

export async function deleteFolder(id: string): Promise<void> {
  return invoke('delete_folder', { id });
}

export async function listFolders(): Promise<Folder[]> {
  return invoke<Folder[]>('list_folders');
}

// ============ Tags ============

export async function createTag(input: CreateTagInput): Promise<Tag> {
  return invoke<Tag>('create_tag', { input });
}

export async function deleteTag(id: string): Promise<void> {
  return invoke('delete_tag', { id });
}

export async function assignTag(entryId: string, tagId: string): Promise<void> {
  return invoke('assign_tag', { entryId, tagId });
}

export async function removeTag(entryId: string, tagId: string): Promise<void> {
  return invoke('remove_tag', { entryId, tagId });
}

export async function listTags(): Promise<Tag[]> {
  return invoke<Tag[]>('list_tags');
}

// ============ Search ============

export async function searchEntries(query: string, folderId?: string): Promise<EntryListItem[]> {
  return invoke<EntryListItem[]>('search_entries', { query, folderId: folderId || null });
}

export async function searchAll(query: string, folderId?: string, limit = 50): Promise<GlobalSearchResult[]> {
  return invoke<GlobalSearchResult[]>('search_all', { query, folderId: folderId || null, limit });
}

// ============ Generator ============

export async function generatePassword(options: GeneratorOptions): Promise<string> {
  return invoke<string>('generate_password', { options });
}

// ============ API Keys ============

export async function createApiKey(input: CreateApiKeyInput): Promise<ApiKey> {
  return invoke<ApiKey>('create_api_key', { input });
}

export async function getApiKey(id: string): Promise<ApiKey> {
  return invoke<ApiKey>('get_api_key', { id });
}

export async function updateApiKey(id: string, input: UpdateApiKeyInput): Promise<ApiKey> {
  return invoke<ApiKey>('update_api_key', { id, input });
}

export async function deleteApiKey(id: string): Promise<void> {
  return invoke('delete_api_key', { id });
}

export async function listApiKeys(folderId?: string): Promise<ApiKeyListItem[]> {
  return invoke<ApiKeyListItem[]>('list_api_keys', { folderId: folderId || null });
}

export async function toggleApiKeyFavorite(id: string): Promise<boolean> {
  return invoke<boolean>('toggle_api_key_favorite', { id });
}

export async function toggleApiKeyPin(id: string): Promise<boolean> {
  return invoke<boolean>('toggle_api_key_pin', { id });
}

export async function listApiKeyTrash(): Promise<ApiKeyListItem[]> {
  return invoke<ApiKeyListItem[]>('list_api_key_trash');
}

export async function restoreApiKey(id: string): Promise<void> {
  return invoke('restore_api_key', { id });
}

export async function permanentDeleteApiKey(id: string): Promise<void> {
  return invoke('permanent_delete_api_key', { id });
}

export async function assignApiKeyTag(apiKeyId: string, tagId: string): Promise<void> {
  return invoke('assign_api_key_tag', { apiKeyId, tagId });
}

export async function removeApiKeyTag(apiKeyId: string, tagId: string): Promise<void> {
  return invoke('remove_api_key_tag', { apiKeyId, tagId });
}

// ============ Images ============

export async function createImage(input: CreateImageInput): Promise<ImageAsset> {
  return invoke<ImageAsset>('create_image', { input });
}

export async function getImage(id: string): Promise<ImageAsset> {
  return invoke<ImageAsset>('get_image', { id });
}

export async function updateImage(id: string, input: UpdateImageInput): Promise<ImageAsset> {
  return invoke<ImageAsset>('update_image', { id, input });
}

export async function deleteImage(id: string): Promise<void> {
  return invoke('delete_image', { id });
}

export async function listImages(folderId?: string): Promise<ImageAssetListItem[]> {
  return invoke<ImageAssetListItem[]>('list_images', { folderId: folderId || null });
}

export async function toggleImageFavorite(id: string): Promise<boolean> {
  return invoke<boolean>('toggle_image_favorite', { id });
}

export async function listImageTrash(): Promise<ImageAssetListItem[]> {
  return invoke<ImageAssetListItem[]>('list_image_trash');
}

export async function restoreImage(id: string): Promise<void> {
  return invoke('restore_image', { id });
}

export async function permanentDeleteImage(id: string): Promise<void> {
  return invoke('permanent_delete_image', { id });
}

export async function assignImageTag(imageId: string, tagId: string): Promise<void> {
  return invoke('assign_image_tag', { imageId, tagId });
}

export async function removeImageTag(imageId: string, tagId: string): Promise<void> {
  return invoke('remove_image_tag', { imageId, tagId });
}

// ============ Security ============

export async function detectReusedPasswords(): Promise<string[][]> {
  return invoke<string[][]>('detect_reused_passwords');
}

export async function checkPasswordBreach(password: string): Promise<number> {
  return invoke<number>('check_password_breach', { password });
}

// ============ TOTP ============

export async function generateTotpCode(entryId: string): Promise<[string, number]> {
  return invoke<[string, number]>('generate_totp_code', { entryId });
}

// ============ Secure Notes ============

export async function createSecureNote(input: CreateSecureNoteInput): Promise<SecureNote> {
  return invoke<SecureNote>('create_secure_note', { input });
}

export async function getSecureNote(id: string): Promise<SecureNote> {
  return invoke<SecureNote>('get_secure_note', { id });
}

export async function updateSecureNote(id: string, input: UpdateSecureNoteInput): Promise<SecureNote> {
  return invoke<SecureNote>('update_secure_note', { id, input });
}

export async function deleteSecureNote(id: string): Promise<void> {
  return invoke('delete_secure_note', { id });
}

export async function listSecureNotes(folderId?: string): Promise<SecureNoteListItem[]> {
  return invoke<SecureNoteListItem[]>('list_secure_notes', { folderId: folderId || null });
}

export async function toggleSecureNoteFavorite(id: string): Promise<boolean> {
  return invoke<boolean>('toggle_secure_note_favorite', { id });
}

export async function toggleSecureNotePin(id: string): Promise<boolean> {
  return invoke<boolean>('toggle_secure_note_pin', { id });
}

export async function listSecureNoteTrash(): Promise<SecureNoteListItem[]> {
  return invoke<SecureNoteListItem[]>('list_secure_note_trash');
}

export async function restoreSecureNote(id: string): Promise<void> {
  return invoke('restore_secure_note', { id });
}

export async function permanentDeleteSecureNote(id: string): Promise<void> {
  return invoke('permanent_delete_secure_note', { id });
}

export async function assignSecureNoteTag(noteId: string, tagId: string): Promise<void> {
  return invoke('assign_secure_note_tag', { noteId, tagId });
}

export async function removeSecureNoteTag(noteId: string, tagId: string): Promise<void> {
  return invoke('remove_secure_note_tag', { noteId, tagId });
}
