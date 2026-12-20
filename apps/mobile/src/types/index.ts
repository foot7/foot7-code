export interface LeagueStats {
  total_goals: number;
  avg_goals: number;
  clean_sheets: number;
  yellow_cards: number;
  red_cards: number;
}

export interface Club {
  id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  crest_key: string;
  crest_url?: string | null;
  city: string;
  country: string;
  founded_year: number;
  stadium_name: string;
  stadium_capacity: string;
  stadium_surface: string;
  stadium_image_url?: string | null;
  president_name: string;
  president_role: string;
  bio: string;
  played: number;
  won: number;
  drawn?: number;
  lost?: number;
  recent_form?: ('W' | 'D' | 'L')[];
  goal_diff: string;
  points: number;
  rank_order: number;
  rank_label: string;
  rank_zone: 'qualify' | 'playoff' | 'out';
  market_value: string;
  value_growth: string;
  is_active?: boolean;
  created_at?: string;
}

export interface PlayerVideoItem {
  id: string;
  title: string;
  url: string;
}

export interface Player {
  id: string;
  slug: string;
  club_id: string | null;
  club_name?: string;
  is_free_agent?: boolean;
  contact_phone?: string | null;
  name_ar: string;
  position_ar: 'حارس' | 'دفاع' | 'وسط' | 'هجوم';
  pos_code: string;
  pos_title: string;
  shirt_number: number;
  market_value: string;
  match_rating: number;
  goals: number;
  assists: number;
  matches_played: number;
  age: string;
  height: string;
  country: string;
  city: string;
  preferred_foot: string;
  portrait_key: string;
  portrait_url: string | null;
  video_title?: string | null;
  video_url?: string | null;
  videos?: PlayerVideoItem[];
  gallery_urls?: string[];
  bio: string;
  previous_clubs: { period: string; club: string; en: string; crest: string }[];
}

export interface MatchRecord {
  id: string;
  slug: string;
  home_club_id?: string;
  away_club_id?: string;
  match_day: string;
  round_number?: number;
  match_date?: string | null;
  status: 'live' | 'upcoming' | 'finished' | 'postponed';
  kickoff_time: string;
  home_score: number;
  away_score: number;
  current_minute: string | null;
  stadium_name: string;
  referee_name?: string | null;
  mvp_player_id?: string | null;
  mvp_player_name?: string | null;
  half_duration?: number;
  match_notes?: string | null;
  scorers: string[];
  home_club?: { id: string; name_ar: string; crest_url?: string | null };
  away_club?: { id: string; name_ar: string; crest_url?: string | null };
}

export interface NewsArticle {
  id: string;
  badge: string;
  club_name?: string;
  title: string;
  excerpt: string;
  full_body: string;
  tag: string;
  image_key?: string | null;
  image_url?: string | null;
  views_label: string;
  time_label: string;
  published_at?: string;
}

export interface FanUser {
  id: string;
  email: string;
  full_name: string;
  fav_club_id: string | null;
}

export interface FanSession {
  fan: FanUser;
  accessToken: string;
  refreshToken?: string;
}

export interface AppAboutSettings {
  about_title: string;
  about_body: string;
  what_we_do_title: string;
  what_we_do_body: string;
  whatsapp_phone: string;
  whatsapp_label: string;
  updated_at: string;
}
