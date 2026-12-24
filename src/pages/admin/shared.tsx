import { useState, type ReactNode } from 'react';
import { addDoc, collection, deleteDoc, doc, setDoc } from 'firebase/firestore';
import { auth, db } from '../../lib/firebase';
import { api, img } from '../../lib/utils';
import { useApp } from '../../context/app';
import type { Img } from '../../types';

export const log = (action: string) => addDoc(collection(db, 'auditLogs'), { actor: auth.currentUser!.uid, email: auth.currentUser!.email ?? '', action, at: Date.now() }).catch(() => {});

/** Every admin write goes through here: real errors are shown, success is only reported after Firestore accepts. */
export function useWrite() {
  const { toast, reload } = useApp();
  const [busy, setBusy] = useState(false);
  const run = async (action: string, fn: () => Promise<unknown>) => {
    setBusy(true);
    try { await fn(); void log(action); toast('Saved'); reload(); return true; }
    catch (e) { toast((e as Error).message.includes('permission') ? 'You do not have permission to do that.' : `Not saved: ${(e as Error).message}`); return false; }
    finally { setBusy(false); }
  };
  return {
    busy, run,
    save: (path: string, id: string, data: object) => run(`save ${path}/${id}`, () => setDoc(doc(db, path, id), data, { merge: true })),
    remove: (path: string, id: string) => run(`delete ${path}/${id}`, () => deleteDoc(doc(db, path, id))),
  };
}

export async function upload(file: File, onProgress: (p: number) => void): Promise<Img> {
  if (!file.type.startsWith('image/') || file.size > 8_000_000) throw new Error(`${file.name}: use an image under 8 MB.`);
  const s = await api<{ signature: string; timestamp: number; folder: string; apiKey: string; cloud: string }>('/api/admin/uploads', {});
  const form = new FormData();
  Object.entries({ file, api_key: s.apiKey, timestamp: String(s.timestamp), folder: s.folder, signature: s.signature }).forEach(([k, v]) => form.set(k, v));
  const result = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${s.cloud}/image/upload`);
    xhr.upload.onprogress = (e) => onProgress(Math.round(e.loaded / e.total * 100));
    xhr.onload = () => xhr.status < 300 ? resolve(JSON.parse(xhr.responseText)) : reject(new Error('Upload failed.'));
    xhr.onerror = () => reject(new Error('Upload failed. Check your connection.'));
    xhr.send(form);
  });
  const image = { url: result.secure_url, publicId: result.public_id, alt: file.name.replace(/\.\w+$/, '') };
  await addDoc(collection(db, 'media'), { ...image, createdAt: Date.now() });
  return image;
}

export function ImageInput({ images, onChange, multiple }: { images: Img[]; onChange: (i: Img[]) => void; multiple?: boolean }) {
  const { toast } = useApp();
  const [progress, setProgress] = useState<number | null>(null);
  const pick = async (files: FileList | null) => {
    if (!files?.length) return;
    let next = multiple ? images : [];
    try { for (const f of Array.from(files)) { next = [...next, await upload(f, setProgress)]; onChange(next); } }
    catch (e) { toast((e as Error).message); }
    setProgress(null);
  };
  const move = (i: number, d: number) => { const n = [...images]; [n[i], n[i + d]] = [n[i + d], n[i]]; onChange(n); };
  return (
    <div>
      <div className="flex flex-wrap gap-3 mb-2">{images.map((image, i) => <figure key={image.url} className="text-xs text-center">
        <img src={img(image.url, 200)} alt={image.alt ?? ''} className="size-24 object-cover border border-sand" />
        {multiple && <><button type="button" className="px-2 py-1" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move earlier">←</button><button type="button" className="px-2 py-1" disabled={i === images.length - 1} onClick={() => move(i, 1)} aria-label="Move later">→</button></>}
        <button type="button" className="px-2 py-1 underline" onClick={() => onChange(images.filter((_, n) => n !== i))}>Remove</button>
      </figure>)}</div>
      <input type="file" accept="image/*" multiple={multiple} disabled={progress !== null} onChange={(e) => { void pick(e.target.files); e.target.value = ''; }} aria-label="Upload image" />
      {progress !== null && <p role="status"><progress value={progress} max={100} /> {progress}%</p>}
    </div>
  );
}
export const Head = ({ title, children }: { title: string; children?: ReactNode }) => <div className="flex flex-wrap gap-3 justify-between items-center mb-5"><h1 className="text-2xl">{title}</h1><div className="flex flex-wrap gap-2">{children}</div></div>;
export const Table = ({ headings, rows }: { headings: string[]; rows: ReactNode[][] }) => (
  <div className="card !p-0 overflow-x-auto"><table className="w-full text-sm text-left">
    <thead className="bg-cream"><tr>{headings.map((h) => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead>
    <tbody className="divide-y divide-sand">{rows.length ? rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="p-3 align-middle">{c}</td>)}</tr>) : <tr><td className="p-6 text-muted" colSpan={headings.length}>Nothing here yet.</td></tr>}</tbody>
  </table></div>
);
export function csv(name: string, rows: (string | number)[][]) {
  // Prefix formula characters so spreadsheets do not execute customer input.
  const text = rows.map((r) => r.map((c) => `"${String(c).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type: 'text/csv' })), download: name });
  a.click(); URL.revokeObjectURL(a.href);
}
