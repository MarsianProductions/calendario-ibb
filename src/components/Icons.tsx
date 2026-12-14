import { Ban, Clapperboard, Globe, Music2, Rocket, Scissors, Share2 } from 'lucide-react';
import type { CardStatus } from '../types';

export function StatusIcon({ status, size = 14 }: { status: CardStatus; size?: number }) {
  switch (status) {
    case 'grabando':
      return <Clapperboard size={size} strokeWidth={2.2} />;
    case 'editando':
      return <Scissors size={size} strokeWidth={2.2} />;
    case 'publicado':
      return <Rocket size={size} strokeWidth={2.2} />;
    case 'cancelado':
      return <Ban size={size} strokeWidth={2.2} />;
  }
}

export function PlatformIcon({ slug, size = 13 }: { slug: string; size?: number }) {
  const normalized = slug.toLowerCase();
  if (normalized.includes('instagram')) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
        <circle cx="12" cy="12" r="4.2" />
        <circle cx="17.6" cy="6.4" r="1.1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (normalized.includes('youtube')) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="2" y="5" width="20" height="14" rx="4" />
        <polygon points="10,9 15.5,12 10,15" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (normalized.includes('tiktok')) return <Music2 size={size} strokeWidth={2.1} />;
  if (normalized.includes('web')) return <Globe size={size} strokeWidth={2.1} />;
  return <Share2 size={size} strokeWidth={2.1} />;
}

export function BrandLogoSvg({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect x="8" y="10" width="48" height="12" rx="6" fill="#751D49" />
      <circle cx="18" cy="16" r="3" fill="#5AE3C6" />
      <circle cx="29" cy="16" r="3" fill="#C069E6" />
      <rect x="8" y="28" width="22" height="26" rx="6" fill="#C069E6" />
      <rect x="35" y="28" width="21" height="11" rx="5" fill="#5AE3C6" />
      <rect x="35" y="43" width="21" height="11" rx="5" fill="#6899B2" />
    </svg>
  );
}
