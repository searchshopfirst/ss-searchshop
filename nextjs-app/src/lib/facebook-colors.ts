/**
 * Consistent color coding for Facebook Marketing objects
 * - Campaign: Blue with Layers icon
 * - Ad Set: Purple with LayoutGrid icon
 * - Ad: Green with FileImage icon
 */

import { Layers, LayoutGrid, FileImage, type LucideIcon } from 'lucide-react';

export type FacebookObjectType = 'campaign' | 'adset' | 'ad';

export const FB_OBJECT_ICONS: Record<FacebookObjectType, LucideIcon> = {
  campaign: Layers,
  adset: LayoutGrid,
  ad: FileImage,
};

export const getFbObjectIcon = (type: FacebookObjectType | string): LucideIcon => {
  const normalizedType = type.toLowerCase() as FacebookObjectType;
  return FB_OBJECT_ICONS[normalizedType] || FB_OBJECT_ICONS.campaign;
};

export const FB_OBJECT_COLORS = {
  campaign: {
    badge: 'bg-blue-500 hover:bg-blue-600 text-white',
    badgeLight: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
    bg: 'bg-blue-50 dark:bg-blue-950/20',
    bgHover: 'hover:bg-blue-100 dark:hover:bg-blue-900/30',
    border: 'border-blue-200 dark:border-blue-800',
    text: 'text-blue-600 dark:text-blue-400',
    icon: 'text-blue-500',
  },
  adset: {
    badge: 'bg-purple-500 hover:bg-purple-600 text-white',
    badgeLight: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
    bg: 'bg-purple-50 dark:bg-purple-950/20',
    bgHover: 'hover:bg-purple-100 dark:hover:bg-purple-900/30',
    border: 'border-purple-200 dark:border-purple-800',
    text: 'text-purple-600 dark:text-purple-400',
    icon: 'text-purple-500',
  },
  ad: {
    badge: 'bg-green-500 hover:bg-green-600 text-white',
    badgeLight: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
    bg: 'bg-green-50 dark:bg-green-950/20',
    bgHover: 'hover:bg-green-100 dark:hover:bg-green-900/30',
    border: 'border-green-200 dark:border-green-800',
    text: 'text-green-600 dark:text-green-400',
    icon: 'text-green-500',
  },
} as const;

export const getFbObjectColor = (type: FacebookObjectType | string) => {
  const normalizedType = type.toLowerCase() as FacebookObjectType;
  return FB_OBJECT_COLORS[normalizedType] || FB_OBJECT_COLORS.campaign;
};

export const getFbObjectLabel = (type: FacebookObjectType | string) => {
  switch (type.toLowerCase()) {
    case 'campaign':
      return 'Campaign';
    case 'adset':
      return 'Ad Set';
    case 'ad':
      return 'Ad';
    default:
      return type;
  }
};
