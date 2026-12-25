export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      api_keys: {
        Row: {
          created_at: string;
          id: number;
          key_hash: string;
          name: string;
          revoked_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: number;
          key_hash: string;
          name: string;
          revoked_at?: string | null;
        };
        Update: {
          created_at?: string;
          id?: number;
          key_hash?: string;
          name?: string;
          revoked_at?: string | null;
        };
        Relationships: [];
      };
      applicant_source_archive: {
        Row: {
          contact_id: number;
          ip_hash: string;
        };
        ComputedFields: never;
        Insert: {
          contact_id: number;
          ip_hash: string;
        };
        Update: {
          contact_id?: number;
          ip_hash?: string;
        };
        Relationships: [
          {
            foreignKeyName: "applicant_source_archive_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: true;
            referencedRelation: "contacts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applicant_source_archive_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: true;
            referencedRelation: "contacts_summary";
            referencedColumns: ["id"];
          },
        ];
      };
      application_stage_changes: {
        Row: {
          application_id: number;
          changed_at: string;
          created_at: string;
          from_stage_id: number | null;
          id: number;
          sales_id: number | null;
          to_stage_id: number | null;
          to_stage_name: string;
        };
        ComputedFields: never;
        Insert: {
          application_id: number;
          changed_at?: string;
          created_at?: string;
          from_stage_id?: number | null;
          id?: number;
          sales_id?: number | null;
          to_stage_id?: number | null;
          to_stage_name: string;
        };
        Update: {
          application_id?: number;
          changed_at?: string;
          created_at?: string;
          from_stage_id?: number | null;
          id?: number;
          sales_id?: number | null;
          to_stage_id?: number | null;
          to_stage_name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "application_stage_changes_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "application_stage_changes_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "application_stage_changes_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "submissions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "application_stage_changes_from_stage_id_fkey";
            columns: ["from_stage_id"];
            isOneToOne: false;
            referencedRelation: "pipeline_stages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "application_stage_changes_sales_id_fkey";
            columns: ["sales_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "application_stage_changes_to_stage_id_fkey";
            columns: ["to_stage_id"];
            isOneToOne: false;
            referencedRelation: "pipeline_stages";
            referencedColumns: ["id"];
          },
        ];
      };
      applications: {
        Row: {
          contact_id: number;
          created_at: string;
          id: number;
          index: number;
          job_id: number;
          rejected_at: string | null;
          rejection_reason: string | null;
          sales_id: number | null;
          source: string | null;
          stage_entered_at: string;
          stage_id: number;
          submitted_at: string | null;
          submitted_by: number | null;
        };
        ComputedFields: never;
        Insert: {
          contact_id: number;
          created_at?: string;
          id?: number;
          index?: number;
          job_id: number;
          rejected_at?: string | null;
          rejection_reason?: string | null;
          sales_id?: number | null;
          source?: string | null;
          stage_entered_at?: string;
          stage_id: number;
          submitted_at?: string | null;
          submitted_by?: number | null;
        };
        Update: {
          contact_id?: number;
          created_at?: string;
          id?: number;
          index?: number;
          job_id?: number;
          rejected_at?: string | null;
          rejection_reason?: string | null;
          sales_id?: number | null;
          source?: string | null;
          stage_entered_at?: string;
          stage_id?: number;
          submitted_at?: string | null;
          submitted_by?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "applications_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_sales_id_fkey";
            columns: ["sales_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_stage_id_fkey";
            columns: ["stage_id"];
            isOneToOne: false;
            referencedRelation: "pipeline_stages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_submitted_by_fkey";
            columns: ["submitted_by"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
        ];
      };
      apply_throttle: {
        Row: {
          id: number;
          network_hash: string | null;
          received_at: string;
          source_hash: string;
          vacancy_id: number | null;
        };
        ComputedFields: never;
        Insert: {
          id?: number;
          network_hash?: string | null;
          received_at?: string;
          source_hash: string;
          vacancy_id?: number | null;
        };
        Update: {
          id?: number;
          network_hash?: string | null;
          received_at?: string;
          source_hash?: string;
          vacancy_id?: number | null;
        };
        Relationships: [];
      };
      audit_log: {
        Row: {
          action: string;
          created_at: string;
          entity: string;
          entity_id: number | null;
          field: string | null;
          id: number;
          new_value: Json | null;
          old_value: Json | null;
          sales_id: number | null;
        };
        ComputedFields: never;
        Insert: {
          action?: string;
          created_at?: string;
          entity: string;
          entity_id?: number | null;
          field?: string | null;
          id?: number;
          new_value?: Json | null;
          old_value?: Json | null;
          sales_id?: number | null;
        };
        Update: {
          action?: string;
          created_at?: string;
          entity?: string;
          entity_id?: number | null;
          field?: string | null;
          id?: number;
          new_value?: Json | null;
          old_value?: Json | null;
          sales_id?: number | null;
        };
        Relationships: [];
      };
      candidate_id_aliases: {
        Row: {
          alias_code: string;
          contact_id: number;
          created_at: string;
        };
        ComputedFields: never;
        Insert: {
          alias_code: string;
          contact_id: number;
          created_at?: string;
        };
        Update: {
          alias_code?: string;
          contact_id?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "candidate_id_aliases_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "candidate_id_aliases_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts_summary";
            referencedColumns: ["id"];
          },
        ];
      };
      companies: {
        Row: {
          address: string | null;
          city: string | null;
          context_links: Json | null;
          country: string | null;
          created_at: string;
          description: string | null;
          fts: unknown;
          id: number;
          linkedin_url: string | null;
          logo: Json | null;
          name: string;
          notes: string | null;
          phone_number: string | null;
          region: string | null;
          revenue: string | null;
          sales_id: number | null;
          sector: string | null;
          size: number | null;
          state_abbr: string | null;
          tax_identifier: string | null;
          unit_type: string | null;
          website: string | null;
          zipcode: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          city?: string | null;
          context_links?: Json | null;
          country?: string | null;
          created_at?: string;
          description?: string | null;
          fts?: never;
          id?: number;
          linkedin_url?: string | null;
          logo?: Json | null;
          name: string;
          notes?: string | null;
          phone_number?: string | null;
          region?: string | null;
          revenue?: string | null;
          sales_id?: number | null;
          sector?: string | null;
          size?: number | null;
          state_abbr?: string | null;
          tax_identifier?: string | null;
          unit_type?: string | null;
          website?: string | null;
          zipcode?: string | null;
        };
        Update: {
          address?: string | null;
          city?: string | null;
          context_links?: Json | null;
          country?: string | null;
          created_at?: string;
          description?: string | null;
          fts?: never;
          id?: number;
          linkedin_url?: string | null;
          logo?: Json | null;
          name?: string;
          notes?: string | null;
          phone_number?: string | null;
          region?: string | null;
          revenue?: string | null;
          sales_id?: number | null;
          sector?: string | null;
          size?: number | null;
          state_abbr?: string | null;
          tax_identifier?: string | null;
          unit_type?: string | null;
          website?: string | null;
          zipcode?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "companies_sales_id_fkey";
            columns: ["sales_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
        ];
      };
      configuration: {
        Row: {
          config: NonNullable<Json>;
          id: number;
        };
        ComputedFields: never;
        Insert: {
          config?: NonNullable<Json>;
          id?: number;
        };
        Update: {
          config?: NonNullable<Json>;
          id?: number;
        };
        Relationships: [];
      };
      contact_notes: {
        Row: {
          application_id: number | null;
          attachments: Json[] | null;
          contact_id: number;
          date: string | null;
          fts: unknown;
          id: number;
          sales_id: number | null;
          status: string | null;
          text: string | null;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          application_id?: number | null;
          attachments?: Json[] | null;
          contact_id: number;
          date?: string | null;
          fts?: never;
          id?: number;
          sales_id?: number | null;
          status?: string | null;
          text?: string | null;
          type?: string;
        };
        Update: {
          application_id?: number | null;
          attachments?: Json[] | null;
          contact_id?: number;
          date?: string | null;
          fts?: never;
          id?: number;
          sales_id?: number | null;
          status?: string | null;
          text?: string | null;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "contact_notes_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "contact_notes_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "contact_notes_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "submissions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "contactNotes_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "contactNotes_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "contactNotes_sales_id_fkey";
            columns: ["sales_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
        ];
      };
      contacts: {
        Row: {
          available_from: string | null;
          avatar: Json | null;
          background: string | null;
          candidate_code: string | null;
          citizenship: string | null;
          city: string | null;
          civilian_job: string | null;
          company_id: number | null;
          consent_date: string | null;
          consent_legal_basis: string | null;
          consent_source: string | null;
          contact_type: string;
          current_company: string | null;
          date_of_birth: string | null;
          document_number: string | null;
          document_type: string | null;
          email_jsonb: Json | null;
          expected_salary: number | null;
          first_name: string | null;
          first_seen: string | null;
          fts: unknown;
          gender: string | null;
          has_newsletter: boolean | null;
          id: number;
          intake: Json | null;
          last_name: string | null;
          last_seen: string | null;
          linkedin_url: string | null;
          location: string | null;
          phone_jsonb: Json | null;
          pronouns: string | null;
          resume: Json | null;
          resume_text: string | null;
          sales_id: number | null;
          skills: string[];
          source: string | null;
          status: string | null;
          tags: number[] | null;
          title: string | null;
        };
        ComputedFields: never;
        Insert: {
          available_from?: string | null;
          avatar?: Json | null;
          background?: string | null;
          candidate_code?: string | null;
          citizenship?: string | null;
          city?: string | null;
          civilian_job?: string | null;
          company_id?: number | null;
          consent_date?: string | null;
          consent_legal_basis?: string | null;
          consent_source?: string | null;
          contact_type?: string;
          current_company?: string | null;
          date_of_birth?: string | null;
          document_number?: string | null;
          document_type?: string | null;
          email_jsonb?: Json | null;
          expected_salary?: number | null;
          first_name?: string | null;
          first_seen?: string | null;
          fts?: never;
          gender?: string | null;
          has_newsletter?: boolean | null;
          id?: number;
          intake?: Json | null;
          last_name?: string | null;
          last_seen?: string | null;
          linkedin_url?: string | null;
          location?: string | null;
          phone_jsonb?: Json | null;
          pronouns?: string | null;
          resume?: Json | null;
          resume_text?: string | null;
          sales_id?: number | null;
          skills?: string[];
          source?: string | null;
          status?: string | null;
          tags?: number[] | null;
          title?: string | null;
        };
        Update: {
          available_from?: string | null;
          avatar?: Json | null;
          background?: string | null;
          candidate_code?: string | null;
          citizenship?: string | null;
          city?: string | null;
          civilian_job?: string | null;
          company_id?: number | null;
          consent_date?: string | null;
          consent_legal_basis?: string | null;
          consent_source?: string | null;
          contact_type?: string;
          current_company?: string | null;
          date_of_birth?: string | null;
          document_number?: string | null;
          document_type?: string | null;
          email_jsonb?: Json | null;
          expected_salary?: number | null;
          first_name?: string | null;
          first_seen?: string | null;
          fts?: never;
          gender?: string | null;
          has_newsletter?: boolean | null;
          id?: number;
          intake?: Json | null;
          last_name?: string | null;
          last_seen?: string | null;
          linkedin_url?: string | null;
          location?: string | null;
          phone_jsonb?: Json | null;
          pronouns?: string | null;
          resume?: Json | null;
          resume_text?: string | null;
          sales_id?: number | null;
          skills?: string[];
          source?: string | null;
          status?: string | null;
          tags?: number[] | null;
          title?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "contacts_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "contacts_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "contacts_sales_id_fkey";
            columns: ["sales_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
        ];
      };
      favicons_excluded_domains: {
        Row: {
          domain: string;
          id: number;
        };
        ComputedFields: never;
        Insert: {
          domain: string;
          id?: number;
        };
        Update: {
          domain?: string;
          id?: number;
        };
        Relationships: [];
      };
      interviews: {
        Row: {
          application_id: number;
          created_at: string;
          duration_minutes: number;
          feedback: string | null;
          format: string;
          id: number;
          interviewers: string | null;
          location: string | null;
          outcome: string | null;
          rating: number | null;
          sales_id: number | null;
          scheduled_at: string;
          stage_id: number | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          application_id: number;
          created_at?: string;
          duration_minutes?: number;
          feedback?: string | null;
          format?: string;
          id?: number;
          interviewers?: string | null;
          location?: string | null;
          outcome?: string | null;
          rating?: number | null;
          sales_id?: number | null;
          scheduled_at: string;
          stage_id?: number | null;
          status?: string;
        };
        Update: {
          application_id?: number;
          created_at?: string;
          duration_minutes?: number;
          feedback?: string | null;
          format?: string;
          id?: number;
          interviewers?: string | null;
          location?: string | null;
          outcome?: string | null;
          rating?: number | null;
          sales_id?: number | null;
          scheduled_at?: string;
          stage_id?: number | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "interviews_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "interviews_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "interviews_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "submissions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "interviews_sales_id_fkey";
            columns: ["sales_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "interviews_stage_id_fkey";
            columns: ["stage_id"];
            isOneToOne: false;
            referencedRelation: "pipeline_stages";
            referencedColumns: ["id"];
          },
        ];
      };
      jobs: {
        Row: {
          closed_at: string | null;
          closure_reason: string | null;
          company_id: number;
          created_at: string;
          decision_maker_id: number | null;
          description: string | null;
          employment_type: string;
          fts: unknown;
          id: number;
          is_public: boolean;
          location: string | null;
          opened_at: string;
          openings: number;
          pipeline_id: number;
          position_code: string | null;
          salary_max: number | null;
          salary_min: number | null;
          sales_id: number | null;
          skills: string[];
          status: string;
          title: string;
          who_can_apply: string | null;
          workplace: string;
        };
        ComputedFields: never;
        Insert: {
          closed_at?: string | null;
          closure_reason?: string | null;
          company_id: number;
          created_at?: string;
          decision_maker_id?: number | null;
          description?: string | null;
          employment_type?: string;
          fts?: never;
          id?: number;
          is_public?: boolean;
          location?: string | null;
          opened_at?: string;
          openings?: number;
          pipeline_id: number;
          position_code?: string | null;
          salary_max?: number | null;
          salary_min?: number | null;
          sales_id?: number | null;
          skills?: string[];
          status?: string;
          title: string;
          who_can_apply?: string | null;
          workplace?: string;
        };
        Update: {
          closed_at?: string | null;
          closure_reason?: string | null;
          company_id?: number;
          created_at?: string;
          decision_maker_id?: number | null;
          description?: string | null;
          employment_type?: string;
          fts?: never;
          id?: number;
          is_public?: boolean;
          location?: string | null;
          opened_at?: string;
          openings?: number;
          pipeline_id?: number;
          position_code?: string | null;
          salary_max?: number | null;
          salary_min?: number | null;
          sales_id?: number | null;
          skills?: string[];
          status?: string;
          title?: string;
          who_can_apply?: string | null;
          workplace?: string;
        };
        Relationships: [
          {
            foreignKeyName: "jobs_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_decision_maker_id_fkey";
            columns: ["decision_maker_id"];
            isOneToOne: false;
            referencedRelation: "unit_contact_points";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_pipeline_id_fkey";
            columns: ["pipeline_id"];
            isOneToOne: false;
            referencedRelation: "pipelines";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_sales_id_fkey";
            columns: ["sales_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
        ];
      };
      pipeline_stages: {
        Row: {
          color: string | null;
          created_at: string;
          id: number;
          kind: string;
          name: string;
          pipeline_id: number;
          position: number;
          sla_days: number | null;
        };
        ComputedFields: never;
        Insert: {
          color?: string | null;
          created_at?: string;
          id?: number;
          kind: string;
          name: string;
          pipeline_id: number;
          position: number;
          sla_days?: number | null;
        };
        Update: {
          color?: string | null;
          created_at?: string;
          id?: number;
          kind?: string;
          name?: string;
          pipeline_id?: number;
          position?: number;
          sla_days?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "pipeline_stages_pipeline_id_fkey";
            columns: ["pipeline_id"];
            isOneToOne: false;
            referencedRelation: "pipelines";
            referencedColumns: ["id"];
          },
        ];
      };
      pipelines: {
        Row: {
          archived_at: string | null;
          created_at: string;
          description: string | null;
          id: number;
          is_default: boolean;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          description?: string | null;
          id?: number;
          is_default?: boolean;
          name: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          description?: string | null;
          id?: number;
          is_default?: boolean;
          name?: string;
        };
        Relationships: [];
      };
      recommendation_letters: {
        Row: {
          application_id: number;
          body: string;
          comment: string | null;
          contact_id: number;
          created_at: string;
          decision_date: string;
          id: number;
          issued_at: string;
          issued_by: number | null;
          job_id: number;
          letter_number: string;
          prepared_by: string | null;
          signed_by: string | null;
          unit_name: string | null;
        };
        ComputedFields: never;
        Insert: {
          application_id: number;
          body: string;
          comment?: string | null;
          contact_id: number;
          created_at?: string;
          decision_date: string;
          id?: number;
          issued_at?: string;
          issued_by?: number | null;
          job_id: number;
          letter_number: string;
          prepared_by?: string | null;
          signed_by?: string | null;
          unit_name?: string | null;
        };
        Update: {
          application_id?: number;
          body?: string;
          comment?: string | null;
          contact_id?: number;
          created_at?: string;
          decision_date?: string;
          id?: number;
          issued_at?: string;
          issued_by?: number | null;
          job_id?: number;
          letter_number?: string;
          prepared_by?: string | null;
          signed_by?: string | null;
          unit_name?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "recommendation_letters_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "recommendation_letters_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "recommendation_letters_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "submissions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "recommendation_letters_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "recommendation_letters_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "recommendation_letters_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "recommendation_letters_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs_summary";
            referencedColumns: ["id"];
          },
        ];
      };
      sales: {
        Row: {
          administrator: boolean;
          avatar: Json | null;
          disabled: boolean;
          email: string;
          first_name: string;
          id: number;
          last_name: string;
          secondary_emails: NonNullable<Json>;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          administrator: boolean;
          avatar?: Json | null;
          disabled?: boolean;
          email: string;
          first_name?: string;
          id?: number;
          last_name?: string;
          secondary_emails?: NonNullable<Json>;
          user_id: string;
        };
        Update: {
          administrator?: boolean;
          avatar?: Json | null;
          disabled?: boolean;
          email?: string;
          first_name?: string;
          id?: number;
          last_name?: string;
          secondary_emails?: NonNullable<Json>;
          user_id?: string;
        };
        Relationships: [];
      };
      tags: {
        Row: {
          color: string;
          id: number;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          color: string;
          id?: number;
          name: string;
        };
        Update: {
          color?: string;
          id?: number;
          name?: string;
        };
        Relationships: [];
      };
      tasks: {
        Row: {
          application_id: number | null;
          contact_id: number;
          created_at: string;
          done_date: string | null;
          due_date: string | null;
          fts: unknown;
          id: number;
          sales_id: number | null;
          text: string | null;
          type: string | null;
        };
        ComputedFields: never;
        Insert: {
          application_id?: number | null;
          contact_id: number;
          created_at?: string;
          done_date?: string | null;
          due_date?: string | null;
          fts?: never;
          id?: number;
          sales_id?: number | null;
          text?: string | null;
          type?: string | null;
        };
        Update: {
          application_id?: number | null;
          contact_id?: number;
          created_at?: string;
          done_date?: string | null;
          due_date?: string | null;
          fts?: never;
          id?: number;
          sales_id?: number | null;
          text?: string | null;
          type?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "submissions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts_summary";
            referencedColumns: ["id"];
          },
        ];
      };
      unit_contact_points: {
        Row: {
          company_id: number;
          created_at: string;
          email: string | null;
          id: number;
          name: string;
          phone: string | null;
          role: string | null;
        };
        ComputedFields: never;
        Insert: {
          company_id: number;
          created_at?: string;
          email?: string | null;
          id?: number;
          name: string;
          phone?: string | null;
          role?: string | null;
        };
        Update: {
          company_id?: number;
          created_at?: string;
          email?: string | null;
          id?: number;
          name?: string;
          phone?: string | null;
          role?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "unit_contact_points_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "unit_contact_points_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies_summary";
            referencedColumns: ["id"];
          },
        ];
      };
      user_invitations: {
        Row: {
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          user_id: string;
        };
        Update: {
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      activity_log: {
        Row: {
          company: Json | null;
          company_id: number | null;
          contact: Json | null;
          contact_note: Json | null;
          date: string | null;
          id: string | null;
          sales_id: number | null;
          type: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      applications_summary: {
        Row: {
          avatar: Json | null;
          city: string | null;
          civilian_job: string | null;
          company_id: number;
          company_name: string | null;
          contact_id: number;
          created_at: string;
          days_in_stage: number | null;
          first_name: string | null;
          id: number;
          index: number;
          job_id: number;
          job_sales_id: number | null;
          job_status: string;
          job_title: string;
          last_name: string | null;
          location: string | null;
          next_interview_at: string | null;
          rejected_at: string | null;
          rejection_reason: string | null;
          sales_id: number | null;
          source: string | null;
          stage_entered_at: string;
          stage_id: number;
          stage_kind: string;
          stage_name: string;
          stage_position: number;
          submitted_at: string | null;
          submitted_by: number | null;
          title: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "applications_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_sales_id_fkey";
            columns: ["sales_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_stage_id_fkey";
            columns: ["stage_id"];
            isOneToOne: false;
            referencedRelation: "pipeline_stages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_submitted_by_fkey";
            columns: ["submitted_by"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_sales_id_fkey";
            columns: ["job_sales_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
        ];
      };
      candidate_skills: {
        Row: {
          id: string | null;
          nb: number | null;
          rank: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      companies_summary: {
        Row: {
          address: string | null;
          city: string | null;
          context_links: Json | null;
          country: string | null;
          created_at: string;
          description: string | null;
          id: number;
          linkedin_url: string | null;
          logo: Json | null;
          name: string;
          nb_contact_points: number | null;
          nb_contacts: number | null;
          nb_open_jobs: number | null;
          nb_unassigned_open_jobs: number | null;
          notes: string | null;
          open_recruiter_ids: number[] | null;
          phone_number: string | null;
          region: string | null;
          revenue: string | null;
          sales_id: number | null;
          sector: string | null;
          size: number | null;
          state_abbr: string | null;
          tax_identifier: string | null;
          unit_type: string | null;
          website: string | null;
          zipcode: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "companies_sales_id_fkey";
            columns: ["sales_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
        ];
      };
      contacts_summary: {
        Row: {
          active_applications: number | null;
          available_from: string | null;
          avatar: Json | null;
          background: string | null;
          candidate_code: string | null;
          citizenship: string | null;
          city: string | null;
          civilian_job: string | null;
          company_id: number | null;
          company_name: string | null;
          consent_date: string | null;
          consent_legal_basis: string | null;
          consent_source: string | null;
          contact_type: string;
          current_company: string | null;
          date_of_birth: string | null;
          document_number: string | null;
          document_type: string | null;
          email_fts: string | null;
          email_jsonb: Json | null;
          expected_salary: number | null;
          first_name: string | null;
          first_seen: string | null;
          gender: string | null;
          has_newsletter: boolean | null;
          id: number;
          intake: Json | null;
          last_name: string | null;
          last_seen: string | null;
          linkedin_url: string | null;
          location: string | null;
          nb_tasks: number | null;
          phone_fts: string | null;
          phone_jsonb: Json | null;
          pronouns: string | null;
          resume: Json | null;
          resume_text: string | null;
          sales_id: number | null;
          skills: string[];
          source: string | null;
          status: string | null;
          tags: number[] | null;
          title: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "contacts_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "contacts_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "contacts_sales_id_fkey";
            columns: ["sales_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
        ];
      };
      init_state: {
        Row: {
          is_initialized: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      interviews_summary: {
        Row: {
          application_id: number;
          company_name: string | null;
          contact_id: number;
          created_at: string;
          duration_minutes: number;
          feedback: string | null;
          first_name: string | null;
          format: string;
          id: number;
          interviewers: string | null;
          job_id: number;
          job_sales_id: number | null;
          job_title: string;
          last_name: string | null;
          location: string | null;
          outcome: string | null;
          rating: number | null;
          sales_id: number | null;
          scheduled_at: string;
          stage_id: number | null;
          status: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "applications_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "interviews_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "interviews_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "interviews_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "submissions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "interviews_sales_id_fkey";
            columns: ["sales_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "interviews_stage_id_fkey";
            columns: ["stage_id"];
            isOneToOne: false;
            referencedRelation: "pipeline_stages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_sales_id_fkey";
            columns: ["job_sales_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
        ];
      };
      jobs_summary: {
        Row: {
          active_count: number | null;
          closed_at: string | null;
          closure_reason: string | null;
          company_id: number;
          company_name: string | null;
          created_at: string;
          days_open: number | null;
          decision_maker_id: number | null;
          decision_maker_name: string | null;
          description: string | null;
          employment_type: string;
          id: number;
          is_public: boolean;
          location: string | null;
          opened_at: string;
          openings: number;
          pipeline_id: number;
          placed_count: number | null;
          position_code: string | null;
          recruiter_name: string | null;
          salary_max: number | null;
          salary_min: number | null;
          sales_id: number | null;
          skills: string[];
          skills_text: string | null;
          stage_counts: Json | null;
          status: string;
          title: string;
          who_can_apply: string | null;
          workplace: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "jobs_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_decision_maker_id_fkey";
            columns: ["decision_maker_id"];
            isOneToOne: false;
            referencedRelation: "unit_contact_points";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_pipeline_id_fkey";
            columns: ["pipeline_id"];
            isOneToOne: false;
            referencedRelation: "pipelines";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_sales_id_fkey";
            columns: ["sales_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
        ];
      };
      pipeline_stage_counts: {
        Row: {
          id: number;
          nb: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "applications_stage_id_fkey";
            columns: ["id"];
            isOneToOne: false;
            referencedRelation: "pipeline_stages";
            referencedColumns: ["id"];
          },
        ];
      };
      recommendation_letters_summary: {
        Row: {
          application_id: number;
          id: number;
          issued_at: string;
          job_sales_id: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "jobs_sales_id_fkey";
            columns: ["job_sales_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "recommendation_letters_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "recommendation_letters_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "recommendation_letters_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "submissions";
            referencedColumns: ["id"];
          },
        ];
      };
      submissions: {
        Row: {
          avatar: Json | null;
          company_id: number;
          company_name: string | null;
          contact_id: number;
          first_name: string | null;
          id: number;
          job_id: number;
          job_title: string;
          last_name: string | null;
          rejected_at: string | null;
          rejection_reason: string | null;
          stage_id: number;
          stage_kind: string;
          stage_name: string;
          submitted_at: string | null;
          submitted_by: number | null;
          submitted_by_name: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "applications_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs_summary";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_stage_id_fkey";
            columns: ["stage_id"];
            isOneToOne: false;
            referencedRelation: "pipeline_stages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_submitted_by_fkey";
            columns: ["submitted_by"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jobs_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies_summary";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      add_candidates_to_job: {
        Args: { p_contact_ids: number[]; p_job_id: number; p_source?: string };
        Returns: Json;
      };
      can_work_application: {
        Args: { application_id: number };
        Returns: boolean;
      };
      can_work_vacancy: { Args: { vacancy_id: number }; Returns: boolean };
      candidate_check_char: {
        Args: { prefix: string; serial: number };
        Returns: string;
      };
      claim_apply_slot: {
        Args: {
          p_max_per_network: number;
          p_max_per_source: number;
          p_max_per_vacancy: number;
          p_max_total: number;
          p_network_hash: string;
          p_source_hash: string;
          p_vacancy_id: number;
        };
        Returns: number;
      };
      close_vacancy: {
        Args: {
          p_closure_reason?: string;
          p_decline_rest?: boolean;
          p_job_id: number;
          p_rejection_reason?: string;
          p_status?: string;
        };
        Returns: Json;
      };
      create_api_key: { Args: { key_name: string }; Returns: string };
      current_sales_id: { Args: Record<PropertyKey, never>; Returns: number };
      get_domain_favicon: { Args: { domain_name: string }; Returns: string };
      get_note_attachments_function_url: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      get_user_id_by_email: {
        Args: { email: string };
        Returns: {
          id: string;
        }[];
      };
      global_search: {
        Args: { max_results?: number; query: string; resources?: string[] };
        Returns: {
          contact_id: number;
          content: string;
          date: string;
          job_id: number;
          record_id: number;
          resource: string;
          subtitle: string;
          title: string;
        }[];
      };
      is_active_user: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      issue_candidate_code: { Args: { citizenship: string }; Returns: string };
      issue_recommendation_letter: {
        Args: {
          p_application_id: number;
          p_body: string;
          p_close_vacancy?: boolean;
          p_closure_reason?: string;
          p_comment?: string;
          p_decision_date: string;
          p_decline_rest?: boolean;
          p_letter_number?: string;
          p_number_format?: string;
          p_rejection_reason?: string;
          p_signed_by?: string;
          p_stage_id: number;
          p_unit_name?: string;
        };
        Returns: Json;
      };
      move_application: {
        Args: {
          p_application_id: number;
          p_index?: number;
          p_note?: string;
          p_note_type?: string;
          p_rejection_reason?: string;
          p_stage_id: number;
        };
        Returns: {
          contact_id: number;
          created_at: string;
          id: number;
          index: number;
          job_id: number;
          rejected_at: string | null;
          rejection_reason: string | null;
          sales_id: number | null;
          source: string | null;
          stage_entered_at: string;
          stage_id: number;
          submitted_at: string | null;
          submitted_by: number | null;
        };
        SetofOptions: {
          from: "*";
          to: "applications";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      next_letter_number: {
        Args: { p_format: string; p_year: number };
        Returns: string;
      };
      purge_expired_personal_data: {
        Args: { p_dry_run?: boolean };
        Returns: Json;
      };
      reorder_applications: {
        Args: { p_ids: number[]; p_indexes: number[] };
        Returns: undefined;
      };
      replace_pipeline_stage: {
        Args: { p_stage_id: number; p_target_stage_id: number };
        Returns: Json;
      };
      request_attachments_cleanup: {
        Args: { files: Json };
        Returns: undefined;
      };
      search_attachment_titles: {
        Args: { attachments: Json[] };
        Returns: string;
      };
      search_document: { Args: { parts: string[] }; Returns: unknown };
      search_query: { Args: { query: string }; Returns: unknown };
      search_unaccent: { Args: { value: string }; Returns: string };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
