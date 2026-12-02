import { DiceSkinId } from '../shared/types';

export type { DiceSkinId };

export interface DiceSkinSpec {
  id: DiceSkinId;
  label: string;
  faceBackground: string;
  faceBorder: string;
  faceShadow: string;
  pipColor: string;
  pipOneColor: string;
  pipShadow: string;
  pipOneRing?: string;
  sheenGradient?: string;
  badgeBg: string;
  badgeText: string;
  badgeDoubleText: string;
  badgeBorder?: string;
}

export const DEFAULT_DICE_SKIN: DiceSkinId = 'classic';

export const DICE_SKINS: ReadonlyArray<DiceSkinSpec> = [
  {
    id: 'classic',
    label: 'Классика',
    faceBackground: 'linear-gradient(145deg, #FFFFFF 0%, #F1F5F9 100%)',
    faceBorder: '#CBD5E1',
    faceShadow: 'inset 0 1px 0 rgba(255,255,255,0.95), inset 0 -2px 4px rgba(15,23,42,0.08)',
    pipColor: '#111827',
    pipOneColor: '#DC2626',
    pipShadow: 'inset 0 1px 1.5px rgba(0,0,0,0.45)',
    badgeBg: '#111827',
    badgeText: '#FFFFFF',
    badgeDoubleText: '#93C5FD',
  },
  {
    id: 'obsidian',
    label: 'Обсидиан',
    faceBackground: 'linear-gradient(145deg, #2B3444 0%, #111827 70%, #0B1120 100%)',
    faceBorder: '#3F4C61',
    faceShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), inset 0 -2px 5px rgba(0,0,0,0.65)',
    pipColor: '#F8FAFC',
    pipOneColor: '#60A5FA',
    pipShadow: '0 0.5px 1px rgba(0,0,0,0.65)',
    pipOneRing: '0 0 0 1.5px rgba(96,165,250,0.32)',
    badgeBg: '#0F172A',
    badgeText: '#F8FAFC',
    badgeDoubleText: '#60A5FA',
    badgeBorder: '#334155',
  },
  {
    id: 'ruby',
    label: 'Рубин',
    faceBackground: 'linear-gradient(145deg, #D92B45 0%, #A9172E 58%, #7F1022 100%)',
    faceBorder: '#EB5E73',
    faceShadow: 'inset 0 1.5px 2px rgba(255,255,255,0.32), inset 0 -3px 6px rgba(68,6,17,0.55)',
    pipColor: '#FFFDF9',
    pipOneColor: '#FFFFFF',
    pipShadow: '0 1px 1.5px rgba(74,7,18,0.55)',
    sheenGradient:
      'linear-gradient(135deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.04) 44%, transparent 60%)',
    badgeBg: '#8E1326',
    badgeText: '#FFFDF9',
    badgeDoubleText: '#FDE68A',
    badgeBorder: '#C83B52',
  },
  {
    id: 'brass',
    label: 'Латунь',
    faceBackground: 'linear-gradient(145deg, #F6DD93 0%, #D9A744 52%, #B58122 100%)',
    faceBorder: '#E9C86F',
    faceShadow: 'inset 0 1.5px 1.5px rgba(255,250,224,0.65), inset 0 -3px 5px rgba(107,69,11,0.45)',
    pipColor: '#231707',
    pipOneColor: '#7C2D12',
    pipShadow: 'inset 0 1px 1px rgba(0,0,0,0.4), 0 0.5px 0 rgba(255,244,200,0.55)',
    sheenGradient:
      'linear-gradient(125deg, rgba(255,255,255,0.34) 0%, transparent 40%, rgba(255,243,196,0.16) 72%, transparent 100%)',
    badgeBg: '#231707',
    badgeText: '#F6DD93',
    badgeDoubleText: '#FDE68A',
    badgeBorder: '#B58122',
  },
  {
    id: 'emerald',
    label: 'Изумруд',
    faceBackground: 'linear-gradient(145deg, #18A56C 0%, #0E7A50 56%, #075336 100%)',
    faceBorder: '#3CC88D',
    faceShadow: 'inset 0 1.5px 2px rgba(255,255,255,0.34), inset 0 -3px 6px rgba(4,47,30,0.58)',
    pipColor: '#F8FFFC',
    pipOneColor: '#FDE68A',
    pipShadow: '0 1px 1.5px rgba(4,47,30,0.55)',
    pipOneRing: '0 0 0 1.5px rgba(253,230,138,0.35)',
    sheenGradient:
      'linear-gradient(135deg, rgba(255,255,255,0.3) 0%, rgba(255,255,255,0.05) 45%, transparent 62%)',
    badgeBg: '#0A5E3E',
    badgeText: '#F8FFFC',
    badgeDoubleText: '#FDE68A',
    badgeBorder: '#2EA876',
  },
];

export const DICE_SKIN_MAP: Record<DiceSkinId, DiceSkinSpec> = {
  classic: DICE_SKINS[0],
  obsidian: DICE_SKINS[1],
  ruby: DICE_SKINS[2],
  brass: DICE_SKINS[3],
  emerald: DICE_SKINS[4],
};

export function isValidDiceSkin(value: unknown): value is DiceSkinId {
  return (
    value === 'classic' ||
    value === 'obsidian' ||
    value === 'ruby' ||
    value === 'brass' ||
    value === 'emerald'
  );
}

export function getDiceSkinSpec(skin?: DiceSkinId | null): DiceSkinSpec {
  if (skin && isValidDiceSkin(skin)) {
    return DICE_SKIN_MAP[skin];
  }
  return DICE_SKIN_MAP[DEFAULT_DICE_SKIN];
}
