// 写真の保存（IndexedDB）。localStorage には入れない（容量が小さいため）。
import { useEffect, useState } from 'preact/hooks';
import { clear, createStore, del, get, set } from 'idb-keyval';
import { STORAGE_PREFIX } from '../config/env';

const store = createStore(`${STORAGE_PREFIX}-photos`, 'photos');

/**
 * 長辺 1280px の JPEG に縮小する（写真の向きはブラウザが直す）。
 * img.decode() は使わない：原寸のまま全部展開してしまう。読み込みだけ待って小さい canvas に描くと、ブラウザが縮めながら展開できる。
 * 4800 万画素の JPEG で測ると（2026-12-11・Chrome）、増えるメモリの最大は decode() 約 170MB → これ 約 100MB。
 * createImageBitmap の resize 指定は約 250MB で逆に増えたので使わない。
 */
export async function compressPhoto(file: Blob, maxSide = 1280): Promise<{ blob: Blob; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  const canvas = document.createElement('canvas');
  try {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('image load failed'));
      img.src = url;
    });
    if (!img.naturalWidth || !img.naturalHeight) throw new Error('image has no size');
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.round(img.naturalWidth * scale);
    const height = Math.round(img.naturalHeight * scale);
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')!.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/jpeg', 0.85),
    );
    return { blob, width, height };
  } finally {
    // 展開した写真と canvas をすぐ手放す
    img.onload = img.onerror = null;
    img.removeAttribute('src');
    canvas.width = canvas.height = 0;
    URL.revokeObjectURL(url);
  }
}

export const savePhoto = (id: string, blob: Blob) => set(id, blob, store);
export const loadPhoto = (id: string) => get<Blob>(id, store);
export const deletePhoto = (id: string) => del(id, store);
/** 設定の「データを全部消す」 */
export const clearPhotos = () => clear(store);

/** 写真を読み込んで表示用 URL を返す（アンマウント時に解放） */
export function usePhotoURL(id: string | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    let objectUrl: string | null = null;
    let alive = true;
    loadPhoto(id).then((blob) => {
      if (!alive || !blob) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    });
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);
  return url;
}
