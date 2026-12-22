import type { LogoConfig } from "@/lib/logo-config";

export interface EventDetailModel {
  id: string;
  slug: string;
  name: string;
  sport_type: "pickleball" | "hyrox" | "running" | "trail" | "triathlon" | "motorsport" | "other";
  event_date: string;
  location: string | null;
  province: string | null;
  organizer: string | null;
  categories: string[];
  pricing_mode: "paid" | "free";
  single_photo_price_vnd: number;
  combo_all_price_vnd: number;
  hot_storage_days: number;
  status: "draft" | "published" | "archived";
  visibility: "public" | "unlisted";
  enable_bib_search: boolean;
  enable_face_search: boolean;
  custom_domain: string | null;
  live_ingest_enabled: boolean;
  cover_r2_key: string | null;
  cover_preview_url: string | null;
  logo_config: LogoConfig & { logo_url: string | null };
}

export interface EventStatsModel {
  visible_photos: number;
  hidden_photos: number;
  ai_done: number;
  ai_pending: number;
  ai_failed: number;
  bib_count: number;
  face_count: number;
  paid_orders: number;
  revenue_vnd: number;
}

export interface AlbumModel {
  id: string;
  event_id: string;
  name: string;
  location_tag: string | null;
  sort_order: number;
  photo_count: number;
  logo_config: (LogoConfig & { logo_url: string | null }) | null;
}
