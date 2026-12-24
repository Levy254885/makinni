import { body, db, handle, json, requireAdmin, text, UserError } from '../_lib/server.js';
import { call, cloudinary, sign } from '../_lib/cloudinary.js';

/** Provider configuration status (booleans only). */
export const GET = handle(async (req) => {
  await requireAdmin(req);
  const e = process.env;
  return json({
    paystack: Boolean(e.PAYSTACK_SECRET_KEY && e.SITE_URL),
    cloudinary: Boolean(e.CLOUDINARY_CLOUD_NAME && e.CLOUDINARY_API_KEY && e.CLOUDINARY_API_SECRET),
    email: Boolean(e.RESEND_API_KEY && e.RESEND_FROM), adminEmail: Boolean(e.ADMIN_NOTIFICATION_EMAIL),
  });
});

export const POST = handle(async (req) => {
  await requireAdmin(req, ['owner', 'editor']);
  const input = await body(req);
  if (input.action === 'delete') {
    const publicId = text(input.publicId, 200);
    if (!publicId.startsWith('makinni/')) throw new UserError('Invalid image.');
    const products = await db().collection('products').get();
    if (products.docs.some((d) => d.get('images')?.some((i: any) => i.publicId === publicId))) throw new UserError('This image is used by a product. Remove it there first.');
    await call('destroy', { public_id: publicId });
    return json({ ok: true });
  }
  const { cloud, key } = cloudinary();
  const params = { folder: 'makinni/store', timestamp: Math.floor(Date.now() / 1000) };
  return json({ ...params, signature: sign(params), apiKey: key, cloud });
});
