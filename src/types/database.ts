/**
 * Luvia V1.1 — Logical Supabase Database TypeScript Definitions
 * Mirrors supabase/migrations/0001..0004 (14 personal/platform + 8 Together = 22 tables).
 * Replace or augment with `supabase gen types typescript` once linked to a live dev project.
 */

import type {
  CareRequestOption,
  ConnectionStatus,
  FlowIntensity,
  MoodOption,
  PredictionMode,
  SharingScope,
  SymptomStatus,
} from "./domain";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          nickname: string | null;
          timezone: string;
          locale: string;
          adult_eligible: boolean;
          onboarding_completed: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          nickname?: string | null;
          timezone?: string;
          locale?: string;
          adult_eligible: boolean;
          onboarding_completed?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
        Relationships: [];
      };
      cycle_preferences: {
        Row: {
          user_id: string;
          usual_cycle_length: number | null;
          usual_period_duration: number | null;
          regularity: "regular" | "somewhat_irregular" | "irregular" | "unknown" | null;
          goal: string | null;
          prediction_mode: PredictionMode;
          show_fertility_estimates: boolean;
          week_start: 0 | 1;
          source_revision: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          usual_cycle_length?: number | null;
          usual_period_duration?: number | null;
          regularity?: "regular" | "somewhat_irregular" | "irregular" | "unknown" | null;
          goal?: string | null;
          prediction_mode?: PredictionMode;
          show_fertility_estimates?: boolean;
          week_start?: 0 | 1;
          source_revision?: number;
        };
        Update: Partial<Database["public"]["Tables"]["cycle_preferences"]["Insert"]>;
        Relationships: [];
      };
      period_records: {
        Row: {
          id: string;
          user_id: string;
          start_date: string;
          end_date: string | null;
          private_notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          start_date: string;
          end_date?: string | null;
          private_notes?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["period_records"]["Insert"]>;
        Relationships: [];
      };
      daily_logs: {
        Row: {
          id: string;
          user_id: string;
          log_date: string;
          mood: MoodOption | null;
          mood_custom: string | null;
          flow: FlowIntensity | null;
          spotting: boolean;
          pain: number | null;
          energy: number | null;
          sleep_minutes: number | null;
          sleep_quality: number | null;
          water_ml: number | null;
          activity_minutes: number | null;
          notes: string | null;
          symptom_status: SymptomStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          log_date: string;
          mood?: MoodOption | null;
          mood_custom?: string | null;
          flow?: FlowIntensity | null;
          spotting?: boolean;
          pain?: number | null;
          energy?: number | null;
          sleep_minutes?: number | null;
          sleep_quality?: number | null;
          water_ml?: number | null;
          activity_minutes?: number | null;
          notes?: string | null;
          symptom_status?: SymptomStatus;
        };
        Update: Partial<Database["public"]["Tables"]["daily_logs"]["Insert"]>;
        Relationships: [];
      };
      symptom_catalog: {
        Row: {
          id: string;
          code: string;
          name: string;
          category: string;
          icon: string;
          active: boolean;
        };
        Insert: Omit<Database["public"]["Tables"]["symptom_catalog"]["Row"], "id"> & {
          id?: string;
        };
        Update: Partial<Database["public"]["Tables"]["symptom_catalog"]["Insert"]>;
        Relationships: [];
      };
      daily_log_symptoms: {
        Row: {
          daily_log_id: string;
          symptom_id: string;
          severity: number | null;
          created_at: string;
        };
        Insert: {
          daily_log_id: string;
          symptom_id: string;
          severity?: number | null;
        };
        Update: Partial<Database["public"]["Tables"]["daily_log_symptoms"]["Insert"]>;
        Relationships: [];
      };
      predictions: {
        Row: {
          id: string;
          user_id: string;
          expected_start_date: string | null;
          earliest_start_date: string | null;
          latest_start_date: string | null;
          estimated_cycle_length: number | null;
          estimated_period_duration: number | null;
          cycle_day: number | null;
          optional_ovulation_date: string | null;
          fertile_window_start: string | null;
          fertile_window_end: string | null;
          data_sufficiency: string;
          availability_status: string;
          explanation: string | null;
          model_version: string;
          source_revision: number;
          generated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["predictions"]["Row"], "id" | "generated_at"> & {
          id?: string;
          generated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["predictions"]["Insert"]>;
        Relationships: [];
      };
      wellness_messages: {
        Row: {
          id: string;
          title: string;
          body: string;
          phase: string | null;
          mood_category: string | null;
          language: string;
          active: boolean;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["wellness_messages"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["wellness_messages"]["Insert"]>;
        Relationships: [];
      };
      favourite_messages: {
        Row: {
          user_id: string;
          message_id: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          message_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["favourite_messages"]["Insert"]>;
        Relationships: [];
      };
      wellness_articles: {
        Row: {
          id: string;
          slug: string;
          title: string;
          summary: string;
          content: string;
          category: string;
          sources: Json;
          reviewer: string | null;
          reviewed_at: string | null;
          status: "draft" | "reviewed" | "published" | "archived";
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["wellness_articles"]["Row"], "id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["wellness_articles"]["Insert"]>;
        Relationships: [];
      };
      reminder_preferences: {
        Row: {
          id: string;
          user_id: string;
          type: string;
          connection_id: string | null;
          time_of_day: string;
          lead_days: number;
          quiet_start: string | null;
          quiet_end: string | null;
          enabled: boolean;
          discreet_mode: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: string;
          connection_id?: string | null;
          time_of_day?: string;
          lead_days?: number;
          quiet_start?: string | null;
          quiet_end?: string | null;
          enabled?: boolean;
          discreet_mode?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["reminder_preferences"]["Insert"]>;
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          recipient_id: string;
          type: string;
          scheduled_at: string;
          status: "pending" | "delivered" | "cancelled" | "dismissed";
          read_at: string | null;
          connection_id: string | null;
          deduplication_key: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          recipient_id: string;
          type: string;
          scheduled_at: string;
          status?: "pending" | "delivered" | "cancelled" | "dismissed";
          read_at?: string | null;
          connection_id?: string | null;
          deduplication_key: string;
        };
        Update: Partial<Pick<Database["public"]["Tables"]["notifications"]["Row"], "read_at" | "status">>;
        Relationships: [];
      };
      privacy_consents: {
        Row: {
          id: string;
          user_id: string;
          consent_type: string;
          policy_version: string;
          granted_at: string;
          withdrawn_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          consent_type: string;
          policy_version: string;
          granted_at?: string;
          withdrawn_at?: string | null;
        };
        Update: {
          withdrawn_at?: string | null;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          endpoint: string;
          public_key: string;
          auth_key: string;
          revoked_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          endpoint: string;
          public_key: string;
          auth_key: string;
          revoked_at?: string | null;
        };
        Update: {
          revoked_at?: string | null;
        };
        Relationships: [];
      };
      couple_connections: {
        Row: {
          id: string;
          owner_id: string;
          partner_id: string;
          status: Exclude<ConnectionStatus, "pending">;
          initiator_id: string | null;
          initiated_by_role: "owner" | "partner";
          approved_at: string | null;
          paused_at: string | null;
          ended_at: string | null;
          consent_revision: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          partner_id: string;
          status?: Exclude<ConnectionStatus, "pending">;
          initiator_id?: string | null;
          initiated_by_role?: "owner" | "partner";
          consent_revision?: number;
        };
        Update: Partial<Database["public"]["Tables"]["couple_connections"]["Row"]>;
        Relationships: [];
      };
      couple_invites: {
        Row: {
          id: string;
          owner_id: string;
          initiator_role: "owner" | "partner";
          token_hash: string;
          code_hash: string | null;
          code_expires_at: string | null;
          expires_at: string;
          accepted_by: string | null;
          accepted_at: string | null;
          cancelled_at: string | null;
          connection_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          initiator_role?: "owner" | "partner";
          token_hash: string;
          code_hash?: string | null;
          code_expires_at?: string | null;
          expires_at: string;
        };
        Update: Partial<Database["public"]["Tables"]["couple_invites"]["Row"]>;
        Relationships: [];
      };
      sharing_permissions: {
        Row: {
          connection_id: string;
          scope: SharingScope;
          enabled: boolean;
          granted_at: string | null;
          revoked_at: string | null;
          consent_version: number;
          updated_at: string;
        };
        Insert: {
          connection_id: string;
          scope: SharingScope;
          enabled?: boolean;
          granted_at?: string | null;
          revoked_at?: string | null;
          consent_version?: number;
        };
        Update: {
          enabled?: boolean;
          granted_at?: string | null;
          revoked_at?: string | null;
          consent_version?: number;
        };
        Relationships: [];
      };
      shared_daily_entries: {
        Row: {
          id: string;
          connection_id: string;
          owner_id: string;
          local_date: string;
          category: "mood" | "symptoms";
          payload: Json;
          shared_at: string;
          expires_at: string;
          withdrawn_at: string | null;
        };
        Insert: {
          id?: string;
          connection_id: string;
          owner_id: string;
          local_date: string;
          category: "mood" | "symptoms";
          payload: Json;
          expires_at: string;
          withdrawn_at?: string | null;
        };
        Update: {
          payload?: Json;
          expires_at?: string;
          withdrawn_at?: string | null;
        };
        Relationships: [];
      };
      care_requests: {
        Row: {
          id: string;
          connection_id: string;
          owner_id: string;
          selections: CareRequestOption[];
          shared_text: string | null;
          shared_at: string;
          expires_at: string;
          withdrawn_at: string | null;
        };
        Insert: {
          id?: string;
          connection_id: string;
          owner_id: string;
          selections: CareRequestOption[];
          shared_text?: string | null;
          expires_at: string;
          withdrawn_at?: string | null;
        };
        Update: {
          selections?: CareRequestOption[];
          shared_text?: string | null;
          expires_at?: string;
          withdrawn_at?: string | null;
        };
        Relationships: [];
      };
      love_notes: {
        Row: {
          id: string;
          connection_id: string;
          sender_id: string;
          recipient_id: string;
          body: string;
          message_type: "text" | "hug" | "heart" | "suggestion";
          reaction: "heart" | "hug" | "smile" | null;
          reacted_at: string | null;
          sent_at: string;
          read_at: string | null;
          sender_hidden_at: string | null;
          recipient_hidden_at: string | null;
          idempotency_key: string;
        };
        Insert: {
          id?: string;
          connection_id: string;
          sender_id: string;
          recipient_id: string;
          body: string;
          message_type?: "text" | "hug" | "heart" | "suggestion";
          idempotency_key: string;
        };
        Update: {
          read_at?: string | null;
          reaction?: "heart" | "hug" | "smile" | null;
          reacted_at?: string | null;
          sender_hidden_at?: string | null;
          recipient_hidden_at?: string | null;
        };
        Relationships: [];
      };
      rate_limit_events: {
        Row: {
          id: string;
          user_id: string;
          bucket: "invite_accept" | "invite_create" | "love_note";
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          bucket: "invite_accept" | "invite_create" | "love_note";
        };
        Update: never;
        Relationships: [];
      };
      connection_audit_logs: {
        Row: {
          id: string;
          connection_id: string;
          actor_id: string;
          action: string;
          scope: SharingScope | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          connection_id: string;
          actor_id: string;
          action: string;
          scope?: SharingScope | null;
        };
        Update: never;
        Relationships: [];
      };
      connection_safety_actions: {
        Row: {
          id: string;
          actor_id: string;
          subject_id: string;
          connection_id: string | null;
          action: "block" | "report" | "mute";
          status: "open" | "active" | "resolved";
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id: string;
          subject_id: string;
          connection_id?: string | null;
          action: "block" | "report" | "mute";
          status?: "open" | "active" | "resolved";
        };
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
