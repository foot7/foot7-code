import React from 'react';
import Svg, { ClipPath, Defs, Line, Path, Polygon, Polyline, Rect, Circle } from 'react-native-svg';

export function VerifiedShieldSvg({ size = 19 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 2L20 5.2V11.6C20 16.8 16.5 20.6 12 22C7.5 20.6 4 16.8 4 11.6V5.2L12 2Z"
        fill="#22C55E"
      />
      <Polyline
        points="8.5 12.2 10.9 14.6 15.8 9.6"
        stroke="#FFFFFF"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function VerifiedShieldOutlineSvg({ color = '#94CB25', size = 14 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <Polyline points="9 12 11 14 15 10" />
    </Svg>
  );
}

export function VerifiedCheckSvg({ size = 14 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="11" fill="#94CB25" />
      <Polyline
        points="7.5 12.5 10.5 15.5 16.5 9.2"
        stroke="#000000"
        strokeWidth={2.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function CalendarIcon({ color = '#FFFFFF', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Rect x="3" y="4" width="18" height="18" rx="2" />
      <Line x1="16" y1="2" x2="16" y2="6" />
      <Line x1="8" y1="2" x2="8" y2="6" />
      <Line x1="3" y1="10" x2="21" y2="10" />
    </Svg>
  );
}

export function BarChartIcon({ color = '#94CB25', size = 15 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
      <Line x1="18" y1="20" x2="18" y2="10" />
      <Line x1="12" y1="20" x2="12" y2="4" />
      <Line x1="6" y1="20" x2="6" y2="14" />
    </Svg>
  );
}

export function MapPinIcon({ color = '#94CB25', size = 15 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <Circle cx="12" cy="10" r="3" />
    </Svg>
  );
}

export function PitchIcon({ color = '#94CB25', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <Rect x="2.5" y="5" width="19" height="14" rx="2" />
      <Line x1="12" y1="5" x2="12" y2="19" />
      <Circle cx="12" cy="12" r="2.6" />
      <Path d="M2.5 9h2.8v6H2.5" />
      <Path d="M21.5 9h-2.8v6h2.8" />
    </Svg>
  );
}

export function FootballIcon({ color = '#94CB25', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.85} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx="12" cy="12" r="9.5" />
      <Polygon points="12 7.5 15.8 10.3 14.3 14.8 9.7 14.8 8.2 10.3" />
      <Line x1="12" y1="2.5" x2="12" y2="7.5" />
      <Line x1="20.8" y1="9" x2="15.8" y2="10.3" />
      <Line x1="17.8" y1="19.5" x2="14.3" y2="14.8" />
      <Line x1="6.2" y1="19.5" x2="9.7" y2="14.8" />
      <Line x1="3.2" y1="9" x2="8.2" y2="10.3" />
    </Svg>
  );
}

export function FootballBootIcon({ color = '#94CB25', size = 17 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.85} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 15h14.5a2 2 0 0 0 1.8-2.8l-1-2a2 2 0 0 0-1.8-1.2H14l-2.5-3.5H7.5L6 10l-2 1.5V15Z" />
      <Line x1="6" y1="15" x2="6" y2="17.5" />
      <Line x1="10" y1="15" x2="10" y2="17.5" />
      <Line x1="14" y1="15" x2="14" y2="17.5" />
      <Line x1="18" y1="15" x2="18" y2="17.5" />
    </Svg>
  );
}

export function StarIcon({ color = '#94CB25', size = 17 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <Polygon points="12 3 14.9 8.8 21.3 9.7 16.6 14.2 17.7 20.6 12 17.6 6.3 20.6 7.4 14.2 2.7 9.7 9.1 8.8 12 3" />
    </Svg>
  );
}

export function TrendUpIcon({ color = '#94CB25', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <Polyline points="17 6 23 6 23 12" />
    </Svg>
  );
}

export function TrophyIcon({ color = '#94CB25', size = 19 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
      <Path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
      <Path d="M4 22h16" />
      <Path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
      <Path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
      <Path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
    </Svg>
  );
}

export function EyeIcon({ color = '#6c737c', size = 14 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" />
      <Circle cx="12" cy="12" r="2.8" />
    </Svg>
  );
}

export function GlobeIcon({ color = '#94CB25', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx="12" cy="12" r="9.5" />
      <Path d="M2.5 12h19" />
      <Path d="M12 2.5a13 13 0 0 1 0 19 13 13 0 0 1 0-19z" />
    </Svg>
  );
}

export function EgyptFlagSvg({ size = 24 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Defs>
        <ClipPath id="egyptFlagClip">
          <Circle cx="12" cy="12" r="11" />
        </ClipPath>
      </Defs>
      <Rect x="1" y="1" width="22" height="7.4" fill="#CE1126" clipPath="url(#egyptFlagClip)" />
      <Rect x="1" y="8.4" width="22" height="7.2" fill="#FFFFFF" clipPath="url(#egyptFlagClip)" />
      <Rect x="1" y="15.6" width="22" height="7.4" fill="#000000" clipPath="url(#egyptFlagClip)" />
      <Polygon points="12 9.4 13.6 12 12 14.6 10.4 12" fill="#C09300" />
      <Circle cx="12" cy="12" r="11" stroke="rgba(255,255,255,0.22)" strokeWidth={1} />
    </Svg>
  );
}

export function ShieldOutlineSvg({
  fill = '#182414',
  stroke = '#94CB25',
  size = 26
}: {
  fill?: string;
  stroke?: string;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 2L20 5.2V11.6C20 16.8 16.5 20.6 12 22C7.5 20.6 4 16.8 4 11.6V5.2L12 2Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Circle cx="12" cy="11.5" r="2.2" fill={stroke} />
    </Svg>
  );
}

export function ChevronBackIcon({ color = '#FFFFFF', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="9 18 15 12 9 6" />
    </Svg>
  );
}

export function ChevronLeftIcon({ color = '#94CB25', size = 14 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="15 18 9 12 15 6" />
    </Svg>
  );
}

export function SearchIcon({ color = '#6c737c', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx="11" cy="11" r="7" />
      <Line x1="20" y1="20" x2="16.2" y2="16.2" />
    </Svg>
  );
}

export function CrestEmblemSvg({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <Path
        d="M20 3L33 8V20C33 28.5 26.5 34.5 20 37C13.5 34.5 7 28.5 7 20V8L20 3Z"
        fill="#0B110B"
        stroke="#94CB25"
        strokeWidth={2}
      />
      <Path
        d="M14 17.5C16.2 21.5 20 23.5 20 23.5C20 23.5 23.8 21.5 26 17.5L23.5 25.5C21.6 27.2 20 28.2 20 28.2C20 28.2 18.4 27.2 16.5 25.5L14 17.5Z"
        fill="#FFFFFF"
      />
      <Circle cx="20" cy="14.5" r="2.2" fill="#94CB25" />
    </Svg>
  );
}

interface NavIconProps {
  color: string;
  size?: number;
  filled?: boolean;
}

export function HomeNavIcon({ color, size = 20, filled }: NavIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={filled ? 2.15 : 1.9} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <Polyline points="9 22 9 12 15 12 15 22" />
    </Svg>
  );
}

export function LeagueNavIcon({ color, size = 20, filled }: NavIconProps) {
  return <TrophyIcon color={color} size={size} />;
}

export function ClubsNavIcon({ color, size = 20, filled }: NavIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={filled ? 2.15 : 1.9} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </Svg>
  );
}

export function PlayersNavIcon({ color, size = 20, filled }: NavIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={filled ? 2.15 : 1.9} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <Circle cx="9" cy="7" r="4" />
      <Path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <Path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </Svg>
  );
}

