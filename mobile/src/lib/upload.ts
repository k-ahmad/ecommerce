import * as ImagePicker from 'expo-image-picker';
import { api } from '@/lib/api';

type UploadConfig = { enabled: boolean; cloudName: string; uploadPreset: string };

let cached: UploadConfig | null = null;

async function config(): Promise<UploadConfig> {
  if (!cached) cached = (await api<UploadConfig>('/admin/upload-config')).data;
  return cached;
}

/** Lets the admin pick photos from the gallery and uploads them. Returns the new image URLs. */
export async function pickAndUploadPhotos(multiple: boolean): Promise<string[]> {
  const cfg = await config();
  if (!cfg.enabled) throw new Error('Photo upload is not set up yet. Paste an image link instead.');

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: multiple,
    selectionLimit: multiple ? 6 : 1,
    quality: 0.8,
  });
  if (result.canceled) return [];

  const urls: string[] = [];
  for (const asset of result.assets) {
    const form = new FormData();
    form.append('file', {
      uri: asset.uri,
      name: asset.fileName || 'photo.jpg',
      type: asset.mimeType || 'image/jpeg',
    } as any);
    form.append('upload_preset', cfg.uploadPreset);

    const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/upload`, { method: 'POST', body: form });
    const json = await res.json();
    if (!res.ok || !json.secure_url) throw new Error(json?.error?.message || 'Photo upload failed.');
    urls.push(json.secure_url.replace('/upload/', '/upload/f_auto,q_auto,w_1200/'));
  }
  return urls;
}
