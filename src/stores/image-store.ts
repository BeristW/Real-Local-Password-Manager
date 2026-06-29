import { create } from 'zustand';
import * as bridge from '@/lib/tauri-bridge';
import type { ImageAssetListItem, ImageAsset, CreateImageInput, UpdateImageInput } from '@/types';

interface ImageState {
  images: ImageAssetListItem[];
  selectedImage: ImageAsset | null;
  isLoading: boolean;
  activeFolderId: string | null;
  showFavorites: boolean;

  loadImages: (folderId?: string) => Promise<void>;
  selectImage: (id: string) => Promise<void>;
  clearSelection: () => void;
  createImage: (input: CreateImageInput) => Promise<ImageAsset>;
  updateImage: (id: string, input: UpdateImageInput) => Promise<void>;
  deleteImage: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  setActiveFolderId: (id: string | null) => void;
  setShowFavorites: (show: boolean) => void;
}

const toImageListItem = (image: ImageAsset): ImageAssetListItem => ({
  id: image.id,
  title: image.title,
  category: image.category,
  file_name: image.file_name,
  thumbnail_data: image.thumbnail_data,
  file_size: image.file_size,
  folder_id: image.folder_id,
  is_favorite: image.is_favorite,
  created_at: image.created_at,
  updated_at: image.updated_at,
  tags: image.tags,
});

const belongsToFolder = (folderId: string | null, item: { folder_id?: string }) =>
  !folderId || item.folder_id === folderId;

const refreshImagesInBackground = async () => {
  try {
    const { activeFolderId } = useImageStore.getState();
    const images = await bridge.listImages(activeFolderId || undefined);
    useImageStore.setState({ images });
  } catch (e) {
    console.error('background images refresh error:', e);
  }
};

export const useImageStore = create<ImageState>((set, get) => ({
  images: [],
  selectedImage: null,
  isLoading: false,
  activeFolderId: null,
  showFavorites: false,

  loadImages: async (folderId) => {
    set({ isLoading: true });
    try {
      const images = await bridge.listImages(folderId);
      set({ images, isLoading: false });
    } catch (e) {
      console.error('loadImages error:', e);
      set({ isLoading: false });
    }
  },

  selectImage: async (id) => {
    try {
      const image = await bridge.getImage(id);
      const listItem = toImageListItem(image);
      const { activeFolderId } = get();
      set((state) => ({
        selectedImage: image,
        images: belongsToFolder(activeFolderId, listItem)
          ? state.images.map((e) => e.id === id ? { ...e, ...listItem } : e)
          : state.images,
      }));
    } catch (e) {
      console.error('selectImage error:', e);
    }
  },

  clearSelection: () => set({ selectedImage: null }),

  createImage: async (input) => {
    const image = await bridge.createImage(input);
    const listItem = toImageListItem(image);
    const { activeFolderId } = get();
    set((state) => ({
      images: belongsToFolder(activeFolderId, listItem)
        ? [listItem, ...state.images.filter((e) => e.id !== image.id)]
        : state.images,
      selectedImage: image,
    }));
    void refreshImagesInBackground();
    return image;
  },

  updateImage: async (id, input) => {
    const image = await bridge.updateImage(id, input);
    const listItem = toImageListItem(image);
    const { activeFolderId } = get();
    set((state) => ({
      selectedImage: image,
      images: belongsToFolder(activeFolderId, listItem)
        ? state.images.some((e) => e.id === id)
          ? state.images.map((e) => e.id === id ? { ...e, ...listItem } : e)
          : [listItem, ...state.images]
        : state.images.filter((e) => e.id !== id),
    }));
    void refreshImagesInBackground();
  },

  deleteImage: async (id) => {
    await bridge.deleteImage(id);
    set((state) => ({
      selectedImage: state.selectedImage?.id === id ? null : state.selectedImage,
      images: state.images.filter((e) => e.id !== id),
    }));
    void refreshImagesInBackground();
  },

  toggleFavorite: async (id) => {
    try {
      const newState = await bridge.toggleImageFavorite(id);
      set((state) => ({
        images: state.images.map((e) => e.id === id ? { ...e, is_favorite: newState } : e),
        selectedImage: state.selectedImage?.id === id
          ? { ...state.selectedImage, is_favorite: newState }
          : state.selectedImage,
      }));
    } catch (e) {
      console.error('toggleImageFavorite error:', e);
    }
  },

  setActiveFolderId: (id) => set({ activeFolderId: id }),
  setShowFavorites: (show) => set({ showFavorites: show }),
}));
