export interface UserOut {
  id: number;
  username: string;
  email: string;
  role: "admin" | "organizer" | "player" | string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface GameOut {
  id: number;
  name: string;
  participant_type: "individual" | "team" | string;
  team_size: number;
  scoring_type: "win_loss" | "round_score" | "battle_royale_points" | string;
  default_best_of: number;
  points_config?: { placement?: number[]; per_kill?: number } | null;
}

export interface TournamentOut {
  id: number;
  name: string;
  description?: string | null;
  rules?: string | null;
  game_id: number;
  organizer_id: number;
  format: string;
  status: "draft" | "open" | "check_in" | "ongoing" | "finished" | string;
  max_participants: number;
  created_at?: string | null;
}

export interface TournamentDetailOut extends TournamentOut {
  game: GameOut;
  participants: number;
}

export interface RegistrationOut {
  id: number;
  tournament_id: number;
  user_id?: number | null;
  team_id?: number | null;
  token: string;
  checked_in: boolean;
  in_game_id?: string | null;
}

export interface MatchOut {
  id: number;
  tournament_id: number;
  round_number: number;
  match_number: number;
  player1_id?: number | null;
  player2_id?: number | null;
  winner_id?: number | null;
  team1_id?: number | null;
  team2_id?: number | null;
  winner_team_id?: number | null;
  next_match_id?: number | null;
  status: "scheduled" | "reported" | "verified" | string;
}

export interface LeaderboardRow {
  rank: number;
  participant_id: number;
  name: string;
  user_id?: number | null;
  username?: string | null;
  team_id?: number | null;
  team_name?: string | null;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
}

export interface TeamMemberOut {
  user_id: number;
  username: string;
  role: string;
  joined_at?: string | null;
}

export interface TeamOut {
  id: number;
  name: string;
  tag: string;
  game_id: number;
  leader_id: number;
  description?: string | null;
  member_count: number;
  created_at?: string | null;
}

export interface TeamDetailOut extends TeamOut {
  members: TeamMemberOut[];
}

export interface ChatRoomOut {
  id: number;
  room_type: "match" | "tournament" | "team" | string;
  match_id?: number | null;
  tournament_id?: number | null;
  team_id?: number | null;
  label: string;
  is_read_only: boolean;
  created_at?: string | null;
}

export interface ChatMessageOut {
  id: number;
  room_id: number;
  room_type: string;
  match_id?: number | null;
  tournament_id?: number | null;
  team_id?: number | null;
  sender_id: number;
  sender_username: string;
  content: string;
  created_at?: string | null;
}

export interface NotificationOut {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at?: string | null;
}

export interface UserProfileOut {
  user_id: number;
  username: string;
  role: string;
  display_name?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
  favorite_game_id?: number | null;
  favorite_game_name?: string | null;
  followers_count: number;
  following_count: number;
  posts_count: number;
  tournaments_played: number;
  wins: number;
  created_at?: string | null;
}

export interface PostOut {
  id: number;
  author_id: number;
  author_username: string;
  game_id?: number | null;
  game_name?: string | null;
  content: string;
  image_url?: string | null;
  likes_count: number;
  comments_count: number;
  liked_by_me: boolean;
  created_at?: string | null;
}

export interface CommentOut {
  id: number;
  post_id: number;
  author_id: number;
  author_username: string;
  content: string;
  created_at?: string | null;
}

export interface PostDetailOut extends PostOut {
  comments: CommentOut[];
}

export interface DashboardOut {
  users: number;
  tournaments: number;
  tournaments_by_status: Record<string, number>;
  registrations: number;
  matches_by_status: Record<string, number>;
}

export interface AuditLogOut {
  id: number;
  ip_address: string;
  endpoint: string;
  status_code: number;
  action?: string | null;
  user_id?: number | null;
  details?: Record<string, unknown> | null;
  created_at?: string | null;
}

export interface AuditSummaryOut {
  total_requests: number;
  by_status: Record<string, number>;
  endpoints_by_status: Record<string, string[]>;
  unique_ips: number;
}
