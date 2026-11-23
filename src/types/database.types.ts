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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      activities: {
        Row: {
          company_id: string | null
          completed: boolean | null
          contact_id: string | null
          created_at: string | null
          deal_id: string | null
          description: string | null
          due_date: string | null
          id: string
          owner_id: string | null
          task_priority: string | null
          task_queue: string | null
          task_reminder: string | null
          task_repeat: boolean | null
          task_subtype: string | null
          ticket_id: string | null
          title: string
          type: string | null
          workspace_id: string | null
        }
        Insert: {
          company_id?: string | null
          completed?: boolean | null
          contact_id?: string | null
          created_at?: string | null
          deal_id?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          owner_id?: string | null
          task_priority?: string | null
          task_queue?: string | null
          task_reminder?: string | null
          task_repeat?: boolean | null
          task_subtype?: string | null
          ticket_id?: string | null
          title: string
          type?: string | null
          workspace_id?: string | null
        }
        Update: {
          company_id?: string | null
          completed?: boolean | null
          contact_id?: string | null
          created_at?: string | null
          deal_id?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          owner_id?: string | null
          task_priority?: string | null
          task_queue?: string | null
          task_reminder?: string | null
          task_repeat?: boolean | null
          task_subtype?: string | null
          ticket_id?: string | null
          title?: string
          type?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activities_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts_full"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_comments: {
        Row: {
          author_id: string | null
          content: string
          created_at: string | null
          id: string
          target_id: string
          target_type: string
          workspace_id: string | null
        }
        Insert: {
          author_id?: string | null
          content: string
          created_at?: string | null
          id?: string
          target_id: string
          target_type: string
          workspace_id?: string | null
        }
        Update: {
          author_id?: string | null
          content?: string
          created_at?: string | null
          id?: string
          target_id?: string
          target_type?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_comments_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          assisted_by: string | null
          category: string
          created_at: string | null
          date_of_change: string | null
          id: string
          modified_by_avatar: string | null
          modified_by_email: string | null
          modified_by_name: string | null
          source: string | null
          source_url: string | null
          subcategory: string | null
          workspace_id: string | null
        }
        Insert: {
          action: string
          assisted_by?: string | null
          category: string
          created_at?: string | null
          date_of_change?: string | null
          id?: string
          modified_by_avatar?: string | null
          modified_by_email?: string | null
          modified_by_name?: string | null
          source?: string | null
          source_url?: string | null
          subcategory?: string | null
          workspace_id?: string | null
        }
        Update: {
          action?: string
          assisted_by?: string | null
          category?: string
          created_at?: string | null
          date_of_change?: string | null
          id?: string
          modified_by_avatar?: string | null
          modified_by_email?: string | null
          modified_by_name?: string | null
          source?: string | null
          source_url?: string | null
          subcategory?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      backup_schedule: {
        Row: {
          day_of_week: string | null
          frequency: string | null
          id: string
          is_enabled: boolean | null
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          day_of_week?: string | null
          frequency?: string | null
          id?: string
          is_enabled?: boolean | null
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          day_of_week?: string | null
          frequency?: string | null
          id?: string
          is_enabled?: boolean | null
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      backups: {
        Row: {
          backup_date: string | null
          created_at: string | null
          created_by: string | null
          download_url: string | null
          expires_on: string | null
          id: string
          size: string | null
          status: string
          type: string
          workspace_id: string
        }
        Insert: {
          backup_date?: string | null
          created_at?: string | null
          created_by?: string | null
          download_url?: string | null
          expires_on?: string | null
          id?: string
          size?: string | null
          status?: string
          type: string
          workspace_id: string
        }
        Update: {
          backup_date?: string | null
          created_at?: string | null
          created_by?: string | null
          download_url?: string | null
          expires_on?: string | null
          id?: string
          size?: string | null
          status?: string
          type?: string
          workspace_id?: string
        }
        Relationships: []
      }
      blocked_numbers: {
        Row: {
          blocked_by: string
          country_code: string
          created_at: string
          id: string
          phone: string
          workspace_id: string
        }
        Insert: {
          blocked_by: string
          country_code: string
          created_at?: string
          id?: string
          phone: string
          workspace_id: string
        }
        Update: {
          blocked_by?: string
          country_code?: string
          created_at?: string
          id?: string
          phone?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocked_numbers_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      cart_items: {
        Row: {
          cart_id: string
          created_at: string | null
          description: string | null
          discount: number | null
          display_order: number | null
          id: string
          name: string
          product_id: string | null
          quantity: number
          total: number
          unit_price: number
        }
        Insert: {
          cart_id: string
          created_at?: string | null
          description?: string | null
          discount?: number | null
          display_order?: number | null
          id?: string
          name: string
          product_id?: string | null
          quantity?: number
          total?: number
          unit_price?: number
        }
        Update: {
          cart_id?: string
          created_at?: string | null
          description?: string | null
          discount?: number | null
          display_order?: number | null
          id?: string
          name?: string
          product_id?: string | null
          quantity?: number
          total?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_cart_id_fkey"
            columns: ["cart_id"]
            isOneToOne: false
            referencedRelation: "carts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      carts: {
        Row: {
          company_id: string | null
          contact_id: string | null
          created_at: string | null
          currency: string | null
          custom_fields: Json | null
          discount: number | null
          id: string
          notes: string | null
          owner_id: string | null
          status: string
          store: string | null
          subtotal: number | null
          tax: number | null
          title: string
          total: number | null
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          company_id?: string | null
          contact_id?: string | null
          created_at?: string | null
          currency?: string | null
          custom_fields?: Json | null
          discount?: number | null
          id?: string
          notes?: string | null
          owner_id?: string | null
          status?: string
          store?: string | null
          subtotal?: number | null
          tax?: number | null
          title: string
          total?: number | null
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          company_id?: string | null
          contact_id?: string | null
          created_at?: string | null
          currency?: string | null
          custom_fields?: Json | null
          discount?: number | null
          id?: string
          notes?: string | null
          owner_id?: string | null
          status?: string
          store?: string | null
          subtotal?: number | null
          tax?: number | null
          title?: string
          total?: number | null
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "carts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carts_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carts_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts_full"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          address: string | null
          city: string | null
          country: string | null
          created_at: string | null
          custom_fields: Json | null
          description: string | null
          domain: string | null
          id: string
          industry: string | null
          lifecycle_stage: string | null
          linkedin_url: string | null
          name: string
          owner_id: string | null
          phone: string | null
          postal_code: string | null
          size: string | null
          state: string | null
          time_zone: string | null
          updated_at: string | null
          workspace_id: string | null
        }
        Insert: {
          address?: string | null
          city?: string | null
          country?: string | null
          created_at?: string | null
          custom_fields?: Json | null
          description?: string | null
          domain?: string | null
          id?: string
          industry?: string | null
          lifecycle_stage?: string | null
          linkedin_url?: string | null
          name: string
          owner_id?: string | null
          phone?: string | null
          postal_code?: string | null
          size?: string | null
          state?: string | null
          time_zone?: string | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          country?: string | null
          created_at?: string | null
          custom_fields?: Json | null
          description?: string | null
          domain?: string | null
          id?: string
          industry?: string | null
          lifecycle_stage?: string | null
          linkedin_url?: string | null
          name?: string
          owner_id?: string | null
          phone?: string | null
          postal_code?: string | null
          size?: string | null
          state?: string | null
          time_zone?: string | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "companies_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      conditional_logic: {
        Row: {
          condition: string
          condition_value: string | null
          created_at: string | null
          created_by: string | null
          id: string
          is_active: boolean | null
          then_show_property_id: string | null
          updated_at: string | null
          when_property_id: string | null
          workspace_id: string | null
        }
        Insert: {
          condition: string
          condition_value?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          then_show_property_id?: string | null
          updated_at?: string | null
          when_property_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          condition?: string
          condition_value?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          then_show_property_id?: string | null
          updated_at?: string | null
          when_property_id?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conditional_logic_then_show_property_id_fkey"
            columns: ["then_show_property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conditional_logic_when_property_id_fkey"
            columns: ["when_property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conditional_logic_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_analytics: {
        Row: {
          avg_pageviews: number | null
          contact_id: string | null
          event_revenue: number | null
          first_page_seen: string | null
          first_ref_site: string | null
          first_touch_campaign: string | null
          id: string
          last_page_seen: string | null
          last_ref_site: string | null
          last_touch_campaign: string | null
          latest_traffic_d1: string | null
          latest_traffic_d2: string | null
          latest_traffic_source: string | null
          latest_traffic_source_date: string | null
          num_event_completions: number | null
          num_pageviews: number | null
          num_sessions: number | null
          orig_traffic_d1: string | null
          orig_traffic_d2: string | null
          orig_traffic_source: string | null
          time_first_seen: string | null
          time_first_session: string | null
          time_last_seen: string | null
          time_last_session: string | null
          updated_at: string | null
        }
        Insert: {
          avg_pageviews?: number | null
          contact_id?: string | null
          event_revenue?: number | null
          first_page_seen?: string | null
          first_ref_site?: string | null
          first_touch_campaign?: string | null
          id?: string
          last_page_seen?: string | null
          last_ref_site?: string | null
          last_touch_campaign?: string | null
          latest_traffic_d1?: string | null
          latest_traffic_d2?: string | null
          latest_traffic_source?: string | null
          latest_traffic_source_date?: string | null
          num_event_completions?: number | null
          num_pageviews?: number | null
          num_sessions?: number | null
          orig_traffic_d1?: string | null
          orig_traffic_d2?: string | null
          orig_traffic_source?: string | null
          time_first_seen?: string | null
          time_first_session?: string | null
          time_last_seen?: string | null
          time_last_session?: string | null
          updated_at?: string | null
        }
        Update: {
          avg_pageviews?: number | null
          contact_id?: string | null
          event_revenue?: number | null
          first_page_seen?: string | null
          first_ref_site?: string | null
          first_touch_campaign?: string | null
          id?: string
          last_page_seen?: string | null
          last_ref_site?: string | null
          last_touch_campaign?: string | null
          latest_traffic_d1?: string | null
          latest_traffic_d2?: string | null
          latest_traffic_source?: string | null
          latest_traffic_source_date?: string | null
          num_event_completions?: number | null
          num_pageviews?: number | null
          num_sessions?: number | null
          orig_traffic_d1?: string | null
          orig_traffic_d2?: string | null
          orig_traffic_source?: string | null
          time_first_seen?: string | null
          time_first_session?: string | null
          time_last_seen?: string | null
          time_last_session?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contact_analytics_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: true
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_analytics_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: true
            referencedRelation: "contacts_full"
            referencedColumns: ["id"]
          },
        ]
      }
      contacts: {
        Row: {
          act_campaign: string | null
          act_first_conv: string | null
          act_first_conv_date: string | null
          act_last_activity: string | null
          act_last_contacted: string | null
          act_last_engagement: string | null
          act_last_meeting: string | null
          act_sequence: string | null
          annual_revenue: number | null
          buying_role: string | null
          buying_role_secondary: string | null
          chat_iql_date: string | null
          city: string | null
          company_id: string | null
          company_name: string | null
          contact_unworked: boolean | null
          country: string | null
          country_code: string | null
          created_at: string | null
          created_by_id: string | null
          custom_fields: Json | null
          date_first_eng: string | null
          deal_close_date: string | null
          deal_days_close: number | null
          deal_first_created: string | null
          deal_recent_amount: number | null
          deal_total_revenue: number | null
          desc_first_eng: string | null
          domain_reg: string | null
          email: string | null
          email_bounce_reason: string | null
          email_bounced: number | null
          email_clicked: number | null
          email_confirm_status: string | null
          email_confirmed: boolean | null
          email_delivered: number | null
          email_domain: string | null
          email_first_click: string | null
          email_first_open: string | null
          email_first_reply: string | null
          email_first_send: string | null
          email_hard_bounce_reason: string | null
          email_invalid: boolean | null
          email_last_click: string | null
          email_last_name: string | null
          email_last_open: string | null
          email_last_reply: string | null
          email_last_send: string | null
          email_legal_basis: string | null
          email_opened: number | null
          email_opt_out_marketing: boolean | null
          email_opt_out_one: boolean | null
          email_opted_out_marketing: boolean | null
          email_quarantine_reason: string | null
          email_quarantine_reason_auto: string | null
          email_quarantined: boolean | null
          email_quarantined_count: number | null
          email_replied: number | null
          email_sends_last_eng: number | null
          email_type: string | null
          email_unsub_all: boolean | null
          email_unsubscribed: boolean | null
          employment_role: string | null
          employment_seniority: string | null
          employment_sub_role: string | null
          enrichment_opt_out: boolean | null
          enrichment_opt_out_ts: string | null
          fav_topics: string | null
          fax: string | null
          fax_number: string | null
          fb_click_id: string | null
          fb_company_size: string | null
          fb_degree: string | null
          fb_dob: string | null
          fb_field_study: string | null
          fb_gender: string | null
          fb_grad_date: string | null
          fb_job_function: string | null
          fb_marital: string | null
          fb_military: string | null
          fb_rel_status: string | null
          fb_school: string | null
          fb_seniority: string | null
          fb_start_date: string | null
          fb_work_email: string | null
          first_eng_type: string | null
          first_marketing_email_click_date: string | null
          first_marketing_email_open_date: string | null
          first_name: string
          gdpr_legal_basis: string | null
          google_click_id: string | null
          has_enriched: boolean | null
          id: string
          id_first_eng: string | null
          industry: string | null
          inferred_langs: string | null
          intent_active: boolean | null
          ip_city: string | null
          ip_country: string | null
          ip_country_code: string | null
          ip_state: string | null
          ip_state_code: string | null
          ip_timezone: string | null
          job_title: string | null
          last_activity_at: string | null
          last_contacted_at: string | null
          last_engagement_date: string | null
          last_marketing_email_click_date: string | null
          last_marketing_email_name: string | null
          last_name: string | null
          last_seq_ended: string | null
          last_seq_enrolled: string | null
          last_seq_enrolled_date: string | null
          lc_cum_customer: string | null
          lc_cum_evangelist: string | null
          lc_cum_lead: string | null
          lc_cum_mql: string | null
          lc_cum_opp: string | null
          lc_cum_other: string | null
          lc_cum_sql: string | null
          lc_cum_subscriber: string | null
          lc_ent_current: string | null
          lc_ent_customer: string | null
          lc_ent_evangelist: string | null
          lc_ent_lead: string | null
          lc_ent_mql: string | null
          lc_ent_opp: string | null
          lc_ent_other: string | null
          lc_ent_sql: string | null
          lc_ent_subscriber: string | null
          lc_exi_customer: string | null
          lc_exi_evangelist: string | null
          lc_exi_lead: string | null
          lc_exi_mql: string | null
          lc_exi_opp: string | null
          lc_exi_other: string | null
          lc_exi_sql: string | null
          lc_exi_subscriber: string | null
          lc_lat_customer: string | null
          lc_lat_evangelist: string | null
          lc_lat_lead: string | null
          lc_lat_mql: string | null
          lc_lat_opp: string | null
          lc_lat_other: string | null
          lc_lat_sql: string | null
          lc_lat_subscriber: string | null
          lc_time_current: string | null
          lead_status: string | null
          lifecycle_stage: string | null
          linkedin_click_id: string | null
          linkedin_url: string | null
          marketing_email_confirmation_status: string | null
          marketing_emails_bounced: number | null
          marketing_emails_clicked: number | null
          member_email: string | null
          member_private_access: string | null
          merged_ids: string | null
          mobile_phone: string | null
          num_employees: number | null
          num_form_subs: number | null
          num_seq_enrolled: number | null
          num_unique_forms: number | null
          number_of_employees: number | null
          order_first_closed_date: string | null
          order_first_closed_id: string | null
          order_recent_closed_date: string | null
          owner: string | null
          owner_id: string | null
          persona: string | null
          phone: string | null
          postal_code: string | null
          pref_channels: string[] | null
          pref_lang: string | null
          preferred_channels: string[] | null
          preferred_language: string | null
          prospect_last_enrolled: string | null
          prospect_total_count: number | null
          recent_conversion: string | null
          recent_conversion_date: string | null
          record_id: string | null
          record_source: string | null
          record_source_d1: string | null
          record_source_d2: string | null
          record_source_d3: string | null
          record_source_detail_1: string | null
          record_source_detail_2: string | null
          record_source_detail_3: string | null
          reg_method: string | null
          registered_at: string | null
          registration_method: string | null
          sales_region: string | null
          sales_score: number | null
          sales_unworked: boolean | null
          rootline_score: number | null
          salutation: string | null
          source: string | null
          state: string | null
          state_code: string | null
          state_region: string | null
          state_region_code: string | null
          street_address: string | null
          tags: string[] | null
          tiktok_click_id: string | null
          time_create_deal_close: string | null
          time_create_deal_create: string | null
          time_enroll_reg_followup: string | null
          time_lead_to_customer: string | null
          time_mql_to_customer: string | null
          time_opp_to_customer: string | null
          time_reg_email_sent: string | null
          time_sql_to_customer: string | null
          time_sub_to_customer: string | null
          time_zone: string | null
          timezone: string | null
          twitter: string | null
          twitter_username: string | null
          updated_at: string | null
          updated_by_id: string | null
          website: string | null
          website_url: string | null
          whatsapp: string | null
          whatsapp_phone: string | null
          workspace_id: string | null
        }
        Insert: {
          act_campaign?: string | null
          act_first_conv?: string | null
          act_first_conv_date?: string | null
          act_last_activity?: string | null
          act_last_contacted?: string | null
          act_last_engagement?: string | null
          act_last_meeting?: string | null
          act_sequence?: string | null
          annual_revenue?: number | null
          buying_role?: string | null
          buying_role_secondary?: string | null
          chat_iql_date?: string | null
          city?: string | null
          company_id?: string | null
          company_name?: string | null
          contact_unworked?: boolean | null
          country?: string | null
          country_code?: string | null
          created_at?: string | null
          created_by_id?: string | null
          custom_fields?: Json | null
          date_first_eng?: string | null
          deal_close_date?: string | null
          deal_days_close?: number | null
          deal_first_created?: string | null
          deal_recent_amount?: number | null
          deal_total_revenue?: number | null
          desc_first_eng?: string | null
          domain_reg?: string | null
          email?: string | null
          email_bounce_reason?: string | null
          email_bounced?: number | null
          email_clicked?: number | null
          email_confirm_status?: string | null
          email_confirmed?: boolean | null
          email_delivered?: number | null
          email_domain?: string | null
          email_first_click?: string | null
          email_first_open?: string | null
          email_first_reply?: string | null
          email_first_send?: string | null
          email_hard_bounce_reason?: string | null
          email_invalid?: boolean | null
          email_last_click?: string | null
          email_last_name?: string | null
          email_last_open?: string | null
          email_last_reply?: string | null
          email_last_send?: string | null
          email_legal_basis?: string | null
          email_opened?: number | null
          email_opt_out_marketing?: boolean | null
          email_opt_out_one?: boolean | null
          email_opted_out_marketing?: boolean | null
          email_quarantine_reason?: string | null
          email_quarantine_reason_auto?: string | null
          email_quarantined?: boolean | null
          email_quarantined_count?: number | null
          email_replied?: number | null
          email_sends_last_eng?: number | null
          email_type?: string | null
          email_unsub_all?: boolean | null
          email_unsubscribed?: boolean | null
          employment_role?: string | null
          employment_seniority?: string | null
          employment_sub_role?: string | null
          enrichment_opt_out?: boolean | null
          enrichment_opt_out_ts?: string | null
          fav_topics?: string | null
          fax?: string | null
          fax_number?: string | null
          fb_click_id?: string | null
          fb_company_size?: string | null
          fb_degree?: string | null
          fb_dob?: string | null
          fb_field_study?: string | null
          fb_gender?: string | null
          fb_grad_date?: string | null
          fb_job_function?: string | null
          fb_marital?: string | null
          fb_military?: string | null
          fb_rel_status?: string | null
          fb_school?: string | null
          fb_seniority?: string | null
          fb_start_date?: string | null
          fb_work_email?: string | null
          first_eng_type?: string | null
          first_marketing_email_click_date?: string | null
          first_marketing_email_open_date?: string | null
          first_name: string
          gdpr_legal_basis?: string | null
          google_click_id?: string | null
          has_enriched?: boolean | null
          id?: string
          id_first_eng?: string | null
          industry?: string | null
          inferred_langs?: string | null
          intent_active?: boolean | null
          ip_city?: string | null
          ip_country?: string | null
          ip_country_code?: string | null
          ip_state?: string | null
          ip_state_code?: string | null
          ip_timezone?: string | null
          job_title?: string | null
          last_activity_at?: string | null
          last_contacted_at?: string | null
          last_engagement_date?: string | null
          last_marketing_email_click_date?: string | null
          last_marketing_email_name?: string | null
          last_name?: string | null
          last_seq_ended?: string | null
          last_seq_enrolled?: string | null
          last_seq_enrolled_date?: string | null
          lc_cum_customer?: string | null
          lc_cum_evangelist?: string | null
          lc_cum_lead?: string | null
          lc_cum_mql?: string | null
          lc_cum_opp?: string | null
          lc_cum_other?: string | null
          lc_cum_sql?: string | null
          lc_cum_subscriber?: string | null
          lc_ent_current?: string | null
          lc_ent_customer?: string | null
          lc_ent_evangelist?: string | null
          lc_ent_lead?: string | null
          lc_ent_mql?: string | null
          lc_ent_opp?: string | null
          lc_ent_other?: string | null
          lc_ent_sql?: string | null
          lc_ent_subscriber?: string | null
          lc_exi_customer?: string | null
          lc_exi_evangelist?: string | null
          lc_exi_lead?: string | null
          lc_exi_mql?: string | null
          lc_exi_opp?: string | null
          lc_exi_other?: string | null
          lc_exi_sql?: string | null
          lc_exi_subscriber?: string | null
          lc_lat_customer?: string | null
          lc_lat_evangelist?: string | null
          lc_lat_lead?: string | null
          lc_lat_mql?: string | null
          lc_lat_opp?: string | null
          lc_lat_other?: string | null
          lc_lat_sql?: string | null
          lc_lat_subscriber?: string | null
          lc_time_current?: string | null
          lead_status?: string | null
          lifecycle_stage?: string | null
          linkedin_click_id?: string | null
          linkedin_url?: string | null
          marketing_email_confirmation_status?: string | null
          marketing_emails_bounced?: number | null
          marketing_emails_clicked?: number | null
          member_email?: string | null
          member_private_access?: string | null
          merged_ids?: string | null
          mobile_phone?: string | null
          num_employees?: number | null
          num_form_subs?: number | null
          num_seq_enrolled?: number | null
          num_unique_forms?: number | null
          number_of_employees?: number | null
          order_first_closed_date?: string | null
          order_first_closed_id?: string | null
          order_recent_closed_date?: string | null
          owner?: string | null
          owner_id?: string | null
          persona?: string | null
          phone?: string | null
          postal_code?: string | null
          pref_channels?: string[] | null
          pref_lang?: string | null
          preferred_channels?: string[] | null
          preferred_language?: string | null
          prospect_last_enrolled?: string | null
          prospect_total_count?: number | null
          recent_conversion?: string | null
          recent_conversion_date?: string | null
          record_id?: string | null
          record_source?: string | null
          record_source_d1?: string | null
          record_source_d2?: string | null
          record_source_d3?: string | null
          record_source_detail_1?: string | null
          record_source_detail_2?: string | null
          record_source_detail_3?: string | null
          reg_method?: string | null
          registered_at?: string | null
          registration_method?: string | null
          sales_region?: string | null
          sales_score?: number | null
          sales_unworked?: boolean | null
          rootline_score?: number | null
          salutation?: string | null
          source?: string | null
          state?: string | null
          state_code?: string | null
          state_region?: string | null
          state_region_code?: string | null
          street_address?: string | null
          tags?: string[] | null
          tiktok_click_id?: string | null
          time_create_deal_close?: string | null
          time_create_deal_create?: string | null
          time_enroll_reg_followup?: string | null
          time_lead_to_customer?: string | null
          time_mql_to_customer?: string | null
          time_opp_to_customer?: string | null
          time_reg_email_sent?: string | null
          time_sql_to_customer?: string | null
          time_sub_to_customer?: string | null
          time_zone?: string | null
          timezone?: string | null
          twitter?: string | null
          twitter_username?: string | null
          updated_at?: string | null
          updated_by_id?: string | null
          website?: string | null
          website_url?: string | null
          whatsapp?: string | null
          whatsapp_phone?: string | null
          workspace_id?: string | null
        }
        Update: {
          act_campaign?: string | null
          act_first_conv?: string | null
          act_first_conv_date?: string | null
          act_last_activity?: string | null
          act_last_contacted?: string | null
          act_last_engagement?: string | null
          act_last_meeting?: string | null
          act_sequence?: string | null
          annual_revenue?: number | null
          buying_role?: string | null
          buying_role_secondary?: string | null
          chat_iql_date?: string | null
          city?: string | null
          company_id?: string | null
          company_name?: string | null
          contact_unworked?: boolean | null
          country?: string | null
          country_code?: string | null
          created_at?: string | null
          created_by_id?: string | null
          custom_fields?: Json | null
          date_first_eng?: string | null
          deal_close_date?: string | null
          deal_days_close?: number | null
          deal_first_created?: string | null
          deal_recent_amount?: number | null
          deal_total_revenue?: number | null
          desc_first_eng?: string | null
          domain_reg?: string | null
          email?: string | null
          email_bounce_reason?: string | null
          email_bounced?: number | null
          email_clicked?: number | null
          email_confirm_status?: string | null
          email_confirmed?: boolean | null
          email_delivered?: number | null
          email_domain?: string | null
          email_first_click?: string | null
          email_first_open?: string | null
          email_first_reply?: string | null
          email_first_send?: string | null
          email_hard_bounce_reason?: string | null
          email_invalid?: boolean | null
          email_last_click?: string | null
          email_last_name?: string | null
          email_last_open?: string | null
          email_last_reply?: string | null
          email_last_send?: string | null
          email_legal_basis?: string | null
          email_opened?: number | null
          email_opt_out_marketing?: boolean | null
          email_opt_out_one?: boolean | null
          email_opted_out_marketing?: boolean | null
          email_quarantine_reason?: string | null
          email_quarantine_reason_auto?: string | null
          email_quarantined?: boolean | null
          email_quarantined_count?: number | null
          email_replied?: number | null
          email_sends_last_eng?: number | null
          email_type?: string | null
          email_unsub_all?: boolean | null
          email_unsubscribed?: boolean | null
          employment_role?: string | null
          employment_seniority?: string | null
          employment_sub_role?: string | null
          enrichment_opt_out?: boolean | null
          enrichment_opt_out_ts?: string | null
          fav_topics?: string | null
          fax?: string | null
          fax_number?: string | null
          fb_click_id?: string | null
          fb_company_size?: string | null
          fb_degree?: string | null
          fb_dob?: string | null
          fb_field_study?: string | null
          fb_gender?: string | null
          fb_grad_date?: string | null
          fb_job_function?: string | null
          fb_marital?: string | null
          fb_military?: string | null
          fb_rel_status?: string | null
          fb_school?: string | null
          fb_seniority?: string | null
          fb_start_date?: string | null
          fb_work_email?: string | null
          first_eng_type?: string | null
          first_marketing_email_click_date?: string | null
          first_marketing_email_open_date?: string | null
          first_name?: string
          gdpr_legal_basis?: string | null
          google_click_id?: string | null
          has_enriched?: boolean | null
          id?: string
          id_first_eng?: string | null
          industry?: string | null
          inferred_langs?: string | null
          intent_active?: boolean | null
          ip_city?: string | null
          ip_country?: string | null
          ip_country_code?: string | null
          ip_state?: string | null
          ip_state_code?: string | null
          ip_timezone?: string | null
          job_title?: string | null
          last_activity_at?: string | null
          last_contacted_at?: string | null
          last_engagement_date?: string | null
          last_marketing_email_click_date?: string | null
          last_marketing_email_name?: string | null
          last_name?: string | null
          last_seq_ended?: string | null
          last_seq_enrolled?: string | null
          last_seq_enrolled_date?: string | null
          lc_cum_customer?: string | null
          lc_cum_evangelist?: string | null
          lc_cum_lead?: string | null
          lc_cum_mql?: string | null
          lc_cum_opp?: string | null
          lc_cum_other?: string | null
          lc_cum_sql?: string | null
          lc_cum_subscriber?: string | null
          lc_ent_current?: string | null
          lc_ent_customer?: string | null
          lc_ent_evangelist?: string | null
          lc_ent_lead?: string | null
          lc_ent_mql?: string | null
          lc_ent_opp?: string | null
          lc_ent_other?: string | null
          lc_ent_sql?: string | null
          lc_ent_subscriber?: string | null
          lc_exi_customer?: string | null
          lc_exi_evangelist?: string | null
          lc_exi_lead?: string | null
          lc_exi_mql?: string | null
          lc_exi_opp?: string | null
          lc_exi_other?: string | null
          lc_exi_sql?: string | null
          lc_exi_subscriber?: string | null
          lc_lat_customer?: string | null
          lc_lat_evangelist?: string | null
          lc_lat_lead?: string | null
          lc_lat_mql?: string | null
          lc_lat_opp?: string | null
          lc_lat_other?: string | null
          lc_lat_sql?: string | null
          lc_lat_subscriber?: string | null
          lc_time_current?: string | null
          lead_status?: string | null
          lifecycle_stage?: string | null
          linkedin_click_id?: string | null
          linkedin_url?: string | null
          marketing_email_confirmation_status?: string | null
          marketing_emails_bounced?: number | null
          marketing_emails_clicked?: number | null
          member_email?: string | null
          member_private_access?: string | null
          merged_ids?: string | null
          mobile_phone?: string | null
          num_employees?: number | null
          num_form_subs?: number | null
          num_seq_enrolled?: number | null
          num_unique_forms?: number | null
          number_of_employees?: number | null
          order_first_closed_date?: string | null
          order_first_closed_id?: string | null
          order_recent_closed_date?: string | null
          owner?: string | null
          owner_id?: string | null
          persona?: string | null
          phone?: string | null
          postal_code?: string | null
          pref_channels?: string[] | null
          pref_lang?: string | null
          preferred_channels?: string[] | null
          preferred_language?: string | null
          prospect_last_enrolled?: string | null
          prospect_total_count?: number | null
          recent_conversion?: string | null
          recent_conversion_date?: string | null
          record_id?: string | null
          record_source?: string | null
          record_source_d1?: string | null
          record_source_d2?: string | null
          record_source_d3?: string | null
          record_source_detail_1?: string | null
          record_source_detail_2?: string | null
          record_source_detail_3?: string | null
          reg_method?: string | null
          registered_at?: string | null
          registration_method?: string | null
          sales_region?: string | null
          sales_score?: number | null
          sales_unworked?: boolean | null
          rootline_score?: number | null
          salutation?: string | null
          source?: string | null
          state?: string | null
          state_code?: string | null
          state_region?: string | null
          state_region_code?: string | null
          street_address?: string | null
          tags?: string[] | null
          tiktok_click_id?: string | null
          time_create_deal_close?: string | null
          time_create_deal_create?: string | null
          time_enroll_reg_followup?: string | null
          time_lead_to_customer?: string | null
          time_mql_to_customer?: string | null
          time_opp_to_customer?: string | null
          time_reg_email_sent?: string | null
          time_sql_to_customer?: string | null
          time_sub_to_customer?: string | null
          time_zone?: string | null
          timezone?: string | null
          twitter?: string | null
          twitter_username?: string | null
          updated_at?: string | null
          updated_by_id?: string | null
          website?: string | null
          website_url?: string | null
          whatsapp?: string | null
          whatsapp_phone?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contacts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contacts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_panel_configs: {
        Row: {
          config: Json
          created_at: string | null
          entity_type: string
          id: string
          updated_at: string | null
          user_id: string
          workspace_id: string
        }
        Insert: {
          config?: Json
          created_at?: string | null
          entity_type: string
          id?: string
          updated_at?: string | null
          user_id: string
          workspace_id: string
        }
        Update: {
          config?: Json
          created_at?: string | null
          entity_type?: string
          id?: string
          updated_at?: string | null
          user_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      crm_views: {
        Row: {
          config: Json | null
          created_at: string | null
          id: string
          is_default: boolean | null
          module: string
          name: string
          owner_id: string
          type: string
          updated_at: string | null
          workspace_id: string | null
        }
        Insert: {
          config?: Json | null
          created_at?: string | null
          id?: string
          is_default?: boolean | null
          module: string
          name: string
          owner_id: string
          type?: string
          updated_at?: string | null
          workspace_id?: string | null
        }
        Update: {
          config?: Json | null
          created_at?: string | null
          id?: string
          is_default?: boolean | null
          module?: string
          name?: string
          owner_id?: string
          type?: string
          updated_at?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_views_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_views_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      deal_stage_history: {
        Row: {
          changed_at: string | null
          changed_by: string | null
          deal_id: string | null
          from_stage: string | null
          id: string
          to_stage: string | null
          workspace_id: string | null
        }
        Insert: {
          changed_at?: string | null
          changed_by?: string | null
          deal_id?: string | null
          from_stage?: string | null
          id?: string
          to_stage?: string | null
          workspace_id?: string | null
        }
        Update: {
          changed_at?: string | null
          changed_by?: string | null
          deal_id?: string | null
          from_stage?: string | null
          id?: string
          to_stage?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deal_stage_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_stage_history_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_stage_history_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      deals: {
        Row: {
          amount: number | null
          close_date: string | null
          company_id: string | null
          contact_id: string | null
          created_at: string | null
          deal_type: string | null
          id: string
          notes: string | null
          owner_id: string | null
          pipeline_id: string | null
          priority: string | null
          probability: number | null
          stage: string | null
          stage_id: string | null
          title: string
          updated_at: string | null
          workspace_id: string | null
        }
        Insert: {
          amount?: number | null
          close_date?: string | null
          company_id?: string | null
          contact_id?: string | null
          created_at?: string | null
          deal_type?: string | null
          id?: string
          notes?: string | null
          owner_id?: string | null
          pipeline_id?: string | null
          priority?: string | null
          probability?: number | null
          stage?: string | null
          stage_id?: string | null
          title: string
          updated_at?: string | null
          workspace_id?: string | null
        }
        Update: {
          amount?: number | null
          close_date?: string | null
          company_id?: string | null
          contact_id?: string | null
          created_at?: string | null
          deal_type?: string | null
          id?: string
          notes?: string | null
          owner_id?: string | null
          pipeline_id?: string | null
          priority?: string | null
          probability?: number | null
          stage?: string | null
          stage_id?: string | null
          title?: string
          updated_at?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deals_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts_full"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          created_at: string | null
          id: string
          links_count: number | null
          name: string
          owner_id: string | null
          size: number | null
          storage_path: string | null
          type: string | null
          updated_at: string | null
          uploaded_by: string | null
          url: string | null
          views_count: number | null
          workspace_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          links_count?: number | null
          name: string
          owner_id?: string | null
          size?: number | null
          storage_path?: string | null
          type?: string | null
          updated_at?: string | null
          uploaded_by?: string | null
          url?: string | null
          views_count?: number | null
          workspace_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          links_count?: number | null
          name?: string
          owner_id?: string | null
          size?: number | null
          storage_path?: string | null
          type?: string | null
          updated_at?: string | null
          uploaded_by?: string | null
          url?: string | null
          views_count?: number | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      field_types: {
        Row: {
          category: string
          created_at: string | null
          description: string | null
          display_order: number | null
          icon: string | null
          id: string
          is_active: boolean | null
          label: string
          name: string
        }
        Insert: {
          category: string
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          label: string
          name: string
        }
        Update: {
          category?: string
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          label?: string
          name?: string
        }
        Relationships: []
      }
      integration_logs: {
        Row: {
          action: string
          created_at: string | null
          id: string
          integration_id: string | null
          performed_by: string | null
          workspace_id: string | null
        }
        Insert: {
          action: string
          created_at?: string | null
          id?: string
          integration_id?: string | null
          performed_by?: string | null
          workspace_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          id?: string
          integration_id?: string | null
          performed_by?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "integration_logs_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_logs_performed_by_fkey"
            columns: ["performed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_logs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_notifications: {
        Row: {
          app_ids: string[] | null
          assigned_to: string | null
          created_at: string | null
          frequency: string | null
          id: string
          name: string
          notification_type: string
          workspace_id: string | null
        }
        Insert: {
          app_ids?: string[] | null
          assigned_to?: string | null
          created_at?: string | null
          frequency?: string | null
          id?: string
          name: string
          notification_type: string
          workspace_id?: string | null
        }
        Update: {
          app_ids?: string[] | null
          assigned_to?: string | null
          created_at?: string | null
          frequency?: string | null
          id?: string
          name?: string
          notification_type?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "integration_notifications_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_notifications_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      integrations: {
        Row: {
          app_logo_url: string | null
          app_name: string
          app_slug: string
          created_at: string | null
          id: string
          installed_at: string | null
          installed_by: string | null
          last_activity_at: string | null
          metadata: Json | null
          status: string | null
          workspace_id: string | null
        }
        Insert: {
          app_logo_url?: string | null
          app_name: string
          app_slug: string
          created_at?: string | null
          id?: string
          installed_at?: string | null
          installed_by?: string | null
          last_activity_at?: string | null
          metadata?: Json | null
          status?: string | null
          workspace_id?: string | null
        }
        Update: {
          app_logo_url?: string | null
          app_name?: string
          app_slug?: string
          created_at?: string | null
          id?: string
          installed_at?: string | null
          installed_by?: string | null
          last_activity_at?: string | null
          metadata?: Json | null
          status?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "integrations_installed_by_fkey"
            columns: ["installed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integrations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          accepted: boolean | null
          created_at: string | null
          email: string
          id: string
          invited_by: string | null
          role: string
          token: string
          workspace_id: string | null
        }
        Insert: {
          accepted?: boolean | null
          created_at?: string | null
          email: string
          id?: string
          invited_by?: string | null
          role: string
          token: string
          workspace_id?: string | null
        }
        Update: {
          accepted?: boolean | null
          created_at?: string | null
          email?: string
          id?: string
          invited_by?: string | null
          role?: string
          token?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invitations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      line_items: {
        Row: {
          created_at: string | null
          deal_id: string | null
          id: string
          product_id: string | null
          quantity: number
          total_price: number | null
          unit_price: number | null
        }
        Insert: {
          created_at?: string | null
          deal_id?: string | null
          id?: string
          product_id?: string | null
          quantity?: number
          total_price?: number | null
          unit_price?: number | null
        }
        Update: {
          created_at?: string | null
          deal_id?: string | null
          id?: string
          product_id?: string | null
          quantity?: number
          total_price?: number | null
          unit_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "line_items_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "line_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      notes: {
        Row: {
          company_id: string | null
          contact_id: string | null
          content: string
          created_at: string | null
          created_by: string | null
          deal_id: string | null
          id: string
          ticket_id: string | null
          workspace_id: string | null
        }
        Insert: {
          company_id?: string | null
          contact_id?: string | null
          content: string
          created_at?: string | null
          created_by?: string | null
          deal_id?: string | null
          id?: string
          ticket_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          company_id?: string | null
          contact_id?: string | null
          content?: string
          created_at?: string | null
          created_by?: string | null
          deal_id?: string | null
          id?: string
          ticket_id?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notes_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notes_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts_full"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notes_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notes_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notes_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          browser_alerts: boolean
          created_at: string
          id: string
          new_leads: boolean
          notify_for: string
          task_reminders: boolean
          topic_preferences: Json
          updated_at: string
          user_id: string
          weekly_digest: boolean
          workspace_id: string
        }
        Insert: {
          browser_alerts?: boolean
          created_at?: string
          id?: string
          new_leads?: boolean
          notify_for?: string
          task_reminders?: boolean
          topic_preferences?: Json
          updated_at?: string
          user_id: string
          weekly_digest?: boolean
          workspace_id: string
        }
        Update: {
          browser_alerts?: boolean
          created_at?: string
          id?: string
          new_leads?: boolean
          notify_for?: string
          task_reminders?: boolean
          topic_preferences?: Json
          updated_at?: string
          user_id?: string
          weekly_digest?: boolean
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      object_configs: {
        Row: {
          display_settings: Json | null
          display_style: string | null
          id: string
          lifecycle_stages: Json
          object_type: string
          pipeline_settings: Json | null
          updated_at: string | null
          updated_by: string | null
          workspace_id: string
        }
        Insert: {
          display_settings?: Json | null
          display_style?: string | null
          id?: string
          lifecycle_stages?: Json
          object_type: string
          pipeline_settings?: Json | null
          updated_at?: string | null
          updated_by?: string | null
          workspace_id: string
        }
        Update: {
          display_settings?: Json | null
          display_style?: string | null
          id?: string
          lifecycle_stages?: Json
          object_type?: string
          pipeline_settings?: Json | null
          updated_at?: string | null
          updated_by?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      object_types: {
        Row: {
          created_at: string | null
          display_order: number | null
          id: string
          is_active: boolean | null
          label: string
          name: string
        }
        Insert: {
          created_at?: string | null
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          label: string
          name: string
        }
        Update: {
          created_at?: string | null
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          label?: string
          name?: string
        }
        Relationships: []
      }
      order_line_items: {
        Row: {
          created_at: string | null
          description: string | null
          discount: number | null
          display_order: number | null
          id: string
          name: string
          order_id: string
          product_id: string | null
          quantity: number
          tax: number | null
          total: number
          unit_price: number
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          discount?: number | null
          display_order?: number | null
          id?: string
          name: string
          order_id: string
          product_id?: string | null
          quantity?: number
          tax?: number | null
          total?: number
          unit_price?: number
        }
        Update: {
          created_at?: string | null
          description?: string | null
          discount?: number | null
          display_order?: number | null
          id?: string
          name?: string
          order_id?: string
          product_id?: string | null
          quantity?: number
          tax?: number | null
          total?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_line_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_line_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          amount: number | null
          closed_at: string | null
          company_id: string | null
          contact_id: string | null
          created_at: string | null
          currency: string | null
          custom_fields: Json | null
          deal_id: string | null
          discount: number | null
          id: string
          metadata: Json | null
          notes: string | null
          order_number: string | null
          owner_id: string | null
          pipeline: string | null
          quote_id: string | null
          shipping: number | null
          stage: string
          status: string | null
          store: string | null
          subtotal: number | null
          tax: number | null
          title: string | null
          total: number | null
          updated_at: string | null
          workspace_id: string | null
        }
        Insert: {
          amount?: number | null
          closed_at?: string | null
          company_id?: string | null
          contact_id?: string | null
          created_at?: string | null
          currency?: string | null
          custom_fields?: Json | null
          deal_id?: string | null
          discount?: number | null
          id?: string
          metadata?: Json | null
          notes?: string | null
          order_number?: string | null
          owner_id?: string | null
          pipeline?: string | null
          quote_id?: string | null
          shipping?: number | null
          stage?: string
          status?: string | null
          store?: string | null
          subtotal?: number | null
          tax?: number | null
          title?: string | null
          total?: number | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Update: {
          amount?: number | null
          closed_at?: string | null
          company_id?: string | null
          contact_id?: string | null
          created_at?: string | null
          currency?: string | null
          custom_fields?: Json | null
          deal_id?: string | null
          discount?: number | null
          id?: string
          metadata?: Json | null
          notes?: string | null
          order_number?: string | null
          owner_id?: string | null
          pipeline?: string | null
          quote_id?: string | null
          shipping?: number | null
          stage?: string
          status?: string | null
          store?: string | null
          subtotal?: number | null
          tax?: number | null
          title?: string | null
          total?: number | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts_full"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      org_seat_config: {
        Row: {
          core_seats_total: number | null
          created_at: string | null
          developer_seats_total: number | null
          id: string
          org_id: string
        }
        Insert: {
          core_seats_total?: number | null
          created_at?: string | null
          developer_seats_total?: number | null
          id?: string
          org_id: string
        }
        Update: {
          core_seats_total?: number | null
          created_at?: string | null
          developer_seats_total?: number | null
          id?: string
          org_id?: string
        }
        Relationships: []
      }
      pipeline_stages: {
        Row: {
          created_at: string | null
          id: string
          name: string
          pipeline_id: string | null
          stage_order: number
        }
        Insert: {
          created_at?: string | null
          id?: string
          name: string
          pipeline_id?: string | null
          stage_order?: number
        }
        Update: {
          created_at?: string | null
          id?: string
          name?: string
          pipeline_id?: string | null
          stage_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "pipeline_stages_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
        ]
      }
      pipelines: {
        Row: {
          created_at: string | null
          id: string
          is_default: boolean | null
          name: string
          updated_at: string | null
          workspace_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_default?: boolean | null
          name?: string
          updated_at?: string | null
          workspace_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_default?: boolean | null
          name?: string
          updated_at?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pipelines_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          billing_frequency: string | null
          created_at: string | null
          id: string
          name: string
          owner_id: string | null
          product_description: string | null
          product_folder: string | null
          product_image_url: string | null
          product_type: string | null
          sku: string | null
          status: string | null
          unit_cost: number | null
          unit_price: number | null
          updated_at: string | null
          url: string | null
          workspace_id: string | null
        }
        Insert: {
          billing_frequency?: string | null
          created_at?: string | null
          id?: string
          name: string
          owner_id?: string | null
          product_description?: string | null
          product_folder?: string | null
          product_image_url?: string | null
          product_type?: string | null
          sku?: string | null
          status?: string | null
          unit_cost?: number | null
          unit_price?: number | null
          updated_at?: string | null
          url?: string | null
          workspace_id?: string | null
        }
        Update: {
          billing_frequency?: string | null
          created_at?: string | null
          id?: string
          name?: string
          owner_id?: string | null
          product_description?: string | null
          product_folder?: string | null
          product_image_url?: string | null
          product_type?: string | null
          sku?: string | null
          status?: string | null
          unit_cost?: number | null
          unit_price?: number | null
          updated_at?: string | null
          url?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          clerk_user_id: string | null
          created_at: string | null
          default_meeting_link: string | null
          first_name: string | null
          id: string
          include_meetings_in_chat: boolean | null
          last_name: string | null
          meetings_url_slug: string | null
          role: string | null
          scheduling_pages_enabled: boolean | null
        }
        Insert: {
          avatar_url?: string | null
          clerk_user_id?: string | null
          created_at?: string | null
          default_meeting_link?: string | null
          first_name?: string | null
          id: string
          include_meetings_in_chat?: boolean | null
          last_name?: string | null
          meetings_url_slug?: string | null
          role?: string | null
          scheduling_pages_enabled?: boolean | null
        }
        Update: {
          avatar_url?: string | null
          clerk_user_id?: string | null
          created_at?: string | null
          default_meeting_link?: string | null
          first_name?: string | null
          id?: string
          include_meetings_in_chat?: boolean | null
          last_name?: string | null
          meetings_url_slug?: string | null
          role?: string | null
          scheduling_pages_enabled?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_default_meeting_link_fkey"
            columns: ["default_meeting_link"]
            isOneToOne: false
            referencedRelation: "scheduling_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      properties: {
        Row: {
          access: Json | null
          access_level: string | null
          allowed_characters: string | null
          allowed_spaces: string | null
          auto_remove_disallowed: boolean | null
          calc_end_date_property: string | null
          calc_formula: string | null
          calc_number_format: string | null
          calc_output_type: string | null
          calc_property_type: string | null
          calc_start_date_property: string | null
          case_sensitivity: string | null
          created_at: string | null
          created_by: string | null
          datetime_default_date: string | null
          datetime_default_time: string | null
          datetime_display_format: string | null
          default_value: string | null
          description: string | null
          display_order: number | null
          dropdown_default_value: string | null
          dropdown_option_style: string | null
          dropdown_options: Json | null
          dropdown_sort: string | null
          field_type: string
          file_access: string | null
          group_name: string | null
          id: string
          is_archived: boolean | null
          is_required: boolean | null
          label: string
          limit_max_chars: boolean | null
          max_chars: number | null
          min_chars: number | null
          name: string
          object_type: string
          options: Json | null
          radio_default_value: string | null
          radio_option_style: string | null
          radio_options: Json | null
          radio_sort: string | null
          require_min_chars: boolean | null
          require_unique: boolean | null
          rollup_associated_record_type: string | null
          rollup_date_format: string | null
          rollup_number_format: string | null
          rollup_type: string | null
          rules: Json | null
          show_in_forms: boolean | null
          updated_at: string | null
          user_selection_type: string | null
          workspace_id: string | null
        }
        Insert: {
          access?: Json | null
          access_level?: string | null
          allowed_characters?: string | null
          allowed_spaces?: string | null
          auto_remove_disallowed?: boolean | null
          calc_end_date_property?: string | null
          calc_formula?: string | null
          calc_number_format?: string | null
          calc_output_type?: string | null
          calc_property_type?: string | null
          calc_start_date_property?: string | null
          case_sensitivity?: string | null
          created_at?: string | null
          created_by?: string | null
          datetime_default_date?: string | null
          datetime_default_time?: string | null
          datetime_display_format?: string | null
          default_value?: string | null
          description?: string | null
          display_order?: number | null
          dropdown_default_value?: string | null
          dropdown_option_style?: string | null
          dropdown_options?: Json | null
          dropdown_sort?: string | null
          field_type: string
          file_access?: string | null
          group_name?: string | null
          id?: string
          is_archived?: boolean | null
          is_required?: boolean | null
          label: string
          limit_max_chars?: boolean | null
          max_chars?: number | null
          min_chars?: number | null
          name: string
          object_type: string
          options?: Json | null
          radio_default_value?: string | null
          radio_option_style?: string | null
          radio_options?: Json | null
          radio_sort?: string | null
          require_min_chars?: boolean | null
          require_unique?: boolean | null
          rollup_associated_record_type?: string | null
          rollup_date_format?: string | null
          rollup_number_format?: string | null
          rollup_type?: string | null
          rules?: Json | null
          show_in_forms?: boolean | null
          updated_at?: string | null
          user_selection_type?: string | null
          workspace_id?: string | null
        }
        Update: {
          access?: Json | null
          access_level?: string | null
          allowed_characters?: string | null
          allowed_spaces?: string | null
          auto_remove_disallowed?: boolean | null
          calc_end_date_property?: string | null
          calc_formula?: string | null
          calc_number_format?: string | null
          calc_output_type?: string | null
          calc_property_type?: string | null
          calc_start_date_property?: string | null
          case_sensitivity?: string | null
          created_at?: string | null
          created_by?: string | null
          datetime_default_date?: string | null
          datetime_default_time?: string | null
          datetime_display_format?: string | null
          default_value?: string | null
          description?: string | null
          display_order?: number | null
          dropdown_default_value?: string | null
          dropdown_option_style?: string | null
          dropdown_options?: Json | null
          dropdown_sort?: string | null
          field_type?: string
          file_access?: string | null
          group_name?: string | null
          id?: string
          is_archived?: boolean | null
          is_required?: boolean | null
          label?: string
          limit_max_chars?: boolean | null
          max_chars?: number | null
          min_chars?: number | null
          name?: string
          object_type?: string
          options?: Json | null
          radio_default_value?: string | null
          radio_option_style?: string | null
          radio_options?: Json | null
          radio_sort?: string | null
          require_min_chars?: boolean | null
          require_unique?: boolean | null
          rollup_associated_record_type?: string | null
          rollup_date_format?: string | null
          rollup_number_format?: string | null
          rollup_type?: string | null
          rules?: Json | null
          show_in_forms?: boolean | null
          updated_at?: string | null
          user_selection_type?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "properties_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      property_access: {
        Row: {
          access_level: string
          created_at: string | null
          entity_id: string
          entity_type: string
          id: string
          property_id: string
          workspace_id: string
        }
        Insert: {
          access_level?: string
          created_at?: string | null
          entity_id: string
          entity_type: string
          id?: string
          property_id: string
          workspace_id: string
        }
        Update: {
          access_level?: string
          created_at?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          property_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "property_access_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      property_groups: {
        Row: {
          created_at: string | null
          display_order: number | null
          id: string
          name: string
          object_type: string
          workspace_id: string | null
        }
        Insert: {
          created_at?: string | null
          display_order?: number | null
          id?: string
          name: string
          object_type: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string | null
          display_order?: number | null
          id?: string
          name?: string
          object_type?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "property_groups_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_line_items: {
        Row: {
          created_at: string | null
          description: string | null
          discount: number | null
          display_order: number | null
          id: string
          name: string
          product_id: string | null
          quantity: number
          quote_id: string
          tax: number | null
          total: number
          unit_price: number
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          discount?: number | null
          display_order?: number | null
          id?: string
          name: string
          product_id?: string | null
          quantity?: number
          quote_id: string
          tax?: number | null
          total?: number
          unit_price?: number
        }
        Update: {
          created_at?: string | null
          description?: string | null
          discount?: number | null
          display_order?: number | null
          id?: string
          name?: string
          product_id?: string | null
          quantity?: number
          quote_id?: string
          tax?: number | null
          total?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "quote_line_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_line_items_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          company_id: string | null
          contact_id: string | null
          created_at: string | null
          currency: string | null
          custom_fields: Json | null
          deal_id: string | null
          discount: number | null
          id: string
          notes: string | null
          owner_id: string | null
          quote_number: string | null
          status: string
          subtotal: number | null
          tax: number | null
          title: string
          total: number | null
          updated_at: string | null
          valid_until: string | null
          workspace_id: string
        }
        Insert: {
          company_id?: string | null
          contact_id?: string | null
          created_at?: string | null
          currency?: string | null
          custom_fields?: Json | null
          deal_id?: string | null
          discount?: number | null
          id?: string
          notes?: string | null
          owner_id?: string | null
          quote_number?: string | null
          status?: string
          subtotal?: number | null
          tax?: number | null
          title: string
          total?: number | null
          updated_at?: string | null
          valid_until?: string | null
          workspace_id: string
        }
        Update: {
          company_id?: string | null
          contact_id?: string | null
          created_at?: string | null
          currency?: string | null
          custom_fields?: Json | null
          deal_id?: string | null
          discount?: number | null
          id?: string
          notes?: string | null
          owner_id?: string | null
          quote_number?: string | null
          status?: string
          subtotal?: number | null
          tax?: number | null
          title?: string
          total?: number | null
          updated_at?: string | null
          valid_until?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quotes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts_full"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      restore_history: {
        Row: {
          changed_by: string | null
          created_at: string | null
          end_date: string | null
          id: string
          objects: Json | null
          requested_by: string | null
          restore_type: string
          source: string | null
          start_date: string | null
          status: string
          workspace_id: string
        }
        Insert: {
          changed_by?: string | null
          created_at?: string | null
          end_date?: string | null
          id?: string
          objects?: Json | null
          requested_by?: string | null
          restore_type: string
          source?: string | null
          start_date?: string | null
          status?: string
          workspace_id: string
        }
        Update: {
          changed_by?: string | null
          created_at?: string | null
          end_date?: string | null
          id?: string
          objects?: Json | null
          requested_by?: string | null
          restore_type?: string
          source?: string | null
          start_date?: string | null
          status?: string
          workspace_id?: string
        }
        Relationships: []
      }
      scheduling_pages: {
        Row: {
          booked: number | null
          created_at: string | null
          duration: string | null
          id: string
          is_default: boolean | null
          name: string
          organizer_id: string | null
          slug: string
          type: string | null
          updated_at: string | null
          views: number | null
          workspace_id: string | null
        }
        Insert: {
          booked?: number | null
          created_at?: string | null
          duration?: string | null
          id?: string
          is_default?: boolean | null
          name: string
          organizer_id?: string | null
          slug: string
          type?: string | null
          updated_at?: string | null
          views?: number | null
          workspace_id?: string | null
        }
        Update: {
          booked?: number | null
          created_at?: string | null
          duration?: string | null
          id?: string
          is_default?: boolean | null
          name?: string
          organizer_id?: string | null
          slug?: string
          type?: string | null
          updated_at?: string | null
          views?: number | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scheduling_pages_organizer_id_fkey"
            columns: ["organizer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduling_pages_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      segments: {
        Row: {
          created_at: string | null
          description: string | null
          filter_config: Json
          folder_id: string | null
          id: string
          name: string
          object_type: string
          owner_id: string | null
          segment_type: string
          size: number | null
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          filter_config?: Json
          folder_id?: string | null
          id?: string
          name: string
          object_type?: string
          owner_id?: string | null
          segment_type?: string
          size?: number | null
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          filter_config?: Json
          folder_id?: string | null
          id?: string
          name?: string
          object_type?: string
          owner_id?: string | null
          segment_type?: string
          size?: number | null
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      snippets: {
        Row: {
          content: string | null
          created_at: string | null
          id: string
          internal_name: string | null
          name: string
          owner_id: string | null
          shortcut: string | null
          updated_at: string | null
          workspace_id: string | null
        }
        Insert: {
          content?: string | null
          created_at?: string | null
          id?: string
          internal_name?: string | null
          name: string
          owner_id?: string | null
          shortcut?: string | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Update: {
          content?: string | null
          created_at?: string | null
          id?: string
          internal_name?: string | null
          name?: string
          owner_id?: string | null
          shortcut?: string | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "snippets_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          clerk_user_id: string
          created_at: string | null
          id: string
          team_id: string | null
        }
        Insert: {
          clerk_user_id: string
          created_at?: string | null
          id?: string
          team_id?: string | null
        }
        Update: {
          clerk_user_id?: string
          created_at?: string | null
          id?: string
          team_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          name: string
          org_id: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          name: string
          org_id: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
          org_id?: string
        }
        Relationships: []
      }
      templates: {
        Row: {
          content: string | null
          created_at: string | null
          folder_id: string | null
          id: string
          is_folder: boolean | null
          name: string
          owner_id: string | null
          subject: string | null
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          content?: string | null
          created_at?: string | null
          folder_id?: string | null
          id?: string
          is_folder?: boolean | null
          name: string
          owner_id?: string | null
          subject?: string | null
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          content?: string | null
          created_at?: string | null
          folder_id?: string | null
          id?: string
          is_folder?: boolean | null
          name?: string
          owner_id?: string | null
          subject?: string | null
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      tickets: {
        Row: {
          contact_id: string | null
          created_at: string | null
          description: string | null
          id: string
          owner_id: string | null
          priority: string | null
          status: string | null
          subject: string
          updated_at: string | null
          workspace_id: string | null
        }
        Insert: {
          contact_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          owner_id?: string | null
          priority?: string | null
          status?: string | null
          subject: string
          updated_at?: string | null
          workspace_id?: string | null
        }
        Update: {
          contact_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          owner_id?: string | null
          priority?: string | null
          status?: string | null
          subject?: string
          updated_at?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tickets_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts_full"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      translations: {
        Row: {
          created_at: string | null
          created_by: string | null
          file_url: string | null
          id: string
          language: string
          language_code: string | null
          status: string | null
          updated_at: string | null
          updated_by: string | null
          workspace_id: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          file_url?: string | null
          id?: string
          language: string
          language_code?: string | null
          status?: string | null
          updated_at?: string | null
          updated_by?: string | null
          workspace_id?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          file_url?: string | null
          id?: string
          language?: string
          language_code?: string | null
          status?: string | null
          updated_at?: string | null
          updated_by?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "translations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      user_preferences: {
        Row: {
          created_at: string | null
          date_number_format: string | null
          deal_updates: boolean | null
          font: string | null
          font_size: string | null
          id: string
          language: string | null
          mention_notifications: boolean | null
          phone_country_code: string | null
          phone_number: string | null
          task_reminders: boolean | null
          updated_at: string | null
          user_id: string
          weekly_email_digest: boolean | null
          workspace_id: string | null
        }
        Insert: {
          created_at?: string | null
          date_number_format?: string | null
          deal_updates?: boolean | null
          font?: string | null
          font_size?: string | null
          id?: string
          language?: string | null
          mention_notifications?: boolean | null
          phone_country_code?: string | null
          phone_number?: string | null
          task_reminders?: boolean | null
          updated_at?: string | null
          user_id: string
          weekly_email_digest?: boolean | null
          workspace_id?: string | null
        }
        Update: {
          created_at?: string | null
          date_number_format?: string | null
          deal_updates?: boolean | null
          font?: string | null
          font_size?: string | null
          id?: string
          language?: string | null
          mention_notifications?: boolean | null
          phone_country_code?: string | null
          phone_number?: string | null
          task_reminders?: boolean | null
          updated_at?: string | null
          user_id?: string
          weekly_email_digest?: boolean | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_preferences_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      user_seats: {
        Row: {
          clerk_user_id: string
          created_at: string | null
          id: string
          invite_status: string | null
          last_active: string | null
          org_id: string
          seat_type: string | null
        }
        Insert: {
          clerk_user_id: string
          created_at?: string | null
          id?: string
          invite_status?: string | null
          last_active?: string | null
          org_id: string
          seat_type?: string | null
        }
        Update: {
          clerk_user_id?: string
          created_at?: string | null
          id?: string
          invite_status?: string | null
          last_active?: string | null
          org_id?: string
          seat_type?: string | null
        }
        Relationships: []
      }
      user_work_schedule: {
        Row: {
          created_at: string | null
          end_day: string | null
          end_time: string | null
          friday_enabled: boolean | null
          friday_end: string | null
          friday_start: string | null
          id: string
          monday_enabled: boolean | null
          monday_end: string | null
          monday_start: string | null
          saturday_enabled: boolean | null
          saturday_end: string | null
          saturday_start: string | null
          start_day: string | null
          start_time: string | null
          sunday_enabled: boolean | null
          sunday_end: string | null
          sunday_start: string | null
          thursday_enabled: boolean | null
          thursday_end: string | null
          thursday_start: string | null
          timezone: string | null
          tuesday_enabled: boolean | null
          tuesday_end: string | null
          tuesday_start: string | null
          updated_at: string | null
          user_id: string
          wednesday_enabled: boolean | null
          wednesday_end: string | null
          wednesday_start: string | null
          workspace_id: string | null
        }
        Insert: {
          created_at?: string | null
          end_day?: string | null
          end_time?: string | null
          friday_enabled?: boolean | null
          friday_end?: string | null
          friday_start?: string | null
          id?: string
          monday_enabled?: boolean | null
          monday_end?: string | null
          monday_start?: string | null
          saturday_enabled?: boolean | null
          saturday_end?: string | null
          saturday_start?: string | null
          start_day?: string | null
          start_time?: string | null
          sunday_enabled?: boolean | null
          sunday_end?: string | null
          sunday_start?: string | null
          thursday_enabled?: boolean | null
          thursday_end?: string | null
          thursday_start?: string | null
          timezone?: string | null
          tuesday_enabled?: boolean | null
          tuesday_end?: string | null
          tuesday_start?: string | null
          updated_at?: string | null
          user_id: string
          wednesday_enabled?: boolean | null
          wednesday_end?: string | null
          wednesday_start?: string | null
          workspace_id?: string | null
        }
        Update: {
          created_at?: string | null
          end_day?: string | null
          end_time?: string | null
          friday_enabled?: boolean | null
          friday_end?: string | null
          friday_start?: string | null
          id?: string
          monday_enabled?: boolean | null
          monday_end?: string | null
          monday_start?: string | null
          saturday_enabled?: boolean | null
          saturday_end?: string | null
          saturday_start?: string | null
          start_day?: string | null
          start_time?: string | null
          sunday_enabled?: boolean | null
          sunday_end?: string | null
          sunday_start?: string | null
          thursday_enabled?: boolean | null
          thursday_end?: string | null
          thursday_start?: string | null
          timezone?: string | null
          tuesday_enabled?: boolean | null
          tuesday_end?: string | null
          tuesday_start?: string | null
          updated_at?: string | null
          user_id?: string
          wednesday_enabled?: boolean | null
          wednesday_end?: string | null
          wednesday_start?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_work_schedule_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          clerk_user_id: string | null
          id: string
          invited_by: string | null
          joined_at: string | null
          role: string
          user_id: string | null
          workspace_id: string | null
        }
        Insert: {
          clerk_user_id?: string | null
          id?: string
          invited_by?: string | null
          joined_at?: string | null
          role: string
          user_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          clerk_user_id?: string | null
          id?: string
          invited_by?: string | null
          joined_at?: string | null
          role?: string
          user_id?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_security_settings: {
        Row: {
          allow_employee_access: boolean | null
          allowed_login_methods: Json | null
          created_at: string | null
          enforce_2fa: boolean | null
          id: string
          limit_to_single_account: boolean | null
          updated_at: string | null
          workspace_id: string | null
        }
        Insert: {
          allow_employee_access?: boolean | null
          allowed_login_methods?: Json | null
          created_at?: string | null
          enforce_2fa?: boolean | null
          id?: string
          limit_to_single_account?: boolean | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Update: {
          allow_employee_access?: boolean | null
          allowed_login_methods?: Json | null
          created_at?: string | null
          enforce_2fa?: boolean | null
          id?: string
          limit_to_single_account?: boolean | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workspace_security_settings_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_settings: {
        Row: {
          account_name: string | null
          calling_call_recording: boolean | null
          calling_make_call_outcome_required: boolean | null
          calling_place_calls_enabled: boolean | null
          calling_recording_direction: string | null
          calling_track_call_types: boolean | null
          calling_transcription_analysis: boolean | null
          city: string | null
          company_address: string | null
          company_address_line2: string | null
          company_address2: string | null
          company_domain: string | null
          company_name: string | null
          country: string | null
          created_at: string | null
          currency: string | null
          currency_position: string | null
          currency_symbol: string | null
          data_hosting_region: string | null
          data_migration_scheduled_at: string | null
          date_format: string | null
          decimal_places: number | null
          decimal_separator: string | null
          enrichment_auto_enrich_engaged_contacts: boolean | null
          enrichment_auto_enrich_new_companies: boolean | null
          enrichment_auto_enrich_new_contacts: boolean | null
          enrichment_continuously_enrich_companies: boolean | null
          enrichment_continuously_enrich_contacts: boolean | null
          enrichment_email_contact_enrichment: boolean | null
          enrichment_new_contact_extraction: boolean | null
          enrichment_opt_out_company_name_companies: boolean | null
          enrichment_overwrite_incorrect_companies: boolean | null
          enrichment_overwrite_incorrect_contacts: boolean | null
          enrichment_overwrite_rules: Json | null
          enrichment_property_mappings: Json | null
          enrichment_return_to_office_detection: boolean | null
          feature_releases_email: boolean | null
          fiscal_year_end: string | null
          fiscal_year_start: string | null
          id: string
          inbox_access_mode: string | null
          inbox_current_view: string | null
          industry: string | null
          recording_conversation_recording: boolean | null
          recording_phone_calls_recording: boolean | null
          recording_transcription_analysis: boolean | null
          sales_workspace_enable_new_workspace: boolean | null
          sales_workspace_show_companies: boolean | null
          sales_workspace_show_deals: boolean | null
          state: string | null
          thousands_separator: string | null
          timezone: string | null
          updated_at: string | null
          workspace_id: string
          zip: string | null
        }
        Insert: {
          account_name?: string | null
          calling_call_recording?: boolean | null
          calling_make_call_outcome_required?: boolean | null
          calling_place_calls_enabled?: boolean | null
          calling_recording_direction?: string | null
          calling_track_call_types?: boolean | null
          calling_transcription_analysis?: boolean | null
          city?: string | null
          company_address?: string | null
          company_address_line2?: string | null
          company_address2?: string | null
          company_domain?: string | null
          company_name?: string | null
          country?: string | null
          created_at?: string | null
          currency?: string | null
          currency_position?: string | null
          currency_symbol?: string | null
          data_hosting_region?: string | null
          data_migration_scheduled_at?: string | null
          date_format?: string | null
          decimal_places?: number | null
          decimal_separator?: string | null
          enrichment_auto_enrich_engaged_contacts?: boolean | null
          enrichment_auto_enrich_new_companies?: boolean | null
          enrichment_auto_enrich_new_contacts?: boolean | null
          enrichment_continuously_enrich_companies?: boolean | null
          enrichment_continuously_enrich_contacts?: boolean | null
          enrichment_email_contact_enrichment?: boolean | null
          enrichment_new_contact_extraction?: boolean | null
          enrichment_opt_out_company_name_companies?: boolean | null
          enrichment_overwrite_incorrect_companies?: boolean | null
          enrichment_overwrite_incorrect_contacts?: boolean | null
          enrichment_overwrite_rules?: Json | null
          enrichment_property_mappings?: Json | null
          enrichment_return_to_office_detection?: boolean | null
          feature_releases_email?: boolean | null
          fiscal_year_end?: string | null
          fiscal_year_start?: string | null
          id?: string
          inbox_access_mode?: string | null
          inbox_current_view?: string | null
          industry?: string | null
          recording_conversation_recording?: boolean | null
          recording_phone_calls_recording?: boolean | null
          recording_transcription_analysis?: boolean | null
          sales_workspace_enable_new_workspace?: boolean | null
          sales_workspace_show_companies?: boolean | null
          sales_workspace_show_deals?: boolean | null
          state?: string | null
          thousands_separator?: string | null
          timezone?: string | null
          updated_at?: string | null
          workspace_id: string
          zip?: string | null
        }
        Update: {
          account_name?: string | null
          calling_call_recording?: boolean | null
          calling_make_call_outcome_required?: boolean | null
          calling_place_calls_enabled?: boolean | null
          calling_recording_direction?: string | null
          calling_track_call_types?: boolean | null
          calling_transcription_analysis?: boolean | null
          city?: string | null
          company_address?: string | null
          company_address_line2?: string | null
          company_address2?: string | null
          company_domain?: string | null
          company_name?: string | null
          country?: string | null
          created_at?: string | null
          currency?: string | null
          currency_position?: string | null
          currency_symbol?: string | null
          data_hosting_region?: string | null
          data_migration_scheduled_at?: string | null
          date_format?: string | null
          decimal_places?: number | null
          decimal_separator?: string | null
          enrichment_auto_enrich_engaged_contacts?: boolean | null
          enrichment_auto_enrich_new_companies?: boolean | null
          enrichment_auto_enrich_new_contacts?: boolean | null
          enrichment_continuously_enrich_companies?: boolean | null
          enrichment_continuously_enrich_contacts?: boolean | null
          enrichment_email_contact_enrichment?: boolean | null
          enrichment_new_contact_extraction?: boolean | null
          enrichment_opt_out_company_name_companies?: boolean | null
          enrichment_overwrite_incorrect_companies?: boolean | null
          enrichment_overwrite_incorrect_contacts?: boolean | null
          enrichment_overwrite_rules?: Json | null
          enrichment_property_mappings?: Json | null
          enrichment_return_to_office_detection?: boolean | null
          feature_releases_email?: boolean | null
          fiscal_year_end?: string | null
          fiscal_year_start?: string | null
          id?: string
          inbox_access_mode?: string | null
          inbox_current_view?: string | null
          industry?: string | null
          recording_conversation_recording?: boolean | null
          recording_phone_calls_recording?: boolean | null
          recording_transcription_analysis?: boolean | null
          sales_workspace_enable_new_workspace?: boolean | null
          sales_workspace_show_companies?: boolean | null
          sales_workspace_show_deals?: boolean | null
          state?: string | null
          thousands_separator?: string | null
          timezone?: string | null
          updated_at?: string | null
          workspace_id?: string
          zip?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workspace_settings_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          clerk_org_id: string | null
          created_at: string | null
          id: string
          name: string
          owner_id: string | null
        }
        Insert: {
          clerk_org_id?: string | null
          created_at?: string | null
          id?: string
          name: string
          owner_id?: string | null
        }
        Update: {
          clerk_org_id?: string | null
          created_at?: string | null
          id?: string
          name?: string
          owner_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      contact_deal_rollups: {
        Row: {
          contact_id: string | null
          days_to_close: number | null
          first_deal_created_date: string | null
          recent_deal_amount: number | null
          total_revenue: number | null
        }
        Relationships: [
          {
            foreignKeyName: "deals_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts_full"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_order_rollups: {
        Row: {
          contact_id: string | null
          first_closed_order_id: string | null
          first_order_closed_date: string | null
          recent_closed_order_date: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts_full"
            referencedColumns: ["id"]
          },
        ]
      }
      contacts_full: {
        Row: {
          act_campaign: string | null
          act_first_conv: string | null
          act_first_conv_date: string | null
          act_last_activity: string | null
          act_last_contacted: string | null
          act_last_engagement: string | null
          act_last_meeting: string | null
          act_sequence: string | null
          annual_revenue: number | null
          buying_role: string | null
          buying_role_secondary: string | null
          chat_iql_date: string | null
          city: string | null
          company_id: string | null
          company_name: string | null
          company_name_join: string | null
          contact_unworked: boolean | null
          country: string | null
          country_code: string | null
          created_at: string | null
          created_by_id: string | null
          custom_fields: Json | null
          date_first_eng: string | null
          days_to_close: number | null
          deal_close_date: string | null
          deal_days_close: number | null
          deal_first_created: string | null
          deal_recent_amount: number | null
          deal_total_revenue: number | null
          desc_first_eng: string | null
          domain_reg: string | null
          email: string | null
          email_bounce_reason: string | null
          email_bounced: number | null
          email_clicked: number | null
          email_confirm_status: string | null
          email_confirmed: boolean | null
          email_delivered: number | null
          email_domain: string | null
          email_first_click: string | null
          email_first_open: string | null
          email_first_reply: string | null
          email_first_send: string | null
          email_hard_bounce_reason: string | null
          email_invalid: boolean | null
          email_last_click: string | null
          email_last_name: string | null
          email_last_open: string | null
          email_last_reply: string | null
          email_last_send: string | null
          email_legal_basis: string | null
          email_opened: number | null
          email_opt_out_marketing: boolean | null
          email_opt_out_one: boolean | null
          email_opted_out_marketing: boolean | null
          email_quarantine_reason: string | null
          email_quarantine_reason_auto: string | null
          email_quarantined: boolean | null
          email_quarantined_count: number | null
          email_replied: number | null
          email_sends_last_eng: number | null
          email_type: string | null
          email_unsub_all: boolean | null
          email_unsubscribed: boolean | null
          employment_role: string | null
          employment_seniority: string | null
          employment_sub_role: string | null
          enrichment_opt_out: boolean | null
          enrichment_opt_out_ts: string | null
          fav_topics: string | null
          fax: string | null
          fax_number: string | null
          fb_click_id: string | null
          fb_company_size: string | null
          fb_degree: string | null
          fb_dob: string | null
          fb_field_study: string | null
          fb_gender: string | null
          fb_grad_date: string | null
          fb_job_function: string | null
          fb_marital: string | null
          fb_military: string | null
          fb_rel_status: string | null
          fb_school: string | null
          fb_seniority: string | null
          fb_start_date: string | null
          fb_work_email: string | null
          first_closed_order_id: string | null
          first_deal_created_date: string | null
          first_eng_type: string | null
          first_marketing_email_click_date: string | null
          first_marketing_email_open_date: string | null
          first_name: string | null
          first_order_closed_date: string | null
          gdpr_legal_basis: string | null
          google_click_id: string | null
          has_enriched: boolean | null
          id: string | null
          id_first_eng: string | null
          industry: string | null
          inferred_langs: string | null
          intent_active: boolean | null
          ip_city: string | null
          ip_country: string | null
          ip_country_code: string | null
          ip_state: string | null
          ip_state_code: string | null
          ip_timezone: string | null
          job_title: string | null
          last_activity_at: string | null
          last_contacted_at: string | null
          last_engagement_date: string | null
          last_marketing_email_click_date: string | null
          last_marketing_email_name: string | null
          last_name: string | null
          last_seq_ended: string | null
          last_seq_enrolled: string | null
          last_seq_enrolled_date: string | null
          lc_cum_customer: string | null
          lc_cum_evangelist: string | null
          lc_cum_lead: string | null
          lc_cum_mql: string | null
          lc_cum_opp: string | null
          lc_cum_other: string | null
          lc_cum_sql: string | null
          lc_cum_subscriber: string | null
          lc_ent_current: string | null
          lc_ent_customer: string | null
          lc_ent_evangelist: string | null
          lc_ent_lead: string | null
          lc_ent_mql: string | null
          lc_ent_opp: string | null
          lc_ent_other: string | null
          lc_ent_sql: string | null
          lc_ent_subscriber: string | null
          lc_exi_customer: string | null
          lc_exi_evangelist: string | null
          lc_exi_lead: string | null
          lc_exi_mql: string | null
          lc_exi_opp: string | null
          lc_exi_other: string | null
          lc_exi_sql: string | null
          lc_exi_subscriber: string | null
          lc_lat_customer: string | null
          lc_lat_evangelist: string | null
          lc_lat_lead: string | null
          lc_lat_mql: string | null
          lc_lat_opp: string | null
          lc_lat_other: string | null
          lc_lat_sql: string | null
          lc_lat_subscriber: string | null
          lc_time_current: string | null
          lead_status: string | null
          lifecycle_stage: string | null
          linkedin_click_id: string | null
          linkedin_url: string | null
          marketing_email_confirmation_status: string | null
          marketing_emails_bounced: number | null
          marketing_emails_clicked: number | null
          member_email: string | null
          member_private_access: string | null
          merged_ids: string | null
          mobile_phone: string | null
          num_employees: number | null
          num_form_subs: number | null
          num_seq_enrolled: number | null
          num_unique_forms: number | null
          number_of_employees: number | null
          order_first_closed_date: string | null
          order_first_closed_id: string | null
          order_recent_closed_date: string | null
          owner: string | null
          owner_first_name_join: string | null
          owner_id: string | null
          owner_last_name_join: string | null
          persona: string | null
          phone: string | null
          postal_code: string | null
          pref_channels: string[] | null
          pref_lang: string | null
          preferred_channels: string[] | null
          preferred_language: string | null
          prospect_last_enrolled: string | null
          prospect_total_count: number | null
          recent_closed_order_date: string | null
          recent_conversion: string | null
          recent_conversion_date: string | null
          recent_deal_amount: number | null
          record_id: string | null
          record_source: string | null
          record_source_d1: string | null
          record_source_d2: string | null
          record_source_d3: string | null
          record_source_detail_1: string | null
          record_source_detail_2: string | null
          record_source_detail_3: string | null
          reg_method: string | null
          registered_at: string | null
          registration_method: string | null
          sales_region: string | null
          sales_score: number | null
          sales_unworked: boolean | null
          rootline_score: number | null
          salutation: string | null
          source: string | null
          state: string | null
          state_code: string | null
          state_region: string | null
          state_region_code: string | null
          street_address: string | null
          tags: string[] | null
          tiktok_click_id: string | null
          time_create_deal_close: string | null
          time_create_deal_create: string | null
          time_enroll_reg_followup: string | null
          time_lead_to_customer: string | null
          time_mql_to_customer: string | null
          time_opp_to_customer: string | null
          time_reg_email_sent: string | null
          time_sql_to_customer: string | null
          time_sub_to_customer: string | null
          time_zone: string | null
          timezone: string | null
          total_revenue: number | null
          twitter: string | null
          twitter_username: string | null
          updated_at: string | null
          updated_by_id: string | null
          website: string | null
          website_url: string | null
          whatsapp: string | null
          whatsapp_phone: string | null
          workspace_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contacts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contacts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      get_user_workspace_ids: { Args: never; Returns: string[] }
      get_user_workspace_role: { Args: { ws_id: string }; Returns: string }
      recalculate_contact_score: {
        Args: { target_contact_id: string }
        Returns: undefined
      }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      create_order_with_items: {
        Args: { p_order: Json; p_items?: Json }
        Returns: Json
      }
      move_deal_stage: {
        Args: {
          p_deal_id: string
          p_new_stage: string
          p_user_id: string
          p_workspace_id?: string
        }
        Returns: Json
      }
      delete_user_cascade: {
        Args: { p_clerk_user_id: string }
        Returns: undefined
      }
      replace_line_items: {
        Args: { p_order_id: string; p_items?: Json }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
