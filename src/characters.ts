const art = `${import.meta.env.BASE_URL}art/`;

export const characters = [
  { id: 'farmer', name: '農夫', portrait: `${art}farmer-idle.webp` },
  { id: 'companion', name: '年輕女性', portrait: `${art}orchard-companion.webp` },
] as const;

export type OrchardCharacter = (typeof characters)[number];
