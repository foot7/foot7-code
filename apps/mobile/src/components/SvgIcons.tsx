import React from 'react';
import Svg, { Circle, Line, Path, Polygon, Polyline, Rect } from 'react-native-svg';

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

export function ChevronBackIcon({ color = '#FFFFFF', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="9 18 15 12 9 6" />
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
        strokeWidth={1.8}
      />
      <Polygon
        points="20,12 22.5,17.5 28,18 23.8,21.8 25,27.5 20,24.4 15,27.5 16.2,21.8 12,18 17.5,17.5"
        fill="#94CB25"
      />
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
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={filled ? 2.2 : 1.9} strokeLinecap="round" strokeLinejoin="round">
      <Path
        d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1v-9.5z"
        fill={filled ? color : 'none'}
        fillOpacity={filled ? 0.22 : 0}
      />
    </Svg>
  );
}

export function LeagueNavIcon({ color, size = 20, filled }: NavIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={filled ? 2.2 : 1.9} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M8 21h8" />
      <Path d="M12 17v4" />
      <Path
        d="M7 4h10v6a5 5 0 0 1-10 0V4z"
        fill={filled ? color : 'none'}
        fillOpacity={filled ? 0.22 : 0}
      />
      <Path d="M7 6H4v2a3 3 0 0 0 3 3" />
      <Path d="M17 6h3v2a3 3 0 0 1-3 3" />
    </Svg>
  );
}

export function ClubsNavIcon({ color, size = 20, filled }: NavIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={filled ? 2.2 : 1.9} strokeLinecap="round" strokeLinejoin="round">
      <Path
        d="M12 2l8 3.2v6.4c0 5-3.4 8.7-8 10.4-4.6-1.7-8-5.4-8-10.4V5.2L12 2z"
        fill={filled ? color : 'none'}
        fillOpacity={filled ? 0.22 : 0}
      />
      <Circle cx="12" cy="11" r="2.6" fill={filled ? color : 'none'} />
    </Svg>
  );
}

export function PlayersNavIcon({ color, size = 20, filled }: NavIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={filled ? 2.2 : 1.9} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx="9" cy="8" r="3.5" fill={filled ? color : 'none'} fillOpacity={filled ? 0.24 : 0} />
      <Path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" />
      <Circle cx="17" cy="9.5" r="2.5" />
      <Path d="M16.5 14.8c2.4.4 4.5 2.2 4.5 5.2" />
    </Svg>
  );
}

export function AccountNavIcon({ color, size = 20, filled }: NavIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={filled ? 2.2 : 1.9} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx="12" cy="8.5" r="4" fill={filled ? color : 'none'} fillOpacity={filled ? 0.24 : 0} />
      <Path
        d="M4.5 20.5c1-3.8 3.8-5.8 7.5-5.8s6.5 2 7.5 5.8"
        fill={filled ? color : 'none'}
        fillOpacity={filled ? 0.16 : 0}
      />
    </Svg>
  );
}
