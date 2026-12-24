import { createHash } from 'node:crypto';
import { UserError } from './pricing.js';

export function cloudinary() {
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  if (!cloud || !key || !secret) throw new UserError('Image uploads are not configured yet.', 503);
  return { cloud, key, secret };
}
export function sign(params: Record<string, string | number>) {
  const base = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  return createHash('sha1').update(base + cloudinary().secret).digest('hex');
}
export async function call(action: 'upload' | 'destroy', params: Record<string, string | number>, file?: string) {
  const { cloud, key } = cloudinary();
  const all = { ...params, timestamp: Math.floor(Date.now() / 1000) };
  const form = new FormData();
  Object.entries(all).forEach(([k, v]) => form.set(k, String(v)));
  form.set('api_key', key); form.set('signature', sign(all));
  if (file) form.set('file', file);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/${action}`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(`Cloudinary ${action} failed (${res.status})`);
  return res.json() as Promise<any>;
}
