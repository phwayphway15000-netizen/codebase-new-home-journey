export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      academy_settings: {
        Row: {
          key: string
          published: boolean
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          published?: boolean
          value?: string
        }
        Update: {
          key?: string
          published?: boolean
          value?: string
        }
        Relationships: []
      }
      access_grants: {
        Row: {
          course_id: string
          created_at: string
          email: string
          enrollment_id: string | null
          grant_type: string
          granted_by: string
          id: string
          payment_note: string
          phone: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          updated_at: string
          updated_by: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          email: string
          enrollment_id?: string | null
          grant_type: string
          granted_by: string
          id?: string
          payment_note?: string
          phone?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
          user_id?: string | null
        }
        Update: {
          course_id?: string
          created_at?: string
          email?: string
          enrollment_id?: string | null
          grant_type?: string
          granted_by?: string
          id?: string
          payment_note?: string
          phone?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "access_grants_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "access_grants_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_emails: {
        Row: {
          email: string
        }
        ComputedFields: never
        Insert: {
          email: string
        }
        Update: {
          email?: string
        }
        Relationships: []
      }
      announcement_receipts: {
        Row: {
          announcement_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          announcement_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_receipts_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          content: string
          created_at: string
          expires_at: string | null
          id: string
          published_at: string | null
          severity: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          expires_at?: string | null
          id?: string
          published_at?: string | null
          severity?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          published_at?: string | null
          severity?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      audit_events: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id: string
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bunny_security_checks: {
        Row: {
          direct_media_denied: boolean
          embed_tokens: boolean
          id: boolean
          library_id: string | null
          method: string
          preview_referrer: boolean
          signed_allowed: boolean
          unsigned_denied: boolean
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          direct_media_denied?: boolean
          embed_tokens?: boolean
          id?: boolean
          library_id?: string | null
          method?: string
          preview_referrer?: boolean
          signed_allowed?: boolean
          unsigned_denied?: boolean
          verified_at?: string
        }
        Update: {
          direct_media_denied?: boolean
          embed_tokens?: boolean
          id?: boolean
          library_id?: string | null
          method?: string
          preview_referrer?: boolean
          signed_allowed?: boolean
          unsigned_denied?: boolean
          verified_at?: string
        }
        Relationships: []
      }
      cms_sections: {
        Row: {
          body: string
          image: string
          key: string
          position: number
          published: boolean
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          image?: string
          key: string
          position?: number
          published?: boolean
          title?: string
        }
        Update: {
          body?: string
          image?: string
          key?: string
          position?: number
          published?: boolean
          title?: string
        }
        Relationships: []
      }
      courses: {
        Row: {
          access_days: number | null
          category: string
          created_at: string
          description: string
          id: string
          is_featured: boolean
          price_approved: boolean
          price_mmk: number | null
          slug: string
          status: string
          thumbnail: string
          title: string
        }
        ComputedFields: never
        Insert: {
          access_days?: number | null
          category?: string
          created_at?: string
          description?: string
          id?: string
          is_featured?: boolean
          price_approved?: boolean
          price_mmk?: number | null
          slug: string
          status?: string
          thumbnail?: string
          title: string
        }
        Update: {
          access_days?: number | null
          category?: string
          created_at?: string
          description?: string
          id?: string
          is_featured?: boolean
          price_approved?: boolean
          price_mmk?: number | null
          slug?: string
          status?: string
          thumbnail?: string
          title?: string
        }
        Relationships: []
      }
      enrollments: {
        Row: {
          course_id: string
          expires_at: string
          id: string
          revoked_at: string | null
          source_code: string | null
          starts_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          expires_at: string
          id?: string
          revoked_at?: string | null
          source_code?: string | null
          starts_at?: string
          user_id: string
        }
        Update: {
          course_id?: string
          expires_at?: string
          id?: string
          revoked_at?: string | null
          source_code?: string | null
          starts_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_source_code_fkey"
            columns: ["source_code"]
            isOneToOne: true
            referencedRelation: "redeem_codes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_users: {
        Row: {
          claimed_by: string | null
          display_name: string
          email: string
          legacy_id: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          claimed_by?: string | null
          display_name?: string
          email: string
          legacy_id: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          claimed_by?: string | null
          display_name?: string
          email?: string
          legacy_id?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      lesson_bunny_videos: {
        Row: {
          encrypted_video: string
          lesson_id: string
          library_id: string
          updated_at: string
          upload_expires_at: string | null
          video_fingerprint: string
        }
        ComputedFields: never
        Insert: {
          encrypted_video: string
          lesson_id: string
          library_id: string
          updated_at?: string
          upload_expires_at?: string | null
          video_fingerprint: string
        }
        Update: {
          encrypted_video?: string
          lesson_id?: string
          library_id?: string
          updated_at?: string
          upload_expires_at?: string | null
          video_fingerprint?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_bunny_videos_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: true
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_cover_paths: {
        Row: {
          cover_path: string | null
          lesson_id: string
        }
        ComputedFields: never
        Insert: {
          cover_path?: string | null
          lesson_id: string
        }
        Update: {
          cover_path?: string | null
          lesson_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_cover_paths_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: true
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_progress: {
        Row: {
          completed: boolean
          lesson_id: string
          manual_completed: boolean | null
          position_seconds: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          lesson_id: string
          manual_completed?: boolean | null
          position_seconds?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          completed?: boolean
          lesson_id?: string
          manual_completed?: boolean | null
          position_seconds?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_watch_stats: {
        Row: {
          completed_at: string | null
          last_report_at: string | null
          lesson_id: string
          updated_at: string
          user_id: string
          watched: unknown
          watched_seconds: number
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          last_report_at?: string | null
          lesson_id: string
          updated_at?: string
          user_id: string
          watched?: unknown
          watched_seconds?: number
        }
        Update: {
          completed_at?: string | null
          last_report_at?: string | null
          lesson_id?: string
          updated_at?: string
          user_id?: string
          watched?: unknown
          watched_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "lesson_watch_stats_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_watch_stats_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          auto_publish: boolean
          description: string
          duration_seconds: number
          id: string
          module_id: string
          position: number
          status: string
          title: string
          upload_request: string | null
          video_status: string
        }
        ComputedFields: never
        Insert: {
          auto_publish?: boolean
          description?: string
          duration_seconds?: number
          id?: string
          module_id: string
          position?: number
          status?: string
          title: string
          upload_request?: string | null
          video_status?: string
        }
        Update: {
          auto_publish?: boolean
          description?: string
          duration_seconds?: number
          id?: string
          module_id?: string
          position?: number
          status?: string
          title?: string
          upload_request?: string | null
          video_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "lessons_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      modules: {
        Row: {
          course_id: string
          id: string
          position: number
          title: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          id?: string
          position?: number
          title: string
        }
        Update: {
          course_id?: string
          id?: string
          position?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "modules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          amount_mmk: number
          course_id: string
          created_at: string
          id: string
          receipt_path: string
          reference: string
          rejection_reason: string | null
          reviewed_at: string | null
          status: string
          user_id: string
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount_mmk: number
          course_id: string
          created_at?: string
          id?: string
          receipt_path: string
          reference?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          status?: string
          user_id: string
          verified_by?: string | null
        }
        Update: {
          amount_mmk?: number
          course_id?: string
          created_at?: string
          id?: string
          receipt_path?: string
          reference?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          status?: string
          user_id?: string
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          email: string
          id: string
          legacy_user_id: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          email: string
          id: string
          legacy_user_id?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          email?: string
          id?: string
          legacy_user_id?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      redeem_codes: {
        Row: {
          assigned_to: string | null
          code_hash: string
          course_id: string
          created_at: string
          expires_at: string
          id: string
          order_id: string | null
          redeemed_at: string | null
          redeemed_by: string | null
          revoked_at: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          code_hash: string
          course_id: string
          created_at?: string
          expires_at: string
          id?: string
          order_id?: string | null
          redeemed_at?: string | null
          redeemed_by?: string | null
          revoked_at?: string | null
        }
        Update: {
          assigned_to?: string | null
          code_hash?: string
          course_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          order_id?: string | null
          redeemed_at?: string | null
          redeemed_by?: string | null
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "redeem_codes_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redeem_codes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redeem_codes_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redeem_codes_redeemed_by_fkey"
            columns: ["redeemed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      redemption_limits: {
        Row: {
          attempts: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: string[]
          user_id: string
        }
        Update: {
          attempts?: string[]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "redemption_limits_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      registered_devices: {
        Row: {
          created_at: string
          id: string
          last_seen: string
          name: string
          revoked_at: string | null
          session_id: string
          token_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_seen?: string
          name: string
          revoked_at?: string | null
          session_id: string
          token_hash: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_seen?: string
          name?: string
          revoked_at?: string | null
          session_id?: string
          token_hash?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "registered_devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      team_access_audit: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          grantee_id: string
          id: string
          new_active: boolean | null
          new_grants: string[]
          old_active: boolean | null
          old_grants: string[]
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          grantee_id: string
          id?: string
          new_active?: boolean | null
          new_grants: string[]
          old_active?: boolean | null
          old_grants: string[]
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          grantee_id?: string
          id?: string
          new_active?: boolean | null
          new_grants?: string[]
          old_active?: boolean | null
          old_grants?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "team_access_audit_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_access_audit_grantee_id_fkey"
            columns: ["grantee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      team_access_config: {
        Row: {
          enabled: boolean
          id: boolean
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          id?: boolean
        }
        Update: {
          enabled?: boolean
          id?: boolean
        }
        Relationships: []
      }
      team_staff: {
        Row: {
          active: boolean
          updated_at: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          updated_at?: string
          user_id: string
          version?: number
        }
        Update: {
          active?: boolean
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "team_staff_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      team_staff_permissions: {
        Row: {
          permission: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          permission: string
          user_id: string
        }
        Update: {
          permission?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_staff_permissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "team_staff"
            referencedColumns: ["user_id"]
          },
        ]
      }
      team_super_admins: {
        Row: {
          user_id: string
        }
        ComputedFields: never
        Insert: {
          user_id: string
        }
        Update: {
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_super_admins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      lms_access_snapshot: { Args: Record<PropertyKey, never>; Returns: Json }
      lms_activate_pending_grants: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      lms_admin_course_progress: {
        Args: {
          p_course: string
          p_limit: number
          p_offset: number
          p_search: string
        }
        Returns: {
          completed: number
          display_name: string
          email: string
          last_activity: string
          student_id: string
          total: number
          total_count: number
        }[]
      }
      lms_admin_create_upload_lesson: {
        Args: {
          p_auto_publish: boolean
          p_course: string
          p_description: string
          p_position: number
          p_request: string
          p_title: string
        }
        Returns: {
          created: boolean
          lesson_id: string
        }[]
      }
      lms_admin_delete_lesson: {
        Args: { p_lesson: string }
        Returns: undefined
      }
      lms_admin_lesson_cover_info: { Args: { p_lesson: string }; Returns: Json }
      lms_admin_map_draft_video: {
        Args: {
          p_duration: number
          p_encrypted: string
          p_fingerprint: string
          p_lesson: string
          p_library: string
        }
        Returns: string
      }
      lms_admin_save_lesson_cover: {
        Args: {
          p_auto_publish: boolean
          p_cover: string
          p_description: string
          p_expected: string
          p_lesson: string
          p_title: string
        }
        Returns: undefined
      }
      lms_admin_student_lesson_progress: {
        Args: { p_course: string; p_student: string }
        Returns: {
          completed_at: string
          duration_seconds: number
          last_activity: string
          lesson_id: string
          lesson_position: number
          module_position: number
          position_seconds: number
          title: string
          watched_seconds: number
        }[]
      }
      lms_announcement_feed: { Args: { p_page?: number }; Returns: Json }
      lms_bunny_playback_mapping: {
        Args: { p_hash: string; p_lesson: string }
        Returns: {
          encrypted_video: string
          library_id: string
        }[]
      }
      lms_cancel_pending_grant: { Args: { p_id: string }; Returns: Json }
      lms_grant_access_by_email: {
        Args: {
          p_course: string
          p_email: string
          p_note: string
          p_phone: string
          p_type: string
        }
        Returns: Json
      }
      lms_grant_check_input: {
        Args: {
          p_email: string
          p_note: string
          p_phone: string
          p_type: string
        }
        Returns: undefined
      }
      lms_has_permission: { Args: { p_permission: string }; Returns: boolean }
      lms_is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      lms_issue_code: {
        Args: {
          p_course: string
          p_expires: string
          p_hash: string
          p_student: string
        }
        Returns: string
      }
      lms_lesson_covers_configured: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      lms_lesson_playback_mapping_v2: {
        Args: { p_lesson: string }
        Returns: {
          encrypted_video: string
          library_id: string
        }[]
      }
      lms_manage_access: {
        Args: { p_expires: string; p_id: string; p_revoke: boolean }
        Returns: undefined
      }
      lms_record_watch_segment: {
        Args: {
          p_ended: boolean
          p_from: number
          p_lesson: string
          p_to: number
        }
        Returns: {
          accepted: boolean
          completed: boolean
          duration_seconds: number
          watched_seconds: number
        }[]
      }
      lms_redeem: { Args: { p_hash: string }; Returns: string }
      lms_register_device: {
        Args: { p_hash: string; p_name: string; p_session: string }
        Returns: string
      }
      lms_reissue_code: {
        Args: { p_expires: string; p_hash: string; p_id: string }
        Returns: undefined
      }
      lms_review_order: {
        Args: {
          p_approve: boolean
          p_expires: string
          p_hash: string
          p_order: string
          p_reason: string
        }
        Returns: string
      }
      lms_revoke_code: { Args: { p_id: string }; Returns: undefined }
      lms_revoke_device: { Args: { p_id: string }; Returns: undefined }
      lms_save_progress: {
        Args: {
          p_completed: boolean
          p_hash: string
          p_lesson: string
          p_position: number
          p_session: string
        }
        Returns: undefined
      }
      lms_save_progress_v2: {
        Args: { p_completed: boolean; p_lesson: string; p_position: number }
        Returns: undefined
      }
      lms_set_lesson_completion: {
        Args: { p_completed: boolean; p_lesson: string }
        Returns: {
          completed: boolean
          lesson_id: string
          position_seconds: number
          updated_at: string
        }[]
      }
      lms_student_cover_lessons: {
        Args: { p_course: string }
        Returns: string[]
      }
      lms_submit_order: {
        Args: { p_course: string; p_receipt: string; p_reference: string }
        Returns: string
      }
      lms_team_directory: {
        Args: { p_page: number; p_search: string }
        Returns: Json
      }
      lms_team_enabled: { Args: Record<PropertyKey, never>; Returns: boolean }
      lms_team_find_account: { Args: { p_email: string }; Returns: Json }
      lms_team_save: {
        Args: {
          p_active: boolean
          p_expected_version: number
          p_permissions: string[]
          p_user: string
        }
        Returns: undefined
      }
      lms_update_pending_grant: {
        Args: {
          p_email: string
          p_id: string
          p_note: string
          p_phone: string
          p_type: string
        }
        Returns: Json
      }
    }
    Enums: {
      app_role: "student" | "admin"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["student", "admin"],
    },
  },
} as const
