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
      applications: {
        Row: {
          applied_on: string | null
          created_at: string
          deadline: string | null
          id: string
          item_id: string
          notes: string | null
          owner_id: string
          status: Database["public"]["Enums"]["application_status"]
          updated_at: string
        }
        Insert: {
          applied_on?: string | null
          created_at?: string
          deadline?: string | null
          id?: string
          item_id: string
          notes?: string | null
          owner_id?: string
          status?: Database["public"]["Enums"]["application_status"]
          updated_at?: string
        }
        Update: {
          applied_on?: string | null
          created_at?: string
          deadline?: string | null
          id?: string
          item_id?: string
          notes?: string | null
          owner_id?: string
          status?: Database["public"]["Enums"]["application_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_entries: {
        Row: {
          application_id: string
          created_at: string
          done: boolean
          id: string
          label: string
          owner_id: string
          position: number
        }
        Insert: {
          application_id: string
          created_at?: string
          done?: boolean
          id?: string
          label: string
          owner_id?: string
          position?: number
        }
        Update: {
          application_id?: string
          created_at?: string
          done?: boolean
          id?: string
          label?: string
          owner_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "checklist_entries_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_entries_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      invites: {
        Row: {
          created_at: string
          created_by: string
          expires_at: string
          id: string
          status: Database["public"]["Enums"]["invite_status"]
          token_hash: string
          used_at: string | null
          used_by: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          status?: Database["public"]["Enums"]["invite_status"]
          token_hash: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          status?: Database["public"]["Enums"]["invite_status"]
          token_hash?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invites_used_by_fkey"
            columns: ["used_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      item_tags: {
        Row: {
          created_at: string
          item_id: string
          tag_id: string
        }
        Insert: {
          created_at?: string
          item_id: string
          tag_id: string
        }
        Update: {
          created_at?: string
          item_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "item_tags_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
        ]
      }
      items: {
        Row: {
          authors: string[] | null
          created_at: string
          description: string | null
          doi: string | null
          favorite: boolean
          id: string
          image_url: string | null
          not_applying: boolean
          note: string | null
          organization: string | null
          owner_id: string
          published_on: string | null
          publisher: string | null
          shared_from: string | null
          site_name: string | null
          source: Database["public"]["Enums"]["item_source"]
          title: string
          type: Database["public"]["Enums"]["item_type"]
          updated_at: string
          url: string
          url_normalized: string
        }
        Insert: {
          authors?: string[] | null
          created_at?: string
          description?: string | null
          doi?: string | null
          favorite?: boolean
          id?: string
          image_url?: string | null
          not_applying?: boolean
          note?: string | null
          organization?: string | null
          owner_id?: string
          published_on?: string | null
          publisher?: string | null
          shared_from?: string | null
          site_name?: string | null
          source?: Database["public"]["Enums"]["item_source"]
          title: string
          type?: Database["public"]["Enums"]["item_type"]
          updated_at?: string
          url: string
          url_normalized: string
        }
        Update: {
          authors?: string[] | null
          created_at?: string
          description?: string | null
          doi?: string | null
          favorite?: boolean
          id?: string
          image_url?: string | null
          not_applying?: boolean
          note?: string | null
          organization?: string | null
          owner_id?: string
          published_on?: string | null
          publisher?: string | null
          shared_from?: string | null
          site_name?: string | null
          source?: Database["public"]["Enums"]["item_source"]
          title?: string
          type?: Database["public"]["Enums"]["item_type"]
          updated_at?: string
          url?: string
          url_normalized?: string
        }
        Relationships: [
          {
            foreignKeyName: "items_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_shared_from_fkey"
            columns: ["shared_from"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_entries: {
        Row: {
          body: string
          category: string | null
          created_at: string
          id: string
          label: string
          owner_id: string
        }
        Insert: {
          body: string
          category?: string | null
          created_at?: string
          id?: string
          label: string
          owner_id?: string
        }
        Update: {
          body?: string
          category?: string | null
          created_at?: string
          id?: string
          label?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_entries_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          email: string | null
          email_reminders: boolean
          id: string
          timezone: string
          username: string | null
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          email_reminders?: boolean
          id: string
          timezone?: string
          username?: string | null
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          email_reminders?: boolean
          id?: string
          timezone?: string
          username?: string | null
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          bucket: string
          created_at: string
          hits: number
          id: string
          owner_id: string
          window_start: string
        }
        Insert: {
          bucket: string
          created_at?: string
          hits?: number
          id?: string
          owner_id: string
          window_start: string
        }
        Update: {
          bucket?: string
          created_at?: string
          hits?: number
          id?: string
          owner_id?: string
          window_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "rate_limits_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reminders: {
        Row: {
          created_at: string
          id: string
          item_id: string
          owner_id: string
          remind_at: string
          sent_at: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          owner_id?: string
          remind_at: string
          sent_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          owner_id?: string
          remind_at?: string
          sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reminders_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      shares: {
        Row: {
          created_at: string
          id: string
          message: string | null
          recipient_id: string
          responded_at: string | null
          sender_id: string
          snapshot: Json
          status: Database["public"]["Enums"]["share_status"]
        }
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          recipient_id: string
          responded_at?: string | null
          sender_id?: string
          snapshot: Json
          status?: Database["public"]["Enums"]["share_status"]
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          recipient_id?: string
          responded_at?: string | null
          sender_id?: string
          snapshot?: Json
          status?: Database["public"]["Enums"]["share_status"]
        }
        Relationships: [
          {
            foreignKeyName: "shares_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shares_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tags: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tags_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_due_reminders: {
        Args: { p_limit?: number; p_owner?: string }
        Returns: {
          claimed_at: string
          display_name: string
          email: string
          email_reminders: boolean
          item_id: string
          remind_at: string
          reminder_id: string
          timezone: string
          title: string
          url: string
        }[]
      }
      claim_invite: { Args: { p_token_hash: string }; Returns: string }
      complete_invite: {
        Args: { p_id: string; p_user: string }
        Returns: undefined
      }
      consume_rate_limit: {
        Args: { p_bucket: string; p_limit: number; p_window_seconds: number }
        Returns: boolean
      }
      release_invite: { Args: { p_id: string }; Returns: undefined }
      release_reminder: {
        Args: { p_claimed_at: string; p_id: string }
        Returns: undefined
      }
      set_item_tags: {
        Args: { p_item_id: string; p_names: string[] }
        Returns: undefined
      }
    }
    Enums: {
      application_status:
        | "preparing"
        | "applied"
        | "interview"
        | "offer"
        | "rejected"
      invite_status: "unused" | "used" | "revoked"
      item_source: "manual" | "extension" | "shared"
      item_type: "opportunity" | "article" | "book" | "paper" | "tool" | "other"
      share_status: "pending" | "accepted" | "declined"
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
      application_status: [
        "preparing",
        "applied",
        "interview",
        "offer",
        "rejected",
      ],
      invite_status: ["unused", "used", "revoked"],
      item_source: ["manual", "extension", "shared"],
      item_type: ["opportunity", "article", "book", "paper", "tool", "other"],
      share_status: ["pending", "accepted", "declined"],
    },
  },
} as const
