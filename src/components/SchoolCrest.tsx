/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import {
  WIKIPEDIA_EMBLEM_PAGES,
  getCachedSchoolEmblemUrl,
  getLocalSchoolEmblemUrl,
  resolveWikipediaEmblemUrl,
} from '../data/schoolEmblems';
import { CrestMotif, School } from '../types/carnaval';

interface SchoolCrestProps {
  school: Pick<School, 'id' | 'shortName' | 'colors' | 'motif' | 'emblemUrl'>;
  size?: number;
  className?: string;
}

function renderMotifPath(motif: CrestMotif, fill: string, stroke: string) {
  switch (motif) {
    case 'crown':
      return (
        <g fill={fill} stroke={stroke} strokeWidth="0.9" strokeLinejoin="round">
          <path d="M12 27L9 16l5.5 4.2L20 12l5.5 8.2L31 16l-3 11H12z" />
          <rect x="12" y="28.5" width="16" height="2.4" rx="1" />
          <circle cx="20" cy="10.2" r="1.4" />
        </g>
      );
    case 'eagle':
      return (
        <g fill={fill} stroke={stroke} strokeWidth="0.7" strokeLinejoin="round">
          <path d="M20 11l3 3.5 9-2.5-5 6.5 4 2.5-8 1-3 7-3-7-8-1 4-2.5-5-6.5 9 2.5L20 11z" />
          <circle cx="20" cy="14" r="2" />
        </g>
      );
    case 'bird':
      return (
        <g fill={fill} stroke={stroke} strokeWidth="0.7" strokeLinejoin="round">
          <path d="M11 24c4-1 7-4 9-8 1-2 3-3 5-2l5-2-3 4c0 5-4 10-10 11-2 .4-4 .1-6-3z" />
          <path d="M19 18l-7-6 2 8" />
        </g>
      );
    case 'star':
      return (
        <path
          d="M20 9.5l3.1 6.4 7 1-5.1 5 1.2 7L20 25.6 13.8 28.9l1.2-7-5.1-5 7-1L20 9.5z"
          fill={fill}
          stroke={stroke}
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
      );
    case 'flower':
      return (
        <g fill={fill} stroke={stroke} strokeWidth="0.7">
          <circle cx="20" cy="14" r="4" />
          <circle cx="25.5" cy="18" r="4" />
          <circle cx="23.5" cy="24.5" r="4" />
          <circle cx="16.5" cy="24.5" r="4" />
          <circle cx="14.5" cy="18" r="4" />
          <circle cx="20" cy="20" r="3" fill={stroke} />
        </g>
      );
    case 'drum':
      return (
        <g fill={fill} stroke={stroke} strokeWidth="1">
          <rect x="11.5" y="13.5" width="17" height="13" rx="2" />
          <line x1="11.5" y1="16.5" x2="28.5" y2="16.5" />
          <line x1="11.5" y1="23.5" x2="28.5" y2="23.5" />
          <path d="M13.5 16.5L17 23.5L20 16.5L23 23.5L26.5 16.5" fill="none" />
        </g>
      );
    case 'lion':
    case 'tiger':
      return (
        <g fill={fill} stroke={stroke} strokeWidth="0.8" strokeLinejoin="round">
          <path d="M20 10l4 2 4 1 1 4 2 3-2 4-3 3-6 2-6-2-3-3-2-4 2-3 1-4 4-1 4-2z" />
          <circle cx="17" cy="19" r="1.3" fill={stroke} />
          <circle cx="23" cy="19" r="1.3" fill={stroke} />
          <path d="M18 23h4l-2 2-2-2z" fill={stroke} />
        </g>
      );
    case 'dragon':
      return (
        <path
          d="M12 27c2-5 4-6 4-10 0-3 2-6 6-6 3 0 5 2 6 4l-3 1c1 2 0 4-2 5 2 1 3 3 2 6-3-1-5-1-7 1-2-1-4-1-6-1z"
          fill={fill}
          stroke={stroke}
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
      );
    case 'diamond':
      return (
        <path
          d="M20 9.5L30 20 20 30.5 10 20 20 9.5z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1"
        />
      );
    case 'anchor':
      return (
        <g fill="none" stroke={fill} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="20" cy="12.5" r="2.2" />
          <line x1="20" y1="15" x2="20" y2="29" />
          <line x1="14.5" y1="18.5" x2="25.5" y2="18.5" />
          <path d="M12.5 23.5c1.5 4 4.5 5.5 7.5 5.5s6-1.5 7.5-5.5" />
        </g>
      );
    case 'leaf':
      return (
        <g fill={fill} stroke={stroke} strokeWidth="0.8">
          <path d="M20 10c4.5 3.5 7 8 7 12a7 7 0 01-14 0c0-4 2.5-8.5 7-12z" />
          <line x1="20" y1="14" x2="20" y2="30" stroke={stroke} strokeWidth="1.2" />
        </g>
      );
    case 'sword':
      return (
        <g fill={fill} stroke={stroke} strokeWidth="0.8" strokeLinejoin="round">
          <path d="M20 9l2.4 13h-4.8L20 9z" />
          <rect x="13" y="22" width="14" height="2.4" rx="1" />
          <rect x="18.8" y="24.4" width="2.4" height="5.5" rx="0.8" />
        </g>
      );
    case 'sun':
      return (
        <g fill={fill} stroke={stroke} strokeWidth="0.8">
          <circle cx="20" cy="20" r="5.5" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line
              key={deg}
              x1="20"
              y1="10.5"
              x2="20"
              y2="13"
              stroke={fill}
              strokeWidth="2"
              strokeLinecap="round"
              transform={`rotate(${deg} 20 20)`}
            />
          ))}
        </g>
      );
    case 'peacock':
      return (
        <g fill={fill} stroke={stroke} strokeWidth="0.7">
          <path d="M20 28c-6 0-10-4-10-10 3 2 5 2 6 0 0-4 2-7 4-8 2 1 4 4 4 8 1 2 3 2 6 0 0 6-4 10-10 10z" />
          <circle cx="14" cy="16" r="1.4" />
          <circle cx="20" cy="12" r="1.5" />
          <circle cx="26" cy="16" r="1.4" />
        </g>
      );
    case 'compass':
      return (
        <g fill={fill} stroke={stroke} strokeWidth="0.9">
          <circle cx="20" cy="20" r="8.5" fill="none" stroke={fill} strokeWidth="1.8" />
          <path d="M20 12.5l2.5 7.5L20 27.5 17.5 20 20 12.5z" />
        </g>
      );
    case 'feather':
      return (
        <path
          d="M27 11c-6 1-11 6-14 14l-1.5 4 4-1.5c8-3 13-8 14-14L27 11z"
          fill={fill}
          stroke={stroke}
          strokeWidth="0.9"
        />
      );
    case 'bell':
      return (
        <g fill={fill} stroke={stroke} strokeWidth="0.8">
          <path d="M20 11a6 6 0 016 6v5l2 2.5H12l2-2.5v-5a6 6 0 016-6z" />
          <circle cx="20" cy="27.2" r="2" />
        </g>
      );
    case 'shield':
    default:
      return (
        <path
          d="M20 10.5l8 3v6.5c0 4.8-3.4 8.3-8 9.8-4.6-1.5-8-5-8-9.8v-6.5l8-3z"
          fill={fill}
          stroke={stroke}
          strokeWidth="0.9"
        />
      );
  }
}

function normalizeAssetUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('/assets/') || url.startsWith('/src/assets/')) {
    return `.${url}`;
  }
  return url;
}

export function SchoolCrest({ school, size = 36, className = '' }: SchoolCrestProps) {
  const localUrl = getLocalSchoolEmblemUrl(school.id);
  const directUrl = normalizeAssetUrl(school.emblemUrl) || localUrl || null;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [wikiUrl, setWikiUrl] = useState<string | null>(() => {
    if (directUrl) return null;
    const cached = getCachedSchoolEmblemUrl(school.id);
    return cached ?? null;
  });

  useEffect(() => {
    if (directUrl) {
      setWikiUrl(null);
      return;
    }
    const cached = getCachedSchoolEmblemUrl(school.id);
    if (cached !== undefined) {
      setWikiUrl(cached);
      return;
    }
    setWikiUrl(null);
    if (!WIKIPEDIA_EMBLEM_PAGES[school.id] && !school.shortName) return;
    let active = true;
    resolveWikipediaEmblemUrl(school.id, school.shortName).then((url) => {
      if (active) setWikiUrl(url);
    });
    return () => {
      active = false;
    };
  }, [school.id, school.shortName, directUrl]);

  const activeUrl = directUrl || wikiUrl || null;
  const imgFailed = Boolean(activeUrl && failedUrl === activeUrl);

  if (activeUrl && !imgFailed) {
    return (
      <img
        src={activeUrl}
        alt={`Pavilhão ${school.shortName}`}
        data-school-id={school.id}
        width={size}
        height={size}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(activeUrl)}
        className={`shrink-0 rounded-lg object-contain bg-[#F6F7FA] border border-[#D4AF37]/45 p-0.5 shadow-sm ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  const clipId = `crest_clip_${school.id.replace(/[^a-zA-Z0-9_-]/g, '')}_${size}`;
  const { primary, secondary, tertiary } = school.colors;

  // Escolhe cor de alto contraste para o símbolo central
  const isPrimaryLight =
    primary.toUpperCase() === '#FFFFFF' || primary.toUpperCase() === '#FFD100';
  const symbolFill =
    tertiary.toUpperCase() === '#D4AF37' || tertiary.toUpperCase() === '#FFD100'
      ? tertiary
      : isPrimaryLight
        ? secondary
        : '#F7E7B4';
  const symbolStroke = primary.toUpperCase() === '#18181B' ? '#090B10' : 'rgba(9,11,16,0.55)';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      role="img"
      data-school-id={school.id}
      aria-label={`Brasão ${school.shortName}`}
      className={`shrink-0 ${className}`}
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M20 2.5L35 7.5V19.5C35 28.8 28.6 34.8 20 37.8C11.4 34.8 5 28.8 5 19.5V7.5L20 2.5Z" />
        </clipPath>
      </defs>

      {/* Base do pavilhão com raios diagonais das cores oficiais */}
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="40" height="40" fill={primary} />
        <polygon points="0,0 40,0 20,20" fill={secondary} opacity="0.92" />
        <polygon points="0,40 40,40 20,20" fill={primary} />
        <polygon points="0,12 20,20 0,28" fill={tertiary} opacity="0.45" />
        <polygon points="40,12 20,20 40,28" fill={tertiary} opacity="0.45" />
        {/* Medalhão central para nitidez do brasão */}
        <circle cx="20" cy="20" r="10.8" fill={primary} stroke={secondary} strokeWidth="1.4" />
        {renderMotifPath(school.motif, symbolFill, symbolStroke)}
      </g>

      {/* Borda heráldica dourada/metálica */}
      <path
        d="M20 2.5L35 7.5V19.5C35 28.8 28.6 34.8 20 37.8C11.4 34.8 5 28.8 5 19.5V7.5L20 2.5Z"
        stroke="#D4AF37"
        strokeWidth="1.4"
      />
    </svg>
  );
}