export function AccountNavIcon({ color, size = 20, filled }: NavIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={filled ? 2.15 : 1.9} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <Circle cx="12" cy="7" r="4" />
    </Svg>
  );
}

export function DefaultFanAvatarSvg({ size = 30, color = '#94CB25' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="8.2" r="4" fill={color} fillOpacity={0.22} stroke={color} strokeWidth={1.8} />
      <Path
        d="M4.5 20.2c0-3.4 3.4-5.7 7.5-5.7s7.5 2.3 7.5 5.7"
        fill={color}
        fillOpacity={0.14}
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function ExclamationIcon({ color = '#94CB25', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Line x1="12" y1="6.5" x2="12" y2="13.5" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      <Circle cx="12" cy="17.5" r="1.45" fill={color} />
    </Svg>
  );
}

export function InfoCircleIcon({ color = '#94CB25', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.85} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx="12" cy="12" r="9.5" />
      <Line x1="12" y1="11.5" x2="12" y2="16.2" />
      <Circle cx="12" cy="8" r="0.7" fill={color} stroke="none" />
    </Svg>
  );
}

export function LayersIcon({ color = '#94CB25', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.85} strokeLinecap="round" strokeLinejoin="round">
      <Polygon points="12 3 21 8 12 13 3 8 12 3" />
      <Polyline points="3 12.5 12 17.5 21 12.5" />
      <Polyline points="3 17 12 22 21 17" />
    </Svg>
  );
}

export function LogOutIcon({ color = '#f87171', size = 17 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <Polyline points="16 17 21 12 16 7" />
      <Line x1="21" y1="12" x2="9" y2="12" />
    </Svg>
  );
}

export function WhatsAppSvg({ size = 18, color = '#4ade80' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.96L0 24l6.33-1.66a11.86 11.86 0 0 0 5.73 1.46h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42Zm-8.46 18.31h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.84 9.84 0 0 1-1.51-5.25c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 6.99 2.9a9.82 9.82 0 0 1 2.9 7c0 5.45-4.44 9.88-9.88 9.88Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z" />
    </Svg>
  );
}
