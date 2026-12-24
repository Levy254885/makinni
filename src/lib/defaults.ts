import type { Block, Content, Settings } from '../types';
const blank: Block = { title: '', body: '', image: '', link: '' };

export const defaultSettings: Settings = {
  storeName: 'Makinni Furniture Kenya', logoUrl: '', phone: '0722 775 963', email: 'Makinnifurniturekenya@gmail.com',
  whatsapp: '254722775963', location: 'Makinni Furniture Kenya', hours: '', instagram: '', facebook: '', tiktok: '',
  announcement: '', zones: [], paystackEnabled: false, arrangeEnabled: true,
  seoTitle: 'Makinni Furniture Kenya', seoDescription: 'Discover furniture that brings comfort, character and timeless style into your space.',
};

export const defaultContent: Content = {
  heroHeading: 'Make room for better living.',
  heroText: 'Discover furniture that brings comfort, character and timeless style into your space.',
  heroImage: '', heroPrimary: 'Explore collection', heroPrimaryLink: '/shop', heroSecondary: 'Discover Makinni',
  promo: blank,
  intro: { ...blank, title: 'Furniture for the way you live', body: 'Explore pieces for living, resting, dining and working.' },
  collection: blank,
  custom: { ...blank, title: 'Made to fit your space.', body: 'Tell us what you have in mind: size, material, colour and budget.' },
  featuredProductIds: [], featuredCategoryIds: [], why: [], testimonials: [], instagramGallery: [], customGallery: [],
  about: [], footerText: 'Furniture for comfortable, characterful spaces.',
  deliveryPolicy: '', returnsPolicy: '', privacyPolicy: '', termsPolicy: '',
};
