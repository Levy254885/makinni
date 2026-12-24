import { randomBytes } from 'node:crypto';
import { body, db, handle, isEmail, json, rateLimit, text, UserError } from '../_lib/server.js';
import { call } from '../_lib/cloudinary.js';
import { notifyAdmin } from '../_lib/email.js';

export const POST = handle(async (req) => {
  await rateLimit(req, 'inquiry', 6);
  const input = await body(req);
  if (input.website) return json({ reference: 'OK' }); // honeypot
  const type = ['custom', 'contact', 'newsletter'].includes(input.type) ? input.type : 'contact';
  const data = {
    type, name: text(input.name, 100), phone: text(input.phone, 30), email: text(input.email, 150).toLowerCase(),
    furnitureType: text(input.furnitureType, 80), dimensions: text(input.dimensions, 150), material: text(input.material, 80),
    colour: text(input.colour, 60), budget: text(input.budget, 60), description: text(input.description, 3000),
  };
  if (type === 'newsletter') {
    if (!isEmail(data.email)) throw new UserError('Enter a valid email address.');
  } else {
    if (!data.name || !data.description) throw new UserError('Add your name and a message.');
    if (data.phone.replace(/\D/g, '').length < 9 && !isEmail(data.email)) throw new UserError('Add a phone number or email so we can reply.');
  }
  let referenceImage = null;
  if (type === 'custom' && input.image) {
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(input.image) || input.image.length > 3_000_000) throw new UserError('Use a JPG, PNG or WebP image under 2 MB.');
    const up = await call('upload', { folder: 'makinni/inquiries', allowed_formats: 'jpg,png,webp' }, input.image);
    referenceImage = { url: up.secure_url, publicId: up.public_id };
  }
  const reference = `INQ-${randomBytes(3).toString('hex').toUpperCase()}`;
  await db().collection('inquiries').add({ ...data, referenceImage, reference, status: 'new', notes: '', createdAt: Date.now() });
  if (type !== 'newsletter') await notifyAdmin(`New ${type} inquiry ${reference}`, [`${data.name}, ${data.phone} ${data.email}`, data.furnitureType, data.description]);
  return json({ reference });
});
