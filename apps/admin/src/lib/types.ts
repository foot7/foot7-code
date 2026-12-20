export interface LeagueGroup {
  id: string;
  slug: string;
  title: string;
  teams_count_label: string;
  sort_order: number;
}

export interface LeagueStats {
  id: string;
  total_goals: number;
  avg_goals: number;
  clean_sheets: number;
  yellow_cards: number;
  red_cards: number;
}

export type RankZone = 'qualify' | 'playoff' | 'out';

export interface Club {
  id: string;
  slug: string;
  group_id: string;
  name_ar: string;
  name_en: string;
  crest_key: string;
  crest_url: string | null;
  city: string;
  country: string;
  founded_year: number;
  stadium_name: string;
  stadium_capacity: string;
  stadium_surface: string;
  stadium_image_url: string | null;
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
  rank_zone: RankZone;
  market_value: string;
  value_growth: string;
  is_featured: boolean;
  is_active?: boolean;
  created_at?: string;
}

export interface PreviousClubItem {
  period: string;
  club: string;
  en: string;
  crest: string;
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
  ovr_rating?: number;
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
  video_title: string | null;
  video_url: string | null;
  videos?: PlayerVideoItem[];
  bio: string;
  previous_clubs: PreviousClubItem[];
  gallery_urls: string[];
  is_featured: boolean;
}

export interface MatchStatRow {
  label: string;
  home: string;
  away: string;
}

export interface MatchRecord {
  id: string;
  slug: string;
  group_id: string;
  home_club_id: string;
  away_club_id: string;
  home_club?: Pick<Club, 'id' | 'slug' | 'name_ar' | 'crest_key' | 'crest_url'>;
  away_club?: Pick<Club, 'id' | 'slug' | 'name_ar' | 'crest_key' | 'crest_url'>;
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
  team_stats: MatchStatRow[];
  show_on_home: boolean;
}

export interface NewsArticle {
  id: string;
  slug: string;
  club_id: string | null;
  club_name?: string;
  club_crest_key?: string;
  badge: string;
  category: string;
  title: string;
  excerpt: string;
  full_body: string;
  tag: string;
  image_key: string;
  image_url: string | null;
  views_label: string;
  time_label: string;
  is_urgent: boolean;
  published_at: string;
}

export interface FanProfile {
  id: string;
  user_id?: string | null;
  email?: string | null;
  full_name: string;
  phone?: string | null;
  fav_club_id: string | null;
  is_active?: boolean;
  last_sign_in_at?: string | null;
  created_at: string;
}

export interface ClubStaffItem {
  id: string;
  club_id: string;
  name: string;
  role: string;
  avatar_url?: string | null;
  sort_order: number;
}

export interface ClubAchievementItem {
  id: string;
  club_id: string;
  title: string;
  season_year: string;
  sort_order: number;
}

export interface ClubMediaItem {
  id: string;
  club_id: string;
  media_type: 'photo' | 'video';
  media_url: string;
  title: string | null;
  sort_order: number;
}

export interface StaffMember {
  user_id: string;
  email: string;
  role: 'super_admin' | 'admin' | 'editor' | 'match_operator';
  full_name: string;
  job_title: string;
  is_active: boolean;
  created_at: string;
  last_sign_in_at: string | null;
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
