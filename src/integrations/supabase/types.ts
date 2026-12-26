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
      actuals_import_rows: {
        Row: {
          amount: number
          cost_line_id: string
          id: string
          import_id: string
          organisation_id: string
          period_month: string
          project_id: string
          reference: string | null
          row_number: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          cost_line_id: string
          id?: string
          import_id: string
          organisation_id: string
          period_month: string
          project_id: string
          reference?: string | null
          row_number: number
          workspace_id: string
        }
        Update: {
          amount?: number
          cost_line_id?: string
          id?: string
          import_id?: string
          organisation_id?: string
          period_month?: string
          project_id?: string
          reference?: string | null
          row_number?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "actuals_import_rows_cost_line_id_project_id_fkey"
            columns: ["cost_line_id", "project_id"]
            isOneToOne: false
            referencedRelation: "cost_lines"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "actuals_import_rows_import_id_workspace_id_fkey"
            columns: ["import_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "actuals_imports"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "actuals_import_rows_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "actuals_import_rows_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "actuals_import_rows_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "actuals_import_rows_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "actuals_import_rows_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "actuals_import_rows_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "actuals_import_rows_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "actuals_import_rows_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      actuals_imports: {
        Row: {
          file_name: string
          id: string
          imported_at: string
          imported_by: string | null
          mode: Database["public"]["Enums"]["actuals_import_mode"]
          organisation_id: string
          row_count: number
          total: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          file_name: string
          id?: string
          imported_at?: string
          imported_by?: string | null
          mode: Database["public"]["Enums"]["actuals_import_mode"]
          organisation_id: string
          row_count: number
          total: number
          workspace_id: string
        }
        Update: {
          file_name?: string
          id?: string
          imported_at?: string
          imported_by?: string | null
          mode?: Database["public"]["Enums"]["actuals_import_mode"]
          organisation_id?: string
          row_count?: number
          total?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "actuals_imports_imported_by_fkey"
            columns: ["imported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "actuals_imports_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      approval_gates: {
        Row: {
          created_at: string
          created_by: string | null
          decided_at: string | null
          due_date: string | null
          entity_id: string
          entity_type: string
          gate_type: string
          id: string
          name: string
          organisation_id: string
          project_id: string | null
          status: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          due_date?: string | null
          entity_id: string
          entity_type: string
          gate_type: string
          id?: string
          name: string
          organisation_id: string
          project_id?: string | null
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          due_date?: string | null
          entity_id?: string
          entity_type?: string
          gate_type?: string
          id?: string
          name?: string
          organisation_id?: string
          project_id?: string | null
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_gates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_gates_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "approval_gates_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "approval_gates_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "approval_gates_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "approval_gates_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "approval_gates_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "approval_gates_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "approval_gates_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      approval_steps: {
        Row: {
          approver_id: string | null
          comment: string | null
          created_at: string
          decided_at: string | null
          decision: string | null
          gate_id: string
          governance_role: string | null
          id: string
          organisation_id: string
          required_role: string
          step_order: number
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          approver_id?: string | null
          comment?: string | null
          created_at?: string
          decided_at?: string | null
          decision?: string | null
          gate_id: string
          governance_role?: string | null
          id?: string
          organisation_id: string
          required_role: string
          step_order: number
          updated_at?: string
          workspace_id: string
        }
        Update: {
          approver_id?: string | null
          comment?: string | null
          created_at?: string
          decided_at?: string | null
          decision?: string | null
          gate_id?: string
          governance_role?: string | null
          id?: string
          organisation_id?: string
          required_role?: string
          step_order?: number
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_steps_approver_id_fkey"
            columns: ["approver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_steps_gate_id_organisation_id_fkey"
            columns: ["gate_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "approval_gates"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "approval_steps_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      assumptions: {
        Row: {
          assumption: string
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          organisation_id: string
          owner_id: string | null
          portfolio_id: string | null
          programme_id: string | null
          project_id: string | null
          raised_issue_id: string | null
          rationale: string | null
          ref: string
          status: Database["public"]["Enums"]["assumption_status"]
          updated_at: string
          validation_date: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          assumption: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          organisation_id: string
          owner_id?: string | null
          portfolio_id?: string | null
          programme_id?: string | null
          project_id?: string | null
          raised_issue_id?: string | null
          rationale?: string | null
          ref: string
          status?: Database["public"]["Enums"]["assumption_status"]
          updated_at?: string
          validation_date?: string | null
          workspace_id: string
        }
        Update: {
          assumption?: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          organisation_id?: string
          owner_id?: string | null
          portfolio_id?: string | null
          programme_id?: string | null
          project_id?: string | null
          raised_issue_id?: string | null
          rationale?: string | null
          ref?: string
          status?: Database["public"]["Enums"]["assumption_status"]
          updated_at?: string
          validation_date?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assumptions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assumptions_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "assumptions_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "assumptions_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "assumptions_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "assumptions_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "assumptions_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "assumptions_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "assumptions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "assumptions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "assumptions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "assumptions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "assumptions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "assumptions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "assumptions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "assumptions_raised_issue_id_workspace_id_fkey"
            columns: ["raised_issue_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "issues"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "assumptions_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          detail: NonNullable<Json>
          entity_id: string | null
          entity_table: string
          id: string
          organisation_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          entity_id?: string | null
          entity_table: string
          id?: string
          organisation_id: string
          workspace_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          entity_id?: string | null
          entity_table?: string
          id?: string
          organisation_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_log_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_log_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      benefit_handovers: {
        Row: {
          bau_owner_id: string | null
          bau_service: string | null
          benefit_id: string
          confirmed_by_id: string | null
          confirmed_date: string | null
          created_at: string
          created_by: string | null
          frequency: Database["public"]["Enums"]["measure_frequency"]
          next_review_date: string | null
          organisation_id: string
          post_implementation_review_date: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          bau_owner_id?: string | null
          bau_service?: string | null
          benefit_id: string
          confirmed_by_id?: string | null
          confirmed_date?: string | null
          created_at?: string
          created_by?: string | null
          frequency?: Database["public"]["Enums"]["measure_frequency"]
          next_review_date?: string | null
          organisation_id: string
          post_implementation_review_date?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          bau_owner_id?: string | null
          bau_service?: string | null
          benefit_id?: string
          confirmed_by_id?: string | null
          confirmed_date?: string | null
          created_at?: string
          created_by?: string | null
          frequency?: Database["public"]["Enums"]["measure_frequency"]
          next_review_date?: string | null
          organisation_id?: string
          post_implementation_review_date?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "benefit_handovers_bau_owner_id_organisation_id_fkey"
            columns: ["bau_owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "benefit_handovers_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "benefits"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_handovers_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_period_values"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_handovers_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_readiness"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_handovers_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_realisation"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_handovers_confirmed_by_id_organisation_id_fkey"
            columns: ["confirmed_by_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "benefit_handovers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "benefit_handovers_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      benefit_maps: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          layout: NonNullable<Json>
          name: string
          organisation_id: string
          programme_id: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          layout?: NonNullable<Json>
          name: string
          organisation_id: string
          programme_id: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          layout?: NonNullable<Json>
          name?: string
          organisation_id?: string
          programme_id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "benefit_maps_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "benefit_maps_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_maps_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_maps_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_maps_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      benefit_measure_targets: {
        Row: {
          measure_id: string
          organisation_id: string
          period_id: string
          value: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          measure_id: string
          organisation_id: string
          period_id: string
          value: number
          workspace_id: string
        }
        Update: {
          measure_id?: string
          organisation_id?: string
          period_id?: string
          value?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "benefit_measure_targets_measure_id_workspace_id_fkey"
            columns: ["measure_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "benefit_measures"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_measure_targets_period_id_organisation_id_fkey"
            columns: ["period_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "benefit_periods"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "benefit_measure_targets_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      benefit_measurements: {
        Row: {
          actual_value: number
          created_at: string
          created_by: string | null
          evidence: string | null
          evidence_path: string | null
          id: string
          measure_id: string
          notes: string | null
          organisation_id: string
          period_id: string
          query_note: string | null
          status: Database["public"]["Enums"]["measurement_status"]
          submitted_by_id: string | null
          submitted_date: string | null
          updated_at: string
          validated_by_id: string | null
          validated_date: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          actual_value: number
          created_at?: string
          created_by?: string | null
          evidence?: string | null
          evidence_path?: string | null
          id?: string
          measure_id: string
          notes?: string | null
          organisation_id: string
          period_id: string
          query_note?: string | null
          status?: Database["public"]["Enums"]["measurement_status"]
          submitted_by_id?: string | null
          submitted_date?: string | null
          updated_at?: string
          validated_by_id?: string | null
          validated_date?: string | null
          workspace_id: string
        }
        Update: {
          actual_value?: number
          created_at?: string
          created_by?: string | null
          evidence?: string | null
          evidence_path?: string | null
          id?: string
          measure_id?: string
          notes?: string | null
          organisation_id?: string
          period_id?: string
          query_note?: string | null
          status?: Database["public"]["Enums"]["measurement_status"]
          submitted_by_id?: string | null
          submitted_date?: string | null
          updated_at?: string
          validated_by_id?: string | null
          validated_date?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "benefit_measurements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "benefit_measurements_measure_id_workspace_id_fkey"
            columns: ["measure_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "benefit_measures"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_measurements_period_id_organisation_id_fkey"
            columns: ["period_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "benefit_periods"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "benefit_measurements_submitted_by_id_organisation_id_fkey"
            columns: ["submitted_by_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "benefit_measurements_validated_by_id_organisation_id_fkey"
            columns: ["validated_by_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "benefit_measurements_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      benefit_measures: {
        Row: {
          baseline_date: string | null
          baseline_value: number
          benefit_id: string
          created_at: string
          created_by: string | null
          data_provider: string | null
          data_source: string | null
          frequency: Database["public"]["Enums"]["measure_frequency"]
          id: string
          measurement_method: string | null
          name: string
          next_due_date: string | null
          notional_unit_value: number | null
          organisation_id: string
          sort_order: number
          unit: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          baseline_date?: string | null
          baseline_value?: number
          benefit_id: string
          created_at?: string
          created_by?: string | null
          data_provider?: string | null
          data_source?: string | null
          frequency?: Database["public"]["Enums"]["measure_frequency"]
          id?: string
          measurement_method?: string | null
          name: string
          next_due_date?: string | null
          notional_unit_value?: number | null
          organisation_id: string
          sort_order?: number
          unit?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          baseline_date?: string | null
          baseline_value?: number
          benefit_id?: string
          created_at?: string
          created_by?: string | null
          data_provider?: string | null
          data_source?: string | null
          frequency?: Database["public"]["Enums"]["measure_frequency"]
          id?: string
          measurement_method?: string | null
          name?: string
          next_due_date?: string | null
          notional_unit_value?: number | null
          organisation_id?: string
          sort_order?: number
          unit?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "benefit_measures_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "benefits"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_measures_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_period_values"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_measures_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_readiness"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_measures_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_realisation"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_measures_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "benefit_measures_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      benefit_objectives: {
        Row: {
          benefit_id: string
          organisation_id: string
          strategic_objective_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          benefit_id: string
          organisation_id: string
          strategic_objective_id: string
          workspace_id: string
        }
        Update: {
          benefit_id?: string
          organisation_id?: string
          strategic_objective_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "benefit_objectives_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "benefits"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_objectives_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_period_values"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_objectives_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_readiness"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_objectives_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_realisation"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_objectives_strategic_objective_id_workspace_id_fkey"
            columns: ["strategic_objective_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "strategic_objectives"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_objectives_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      benefit_periods: {
        Row: {
          created_at: string
          created_by: string | null
          finish_date: string
          id: string
          label: string
          organisation_id: string
          start_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          finish_date: string
          id?: string
          label: string
          organisation_id: string
          start_date: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          finish_date?: string
          id?: string
          label?: string
          organisation_id?: string
          start_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "benefit_periods_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "benefit_periods_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      benefit_projects: {
        Row: {
          attribution_percent: number
          benefit_id: string
          organisation_id: string
          project_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          attribution_percent?: number
          benefit_id: string
          organisation_id: string
          project_id: string
          workspace_id: string
        }
        Update: {
          attribution_percent?: number
          benefit_id?: string
          organisation_id?: string
          project_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "benefit_projects_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "benefits"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_projects_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_period_values"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_projects_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_readiness"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_projects_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_realisation"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_projects_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      benefit_reviews: {
        Row: {
          benefit_id: string
          created_at: string
          created_by: string | null
          findings: string | null
          id: string
          lessons_learned: string | null
          organisation_id: string
          review_date: string
          reviewer_id: string | null
          type: Database["public"]["Enums"]["benefit_review_type"]
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          benefit_id: string
          created_at?: string
          created_by?: string | null
          findings?: string | null
          id?: string
          lessons_learned?: string | null
          organisation_id: string
          review_date: string
          reviewer_id?: string | null
          type?: Database["public"]["Enums"]["benefit_review_type"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          benefit_id?: string
          created_at?: string
          created_by?: string | null
          findings?: string | null
          id?: string
          lessons_learned?: string | null
          organisation_id?: string
          review_date?: string
          reviewer_id?: string | null
          type?: Database["public"]["Enums"]["benefit_review_type"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "benefit_reviews_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "benefits"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_reviews_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_period_values"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_reviews_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_readiness"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_reviews_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_realisation"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefit_reviews_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "benefit_reviews_reviewer_id_organisation_id_fkey"
            columns: ["reviewer_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "benefit_reviews_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      benefits: {
        Row: {
          beneficiaries: string[]
          category_id: string
          category_list: string
          classification: Database["public"]["Enums"]["benefit_classification"]
          confidence: Database["public"]["Enums"]["confidence"]
          created_at: string
          created_by: string | null
          dependency_notes: string[]
          description: string | null
          eligibility_confirmed: boolean
          eligibility_confirmed_by_id: string | null
          eligibility_confirmed_date: string | null
          id: string
          is_sample: boolean
          organisation_id: string
          owner_id: string | null
          planned_total_value: number
          portfolio_id: string
          programme_id: string | null
          realisation_start_date: string | null
          ref: string
          sro_id: string | null
          status: Database["public"]["Enums"]["benefit_status"]
          title: string
          type: Database["public"]["Enums"]["benefit_type"]
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          beneficiaries?: string[]
          category_id: string
          category_list?: never
          classification: Database["public"]["Enums"]["benefit_classification"]
          confidence?: Database["public"]["Enums"]["confidence"]
          created_at?: string
          created_by?: string | null
          dependency_notes?: string[]
          description?: string | null
          eligibility_confirmed?: boolean
          eligibility_confirmed_by_id?: string | null
          eligibility_confirmed_date?: string | null
          id?: string
          is_sample?: boolean
          organisation_id: string
          owner_id?: string | null
          planned_total_value?: number
          portfolio_id: string
          programme_id?: string | null
          realisation_start_date?: string | null
          ref: string
          sro_id?: string | null
          status?: Database["public"]["Enums"]["benefit_status"]
          title: string
          type?: Database["public"]["Enums"]["benefit_type"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          beneficiaries?: string[]
          category_id?: string
          category_list?: never
          classification?: Database["public"]["Enums"]["benefit_classification"]
          confidence?: Database["public"]["Enums"]["confidence"]
          created_at?: string
          created_by?: string | null
          dependency_notes?: string[]
          description?: string | null
          eligibility_confirmed?: boolean
          eligibility_confirmed_by_id?: string | null
          eligibility_confirmed_date?: string | null
          id?: string
          is_sample?: boolean
          organisation_id?: string
          owner_id?: string | null
          planned_total_value?: number
          portfolio_id?: string
          programme_id?: string | null
          realisation_start_date?: string | null
          ref?: string
          sro_id?: string | null
          status?: Database["public"]["Enums"]["benefit_status"]
          title?: string
          type?: Database["public"]["Enums"]["benefit_type"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "benefits_category_id_organisation_id_category_list_fkey"
            columns: ["category_id", "organisation_id", "category_list"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["id", "organisation_id", "list_key"]
          },
          {
            foreignKeyName: "benefits_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "benefits_eligibility_confirmed_by_id_organisation_id_fkey"
            columns: ["eligibility_confirmed_by_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "benefits_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "benefits_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "benefits_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefits_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefits_programme_id_portfolio_id_fkey"
            columns: ["programme_id", "portfolio_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "portfolio_id"]
          },
          {
            foreignKeyName: "benefits_programme_id_portfolio_id_fkey"
            columns: ["programme_id", "portfolio_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "portfolio_id"]
          },
          {
            foreignKeyName: "benefits_programme_id_portfolio_id_fkey"
            columns: ["programme_id", "portfolio_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "portfolio_id"]
          },
          {
            foreignKeyName: "benefits_sro_id_organisation_id_fkey"
            columns: ["sro_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "benefits_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      billing_notices: {
        Row: {
          attempts: number
          created_at: string
          details: NonNullable<Json>
          error: string | null
          id: string
          kind: string
          organisation_id: string
          period_key: string
          recipient_count: number | null
          sent_at: string | null
          skipped_count: number | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          details?: NonNullable<Json>
          error?: string | null
          id?: string
          kind: string
          organisation_id: string
          period_key: string
          recipient_count?: number | null
          sent_at?: string | null
          skipped_count?: number | null
          status?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          details?: NonNullable<Json>
          error?: string | null
          id?: string
          kind?: string
          organisation_id?: string
          period_key?: string
          recipient_count?: number | null
          sent_at?: string | null
          skipped_count?: number | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_notices_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_baselines: {
        Row: {
          approved_at: string
          approved_by: string | null
          business_case_version_id: string | null
          change_request_id: string | null
          created_at: string
          id: string
          organisation_id: string
          project_id: string
          reason: string | null
          source: Database["public"]["Enums"]["baseline_source"]
          total: number
          version: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string
          approved_by?: string | null
          business_case_version_id?: string | null
          change_request_id?: string | null
          created_at?: string
          id?: string
          organisation_id: string
          project_id: string
          reason?: string | null
          source: Database["public"]["Enums"]["baseline_source"]
          total: number
          version: number
          workspace_id: string
        }
        Update: {
          approved_at?: string
          approved_by?: string | null
          business_case_version_id?: string | null
          change_request_id?: string | null
          created_at?: string
          id?: string
          organisation_id?: string
          project_id?: string
          reason?: string | null
          source?: Database["public"]["Enums"]["baseline_source"]
          total?: number
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_baselines_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budget_baselines_business_case_version_fkey"
            columns: ["business_case_version_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_case_versions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "budget_baselines_change_request_id_workspace_id_fkey"
            columns: ["change_request_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "change_requests"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "budget_baselines_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "budget_baselines_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "budget_baselines_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "budget_baselines_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "budget_baselines_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "budget_baselines_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "budget_baselines_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "budget_baselines_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      business_case_benefits: {
        Row: {
          annual_value: number
          baseline: string | null
          category_id: string
          category_list: string
          classification: Database["public"]["Enums"]["benefit_classification"]
          created_at: string
          created_by: string | null
          id: string
          measure: string | null
          organisation_id: string
          owner_id: string | null
          sort_order: number
          strategic_objective_id: string | null
          target: string | null
          title: string
          updated_at: string
          version_id: string
          workspace_id: string
          years_counted: number
        }
        ComputedFields: never
        Insert: {
          annual_value?: number
          baseline?: string | null
          category_id: string
          category_list?: never
          classification: Database["public"]["Enums"]["benefit_classification"]
          created_at?: string
          created_by?: string | null
          id?: string
          measure?: string | null
          organisation_id: string
          owner_id?: string | null
          sort_order?: number
          strategic_objective_id?: string | null
          target?: string | null
          title: string
          updated_at?: string
          version_id: string
          workspace_id: string
          years_counted?: number
        }
        Update: {
          annual_value?: number
          baseline?: string | null
          category_id?: string
          category_list?: never
          classification?: Database["public"]["Enums"]["benefit_classification"]
          created_at?: string
          created_by?: string | null
          id?: string
          measure?: string | null
          organisation_id?: string
          owner_id?: string | null
          sort_order?: number
          strategic_objective_id?: string | null
          target?: string | null
          title?: string
          updated_at?: string
          version_id?: string
          workspace_id?: string
          years_counted?: number
        }
        Relationships: [
          {
            foreignKeyName: "business_case_benefits_category_id_organisation_id_categor_fkey"
            columns: ["category_id", "organisation_id", "category_list"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["id", "organisation_id", "list_key"]
          },
          {
            foreignKeyName: "business_case_benefits_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_case_benefits_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "business_case_benefits_strategic_objective_id_workspace_id_fkey"
            columns: ["strategic_objective_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "strategic_objectives"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_case_benefits_version_id_workspace_id_fkey"
            columns: ["version_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_case_versions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_case_benefits_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      business_case_objectives: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          kind: string
          measure: string | null
          organisation_id: string
          sort_order: number
          title: string
          updated_at: string
          version_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          kind: string
          measure?: string | null
          organisation_id: string
          sort_order?: number
          title: string
          updated_at?: string
          version_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          kind?: string
          measure?: string | null
          organisation_id?: string
          sort_order?: number
          title?: string
          updated_at?: string
          version_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_case_objectives_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_case_objectives_version_id_workspace_id_fkey"
            columns: ["version_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_case_versions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_case_objectives_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      business_case_option_years: {
        Row: {
          capital_cost: number
          cash_benefit: number
          created_at: string
          created_by: string | null
          id: string
          non_cash_benefit: number
          option_id: string
          organisation_id: string
          revenue_cost: number
          updated_at: string
          version_id: string
          workspace_id: string
          year_index: number
        }
        ComputedFields: never
        Insert: {
          capital_cost?: number
          cash_benefit?: number
          created_at?: string
          created_by?: string | null
          id?: string
          non_cash_benefit?: number
          option_id: string
          organisation_id: string
          revenue_cost?: number
          updated_at?: string
          version_id: string
          workspace_id: string
          year_index: number
        }
        Update: {
          capital_cost?: number
          cash_benefit?: number
          created_at?: string
          created_by?: string | null
          id?: string
          non_cash_benefit?: number
          option_id?: string
          organisation_id?: string
          revenue_cost?: number
          updated_at?: string
          version_id?: string
          workspace_id?: string
          year_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "business_case_option_years_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_case_option_years_option_id_version_id_fkey"
            columns: ["option_id", "version_id"]
            isOneToOne: false
            referencedRelation: "business_case_options"
            referencedColumns: ["id", "version_id"]
          },
          {
            foreignKeyName: "business_case_option_years_version_id_workspace_id_fkey"
            columns: ["version_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_case_versions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_case_option_years_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      business_case_options: {
        Row: {
          benefits_summary: string | null
          created_at: string
          created_by: string | null
          delivery_cost: number | null
          description: string | null
          id: string
          is_preferred: boolean
          list_stage: string
          name: string
          optimism_bias_pct: number | null
          organisation_id: string
          risk_summary: string | null
          shortlist_note: string | null
          sort_order: number
          updated_at: string
          version_id: string
          whole_life_cost: number | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          benefits_summary?: string | null
          created_at?: string
          created_by?: string | null
          delivery_cost?: number | null
          description?: string | null
          id?: string
          is_preferred?: boolean
          list_stage?: string
          name: string
          optimism_bias_pct?: number | null
          organisation_id: string
          risk_summary?: string | null
          shortlist_note?: string | null
          sort_order?: number
          updated_at?: string
          version_id: string
          whole_life_cost?: number | null
          workspace_id: string
        }
        Update: {
          benefits_summary?: string | null
          created_at?: string
          created_by?: string | null
          delivery_cost?: number | null
          description?: string | null
          id?: string
          is_preferred?: boolean
          list_stage?: string
          name?: string
          optimism_bias_pct?: number | null
          organisation_id?: string
          risk_summary?: string | null
          shortlist_note?: string | null
          sort_order?: number
          updated_at?: string
          version_id?: string
          whole_life_cost?: number | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_case_options_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_case_options_version_id_workspace_id_fkey"
            columns: ["version_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_case_versions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_case_options_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      business_case_sections: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          id: string
          is_required: boolean
          key: string
          organisation_id: string
          sort_order: number
          template_id: string | null
          title: string
          updated_at: string
          version_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_required?: boolean
          key: string
          organisation_id: string
          sort_order?: number
          template_id?: string | null
          title: string
          updated_at?: string
          version_id: string
          workspace_id: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_required?: boolean
          key?: string
          organisation_id?: string
          sort_order?: number
          template_id?: string | null
          title?: string
          updated_at?: string
          version_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_case_sections_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_case_sections_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "business_case_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_case_sections_version_id_workspace_id_fkey"
            columns: ["version_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_case_versions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_case_sections_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      business_case_templates: {
        Row: {
          case_group: string | null
          created_at: string
          created_by: string | null
          guidance: string | null
          id: string
          is_active: boolean
          is_required: boolean
          key: string
          organisation_id: string
          set_key: string
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          case_group?: string | null
          created_at?: string
          created_by?: string | null
          guidance?: string | null
          id?: string
          is_active?: boolean
          is_required?: boolean
          key: string
          organisation_id: string
          set_key?: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          case_group?: string | null
          created_at?: string
          created_by?: string | null
          guidance?: string | null
          id?: string
          is_active?: boolean
          is_required?: boolean
          key?: string
          organisation_id?: string
          set_key?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_case_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_case_templates_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      business_case_versions: {
        Row: {
          appraisal_years: number
          business_case_id: string
          created_at: string
          created_by: string | null
          decided_at: string | null
          decision_id: string | null
          discount_rate: number
          funding_requested: number | null
          id: string
          organisation_id: string
          preferred_option_id: string | null
          price_base_year: number | null
          recorded_by: string | null
          stage: string
          status: Database["public"]["Enums"]["business_case_status"]
          submitted_at: string | null
          submitted_by: string | null
          updated_at: string
          version: number
          whole_life_cost: number | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          appraisal_years?: number
          business_case_id: string
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          decision_id?: string | null
          discount_rate?: number
          funding_requested?: number | null
          id?: string
          organisation_id: string
          preferred_option_id?: string | null
          price_base_year?: number | null
          recorded_by?: string | null
          stage?: string
          status?: Database["public"]["Enums"]["business_case_status"]
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
          version: number
          whole_life_cost?: number | null
          workspace_id: string
        }
        Update: {
          appraisal_years?: number
          business_case_id?: string
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          decision_id?: string | null
          discount_rate?: number
          funding_requested?: number | null
          id?: string
          organisation_id?: string
          preferred_option_id?: string | null
          price_base_year?: number | null
          recorded_by?: string | null
          stage?: string
          status?: Database["public"]["Enums"]["business_case_status"]
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
          version?: number
          whole_life_cost?: number | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_case_versions_business_case_id_workspace_id_fkey"
            columns: ["business_case_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_cases"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_case_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_case_versions_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_case_versions_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_case_versions_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["pending_successor_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_case_versions_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["superseded_by_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_case_versions_preferred_option_id_id_fkey"
            columns: ["preferred_option_id", "id"]
            isOneToOne: false
            referencedRelation: "business_case_options"
            referencedColumns: ["id", "version_id"]
          },
          {
            foreignKeyName: "business_case_versions_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_case_versions_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_case_versions_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      business_cases: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          organisation_id: string
          project_id: string | null
          request_id: string | null
          template_set: string
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          organisation_id: string
          project_id?: string | null
          request_id?: string | null
          template_set?: string
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          organisation_id?: string
          project_id?: string | null
          request_id?: string | null
          template_set?: string
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_cases_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_cases_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_cases_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_cases_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_cases_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_cases_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_cases_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "business_cases_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_cases_request_id_workspace_id_fkey"
            columns: ["request_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "project_requests"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "business_cases_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      capabilities: {
        Row: {
          acceptance_note: string | null
          accepted_at: string | null
          accepted_by_id: string | null
          archived_at: string | null
          created_at: string
          created_by: string | null
          delivered_date: string | null
          description: string | null
          forecast_date: string | null
          id: string
          organisation_id: string
          owner_id: string | null
          programme_id: string
          status: Database["public"]["Enums"]["capability_status"]
          target_date: string | null
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          acceptance_note?: string | null
          accepted_at?: string | null
          accepted_by_id?: string | null
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          delivered_date?: string | null
          description?: string | null
          forecast_date?: string | null
          id?: string
          organisation_id: string
          owner_id?: string | null
          programme_id: string
          status?: Database["public"]["Enums"]["capability_status"]
          target_date?: string | null
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          acceptance_note?: string | null
          accepted_at?: string | null
          accepted_by_id?: string | null
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          delivered_date?: string | null
          description?: string | null
          forecast_date?: string | null
          id?: string
          organisation_id?: string
          owner_id?: string | null
          programme_id?: string
          status?: Database["public"]["Enums"]["capability_status"]
          target_date?: string | null
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "capabilities_accepted_by_fkey"
            columns: ["accepted_by_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "capabilities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capabilities_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "capabilities_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "capabilities_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "capabilities_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "capabilities_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      capability_forecast_history: {
        Row: {
          capability_id: string
          created_at: string
          created_by: string | null
          forecast_date: string
          id: string
          organisation_id: string
          reporting_date: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          capability_id: string
          created_at?: string
          created_by?: string | null
          forecast_date: string
          id?: string
          organisation_id: string
          reporting_date: string
          workspace_id: string
        }
        Update: {
          capability_id?: string
          created_at?: string
          created_by?: string | null
          forecast_date?: string
          id?: string
          organisation_id?: string
          reporting_date?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "capability_forecast_history_capability_id_workspace_id_fkey"
            columns: ["capability_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "capability_forecast_history_capability_id_workspace_id_fkey"
            columns: ["capability_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_capability_health"
            referencedColumns: ["capability_id", "workspace_id"]
          },
          {
            foreignKeyName: "capability_forecast_history_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capability_forecast_history_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      capability_projects: {
        Row: {
          capability_id: string
          organisation_id: string
          project_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          capability_id: string
          organisation_id: string
          project_id: string
          workspace_id: string
        }
        Update: {
          capability_id?: string
          organisation_id?: string
          project_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "capability_projects_capability_id_workspace_id_fkey"
            columns: ["capability_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "capability_projects_capability_id_workspace_id_fkey"
            columns: ["capability_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_capability_health"
            referencedColumns: ["capability_id", "workspace_id"]
          },
          {
            foreignKeyName: "capability_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "capability_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "capability_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "capability_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "capability_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "capability_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "capability_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "capability_projects_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      change_requests: {
        Row: {
          cost_impact: number
          created_at: string
          created_by: string | null
          id: string
          organisation_id: string
          portfolio_id: string | null
          programme_id: string | null
          project_id: string | null
          ref: string
          requested_by_id: string | null
          schedule_impact_days: number
          status: Database["public"]["Enums"]["change_status"]
          title: string
          type_id: string
          type_list: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          cost_impact?: number
          created_at?: string
          created_by?: string | null
          id?: string
          organisation_id: string
          portfolio_id?: string | null
          programme_id?: string | null
          project_id?: string | null
          ref: string
          requested_by_id?: string | null
          schedule_impact_days?: number
          status?: Database["public"]["Enums"]["change_status"]
          title: string
          type_id: string
          type_list?: never
          updated_at?: string
          workspace_id: string
        }
        Update: {
          cost_impact?: number
          created_at?: string
          created_by?: string | null
          id?: string
          organisation_id?: string
          portfolio_id?: string | null
          programme_id?: string | null
          project_id?: string | null
          ref?: string
          requested_by_id?: string | null
          schedule_impact_days?: number
          status?: Database["public"]["Enums"]["change_status"]
          title?: string
          type_id?: string
          type_list?: never
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "change_requests_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "change_requests_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "change_requests_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "change_requests_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "change_requests_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "change_requests_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "change_requests_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "change_requests_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "change_requests_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "change_requests_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "change_requests_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "change_requests_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "change_requests_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "change_requests_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "change_requests_requested_by_id_organisation_id_fkey"
            columns: ["requested_by_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "change_requests_type_id_organisation_id_type_list_fkey"
            columns: ["type_id", "organisation_id", "type_list"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["id", "organisation_id", "list_key"]
          },
          {
            foreignKeyName: "change_requests_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      clinical_safety_documents: {
        Row: {
          created_at: string
          created_by: string | null
          decided_at: string | null
          document_id: string | null
          gate_id: string | null
          hazard_snapshot: Json | null
          id: string
          is_sample: boolean
          kind: string
          organisation_id: string
          project_id: string
          status: string
          submitted_at: string | null
          submitted_by: string | null
          summary: string | null
          superseded_at: string | null
          title: string
          updated_at: string
          version: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          document_id?: string | null
          gate_id?: string | null
          hazard_snapshot?: Json | null
          id?: string
          is_sample?: boolean
          kind: string
          organisation_id: string
          project_id: string
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          summary?: string | null
          superseded_at?: string | null
          title?: string
          updated_at?: string
          version?: number
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          document_id?: string | null
          gate_id?: string | null
          hazard_snapshot?: Json | null
          id?: string
          is_sample?: boolean
          kind?: string
          organisation_id?: string
          project_id?: string
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          summary?: string | null
          superseded_at?: string | null
          title?: string
          updated_at?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinical_safety_documents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinical_safety_documents_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinical_safety_documents_gate_id_organisation_id_fkey"
            columns: ["gate_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "approval_gates"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "clinical_safety_documents_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "clinical_safety_documents_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "clinical_safety_documents_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "clinical_safety_documents_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "clinical_safety_documents_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "clinical_safety_documents_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "clinical_safety_documents_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "clinical_safety_documents_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinical_safety_documents_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      collection_projects: {
        Row: {
          award_amount: number | null
          collection_id: string
          organisation_id: string
          project_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          award_amount?: number | null
          collection_id: string
          organisation_id: string
          project_id: string
          workspace_id: string
        }
        Update: {
          award_amount?: number | null
          collection_id?: string
          organisation_id?: string
          project_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "collection_projects_collection_id_workspace_id_fkey"
            columns: ["collection_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "collection_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "collection_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "collection_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "collection_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "collection_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "collection_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "collection_projects_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "collection_projects_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      collections: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          created_at: string
          created_by: string | null
          id: string
          name: string
          organisation_id: string
          pot_amount: number | null
          type_id: string
          type_list: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          organisation_id: string
          pot_amount?: number | null
          type_id: string
          type_list?: never
          updated_at?: string
          workspace_id: string
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          organisation_id?: string
          pot_amount?: number | null
          type_id?: string
          type_list?: never
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "collections_archived_by_fkey"
            columns: ["archived_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collections_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collections_type_id_organisation_id_type_list_fkey"
            columns: ["type_id", "organisation_id", "type_list"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["id", "organisation_id", "list_key"]
          },
          {
            foreignKeyName: "collections_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      cost_lines: {
        Row: {
          archived_at: string | null
          category_id: string
          category_list: string
          created_at: string
          created_by: string | null
          funding_source_id: string | null
          funding_source_list: string
          id: string
          name: string
          organisation_id: string
          project_id: string
          sort_order: number
          spend_type: Database["public"]["Enums"]["spend_type"]
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          category_id: string
          category_list?: never
          created_at?: string
          created_by?: string | null
          funding_source_id?: string | null
          funding_source_list?: never
          id?: string
          name: string
          organisation_id: string
          project_id: string
          sort_order?: number
          spend_type?: Database["public"]["Enums"]["spend_type"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          archived_at?: string | null
          category_id?: string
          category_list?: never
          created_at?: string
          created_by?: string | null
          funding_source_id?: string | null
          funding_source_list?: never
          id?: string
          name?: string
          organisation_id?: string
          project_id?: string
          sort_order?: number
          spend_type?: Database["public"]["Enums"]["spend_type"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cost_lines_category_id_organisation_id_category_list_fkey"
            columns: ["category_id", "organisation_id", "category_list"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["id", "organisation_id", "list_key"]
          },
          {
            foreignKeyName: "cost_lines_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_lines_funding_source_id_organisation_id_funding_sourc_fkey"
            columns: [
              "funding_source_id",
              "organisation_id",
              "funding_source_list",
            ]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["id", "organisation_id", "list_key"]
          },
          {
            foreignKeyName: "cost_lines_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "cost_lines_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "cost_lines_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "cost_lines_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "cost_lines_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "cost_lines_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "cost_lines_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "cost_lines_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      dashboards: {
        Row: {
          created_at: string
          id: string
          is_default: boolean
          is_shared: boolean
          layout: NonNullable<Json>
          name: string
          organisation_id: string
          owner_id: string
          updated_at: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_default?: boolean
          is_shared?: boolean
          layout?: NonNullable<Json>
          name: string
          organisation_id: string
          owner_id?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_default?: boolean
          is_shared?: boolean
          layout?: NonNullable<Json>
          name?: string
          organisation_id?: string
          owner_id?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dashboards_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dashboards_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dashboards_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      decision_actions: {
        Row: {
          created_at: string
          created_by: string | null
          decision_id: string
          description: string
          due_date: string | null
          id: string
          organisation_id: string
          owner_id: string | null
          project_id: string | null
          status: Database["public"]["Enums"]["action_status"]
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          decision_id: string
          description: string
          due_date?: string | null
          id?: string
          organisation_id: string
          owner_id?: string | null
          project_id?: string | null
          status?: Database["public"]["Enums"]["action_status"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          decision_id?: string
          description?: string
          due_date?: string | null
          id?: string
          organisation_id?: string
          owner_id?: string | null
          project_id?: string | null
          status?: Database["public"]["Enums"]["action_status"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "decision_actions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "decision_actions_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_actions_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_actions_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["pending_successor_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_actions_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["superseded_by_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_actions_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decision_actions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_actions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_actions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_actions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_actions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_actions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_actions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_actions_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      decision_benefits: {
        Row: {
          benefit_id: string
          decision_id: string
          organisation_id: string
          project_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          benefit_id: string
          decision_id: string
          organisation_id: string
          project_id?: string | null
          workspace_id: string
        }
        Update: {
          benefit_id?: string
          decision_id?: string
          organisation_id?: string
          project_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "decision_benefits_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "benefits"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_benefits_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_period_values"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_benefits_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_readiness"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_benefits_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_realisation"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_benefits_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_benefits_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_benefits_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["pending_successor_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_benefits_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["superseded_by_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_benefits_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_benefits_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_benefits_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_benefits_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_benefits_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_benefits_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_benefits_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_benefits_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      decision_change_requests: {
        Row: {
          change_request_id: string
          decision_id: string
          organisation_id: string
          project_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          change_request_id: string
          decision_id: string
          organisation_id: string
          project_id?: string | null
          workspace_id: string
        }
        Update: {
          change_request_id?: string
          decision_id?: string
          organisation_id?: string
          project_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "decision_change_requests_change_request_id_workspace_id_fkey"
            columns: ["change_request_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "change_requests"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_change_requests_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_change_requests_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_change_requests_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["pending_successor_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_change_requests_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["superseded_by_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_change_requests_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_change_requests_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_change_requests_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_change_requests_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_change_requests_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_change_requests_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_change_requests_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_change_requests_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      decision_dependencies: {
        Row: {
          decision_id: string
          dependency_id: string
          organisation_id: string
          project_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          decision_id: string
          dependency_id: string
          organisation_id: string
          project_id?: string | null
          workspace_id: string
        }
        Update: {
          decision_id?: string
          dependency_id?: string
          organisation_id?: string
          project_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "decision_dependencies_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_dependencies_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_dependencies_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["pending_successor_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_dependencies_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["superseded_by_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_dependencies_dependency_id_workspace_id_fkey"
            columns: ["dependency_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "dependencies"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_dependencies_dependency_id_workspace_id_fkey"
            columns: ["dependency_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_dependency_health"
            referencedColumns: ["dependency_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_dependencies_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_dependencies_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_dependencies_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_dependencies_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_dependencies_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_dependencies_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_dependencies_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_dependencies_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      decision_events: {
        Row: {
          actor_id: string | null
          changes: Json | null
          created_at: string
          decided_by_resource_id: string | null
          decision_id: string
          event_date: string
          event_type: Database["public"]["Enums"]["decision_event_type"]
          forum_id: string | null
          forum_list: string | null
          id: string
          new_needed_by: string | null
          organisation_id: string
          previous_needed_by: string | null
          project_id: string | null
          reason: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          changes?: Json | null
          created_at?: string
          decided_by_resource_id?: string | null
          decision_id: string
          event_date: string
          event_type: Database["public"]["Enums"]["decision_event_type"]
          forum_id?: string | null
          forum_list?: never
          id?: string
          new_needed_by?: string | null
          organisation_id: string
          previous_needed_by?: string | null
          project_id?: string | null
          reason?: string | null
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          changes?: Json | null
          created_at?: string
          decided_by_resource_id?: string | null
          decision_id?: string
          event_date?: string
          event_type?: Database["public"]["Enums"]["decision_event_type"]
          forum_id?: string | null
          forum_list?: never
          id?: string
          new_needed_by?: string | null
          organisation_id?: string
          previous_needed_by?: string | null
          project_id?: string | null
          reason?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "decision_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "decision_events_decided_by_resource_id_organisation_id_fkey"
            columns: ["decided_by_resource_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decision_events_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_events_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_events_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["pending_successor_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_events_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["superseded_by_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_events_forum_id_forums_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decision_events_forum_id_forums_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decision_events_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_events_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_events_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_events_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_events_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_events_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_events_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_events_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      decision_issues: {
        Row: {
          decision_id: string
          issue_id: string
          organisation_id: string
          project_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          decision_id: string
          issue_id: string
          organisation_id: string
          project_id?: string | null
          workspace_id: string
        }
        Update: {
          decision_id?: string
          issue_id?: string
          organisation_id?: string
          project_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "decision_issues_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_issues_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_issues_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["pending_successor_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_issues_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["superseded_by_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_issues_issue_id_workspace_id_fkey"
            columns: ["issue_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "issues"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_issues_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_issues_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_issues_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_issues_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_issues_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_issues_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_issues_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_issues_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      decision_milestones: {
        Row: {
          decision_id: string
          milestone_id: string
          organisation_id: string
          project_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          decision_id: string
          milestone_id: string
          organisation_id: string
          project_id?: string | null
          workspace_id: string
        }
        Update: {
          decision_id?: string
          milestone_id?: string
          organisation_id?: string
          project_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "decision_milestones_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_milestones_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_milestones_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["pending_successor_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_milestones_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["superseded_by_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_milestones_milestone_id_workspace_id_fkey"
            columns: ["milestone_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_milestones_milestone_id_workspace_id_fkey"
            columns: ["milestone_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_milestones"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_milestones_milestone_id_workspace_id_fkey"
            columns: ["milestone_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_gates"
            referencedColumns: ["milestone_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_milestones_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      decision_options: {
        Row: {
          cons: string[]
          created_at: string
          created_by: string | null
          decision_id: string
          id: string
          organisation_id: string
          project_id: string | null
          pros: string[]
          sort_order: number
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          cons?: string[]
          created_at?: string
          created_by?: string | null
          decision_id: string
          id?: string
          organisation_id: string
          project_id?: string | null
          pros?: string[]
          sort_order?: number
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          cons?: string[]
          created_at?: string
          created_by?: string | null
          decision_id?: string
          id?: string
          organisation_id?: string
          project_id?: string | null
          pros?: string[]
          sort_order?: number
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "decision_options_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "decision_options_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_options_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_options_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["pending_successor_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_options_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["superseded_by_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_options_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_options_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_options_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_options_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_options_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_options_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_options_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_options_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      decision_risks: {
        Row: {
          decision_id: string
          organisation_id: string
          project_id: string | null
          risk_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          decision_id: string
          organisation_id: string
          project_id?: string | null
          risk_id: string
          workspace_id: string
        }
        Update: {
          decision_id?: string
          organisation_id?: string
          project_id?: string | null
          risk_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "decision_risks_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_risks_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_risks_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["pending_successor_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_risks_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["superseded_by_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_risks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_risks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_risks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_risks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_risks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_risks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_risks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_risks_risk_id_workspace_id_fkey"
            columns: ["risk_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "risks"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decision_risks_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      decisions: {
        Row: {
          chosen_option_id: string | null
          context: string | null
          created_at: string
          created_by: string | null
          decided_by_forum_id: string | null
          decided_by_resource_id: string | null
          decided_meeting_id: string | null
          decision_date: string | null
          decision_maker_id: string | null
          evidence_link: string | null
          forum_id: string | null
          forum_list: string
          id: string
          impact_benefits: boolean
          impact_benefits_note: string | null
          impact_cost: boolean
          impact_cost_note: string | null
          impact_scope: boolean
          impact_scope_note: string | null
          impact_time: boolean
          impact_time_note: string | null
          is_sample: boolean
          needed_by_date: string | null
          organisation_id: string
          portfolio_id: string | null
          programme_id: string | null
          project_id: string | null
          rationale: string | null
          recorded_at: string | null
          recorded_by: string | null
          ref: string
          report_id: string | null
          status: Database["public"]["Enums"]["decision_status"]
          supersedes_id: string | null
          target_meeting_id: string | null
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          chosen_option_id?: string | null
          context?: string | null
          created_at?: string
          created_by?: string | null
          decided_by_forum_id?: string | null
          decided_by_resource_id?: string | null
          decided_meeting_id?: string | null
          decision_date?: string | null
          decision_maker_id?: string | null
          evidence_link?: string | null
          forum_id?: string | null
          forum_list?: never
          id?: string
          impact_benefits?: boolean
          impact_benefits_note?: string | null
          impact_cost?: boolean
          impact_cost_note?: string | null
          impact_scope?: boolean
          impact_scope_note?: string | null
          impact_time?: boolean
          impact_time_note?: string | null
          is_sample?: boolean
          needed_by_date?: string | null
          organisation_id: string
          portfolio_id?: string | null
          programme_id?: string | null
          project_id?: string | null
          rationale?: string | null
          recorded_at?: string | null
          recorded_by?: string | null
          ref: string
          report_id?: string | null
          status?: Database["public"]["Enums"]["decision_status"]
          supersedes_id?: string | null
          target_meeting_id?: string | null
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          chosen_option_id?: string | null
          context?: string | null
          created_at?: string
          created_by?: string | null
          decided_by_forum_id?: string | null
          decided_by_resource_id?: string | null
          decided_meeting_id?: string | null
          decision_date?: string | null
          decision_maker_id?: string | null
          evidence_link?: string | null
          forum_id?: string | null
          forum_list?: never
          id?: string
          impact_benefits?: boolean
          impact_benefits_note?: string | null
          impact_cost?: boolean
          impact_cost_note?: string | null
          impact_scope?: boolean
          impact_scope_note?: string | null
          impact_time?: boolean
          impact_time_note?: string | null
          is_sample?: boolean
          needed_by_date?: string | null
          organisation_id?: string
          portfolio_id?: string | null
          programme_id?: string | null
          project_id?: string | null
          rationale?: string | null
          recorded_at?: string | null
          recorded_by?: string | null
          ref?: string
          report_id?: string | null
          status?: Database["public"]["Enums"]["decision_status"]
          supersedes_id?: string | null
          target_meeting_id?: string | null
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "decisions_chosen_option_fkey"
            columns: ["chosen_option_id", "id"]
            isOneToOne: false
            referencedRelation: "decision_options"
            referencedColumns: ["id", "decision_id"]
          },
          {
            foreignKeyName: "decisions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "decisions_decided_by_forum_id_forums_fkey"
            columns: ["decided_by_forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decisions_decided_by_forum_id_forums_fkey"
            columns: ["decided_by_forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decisions_decided_by_resource_fkey"
            columns: ["decided_by_resource_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decisions_decided_meeting_fkey"
            columns: ["decided_meeting_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decisions_decided_meeting_fkey"
            columns: ["decided_meeting_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_meetings"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decisions_decision_maker_id_organisation_id_fkey"
            columns: ["decision_maker_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decisions_forum_id_forums_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decisions_forum_id_forums_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decisions_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "decisions_report_fkey"
            columns: ["report_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decisions_supersedes_id_workspace_id_fkey"
            columns: ["supersedes_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_supersedes_id_workspace_id_fkey"
            columns: ["supersedes_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_supersedes_id_workspace_id_fkey"
            columns: ["supersedes_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["pending_successor_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_supersedes_id_workspace_id_fkey"
            columns: ["supersedes_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["superseded_by_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_target_meeting_fkey"
            columns: ["target_meeting_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decisions_target_meeting_fkey"
            columns: ["target_meeting_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_meetings"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decisions_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      dependencies: {
        Row: {
          created_at: string
          created_by: string | null
          criticality: Database["public"]["Enums"]["criticality"]
          description: string
          giver_accepted: boolean
          giver_external_name: string | null
          giver_milestone_id: string | null
          giver_owner_id: string | null
          giver_programme_id: string | null
          giver_project_id: string | null
          health_override: Database["public"]["Enums"]["health"] | null
          health_override_reason: string | null
          id: string
          organisation_id: string
          raised_by_id: string | null
          raised_date: string
          receiver_accepted: boolean
          receiver_external_name: string | null
          receiver_milestone_id: string | null
          receiver_owner_id: string | null
          receiver_programme_id: string | null
          receiver_project_id: string | null
          ref: string
          required_by_date: string
          type: Database["public"]["Enums"]["dependency_type"]
          updated_at: string
          validation: Database["public"]["Enums"]["dependency_validation"]
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          criticality?: Database["public"]["Enums"]["criticality"]
          description: string
          giver_accepted?: boolean
          giver_external_name?: string | null
          giver_milestone_id?: string | null
          giver_owner_id?: string | null
          giver_programme_id?: string | null
          giver_project_id?: string | null
          health_override?: Database["public"]["Enums"]["health"] | null
          health_override_reason?: string | null
          id?: string
          organisation_id: string
          raised_by_id?: string | null
          raised_date?: string
          receiver_accepted?: boolean
          receiver_external_name?: string | null
          receiver_milestone_id?: string | null
          receiver_owner_id?: string | null
          receiver_programme_id?: string | null
          receiver_project_id?: string | null
          ref: string
          required_by_date: string
          type?: Database["public"]["Enums"]["dependency_type"]
          updated_at?: string
          validation?: Database["public"]["Enums"]["dependency_validation"]
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          criticality?: Database["public"]["Enums"]["criticality"]
          description?: string
          giver_accepted?: boolean
          giver_external_name?: string | null
          giver_milestone_id?: string | null
          giver_owner_id?: string | null
          giver_programme_id?: string | null
          giver_project_id?: string | null
          health_override?: Database["public"]["Enums"]["health"] | null
          health_override_reason?: string | null
          id?: string
          organisation_id?: string
          raised_by_id?: string | null
          raised_date?: string
          receiver_accepted?: boolean
          receiver_external_name?: string | null
          receiver_milestone_id?: string | null
          receiver_owner_id?: string | null
          receiver_programme_id?: string | null
          receiver_project_id?: string | null
          ref?: string
          required_by_date?: string
          type?: Database["public"]["Enums"]["dependency_type"]
          updated_at?: string
          validation?: Database["public"]["Enums"]["dependency_validation"]
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dependencies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dependencies_giver_milestone_id_workspace_id_fkey"
            columns: ["giver_milestone_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_giver_milestone_id_workspace_id_fkey"
            columns: ["giver_milestone_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_milestones"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_giver_milestone_id_workspace_id_fkey"
            columns: ["giver_milestone_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_gates"
            referencedColumns: ["milestone_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_giver_owner_id_organisation_id_fkey"
            columns: ["giver_owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "dependencies_giver_programme_id_workspace_id_fkey"
            columns: ["giver_programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_giver_programme_id_workspace_id_fkey"
            columns: ["giver_programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_giver_programme_id_workspace_id_fkey"
            columns: ["giver_programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_giver_project_id_workspace_id_fkey"
            columns: ["giver_project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_giver_project_id_workspace_id_fkey"
            columns: ["giver_project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_giver_project_id_workspace_id_fkey"
            columns: ["giver_project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_giver_project_id_workspace_id_fkey"
            columns: ["giver_project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_giver_project_id_workspace_id_fkey"
            columns: ["giver_project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_giver_project_id_workspace_id_fkey"
            columns: ["giver_project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_giver_project_id_workspace_id_fkey"
            columns: ["giver_project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_raised_by_id_organisation_id_fkey"
            columns: ["raised_by_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "dependencies_receiver_milestone_id_workspace_id_fkey"
            columns: ["receiver_milestone_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_receiver_milestone_id_workspace_id_fkey"
            columns: ["receiver_milestone_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_milestones"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_receiver_milestone_id_workspace_id_fkey"
            columns: ["receiver_milestone_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_gates"
            referencedColumns: ["milestone_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_receiver_owner_id_organisation_id_fkey"
            columns: ["receiver_owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "dependencies_receiver_programme_id_workspace_id_fkey"
            columns: ["receiver_programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_receiver_programme_id_workspace_id_fkey"
            columns: ["receiver_programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_receiver_programme_id_workspace_id_fkey"
            columns: ["receiver_programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_receiver_project_id_workspace_id_fkey"
            columns: ["receiver_project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_receiver_project_id_workspace_id_fkey"
            columns: ["receiver_project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_receiver_project_id_workspace_id_fkey"
            columns: ["receiver_project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_receiver_project_id_workspace_id_fkey"
            columns: ["receiver_project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_receiver_project_id_workspace_id_fkey"
            columns: ["receiver_project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_receiver_project_id_workspace_id_fkey"
            columns: ["receiver_project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_receiver_project_id_workspace_id_fkey"
            columns: ["receiver_project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "dependencies_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      dependency_issues: {
        Row: {
          dependency_id: string
          issue_id: string
          organisation_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          dependency_id: string
          issue_id: string
          organisation_id: string
          workspace_id: string
        }
        Update: {
          dependency_id?: string
          issue_id?: string
          organisation_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dependency_issues_dependency_id_workspace_id_fkey"
            columns: ["dependency_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "dependencies"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "dependency_issues_dependency_id_workspace_id_fkey"
            columns: ["dependency_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_dependency_health"
            referencedColumns: ["dependency_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependency_issues_issue_id_workspace_id_fkey"
            columns: ["issue_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "issues"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "dependency_issues_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      dependency_map_layouts: {
        Row: {
          created_at: string
          id: string
          organisation_id: string
          portfolio_id: string | null
          positions: NonNullable<Json>
          programme_id: string | null
          updated_at: string
          updated_by: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organisation_id: string
          portfolio_id?: string | null
          positions?: NonNullable<Json>
          programme_id?: string | null
          updated_at?: string
          updated_by?: string | null
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          organisation_id?: string
          portfolio_id?: string | null
          positions?: NonNullable<Json>
          programme_id?: string | null
          updated_at?: string
          updated_by?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dependency_map_layouts_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dependency_map_layouts_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "dependency_map_layouts_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependency_map_layouts_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependency_map_layouts_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "dependency_map_layouts_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependency_map_layouts_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependency_map_layouts_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dependency_map_layouts_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      dependency_risks: {
        Row: {
          dependency_id: string
          organisation_id: string
          risk_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          dependency_id: string
          organisation_id: string
          risk_id: string
          workspace_id: string
        }
        Update: {
          dependency_id?: string
          organisation_id?: string
          risk_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dependency_risks_dependency_id_workspace_id_fkey"
            columns: ["dependency_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "dependencies"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "dependency_risks_dependency_id_workspace_id_fkey"
            columns: ["dependency_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_dependency_health"
            referencedColumns: ["dependency_id", "workspace_id"]
          },
          {
            foreignKeyName: "dependency_risks_risk_id_workspace_id_fkey"
            columns: ["risk_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "risks"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "dependency_risks_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      divergence_justifications: {
        Row: {
          author_id: string | null
          created_at: string
          declared_at_time: Database["public"]["Enums"]["health"]
          divergence_days_at_time: number
          evidenced_at_time: Database["public"]["Enums"]["health"]
          id: string
          organisation_id: string
          project_id: string
          status_report_id: string
          text: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          created_at?: string
          declared_at_time: Database["public"]["Enums"]["health"]
          divergence_days_at_time: number
          evidenced_at_time: Database["public"]["Enums"]["health"]
          id?: string
          organisation_id: string
          project_id: string
          status_report_id: string
          text: string
          workspace_id: string
        }
        Update: {
          author_id?: string | null
          created_at?: string
          declared_at_time?: Database["public"]["Enums"]["health"]
          divergence_days_at_time?: number
          evidenced_at_time?: Database["public"]["Enums"]["health"]
          id?: string
          organisation_id?: string
          project_id?: string
          status_report_id?: string
          text?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "divergence_justifications_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "divergence_justifications_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "divergence_justifications_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "divergence_justifications_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "divergence_justifications_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "divergence_justifications_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "divergence_justifications_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "divergence_justifications_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "divergence_justifications_status_report_id_project_id_fkey"
            columns: ["status_report_id", "project_id"]
            isOneToOne: false
            referencedRelation: "status_reports"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "divergence_justifications_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      documents: {
        Row: {
          archived_at: string | null
          business_case_id: string | null
          capability_id: string | null
          created_at: string
          file_name: string
          id: string
          mime_type: string
          organisation_id: string
          programme_id: string | null
          project_id: string | null
          scope: Database["public"]["Enums"]["document_scope"]
          size_bytes: number
          storage_path: string
          uploaded_by: string | null
          version: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          business_case_id?: string | null
          capability_id?: string | null
          created_at?: string
          file_name: string
          id?: string
          mime_type: string
          organisation_id: string
          programme_id?: string | null
          project_id?: string | null
          scope: Database["public"]["Enums"]["document_scope"]
          size_bytes: number
          storage_path: string
          uploaded_by?: string | null
          version?: number
          workspace_id: string
        }
        Update: {
          archived_at?: string | null
          business_case_id?: string | null
          capability_id?: string | null
          created_at?: string
          file_name?: string
          id?: string
          mime_type?: string
          organisation_id?: string
          programme_id?: string | null
          project_id?: string | null
          scope?: Database["public"]["Enums"]["document_scope"]
          size_bytes?: number
          storage_path?: string
          uploaded_by?: string | null
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "documents_business_case_fk"
            columns: ["business_case_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "business_cases"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "documents_capability_id_workspace_id_fkey"
            columns: ["capability_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "documents_capability_id_workspace_id_fkey"
            columns: ["capability_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_capability_health"
            referencedColumns: ["capability_id", "workspace_id"]
          },
          {
            foreignKeyName: "documents_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "documents_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "documents_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "documents_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "documents_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "documents_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "documents_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "documents_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "documents_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "documents_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      efficiency_schemes: {
        Row: {
          benefit_id: string | null
          business_unit: string | null
          category: string | null
          confidence: string | null
          created_at: string
          created_by: string | null
          delivery_plan: string | null
          description: string | null
          executive_lead_id: string | null
          finance_comment: string | null
          finance_lead_id: string | null
          finance_validated_at: string | null
          finance_validated_by: string | null
          full_year_effect: number | null
          id: string
          is_sample: boolean
          organisation_id: string
          programme_id: string | null
          project_id: string | null
          recurrence: string
          ref: string
          savings_type: string
          scheme_lead_id: string | null
          stage: string
          stage_changed_at: string
          start_month: string | null
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          benefit_id?: string | null
          business_unit?: string | null
          category?: string | null
          confidence?: string | null
          created_at?: string
          created_by?: string | null
          delivery_plan?: string | null
          description?: string | null
          executive_lead_id?: string | null
          finance_comment?: string | null
          finance_lead_id?: string | null
          finance_validated_at?: string | null
          finance_validated_by?: string | null
          full_year_effect?: number | null
          id?: string
          is_sample?: boolean
          organisation_id: string
          programme_id?: string | null
          project_id?: string | null
          recurrence?: string
          ref: string
          savings_type?: string
          scheme_lead_id?: string | null
          stage?: string
          stage_changed_at?: string
          start_month?: string | null
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          benefit_id?: string | null
          business_unit?: string | null
          category?: string | null
          confidence?: string | null
          created_at?: string
          created_by?: string | null
          delivery_plan?: string | null
          description?: string | null
          executive_lead_id?: string | null
          finance_comment?: string | null
          finance_lead_id?: string | null
          finance_validated_at?: string | null
          finance_validated_by?: string | null
          full_year_effect?: number | null
          id?: string
          is_sample?: boolean
          organisation_id?: string
          programme_id?: string | null
          project_id?: string | null
          recurrence?: string
          ref?: string
          savings_type?: string
          scheme_lead_id?: string | null
          stage?: string
          stage_changed_at?: string
          start_month?: string | null
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "efficiency_schemes_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "benefits"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_period_values"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_readiness"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_realisation"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "efficiency_schemes_executive_lead_id_organisation_id_fkey"
            columns: ["executive_lead_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_finance_lead_id_organisation_id_fkey"
            columns: ["finance_lead_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_finance_validated_by_fkey"
            columns: ["finance_validated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "efficiency_schemes_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_scheme_lead_id_organisation_id_fkey"
            columns: ["scheme_lead_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      efficiency_targets: {
        Row: {
          amount: number
          business_unit: string | null
          created_at: string
          created_by: string | null
          financial_year: number
          id: string
          note: string | null
          organisation_id: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_unit?: string | null
          created_at?: string
          created_by?: string | null
          financial_year: number
          id?: string
          note?: string | null
          organisation_id: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          amount?: number
          business_unit?: string | null
          created_at?: string
          created_by?: string | null
          financial_year?: number
          id?: string
          note?: string | null
          organisation_id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "efficiency_targets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "efficiency_targets_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      efficiency_values: {
        Row: {
          created_at: string
          id: string
          kind: string
          month: string
          non_recurrent: number
          organisation_id: string
          recurrent: number
          scheme_id: string
          updated_at: string
          validated_at: string | null
          validated_by: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          month: string
          non_recurrent?: number
          organisation_id: string
          recurrent?: number
          scheme_id: string
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          month?: string
          non_recurrent?: number
          organisation_id?: string
          recurrent?: number
          scheme_id?: string
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "efficiency_values_scheme_id_workspace_id_fkey"
            columns: ["scheme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "efficiency_schemes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_values_scheme_id_workspace_id_fkey"
            columns: ["scheme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_efficiency_schemes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_values_validated_by_fkey"
            columns: ["validated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "efficiency_values_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      entity_shares: {
        Row: {
          access: string
          created_at: string
          created_by: string | null
          entity_id: string
          entity_type: string
          hidden_block_keys: string[]
          id: string
          organisation_id: string
          partner_organisation_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          access?: string
          created_at?: string
          created_by?: string | null
          entity_id: string
          entity_type: string
          hidden_block_keys?: string[]
          id?: string
          organisation_id: string
          partner_organisation_id: string
          workspace_id?: string | null
        }
        Update: {
          access?: string
          created_at?: string
          created_by?: string | null
          entity_id?: string
          entity_type?: string
          hidden_block_keys?: string[]
          id?: string
          organisation_id?: string
          partner_organisation_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "entity_shares_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_shares_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_shares_partner_organisation_id_fkey"
            columns: ["partner_organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_shares_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      exchange_rates: {
        Row: {
          created_at: string
          created_by: string | null
          currency: string
          effective_date: string
          id: string
          organisation_id: string
          rate: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          currency: string
          effective_date: string
          id?: string
          organisation_id: string
          rate: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          currency?: string
          effective_date?: string
          id?: string
          organisation_id?: string
          rate?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exchange_rates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exchange_rates_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_forecast_history: {
        Row: {
          actual_to_date: number
          budget: number
          captured_at: string
          eac: number
          forecast_remaining: number
          has_baseline: boolean
          organisation_id: string
          project_id: string
          reporting_month: string
          source: Database["public"]["Enums"]["forecast_capture_source"]
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          actual_to_date: number
          budget: number
          captured_at?: string
          eac: number
          forecast_remaining: number
          has_baseline: boolean
          organisation_id: string
          project_id: string
          reporting_month: string
          source: Database["public"]["Enums"]["forecast_capture_source"]
          workspace_id: string
        }
        Update: {
          actual_to_date?: number
          budget?: number
          captured_at?: string
          eac?: number
          forecast_remaining?: number
          has_baseline?: boolean
          organisation_id?: string
          project_id?: string
          reporting_month?: string
          source?: Database["public"]["Enums"]["forecast_capture_source"]
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_forecast_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "financial_forecast_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "financial_forecast_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "financial_forecast_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "financial_forecast_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "financial_forecast_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "financial_forecast_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "financial_forecast_history_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      financial_periods: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          created_at: string
          organisation_id: string
          period_month: string
          reopen_reason: string | null
          reopened_at: string | null
          reopened_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          organisation_id: string
          period_month: string
          reopen_reason?: string | null
          reopened_at?: string | null
          reopened_by?: string | null
          updated_at?: string
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          organisation_id?: string
          period_month?: string
          reopen_reason?: string | null
          reopened_at?: string | null
          reopened_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_periods_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_periods_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_periods_reopened_by_fkey"
            columns: ["reopened_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_values: {
        Row: {
          amount: number
          cost_line_id: string
          created_at: string
          created_by: string | null
          id: string
          kind: Database["public"]["Enums"]["financial_kind"]
          organisation_id: string
          period_month: string
          project_id: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          cost_line_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind: Database["public"]["Enums"]["financial_kind"]
          organisation_id: string
          period_month: string
          project_id: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          amount?: number
          cost_line_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["financial_kind"]
          organisation_id?: string
          period_month?: string
          project_id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_values_cost_line_id_project_id_fkey"
            columns: ["cost_line_id", "project_id"]
            isOneToOne: false
            referencedRelation: "cost_lines"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "financial_values_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_values_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "financial_values_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "financial_values_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "financial_values_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "financial_values_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "financial_values_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "financial_values_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "financial_values_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      forum_actions: {
        Row: {
          closed_at: string | null
          created_at: string
          created_by: string | null
          due_date: string | null
          forum_id: string
          id: string
          meeting_id: string | null
          organisation_id: string
          owner_id: string | null
          project_id: string | null
          report_id: string | null
          status: string
          title: string
          updated_at: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          forum_id: string
          id?: string
          meeting_id?: string | null
          organisation_id: string
          owner_id?: string | null
          project_id?: string | null
          report_id?: string | null
          status?: string
          title: string
          updated_at?: string
          workspace_id?: string | null
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          forum_id?: string
          id?: string
          meeting_id?: string | null
          organisation_id?: string
          owner_id?: string | null
          project_id?: string | null
          report_id?: string | null
          status?: string
          title?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "forum_actions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_actions_forum_id_organisation_id_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "forum_actions_forum_id_organisation_id_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "forum_actions_meeting_id_organisation_id_fkey"
            columns: ["meeting_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "forum_actions_meeting_id_organisation_id_fkey"
            columns: ["meeting_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_meetings"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "forum_actions_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "forum_actions_report_id_organisation_id_fkey"
            columns: ["report_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "forum_actions_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      forum_members: {
        Row: {
          created_at: string
          created_by: string | null
          forum_id: string
          organisation_id: string
          resource_id: string
          role: Database["public"]["Enums"]["forum_role"]
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          forum_id: string
          organisation_id: string
          resource_id: string
          role?: Database["public"]["Enums"]["forum_role"]
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          forum_id?: string
          organisation_id?: string
          resource_id?: string
          role?: Database["public"]["Enums"]["forum_role"]
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "forum_members_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_members_forum_id_organisation_id_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "forum_members_forum_id_organisation_id_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "forum_members_resource_id_organisation_id_fkey"
            columns: ["resource_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "forum_members_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      forum_scope_items: {
        Row: {
          created_at: string
          entity_id: string
          entity_type: string
          forum_id: string
          organisation_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id: string
          entity_type: string
          forum_id: string
          organisation_id: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          entity_id?: string
          entity_type?: string
          forum_id?: string
          organisation_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "forum_scope_items_forum_id_organisation_id_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "forum_scope_items_forum_id_organisation_id_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "forum_scope_items_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      forums: {
        Row: {
          active: boolean
          approval_required: boolean
          archived_at: string | null
          auto_create_packs: boolean
          cadence: Database["public"]["Enums"]["forum_cadence"] | null
          chair_resource_id: string | null
          created_at: string
          created_by: string | null
          default_template_id: string | null
          description: string | null
          forum_type: string | null
          id: string
          level: Database["public"]["Enums"]["forum_level"]
          name: string
          organisation_id: string
          papers_deadline_days: number
          parent_forum_id: string | null
          published_pack_visibility: string
          rating_scheme_id: string | null
          risk_matrix_id: string | null
          scope_entity_id: string | null
          scope_type: string | null
          sort_order: number
          tolerances: NonNullable<Json>
          updated_at: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          approval_required?: boolean
          archived_at?: string | null
          auto_create_packs?: boolean
          cadence?: Database["public"]["Enums"]["forum_cadence"] | null
          chair_resource_id?: string | null
          created_at?: string
          created_by?: string | null
          default_template_id?: string | null
          description?: string | null
          forum_type?: string | null
          id?: string
          level?: Database["public"]["Enums"]["forum_level"]
          name: string
          organisation_id: string
          papers_deadline_days?: number
          parent_forum_id?: string | null
          published_pack_visibility?: string
          rating_scheme_id?: string | null
          risk_matrix_id?: string | null
          scope_entity_id?: string | null
          scope_type?: string | null
          sort_order?: number
          tolerances?: NonNullable<Json>
          updated_at?: string
          workspace_id?: string | null
        }
        Update: {
          active?: boolean
          approval_required?: boolean
          archived_at?: string | null
          auto_create_packs?: boolean
          cadence?: Database["public"]["Enums"]["forum_cadence"] | null
          chair_resource_id?: string | null
          created_at?: string
          created_by?: string | null
          default_template_id?: string | null
          description?: string | null
          forum_type?: string | null
          id?: string
          level?: Database["public"]["Enums"]["forum_level"]
          name?: string
          organisation_id?: string
          papers_deadline_days?: number
          parent_forum_id?: string | null
          published_pack_visibility?: string
          rating_scheme_id?: string | null
          risk_matrix_id?: string | null
          scope_entity_id?: string | null
          scope_type?: string | null
          sort_order?: number
          tolerances?: NonNullable<Json>
          updated_at?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "forums_chair_resource_id_organisation_id_fkey"
            columns: ["chair_resource_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "forums_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forums_default_template_fkey"
            columns: ["default_template_id"]
            isOneToOne: false
            referencedRelation: "report_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forums_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forums_parent_fkey"
            columns: ["parent_forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "forums_parent_fkey"
            columns: ["parent_forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "forums_rating_scheme_id_fkey"
            columns: ["rating_scheme_id"]
            isOneToOne: false
            referencedRelation: "rating_schemes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forums_risk_matrix_id_fkey"
            columns: ["risk_matrix_id"]
            isOneToOne: false
            referencedRelation: "risk_matrices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forums_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      gate_checklist_ticks: {
        Row: {
          criterion_id: string
          id: string
          milestone_id: string
          organisation_id: string
          project_id: string
          ticked_at: string
          ticked_by: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          criterion_id: string
          id?: string
          milestone_id: string
          organisation_id: string
          project_id: string
          ticked_at?: string
          ticked_by?: string | null
          workspace_id: string
        }
        Update: {
          criterion_id?: string
          id?: string
          milestone_id?: string
          organisation_id?: string
          project_id?: string
          ticked_at?: string
          ticked_by?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gate_checklist_ticks_criterion_id_organisation_id_fkey"
            columns: ["criterion_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "gate_criteria"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "gate_checklist_ticks_milestone_id_project_id_fkey"
            columns: ["milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "gate_checklist_ticks_milestone_id_project_id_fkey"
            columns: ["milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_milestones"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "gate_checklist_ticks_milestone_id_project_id_fkey"
            columns: ["milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_project_gates"
            referencedColumns: ["milestone_id", "project_id"]
          },
          {
            foreignKeyName: "gate_checklist_ticks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "gate_checklist_ticks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "gate_checklist_ticks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "gate_checklist_ticks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "gate_checklist_ticks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "gate_checklist_ticks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "gate_checklist_ticks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "gate_checklist_ticks_ticked_by_fkey"
            columns: ["ticked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gate_checklist_ticks_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      gate_criteria: {
        Row: {
          check_key: Database["public"]["Enums"]["gate_check_key"] | null
          created_at: string
          created_by: string | null
          document: string | null
          id: string
          label: string
          organisation_id: string
          phase_id: string
          sort_order: number
          tiers: Database["public"]["Enums"]["project_tier"][]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          check_key?: Database["public"]["Enums"]["gate_check_key"] | null
          created_at?: string
          created_by?: string | null
          document?: string | null
          id?: string
          label: string
          organisation_id: string
          phase_id: string
          sort_order?: number
          tiers?: Database["public"]["Enums"]["project_tier"][]
          updated_at?: string
        }
        Update: {
          check_key?: Database["public"]["Enums"]["gate_check_key"] | null
          created_at?: string
          created_by?: string | null
          document?: string | null
          id?: string
          label?: string
          organisation_id?: string
          phase_id?: string
          sort_order?: number
          tiers?: Database["public"]["Enums"]["project_tier"][]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gate_criteria_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gate_criteria_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gate_criteria_phase_id_organisation_id_fkey"
            columns: ["phase_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "lifecycle_phases"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      governance_role_holders: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_deputy: boolean
          organisation_id: string
          profile_id: string
          role_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_deputy?: boolean
          organisation_id: string
          profile_id: string
          role_key: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_deputy?: boolean
          organisation_id?: string
          profile_id?: string
          role_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "governance_role_holders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "governance_role_holders_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "governance_role_holders_organisation_id_profile_id_fkey"
            columns: ["organisation_id", "profile_id"]
            isOneToOne: false
            referencedRelation: "organisation_members"
            referencedColumns: ["organisation_id", "profile_id"]
          },
        ]
      }
      hazard_controls: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          due_date: string | null
          evidence: string | null
          hazard_id: string
          id: string
          is_sample: boolean
          organisation_id: string
          owner_id: string | null
          project_id: string
          sort_order: number
          status: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description: string
          due_date?: string | null
          evidence?: string | null
          hazard_id: string
          id?: string
          is_sample?: boolean
          organisation_id: string
          owner_id?: string | null
          project_id: string
          sort_order?: number
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          due_date?: string | null
          evidence?: string | null
          hazard_id?: string
          id?: string
          is_sample?: boolean
          organisation_id?: string
          owner_id?: string | null
          project_id?: string
          sort_order?: number
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hazard_controls_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hazard_controls_hazard_id_workspace_id_fkey"
            columns: ["hazard_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "hazards"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "hazard_controls_hazard_id_workspace_id_fkey"
            columns: ["hazard_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_hazards"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "hazard_controls_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "hazard_controls_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "hazard_controls_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazard_controls_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazard_controls_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazard_controls_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazard_controls_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazard_controls_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "hazard_controls_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      hazard_history: {
        Row: {
          action: string
          changed_at: string
          changed_by: string | null
          changes: NonNullable<Json>
          hazard_id: string
          id: string
          organisation_id: string
          project_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          changed_at?: string
          changed_by?: string | null
          changes?: NonNullable<Json>
          hazard_id: string
          id?: string
          organisation_id: string
          project_id: string
          workspace_id: string
        }
        Update: {
          action?: string
          changed_at?: string
          changed_by?: string | null
          changes?: NonNullable<Json>
          hazard_id?: string
          id?: string
          organisation_id?: string
          project_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hazard_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hazard_history_hazard_id_workspace_id_fkey"
            columns: ["hazard_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "hazards"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "hazard_history_hazard_id_workspace_id_fkey"
            columns: ["hazard_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_hazards"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "hazard_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "hazard_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazard_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazard_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazard_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazard_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazard_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "hazard_history_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      hazards: {
        Row: {
          causes: string | null
          created_at: string
          created_by: string | null
          description: string | null
          effect: string | null
          existing_controls: string | null
          id: string
          initial_likelihood: number
          initial_rating: number
          initial_severity: number
          is_sample: boolean
          organisation_id: string
          owner_id: string | null
          potential_harm: string | null
          project_id: string
          raised_on: string
          ref: string
          residual_likelihood: number | null
          residual_rating: number | null
          residual_severity: number | null
          reviewed_on: string | null
          risk_matrix_id: string
          source: string
          status: string
          status_reason: string | null
          supplier_ref: string | null
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          causes?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          effect?: string | null
          existing_controls?: string | null
          id?: string
          initial_likelihood: number
          initial_rating?: number
          initial_severity: number
          is_sample?: boolean
          organisation_id: string
          owner_id?: string | null
          potential_harm?: string | null
          project_id: string
          raised_on?: string
          ref: string
          residual_likelihood?: number | null
          residual_rating?: number | null
          residual_severity?: number | null
          reviewed_on?: string | null
          risk_matrix_id?: string
          source?: string
          status?: string
          status_reason?: string | null
          supplier_ref?: string | null
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          causes?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          effect?: string | null
          existing_controls?: string | null
          id?: string
          initial_likelihood?: number
          initial_rating?: number
          initial_severity?: number
          is_sample?: boolean
          organisation_id?: string
          owner_id?: string | null
          potential_harm?: string | null
          project_id?: string
          raised_on?: string
          ref?: string
          residual_likelihood?: number | null
          residual_rating?: number | null
          residual_severity?: number | null
          reviewed_on?: string | null
          risk_matrix_id?: string
          source?: string
          status?: string
          status_reason?: string | null
          supplier_ref?: string | null
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hazards_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hazards_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "hazards_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "hazards_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazards_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazards_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazards_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazards_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazards_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "hazards_risk_matrix_id_fkey"
            columns: ["risk_matrix_id"]
            isOneToOne: false
            referencedRelation: "risk_matrices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hazards_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      health_snapshots: {
        Row: {
          benefit: Database["public"]["Enums"]["health"] | null
          created_at: string
          effort: Database["public"]["Enums"]["health"] | null
          financial: Database["public"]["Enums"]["health"] | null
          forecast_basis: string
          forecast_finish_date: string | null
          id: string
          is_synthetic: boolean
          issue: Database["public"]["Enums"]["health"] | null
          metrics: NonNullable<Json>
          organisation_id: string
          overall: Database["public"]["Enums"]["health"]
          portfolio_id: string | null
          programme_id: string | null
          project_id: string | null
          schedule: Database["public"]["Enums"]["health"] | null
          snapshot_date: string
          source: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          benefit?: Database["public"]["Enums"]["health"] | null
          created_at?: string
          effort?: Database["public"]["Enums"]["health"] | null
          financial?: Database["public"]["Enums"]["health"] | null
          forecast_basis?: string
          forecast_finish_date?: string | null
          id?: string
          is_synthetic?: boolean
          issue?: Database["public"]["Enums"]["health"] | null
          metrics?: NonNullable<Json>
          organisation_id: string
          overall: Database["public"]["Enums"]["health"]
          portfolio_id?: string | null
          programme_id?: string | null
          project_id?: string | null
          schedule?: Database["public"]["Enums"]["health"] | null
          snapshot_date: string
          source?: string
          workspace_id: string
        }
        Update: {
          benefit?: Database["public"]["Enums"]["health"] | null
          created_at?: string
          effort?: Database["public"]["Enums"]["health"] | null
          financial?: Database["public"]["Enums"]["health"] | null
          forecast_basis?: string
          forecast_finish_date?: string | null
          id?: string
          is_synthetic?: boolean
          issue?: Database["public"]["Enums"]["health"] | null
          metrics?: NonNullable<Json>
          organisation_id?: string
          overall?: Database["public"]["Enums"]["health"]
          portfolio_id?: string | null
          programme_id?: string | null
          project_id?: string | null
          schedule?: Database["public"]["Enums"]["health"] | null
          snapshot_date?: string
          source?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "health_snapshots_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "health_snapshots_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "health_snapshots_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "health_snapshots_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "health_snapshots_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "health_snapshots_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "health_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "health_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "health_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "health_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "health_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "health_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "health_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "health_snapshots_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      holiday_calendars: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          organisation_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          organisation_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          organisation_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "holiday_calendars_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "holiday_calendars_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      holiday_dates: {
        Row: {
          calendar_id: string
          created_at: string
          created_by: string | null
          date: string
          id: string
          name: string
          organisation_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          calendar_id: string
          created_at?: string
          created_by?: string | null
          date: string
          id?: string
          name: string
          organisation_id: string
          updated_at?: string
        }
        Update: {
          calendar_id?: string
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          name?: string
          organisation_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "holiday_dates_calendar_id_organisation_id_fkey"
            columns: ["calendar_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "holiday_calendars"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "holiday_dates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "holiday_dates_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      impact_assessment_decisions: {
        Row: {
          assessment_id: string
          comment: string | null
          conditions: string | null
          decided_at: string
          decided_by: string | null
          decision: string
          gate_id: string | null
          governance_role: string | null
          id: string
          organisation_id: string
          step_id: string | null
          version: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          comment?: string | null
          conditions?: string | null
          decided_at?: string
          decided_by?: string | null
          decision: string
          gate_id?: string | null
          governance_role?: string | null
          id?: string
          organisation_id: string
          step_id?: string | null
          version: number
          workspace_id: string
        }
        Update: {
          assessment_id?: string
          comment?: string | null
          conditions?: string | null
          decided_at?: string
          decided_by?: string | null
          decision?: string
          gate_id?: string | null
          governance_role?: string | null
          id?: string
          organisation_id?: string
          step_id?: string | null
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "impact_assessment_decisions_assessment_id_workspace_id_fkey"
            columns: ["assessment_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "impact_assessments"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessment_decisions_assessment_id_workspace_id_fkey"
            columns: ["assessment_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_impact_assessments"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessment_decisions_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "impact_assessment_decisions_gate_id_organisation_id_fkey"
            columns: ["gate_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "approval_gates"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "impact_assessment_decisions_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      impact_assessments: {
        Row: {
          approved_at: string | null
          created_at: string
          created_by: string | null
          efficiency_scheme_id: string | null
          entity_id: string
          entity_type: string
          equality: NonNullable<Json>
          full_required: boolean
          gate_id: string | null
          id: string
          is_sample: boolean
          material_change_at: string | null
          material_change_reason: string | null
          organisation_id: string
          programme_id: string | null
          project_id: string | null
          quality: NonNullable<Json>
          review_date: string | null
          screening: NonNullable<Json>
          screening_max_score: number
          status: string
          submitted_at: string | null
          submitted_by: string | null
          summary: string | null
          template: NonNullable<Json>
          template_version: number
          title: string
          updated_at: string
          version: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          created_at?: string
          created_by?: string | null
          efficiency_scheme_id?: string | null
          entity_id: string
          entity_type: string
          equality?: NonNullable<Json>
          full_required?: boolean
          gate_id?: string | null
          id?: string
          is_sample?: boolean
          material_change_at?: string | null
          material_change_reason?: string | null
          organisation_id: string
          programme_id?: string | null
          project_id?: string | null
          quality?: NonNullable<Json>
          review_date?: string | null
          screening?: NonNullable<Json>
          screening_max_score?: number
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          summary?: string | null
          template: NonNullable<Json>
          template_version?: number
          title?: string
          updated_at?: string
          version?: number
          workspace_id: string
        }
        Update: {
          approved_at?: string | null
          created_at?: string
          created_by?: string | null
          efficiency_scheme_id?: string | null
          entity_id?: string
          entity_type?: string
          equality?: NonNullable<Json>
          full_required?: boolean
          gate_id?: string | null
          id?: string
          is_sample?: boolean
          material_change_at?: string | null
          material_change_reason?: string | null
          organisation_id?: string
          programme_id?: string | null
          project_id?: string | null
          quality?: NonNullable<Json>
          review_date?: string | null
          screening?: NonNullable<Json>
          screening_max_score?: number
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          summary?: string | null
          template?: NonNullable<Json>
          template_version?: number
          title?: string
          updated_at?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "impact_assessments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "impact_assessments_gate_id_organisation_id_fkey"
            columns: ["gate_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "approval_gates"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "impact_assessments_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_scheme_fkey"
            columns: ["efficiency_scheme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "efficiency_schemes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_scheme_fkey"
            columns: ["efficiency_scheme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_efficiency_schemes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "impact_assessments_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      improvement_actions: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          due_date: string | null
          embedded_in: string | null
          id: string
          lesson_id: string
          organisation_id: string
          owner_id: string | null
          project_id: string
          ref: string
          status: Database["public"]["Enums"]["action_status"]
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description: string
          due_date?: string | null
          embedded_in?: string | null
          id?: string
          lesson_id: string
          organisation_id: string
          owner_id?: string | null
          project_id: string
          ref: string
          status?: Database["public"]["Enums"]["action_status"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          due_date?: string | null
          embedded_in?: string | null
          id?: string
          lesson_id?: string
          organisation_id?: string
          owner_id?: string | null
          project_id?: string
          ref?: string
          status?: Database["public"]["Enums"]["action_status"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "improvement_actions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "improvement_actions_lesson_id_workspace_id_fkey"
            columns: ["lesson_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "improvement_actions_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "improvement_actions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "improvement_actions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "improvement_actions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "improvement_actions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "improvement_actions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "improvement_actions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "improvement_actions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "improvement_actions_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      issues: {
        Row: {
          closed_at: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          escalated_at: string | null
          escalated_to_forum_id: string | null
          id: string
          is_sample: boolean
          organisation_id: string
          owner_id: string | null
          portfolio_id: string | null
          programme_id: string | null
          project_id: string | null
          ref: string
          severity: Database["public"]["Enums"]["issue_severity"]
          status: Database["public"]["Enums"]["open_closed"]
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          escalated_at?: string | null
          escalated_to_forum_id?: string | null
          id?: string
          is_sample?: boolean
          organisation_id: string
          owner_id?: string | null
          portfolio_id?: string | null
          programme_id?: string | null
          project_id?: string | null
          ref: string
          severity?: Database["public"]["Enums"]["issue_severity"]
          status?: Database["public"]["Enums"]["open_closed"]
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          escalated_at?: string | null
          escalated_to_forum_id?: string | null
          id?: string
          is_sample?: boolean
          organisation_id?: string
          owner_id?: string | null
          portfolio_id?: string | null
          programme_id?: string | null
          project_id?: string | null
          ref?: string
          severity?: Database["public"]["Enums"]["issue_severity"]
          status?: Database["public"]["Enums"]["open_closed"]
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "issues_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issues_escalated_forum_fkey"
            columns: ["escalated_to_forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "issues_escalated_forum_fkey"
            columns: ["escalated_to_forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "issues_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "issues_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "issues_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "issues_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "issues_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "issues_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "issues_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "issues_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "issues_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "issues_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "issues_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "issues_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "issues_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "issues_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "issues_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      lesson_project_types: {
        Row: {
          lesson_id: string
          organisation_id: string
          project_id: string
          project_type_id: string
          project_type_list: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          lesson_id: string
          organisation_id: string
          project_id: string
          project_type_id: string
          project_type_list?: never
          workspace_id: string
        }
        Update: {
          lesson_id?: string
          organisation_id?: string
          project_id?: string
          project_type_id?: string
          project_type_list?: never
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_project_types_lesson_id_workspace_id_fkey"
            columns: ["lesson_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "lesson_project_types_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "lesson_project_types_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "lesson_project_types_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "lesson_project_types_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "lesson_project_types_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "lesson_project_types_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "lesson_project_types_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "lesson_project_types_project_type_id_organisation_id_proje_fkey"
            columns: ["project_type_id", "organisation_id", "project_type_list"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["id", "organisation_id", "list_key"]
          },
          {
            foreignKeyName: "lesson_project_types_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      lessons: {
        Row: {
          applicability: Database["public"]["Enums"]["lesson_applicability"]
          category_id: string
          category_list: string
          created_at: string
          created_by: string | null
          id: string
          impact: string | null
          organisation_id: string
          phase_id: string | null
          project_id: string
          raised_by_id: string | null
          raised_date: string
          recommendation: string | null
          ref: string
          root_cause: string | null
          sprint_name: string | null
          status: Database["public"]["Enums"]["lesson_status"]
          summary: string
          type: Database["public"]["Enums"]["lesson_type"]
          updated_at: string
          what_happened: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          applicability?: Database["public"]["Enums"]["lesson_applicability"]
          category_id: string
          category_list?: never
          created_at?: string
          created_by?: string | null
          id?: string
          impact?: string | null
          organisation_id: string
          phase_id?: string | null
          project_id: string
          raised_by_id?: string | null
          raised_date?: string
          recommendation?: string | null
          ref: string
          root_cause?: string | null
          sprint_name?: string | null
          status?: Database["public"]["Enums"]["lesson_status"]
          summary: string
          type: Database["public"]["Enums"]["lesson_type"]
          updated_at?: string
          what_happened?: string | null
          workspace_id: string
        }
        Update: {
          applicability?: Database["public"]["Enums"]["lesson_applicability"]
          category_id?: string
          category_list?: never
          created_at?: string
          created_by?: string | null
          id?: string
          impact?: string | null
          organisation_id?: string
          phase_id?: string | null
          project_id?: string
          raised_by_id?: string | null
          raised_date?: string
          recommendation?: string | null
          ref?: string
          root_cause?: string | null
          sprint_name?: string | null
          status?: Database["public"]["Enums"]["lesson_status"]
          summary?: string
          type?: Database["public"]["Enums"]["lesson_type"]
          updated_at?: string
          what_happened?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lessons_category_id_organisation_id_category_list_fkey"
            columns: ["category_id", "organisation_id", "category_list"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["id", "organisation_id", "list_key"]
          },
          {
            foreignKeyName: "lessons_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lessons_phase_id_organisation_id_fkey"
            columns: ["phase_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "lifecycle_phases"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "lessons_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "lessons_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "lessons_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "lessons_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "lessons_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "lessons_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "lessons_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "lessons_raised_by_id_organisation_id_fkey"
            columns: ["raised_by_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "lessons_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      lifecycle_phases: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          gate_name: string | null
          id: string
          name: string
          organisation_id: string
          short_name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          gate_name?: string | null
          id?: string
          name: string
          organisation_id: string
          short_name: string
          sort_order: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          gate_name?: string | null
          id?: string
          name?: string
          organisation_id?: string
          short_name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lifecycle_phases_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lifecycle_phases_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      lookup_values: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          label: string
          list_key: string
          organisation_id: string
          sort_order: number
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          label: string
          list_key: string
          organisation_id: string
          sort_order?: number
          updated_at?: string
          value: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          label?: string
          list_key?: string
          organisation_id?: string
          sort_order?: number
          updated_at?: string
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "lookup_values_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lookup_values_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      meetings: {
        Row: {
          created_at: string
          created_by: string | null
          forum_id: string
          id: string
          meeting_date: string
          minutes_link: string | null
          notes: string | null
          organisation_id: string
          papers_deadline: string | null
          status: Database["public"]["Enums"]["meeting_status"]
          updated_at: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          forum_id: string
          id?: string
          meeting_date: string
          minutes_link?: string | null
          notes?: string | null
          organisation_id: string
          papers_deadline?: string | null
          status?: Database["public"]["Enums"]["meeting_status"]
          updated_at?: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          forum_id?: string
          id?: string
          meeting_date?: string
          minutes_link?: string | null
          notes?: string | null
          organisation_id?: string
          papers_deadline?: string | null
          status?: Database["public"]["Enums"]["meeting_status"]
          updated_at?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meetings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetings_forum_id_organisation_id_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "meetings_forum_id_organisation_id_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "meetings_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      milestone_forecast_history: {
        Row: {
          created_at: string
          created_by: string | null
          forecast_date: string
          id: string
          milestone_id: string
          organisation_id: string
          project_id: string
          reporting_date: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          forecast_date: string
          id?: string
          milestone_id: string
          organisation_id: string
          project_id: string
          reporting_date: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          forecast_date?: string
          id?: string
          milestone_id?: string
          organisation_id?: string
          project_id?: string
          reporting_date?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "milestone_forecast_history_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "milestone_forecast_history_milestone_id_project_id_fkey"
            columns: ["milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "milestone_forecast_history_milestone_id_project_id_fkey"
            columns: ["milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_milestones"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "milestone_forecast_history_milestone_id_project_id_fkey"
            columns: ["milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_project_gates"
            referencedColumns: ["milestone_id", "project_id"]
          },
          {
            foreignKeyName: "milestone_forecast_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "milestone_forecast_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestone_forecast_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestone_forecast_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestone_forecast_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestone_forecast_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestone_forecast_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "milestone_forecast_history_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      milestones: {
        Row: {
          actual_date: string | null
          baseline_date: string
          created_at: string
          created_by: string | null
          forecast_date: string
          forum_id: string | null
          id: string
          is_sample: boolean
          organisation_id: string
          owner_id: string | null
          phase_id: string | null
          project_id: string
          ref: string
          report_to_committee: boolean
          title: string
          type: Database["public"]["Enums"]["milestone_type"]
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          actual_date?: string | null
          baseline_date: string
          created_at?: string
          created_by?: string | null
          forecast_date: string
          forum_id?: string | null
          id?: string
          is_sample?: boolean
          organisation_id: string
          owner_id?: string | null
          phase_id?: string | null
          project_id: string
          ref: string
          report_to_committee?: boolean
          title: string
          type?: Database["public"]["Enums"]["milestone_type"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          actual_date?: string | null
          baseline_date?: string
          created_at?: string
          created_by?: string | null
          forecast_date?: string
          forum_id?: string | null
          id?: string
          is_sample?: boolean
          organisation_id?: string
          owner_id?: string | null
          phase_id?: string | null
          project_id?: string
          ref?: string
          report_to_committee?: boolean
          title?: string
          type?: Database["public"]["Enums"]["milestone_type"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "milestones_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "milestones_forum_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "milestones_forum_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "milestones_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "milestones_phase_id_fkey"
            columns: ["phase_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "lifecycle_phases"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      ms_connections: {
        Row: {
          admin_request_sent_to: string | null
          connected_by_id: string | null
          connected_on: string | null
          created_at: string
          created_by: string | null
          directory_people: number
          directory_synced_at: string | null
          environments: string[]
          organisation_id: string
          status: Database["public"]["Enums"]["ms_connection_status"]
          tenant_domain: string | null
          tenant_name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_request_sent_to?: string | null
          connected_by_id?: string | null
          connected_on?: string | null
          created_at?: string
          created_by?: string | null
          directory_people?: number
          directory_synced_at?: string | null
          environments?: string[]
          organisation_id: string
          status?: Database["public"]["Enums"]["ms_connection_status"]
          tenant_domain?: string | null
          tenant_name?: string | null
          updated_at?: string
        }
        Update: {
          admin_request_sent_to?: string | null
          connected_by_id?: string | null
          connected_on?: string | null
          created_at?: string
          created_by?: string | null
          directory_people?: number
          directory_synced_at?: string | null
          environments?: string[]
          organisation_id?: string
          status?: Database["public"]["Enums"]["ms_connection_status"]
          tenant_domain?: string | null
          tenant_name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ms_connections_connected_by_id_fkey"
            columns: ["connected_by_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ms_connections_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ms_connections_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: true
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          due_date: string
          email_skip_reason: string | null
          email_skipped_at: string | null
          emailed_at: string | null
          entity_id: string
          entity_type: string
          id: string
          kind: string
          link: string | null
          organisation_id: string
          read_at: string | null
          recipient_id: string
          resolved_at: string | null
          text: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          due_date: string
          email_skip_reason?: string | null
          email_skipped_at?: string | null
          emailed_at?: string | null
          entity_id: string
          entity_type: string
          id?: string
          kind: string
          link?: string | null
          organisation_id: string
          read_at?: string | null
          recipient_id: string
          resolved_at?: string | null
          text: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          due_date?: string
          email_skip_reason?: string | null
          email_skipped_at?: string | null
          emailed_at?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          kind?: string
          link?: string | null
          organisation_id?: string
          read_at?: string | null
          recipient_id?: string
          resolved_at?: string | null
          text?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      organisation_deletions: {
        Row: {
          attempts: number
          cancelled_at: string | null
          cancelled_by: string | null
          cancelled_email_at: string | null
          last_error: string | null
          organisation_id: string
          purge_after: string
          purge_started_at: string | null
          reminder_1_email_at: string | null
          reminder_7_email_at: string | null
          requested_at: string
          requested_by: string | null
          scheduled_email_at: string | null
          storage_counts: Json | null
          storage_done_at: string | null
          stripe_done_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          cancelled_at?: string | null
          cancelled_by?: string | null
          cancelled_email_at?: string | null
          last_error?: string | null
          organisation_id: string
          purge_after: string
          purge_started_at?: string | null
          reminder_1_email_at?: string | null
          reminder_7_email_at?: string | null
          requested_at?: string
          requested_by?: string | null
          scheduled_email_at?: string | null
          storage_counts?: Json | null
          storage_done_at?: string | null
          stripe_done_at?: string | null
          updated_at?: string
        }
        Update: {
          attempts?: number
          cancelled_at?: string | null
          cancelled_by?: string | null
          cancelled_email_at?: string | null
          last_error?: string | null
          organisation_id?: string
          purge_after?: string
          purge_started_at?: string | null
          reminder_1_email_at?: string | null
          reminder_7_email_at?: string | null
          requested_at?: string
          requested_by?: string | null
          scheduled_email_at?: string | null
          storage_counts?: Json | null
          storage_done_at?: string | null
          stripe_done_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisation_deletions_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organisation_deletions_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: true
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organisation_deletions_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organisation_invite_workspaces: {
        Row: {
          invite_id: string
          organisation_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          invite_id: string
          organisation_id: string
          workspace_id: string
        }
        Update: {
          invite_id?: string
          organisation_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisation_invite_workspace_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "organisation_invite_workspaces_invite_id_organisation_id_fkey"
            columns: ["invite_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "organisation_invites"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      organisation_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          email: string
          email_status: string | null
          email_status_at: string | null
          email_status_note: string | null
          expires_at: string
          id: string
          invited_by: string | null
          last_email_id: string | null
          last_sent_at: string | null
          organisation_id: string
          revoked_at: string | null
          revoked_by: string | null
          role: Database["public"]["Enums"]["app_role"]
          send_count: number
          token_hash: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email: string
          email_status?: string | null
          email_status_at?: string | null
          email_status_note?: string | null
          expires_at?: string
          id?: string
          invited_by?: string | null
          last_email_id?: string | null
          last_sent_at?: string | null
          organisation_id: string
          revoked_at?: string | null
          revoked_by?: string | null
          role: Database["public"]["Enums"]["app_role"]
          send_count?: number
          token_hash?: string | null
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string
          email_status?: string | null
          email_status_at?: string | null
          email_status_note?: string | null
          expires_at?: string
          id?: string
          invited_by?: string | null
          last_email_id?: string | null
          last_sent_at?: string | null
          organisation_id?: string
          revoked_at?: string | null
          revoked_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          send_count?: number
          token_hash?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisation_invites_accepted_by_fkey"
            columns: ["accepted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organisation_invites_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organisation_invites_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organisation_invites_revoked_by_fkey"
            columns: ["revoked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organisation_join_domains: {
        Row: {
          created_at: string
          id: string
          kind: string
          organisation_id: string
          value: string
          verified_by: string | null
          verified_via: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          organisation_id: string
          value: string
          verified_by?: string | null
          verified_via: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          organisation_id?: string
          value?: string
          verified_by?: string | null
          verified_via?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisation_join_domains_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organisation_join_domains_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organisation_join_requests: {
        Row: {
          approval_notified_at: string | null
          created_at: string
          created_workspace_id: string | null
          decided_at: string | null
          decided_by: string | null
          decided_role: Database["public"]["Enums"]["app_role"] | null
          email: string
          id: string
          matched_by: string
          message: string | null
          new_workspace_name: string | null
          nhs_key: string | null
          notified_at: string | null
          organisation_id: string
          profile_id: string
          status: string
          updated_at: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          approval_notified_at?: string | null
          created_at?: string
          created_workspace_id?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decided_role?: Database["public"]["Enums"]["app_role"] | null
          email: string
          id?: string
          matched_by: string
          message?: string | null
          new_workspace_name?: string | null
          nhs_key?: string | null
          notified_at?: string | null
          organisation_id: string
          profile_id: string
          status?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Update: {
          approval_notified_at?: string | null
          created_at?: string
          created_workspace_id?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decided_role?: Database["public"]["Enums"]["app_role"] | null
          email?: string
          id?: string
          matched_by?: string
          message?: string | null
          new_workspace_name?: string | null
          nhs_key?: string | null
          notified_at?: string | null
          organisation_id?: string
          profile_id?: string
          status?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organisation_join_requests_created_workspace_fk"
            columns: ["created_workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "organisation_join_requests_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organisation_join_requests_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organisation_join_requests_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organisation_join_requests_workspace_fk"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      organisation_join_settings: {
        Row: {
          access_rules: boolean | null
          microsoft_signin_changed_at: string | null
          microsoft_signin_changed_by: string | null
          microsoft_signin_required: boolean
          organisation_id: string
          requests_enabled: boolean
          session_idle_minutes: number | null
          session_max_hours: number | null
          team_admins_add_people: boolean
          two_step_required: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          access_rules?: never
          microsoft_signin_changed_at?: string | null
          microsoft_signin_changed_by?: string | null
          microsoft_signin_required?: boolean
          organisation_id: string
          requests_enabled?: boolean
          session_idle_minutes?: number | null
          session_max_hours?: number | null
          team_admins_add_people?: boolean
          two_step_required?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          access_rules?: never
          microsoft_signin_changed_at?: string | null
          microsoft_signin_changed_by?: string | null
          microsoft_signin_required?: boolean
          organisation_id?: string
          requests_enabled?: boolean
          session_idle_minutes?: number | null
          session_max_hours?: number | null
          team_admins_add_people?: boolean
          two_step_required?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organisation_join_settings_microsoft_signin_changed_by_fkey"
            columns: ["microsoft_signin_changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organisation_join_settings_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: true
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organisation_join_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organisation_members: {
        Row: {
          created_at: string
          created_by: string | null
          organisation_id: string
          profile_id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          organisation_id: string
          profile_id: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          organisation_id?: string
          profile_id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisation_members_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organisation_members_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organisation_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organisation_subscriptions: {
        Row: {
          billing_contact: string | null
          billing_interval: string | null
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          organisation_id: string
          plan: string
          price_id: string | null
          renewal_date: string | null
          scheduled_change_at: string | null
          scheduled_interval: string | null
          scheduled_price_id: string | null
          scheduled_seats: number | null
          seats_total: number
          status: string | null
          status_changed_at: string | null
          stripe_customer_id: string | null
          stripe_schedule_id: string | null
          stripe_subscription_id: string | null
          trial_ends_at: string | null
          trial_seat_allowance: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_contact?: string | null
          billing_interval?: string | null
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          organisation_id: string
          plan?: string
          price_id?: string | null
          renewal_date?: string | null
          scheduled_change_at?: string | null
          scheduled_interval?: string | null
          scheduled_price_id?: string | null
          scheduled_seats?: number | null
          seats_total?: number
          status?: string | null
          status_changed_at?: string | null
          stripe_customer_id?: string | null
          stripe_schedule_id?: string | null
          stripe_subscription_id?: string | null
          trial_ends_at?: string | null
          trial_seat_allowance?: number
          updated_at?: string
        }
        Update: {
          billing_contact?: string | null
          billing_interval?: string | null
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          organisation_id?: string
          plan?: string
          price_id?: string | null
          renewal_date?: string | null
          scheduled_change_at?: string | null
          scheduled_interval?: string | null
          scheduled_price_id?: string | null
          scheduled_seats?: number | null
          seats_total?: number
          status?: string | null
          status_changed_at?: string | null
          stripe_customer_id?: string | null
          stripe_schedule_id?: string | null
          stripe_subscription_id?: string | null
          trial_ends_at?: string | null
          trial_seat_allowance?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisation_subscriptions_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: true
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      organisations: {
        Row: {
          brand_colour: string | null
          created_at: string
          created_by: string | null
          id: string
          is_demo: boolean
          logo_path: string | null
          name: string
          region: string
          settings: NonNullable<Json>
          short_name: string | null
          slug: string
          support_contact: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_colour?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_demo?: boolean
          logo_path?: string | null
          name: string
          region?: string
          settings?: NonNullable<Json>
          short_name?: string | null
          slug: string
          support_contact?: string | null
          updated_at?: string
        }
        Update: {
          brand_colour?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_demo?: boolean
          logo_path?: string | null
          name?: string
          region?: string
          settings?: NonNullable<Json>
          short_name?: string | null
          slug?: string
          support_contact?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      outcome_benefits: {
        Row: {
          benefit_id: string
          organisation_id: string
          outcome_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          benefit_id: string
          organisation_id: string
          outcome_id: string
          workspace_id: string
        }
        Update: {
          benefit_id?: string
          organisation_id?: string
          outcome_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "outcome_benefits_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "benefits"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "outcome_benefits_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_period_values"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "outcome_benefits_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_readiness"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "outcome_benefits_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_realisation"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "outcome_benefits_outcome_id_workspace_id_fkey"
            columns: ["outcome_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "outcomes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "outcome_benefits_outcome_id_workspace_id_fkey"
            columns: ["outcome_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_outcome_health"
            referencedColumns: ["outcome_id", "workspace_id"]
          },
          {
            foreignKeyName: "outcome_benefits_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      outcome_capabilities: {
        Row: {
          capability_id: string
          organisation_id: string
          outcome_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          capability_id: string
          organisation_id: string
          outcome_id: string
          workspace_id: string
        }
        Update: {
          capability_id?: string
          organisation_id?: string
          outcome_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "outcome_capabilities_capability_id_workspace_id_fkey"
            columns: ["capability_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "outcome_capabilities_capability_id_workspace_id_fkey"
            columns: ["capability_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_capability_health"
            referencedColumns: ["capability_id", "workspace_id"]
          },
          {
            foreignKeyName: "outcome_capabilities_outcome_id_workspace_id_fkey"
            columns: ["outcome_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "outcomes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "outcome_capabilities_outcome_id_workspace_id_fkey"
            columns: ["outcome_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_outcome_health"
            referencedColumns: ["outcome_id", "workspace_id"]
          },
          {
            foreignKeyName: "outcome_capabilities_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      outcome_indicator_measurements: {
        Row: {
          actual_value: number
          created_at: string
          created_by: string | null
          evidence: string | null
          evidence_path: string | null
          id: string
          indicator_id: string
          measured_on: string
          notes: string | null
          organisation_id: string
          query_note: string | null
          status: Database["public"]["Enums"]["measurement_status"]
          submitted_by_id: string | null
          submitted_date: string | null
          updated_at: string
          validated_by_id: string | null
          validated_date: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          actual_value: number
          created_at?: string
          created_by?: string | null
          evidence?: string | null
          evidence_path?: string | null
          id?: string
          indicator_id: string
          measured_on: string
          notes?: string | null
          organisation_id: string
          query_note?: string | null
          status?: Database["public"]["Enums"]["measurement_status"]
          submitted_by_id?: string | null
          submitted_date?: string | null
          updated_at?: string
          validated_by_id?: string | null
          validated_date?: string | null
          workspace_id: string
        }
        Update: {
          actual_value?: number
          created_at?: string
          created_by?: string | null
          evidence?: string | null
          evidence_path?: string | null
          id?: string
          indicator_id?: string
          measured_on?: string
          notes?: string | null
          organisation_id?: string
          query_note?: string | null
          status?: Database["public"]["Enums"]["measurement_status"]
          submitted_by_id?: string | null
          submitted_date?: string | null
          updated_at?: string
          validated_by_id?: string | null
          validated_date?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "outcome_indicator_measurement_submitted_by_id_organisation_fkey"
            columns: ["submitted_by_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "outcome_indicator_measurement_validated_by_id_organisation_fkey"
            columns: ["validated_by_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "outcome_indicator_measurement_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "outcome_indicator_measurements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outcome_indicator_measurements_indicator_id_workspace_id_fkey"
            columns: ["indicator_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "outcome_indicators"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "outcome_indicator_measurements_indicator_id_workspace_id_fkey"
            columns: ["indicator_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_outcome_indicator_health"
            referencedColumns: ["indicator_id", "workspace_id"]
          },
        ]
      }
      outcome_indicators: {
        Row: {
          baseline_date: string
          baseline_value: number
          created_at: string
          created_by: string | null
          data_source: string | null
          frequency: Database["public"]["Enums"]["measure_frequency"]
          id: string
          measurement_method: string | null
          name: string
          next_due_date: string | null
          organisation_id: string
          outcome_id: string
          sort_order: number
          target_date: string
          target_value: number
          unit: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          baseline_date: string
          baseline_value: number
          created_at?: string
          created_by?: string | null
          data_source?: string | null
          frequency?: Database["public"]["Enums"]["measure_frequency"]
          id?: string
          measurement_method?: string | null
          name: string
          next_due_date?: string | null
          organisation_id: string
          outcome_id: string
          sort_order?: number
          target_date: string
          target_value: number
          unit?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          baseline_date?: string
          baseline_value?: number
          created_at?: string
          created_by?: string | null
          data_source?: string | null
          frequency?: Database["public"]["Enums"]["measure_frequency"]
          id?: string
          measurement_method?: string | null
          name?: string
          next_due_date?: string | null
          organisation_id?: string
          outcome_id?: string
          sort_order?: number
          target_date?: string
          target_value?: number
          unit?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "outcome_indicators_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outcome_indicators_outcome_id_workspace_id_fkey"
            columns: ["outcome_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "outcomes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "outcome_indicators_outcome_id_workspace_id_fkey"
            columns: ["outcome_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_outcome_health"
            referencedColumns: ["outcome_id", "workspace_id"]
          },
          {
            foreignKeyName: "outcome_indicators_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      outcomes: {
        Row: {
          achieved_date: string | null
          archived_at: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          organisation_id: string
          owner_id: string | null
          programme_id: string
          status: Database["public"]["Enums"]["outcome_status"]
          target_date: string | null
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          achieved_date?: string | null
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          organisation_id: string
          owner_id?: string | null
          programme_id: string
          status?: Database["public"]["Enums"]["outcome_status"]
          target_date?: string | null
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          achieved_date?: string | null
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          organisation_id?: string
          owner_id?: string | null
          programme_id?: string
          status?: Database["public"]["Enums"]["outcome_status"]
          target_date?: string | null
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "outcomes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outcomes_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "outcomes_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "outcomes_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "outcomes_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "outcomes_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      partner_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          accepted_organisation_id: string | null
          access: string
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          organisation_id: string
          programme_id: string
          revoked_at: string | null
          revoked_by: string | null
          token_hash: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          accepted_organisation_id?: string | null
          access?: string
          created_at?: string
          email: string
          expires_at: string
          id?: string
          invited_by?: string | null
          organisation_id: string
          programme_id: string
          revoked_at?: string | null
          revoked_by?: string | null
          token_hash: string
          workspace_id: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          accepted_organisation_id?: string | null
          access?: string
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          organisation_id?: string
          programme_id?: string
          revoked_at?: string | null
          revoked_by?: string | null
          token_hash?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_invites_accepted_by_fkey"
            columns: ["accepted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_invites_accepted_organisation_id_fkey"
            columns: ["accepted_organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_invites_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_invites_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_invites_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "partner_invites_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "partner_invites_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "partner_invites_revoked_by_fkey"
            columns: ["revoked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_invites_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      pathway_snapshots: {
        Row: {
          benefit_id: string | null
          capability_id: string | null
          created_at: string
          due_in_fy: boolean
          fy_profile_value: number | null
          id: string
          is_complete: boolean
          is_synthetic: boolean
          organisation_id: string
          outcome_id: string | null
          phase: string | null
          programme_id: string | null
          rag: Database["public"]["Enums"]["health"]
          realised_value: number | null
          snapshot_date: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          benefit_id?: string | null
          capability_id?: string | null
          created_at?: string
          due_in_fy?: boolean
          fy_profile_value?: number | null
          id?: string
          is_complete?: boolean
          is_synthetic?: boolean
          organisation_id: string
          outcome_id?: string | null
          phase?: string | null
          programme_id?: string | null
          rag: Database["public"]["Enums"]["health"]
          realised_value?: number | null
          snapshot_date: string
          workspace_id: string
        }
        Update: {
          benefit_id?: string | null
          capability_id?: string | null
          created_at?: string
          due_in_fy?: boolean
          fy_profile_value?: number | null
          id?: string
          is_complete?: boolean
          is_synthetic?: boolean
          organisation_id?: string
          outcome_id?: string | null
          phase?: string | null
          programme_id?: string | null
          rag?: Database["public"]["Enums"]["health"]
          realised_value?: number | null
          snapshot_date?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pathway_snapshots_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "benefits"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "pathway_snapshots_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_period_values"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "pathway_snapshots_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_readiness"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "pathway_snapshots_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_realisation"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "pathway_snapshots_capability_id_workspace_id_fkey"
            columns: ["capability_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "capabilities"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "pathway_snapshots_capability_id_workspace_id_fkey"
            columns: ["capability_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_capability_health"
            referencedColumns: ["capability_id", "workspace_id"]
          },
          {
            foreignKeyName: "pathway_snapshots_outcome_id_workspace_id_fkey"
            columns: ["outcome_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "outcomes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "pathway_snapshots_outcome_id_workspace_id_fkey"
            columns: ["outcome_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_outcome_health"
            referencedColumns: ["outcome_id", "workspace_id"]
          },
          {
            foreignKeyName: "pathway_snapshots_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "pathway_snapshots_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "pathway_snapshots_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "pathway_snapshots_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      phase_lessons_review_attendees: {
        Row: {
          organisation_id: string
          project_id: string
          resource_id: string
          review_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          organisation_id: string
          project_id: string
          resource_id: string
          review_id: string
          workspace_id: string
        }
        Update: {
          organisation_id?: string
          project_id?: string
          resource_id?: string
          review_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "phase_lessons_review_attendee_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "phase_lessons_review_attendees_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "phase_lessons_review_attendees_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "phase_lessons_review_attendees_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "phase_lessons_review_attendees_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "phase_lessons_review_attendees_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "phase_lessons_review_attendees_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "phase_lessons_review_attendees_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "phase_lessons_review_attendees_resource_id_organisation_id_fkey"
            columns: ["resource_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "phase_lessons_review_attendees_review_id_workspace_id_fkey"
            columns: ["review_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "phase_lessons_reviews"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      phase_lessons_reviews: {
        Row: {
          created_at: string
          created_by: string | null
          facilitator_id: string | null
          id: string
          organisation_id: string
          phase_id: string
          project_id: string
          review_date: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          facilitator_id?: string | null
          id?: string
          organisation_id: string
          phase_id: string
          project_id: string
          review_date: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          facilitator_id?: string | null
          id?: string
          organisation_id?: string
          phase_id?: string
          project_id?: string
          review_date?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "phase_lessons_reviews_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phase_lessons_reviews_facilitator_id_organisation_id_fkey"
            columns: ["facilitator_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "phase_lessons_reviews_phase_id_organisation_id_fkey"
            columns: ["phase_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "lifecycle_phases"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "phase_lessons_reviews_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "phase_lessons_reviews_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "phase_lessons_reviews_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "phase_lessons_reviews_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "phase_lessons_reviews_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "phase_lessons_reviews_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "phase_lessons_reviews_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "phase_lessons_reviews_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      planner_plan_imports: {
        Row: {
          created_at: string
          created_by: string | null
          group_id: string | null
          last_error: string | null
          last_synced_at: string | null
          organisation_id: string
          plan_id: string
          plan_title: string
          project_id: string
          status: string
          sync_as_profile_id: string | null
          sync_mode: string
          sync_mode_changed_at: string | null
          sync_mode_changed_by: string | null
          task_count: number
          unmatched_assignees: number
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          group_id?: string | null
          last_error?: string | null
          last_synced_at?: string | null
          organisation_id: string
          plan_id: string
          plan_title?: string
          project_id: string
          status?: string
          sync_as_profile_id?: string | null
          sync_mode?: string
          sync_mode_changed_at?: string | null
          sync_mode_changed_by?: string | null
          task_count?: number
          unmatched_assignees?: number
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          group_id?: string | null
          last_error?: string | null
          last_synced_at?: string | null
          organisation_id?: string
          plan_id?: string
          plan_title?: string
          project_id?: string
          status?: string
          sync_as_profile_id?: string | null
          sync_mode?: string
          sync_mode_changed_at?: string | null
          sync_mode_changed_by?: string | null
          task_count?: number
          unmatched_assignees?: number
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "planner_plan_imports_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planner_plan_imports_organisation_id_sync_as_profile_id_fkey"
            columns: ["organisation_id", "sync_as_profile_id"]
            isOneToOne: false
            referencedRelation: "organisation_members"
            referencedColumns: ["organisation_id", "profile_id"]
          },
          {
            foreignKeyName: "planner_plan_imports_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "planner_plan_imports_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "planner_plan_imports_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "planner_plan_imports_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "planner_plan_imports_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "planner_plan_imports_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "planner_plan_imports_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "planner_plan_imports_sync_mode_changed_by_fkey"
            columns: ["sync_mode_changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planner_plan_imports_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      planner_sync_conflicts: {
        Row: {
          detected_at: string
          field: string
          id: string
          organisation_id: string
          ormo_value: Json | null
          overridden_at: string | null
          overridden_by: string | null
          planner_value: Json | null
          project_id: string
          winner: string
          work_item_id: string
          workspace_id: string
        }
        Insert: {
          detected_at?: string
          field: string
          id?: string
          organisation_id: string
          ormo_value?: Json | null
          overridden_at?: string | null
          overridden_by?: string | null
          planner_value?: Json | null
          project_id: string
          winner: string
          work_item_id: string
          workspace_id: string
        }
        Update: {
          detected_at?: string
          field?: string
          id?: string
          organisation_id?: string
          ormo_value?: Json | null
          overridden_at?: string | null
          overridden_by?: string | null
          planner_value?: Json | null
          project_id?: string
          winner?: string
          work_item_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "planner_sync_conflicts_overridden_by_fkey"
            columns: ["overridden_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planner_sync_conflicts_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "planner_sync_conflicts_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "planner_sync_conflicts_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "planner_sync_conflicts_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "planner_sync_conflicts_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "planner_sync_conflicts_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "planner_sync_conflicts_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "planner_sync_conflicts_work_item_id_fkey"
            columns: ["work_item_id"]
            isOneToOne: false
            referencedRelation: "v_issued_work_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planner_sync_conflicts_work_item_id_fkey"
            columns: ["work_item_id"]
            isOneToOne: false
            referencedRelation: "v_work_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planner_sync_conflicts_work_item_id_fkey"
            columns: ["work_item_id"]
            isOneToOne: false
            referencedRelation: "work_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planner_sync_conflicts_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      portfolio_health_current: {
        Row: {
          computed_at: string
          computed_overall: Database["public"]["Enums"]["health"] | null
          forecast_basis: string | null
          forecast_finish_date: string | null
          is_overridden: boolean | null
          organisation_id: string
          overall: Database["public"]["Enums"]["health"] | null
          portfolio_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          computed_at?: string
          computed_overall?: Database["public"]["Enums"]["health"] | null
          forecast_basis?: string | null
          forecast_finish_date?: string | null
          is_overridden?: boolean | null
          organisation_id: string
          overall?: Database["public"]["Enums"]["health"] | null
          portfolio_id: string
          workspace_id: string
        }
        Update: {
          computed_at?: string
          computed_overall?: Database["public"]["Enums"]["health"] | null
          forecast_basis?: string | null
          forecast_finish_date?: string | null
          is_overridden?: boolean | null
          organisation_id?: string
          overall?: Database["public"]["Enums"]["health"] | null
          portfolio_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_health_current_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "portfolio_health_current_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "portfolio_health_current_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "portfolio_health_current_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      portfolios: {
        Row: {
          archived_at: string | null
          budget: number
          closed_reason: string | null
          created_at: string
          created_by: string | null
          description: string | null
          health_override: Database["public"]["Enums"]["health"] | null
          health_override_reason: string | null
          id: string
          is_sample: boolean
          name: string
          organisation_id: string
          owner_id: string | null
          state: Database["public"]["Enums"]["entity_state"]
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          budget?: number
          closed_reason?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          health_override?: Database["public"]["Enums"]["health"] | null
          health_override_reason?: string | null
          id?: string
          is_sample?: boolean
          name: string
          organisation_id: string
          owner_id?: string | null
          state?: Database["public"]["Enums"]["entity_state"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          archived_at?: string | null
          budget?: number
          closed_reason?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          health_override?: Database["public"]["Enums"]["health"] | null
          health_override_reason?: string | null
          id?: string
          is_sample?: boolean
          name?: string
          organisation_id?: string
          owner_id?: string | null
          state?: Database["public"]["Enums"]["entity_state"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "portfolios_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portfolios_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "portfolios_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          closed_at: string | null
          created_at: string
          display_name: string
          email: string
          id: string
          last_organisation_id: string | null
          preferences: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          closed_at?: string | null
          created_at?: string
          display_name: string
          email: string
          id: string
          last_organisation_id?: string | null
          preferences?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          avatar_path?: string | null
          closed_at?: string | null
          created_at?: string
          display_name?: string
          email?: string
          id?: string
          last_organisation_id?: string | null
          preferences?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_last_organisation_id_fkey"
            columns: ["last_organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      programme_assurance_ratings: {
        Row: {
          created_at: string
          created_by: string | null
          forum_id: string | null
          id: string
          is_sample: boolean
          organisation_id: string
          programme_id: string
          rated_on: string
          rating: string
          rating_scheme_id: string | null
          rationale: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          forum_id?: string | null
          id?: string
          is_sample?: boolean
          organisation_id: string
          programme_id: string
          rated_on?: string
          rating: string
          rating_scheme_id?: string | null
          rationale?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          forum_id?: string | null
          id?: string
          is_sample?: boolean
          organisation_id?: string
          programme_id?: string
          rated_on?: string
          rating?: string
          rating_scheme_id?: string | null
          rationale?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "programme_assurance_ratings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programme_assurance_ratings_forum_id_organisation_id_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "programme_assurance_ratings_forum_id_organisation_id_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "programme_assurance_ratings_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "programme_assurance_ratings_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "programme_assurance_ratings_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "programme_assurance_ratings_rating_scheme_id_fkey"
            columns: ["rating_scheme_id"]
            isOneToOne: false
            referencedRelation: "rating_schemes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programme_assurance_ratings_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      programme_contributions: {
        Row: {
          contributed_at: string
          contributed_by: string | null
          host_organisation_id: string
          host_programme_id: string
          id: string
          organisation_id: string
          project_id: string
          withdrawn_at: string | null
          withdrawn_by: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          contributed_at?: string
          contributed_by?: string | null
          host_organisation_id: string
          host_programme_id: string
          id?: string
          organisation_id: string
          project_id: string
          withdrawn_at?: string | null
          withdrawn_by?: string | null
          workspace_id: string
        }
        Update: {
          contributed_at?: string
          contributed_by?: string | null
          host_organisation_id?: string
          host_programme_id?: string
          id?: string
          organisation_id?: string
          project_id?: string
          withdrawn_at?: string | null
          withdrawn_by?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "programme_contributions_contributed_by_fkey"
            columns: ["contributed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programme_contributions_host_organisation_id_fkey"
            columns: ["host_organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programme_contributions_host_programme_id_fkey"
            columns: ["host_programme_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programme_contributions_host_programme_id_fkey"
            columns: ["host_programme_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id"]
          },
          {
            foreignKeyName: "programme_contributions_host_programme_id_fkey"
            columns: ["host_programme_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id"]
          },
          {
            foreignKeyName: "programme_contributions_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programme_contributions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "programme_contributions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "programme_contributions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "programme_contributions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "programme_contributions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "programme_contributions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "programme_contributions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "programme_contributions_withdrawn_by_fkey"
            columns: ["withdrawn_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programme_contributions_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      programme_health_current: {
        Row: {
          benefit: Database["public"]["Enums"]["health"] | null
          benefit_reason: string | null
          computed_at: string
          computed_overall: Database["public"]["Enums"]["health"] | null
          forecast_basis: string | null
          forecast_finish_date: string | null
          is_overridden: boolean | null
          organisation_id: string
          overall: Database["public"]["Enums"]["health"] | null
          portfolio_id: string | null
          programme_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          benefit?: Database["public"]["Enums"]["health"] | null
          benefit_reason?: string | null
          computed_at?: string
          computed_overall?: Database["public"]["Enums"]["health"] | null
          forecast_basis?: string | null
          forecast_finish_date?: string | null
          is_overridden?: boolean | null
          organisation_id: string
          overall?: Database["public"]["Enums"]["health"] | null
          portfolio_id?: string | null
          programme_id: string
          workspace_id: string
        }
        Update: {
          benefit?: Database["public"]["Enums"]["health"] | null
          benefit_reason?: string | null
          computed_at?: string
          computed_overall?: Database["public"]["Enums"]["health"] | null
          forecast_basis?: string | null
          forecast_finish_date?: string | null
          is_overridden?: boolean | null
          organisation_id?: string
          overall?: Database["public"]["Enums"]["health"] | null
          portfolio_id?: string | null
          programme_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "programme_health_current_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "programme_health_current_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "programme_health_current_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "programme_health_current_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      programme_office_notes: {
        Row: {
          created_at: string
          note: string
          organisation_id: string
          programme_id: string
          updated_at: string
          updated_by: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          note?: string
          organisation_id: string
          programme_id: string
          updated_at?: string
          updated_by?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          note?: string
          organisation_id?: string
          programme_id?: string
          updated_at?: string
          updated_by?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "programme_office_notes_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programme_office_notes_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "programme_office_notes_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "programme_office_notes_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "programme_office_notes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programme_office_notes_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      programmes: {
        Row: {
          archived_at: string | null
          budget: number
          closed_reason: string | null
          created_at: string
          created_by: string | null
          description: string | null
          finish_date: string | null
          health_override: Database["public"]["Enums"]["health"] | null
          health_override_reason: string | null
          id: string
          is_sample: boolean
          manager_id: string | null
          name: string
          organisation_id: string
          portfolio_id: string
          project_manager_id: string | null
          project_officer_id: string | null
          sponsor_id: string | null
          start_date: string | null
          state: Database["public"]["Enums"]["entity_state"]
          updated_at: string
          value_statement: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          budget?: number
          closed_reason?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          finish_date?: string | null
          health_override?: Database["public"]["Enums"]["health"] | null
          health_override_reason?: string | null
          id?: string
          is_sample?: boolean
          manager_id?: string | null
          name: string
          organisation_id: string
          portfolio_id: string
          project_manager_id?: string | null
          project_officer_id?: string | null
          sponsor_id?: string | null
          start_date?: string | null
          state?: Database["public"]["Enums"]["entity_state"]
          updated_at?: string
          value_statement?: string | null
          workspace_id: string
        }
        Update: {
          archived_at?: string | null
          budget?: number
          closed_reason?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          finish_date?: string | null
          health_override?: Database["public"]["Enums"]["health"] | null
          health_override_reason?: string | null
          id?: string
          is_sample?: boolean
          manager_id?: string | null
          name?: string
          organisation_id?: string
          portfolio_id?: string
          project_manager_id?: string | null
          project_officer_id?: string | null
          sponsor_id?: string | null
          start_date?: string | null
          state?: Database["public"]["Enums"]["entity_state"]
          updated_at?: string
          value_statement?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "programmes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programmes_manager_id_organisation_id_fkey"
            columns: ["manager_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "programmes_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "programmes_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "programmes_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "programmes_project_manager_id_organisation_id_fkey"
            columns: ["project_manager_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "programmes_project_officer_id_organisation_id_fkey"
            columns: ["project_officer_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "programmes_sponsor_id_organisation_id_fkey"
            columns: ["sponsor_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "programmes_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      project_buckets: {
        Row: {
          created_at: string
          created_by: string | null
          external_id: string | null
          id: string
          name: string
          organisation_id: string
          project_id: string
          sort_order: number
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          external_id?: string | null
          id?: string
          name: string
          organisation_id: string
          project_id: string
          sort_order?: number
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          external_id?: string | null
          id?: string
          name?: string
          organisation_id?: string
          project_id?: string
          sort_order?: number
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_buckets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_buckets_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "project_buckets_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_buckets_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_buckets_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_buckets_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_buckets_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_buckets_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "project_buckets_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      project_clinical_safety: {
        Row: {
          acceptable_rating: number
          applies: boolean
          created_at: string
          created_by: string | null
          cso_profile_id: string | null
          gate_enabled: boolean
          go_live_milestone_id: string | null
          id: string
          is_sample: boolean
          notes: string | null
          organisation_id: string
          project_id: string
          standard: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          acceptable_rating?: number
          applies?: boolean
          created_at?: string
          created_by?: string | null
          cso_profile_id?: string | null
          gate_enabled?: boolean
          go_live_milestone_id?: string | null
          id?: string
          is_sample?: boolean
          notes?: string | null
          organisation_id: string
          project_id: string
          standard?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          acceptable_rating?: number
          applies?: boolean
          created_at?: string
          created_by?: string | null
          cso_profile_id?: string | null
          gate_enabled?: boolean
          go_live_milestone_id?: string | null
          id?: string
          is_sample?: boolean
          notes?: string | null
          organisation_id?: string
          project_id?: string
          standard?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_clinical_safety_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_clinical_safety_go_live_milestone_id_project_id_fkey"
            columns: ["go_live_milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_go_live_milestone_id_project_id_fkey"
            columns: ["go_live_milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_milestones"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_go_live_milestone_id_project_id_fkey"
            columns: ["go_live_milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_project_gates"
            referencedColumns: ["milestone_id", "project_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_organisation_id_cso_profile_id_fkey"
            columns: ["organisation_id", "cso_profile_id"]
            isOneToOne: false
            referencedRelation: "organisation_members"
            referencedColumns: ["organisation_id", "profile_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      project_delivery_settings: {
        Row: {
          approach: string
          baseline_periods: number | null
          baseline_scope: number | null
          baseline_start: string | null
          created_at: string
          created_by: string | null
          estimate_defaults: NonNullable<Json>
          organisation_id: string
          plan_velocity: number | null
          project_id: string
          rag_tolerance_days: number
          sprint_length_days: number
          updated_at: string
          updated_by: string | null
          work_unit: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          approach?: string
          baseline_periods?: number | null
          baseline_scope?: number | null
          baseline_start?: string | null
          created_at?: string
          created_by?: string | null
          estimate_defaults?: NonNullable<Json>
          organisation_id: string
          plan_velocity?: number | null
          project_id: string
          rag_tolerance_days?: number
          sprint_length_days?: number
          updated_at?: string
          updated_by?: string | null
          work_unit?: string
          workspace_id: string
        }
        Update: {
          approach?: string
          baseline_periods?: number | null
          baseline_scope?: number | null
          baseline_start?: string | null
          created_at?: string
          created_by?: string | null
          estimate_defaults?: NonNullable<Json>
          organisation_id?: string
          plan_velocity?: number | null
          project_id?: string
          rag_tolerance_days?: number
          sprint_length_days?: number
          updated_at?: string
          updated_by?: string | null
          work_unit?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_delivery_settings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_delivery_settings_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "project_delivery_settings_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_delivery_settings_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_delivery_settings_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_delivery_settings_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_delivery_settings_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_delivery_settings_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "project_delivery_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_delivery_settings_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      project_health_current: {
        Row: {
          benefit: Database["public"]["Enums"]["health"] | null
          benefit_reason: string | null
          code: string | null
          computed_at: string
          computed_overall: Database["public"]["Enums"]["health"] | null
          declared: Database["public"]["Enums"]["health"] | null
          divergence_alert: boolean | null
          divergence_days: number | null
          divergence_kind: string | null
          divergence_since: string | null
          divergent: boolean | null
          divergent_prev_month_end: boolean | null
          effective_portfolio_id: string | null
          effort: Database["public"]["Enums"]["health"] | null
          evidenced: Database["public"]["Enums"]["health"] | null
          financial: Database["public"]["Enums"]["health"] | null
          finish_slip_health: Database["public"]["Enums"]["health"] | null
          finish_vs_baseline_days: number | null
          forecast_basis: string | null
          forecast_finish_date: string | null
          is_overridden: boolean | null
          issue: Database["public"]["Enums"]["health"] | null
          justification: string | null
          justification_at: string | null
          justification_author_id: string | null
          justified: boolean | null
          last_report_date: string | null
          latest_report_id: string | null
          milestones_after_baseline_finish: number | null
          next_report_due: string | null
          organisation_id: string
          overall: Database["public"]["Enums"]["health"] | null
          phase_index: number | null
          programme_id: string | null
          project_id: string
          report_overdue: boolean | null
          risk_score: number | null
          schedule: Database["public"]["Enums"]["health"] | null
          state: Database["public"]["Enums"]["project_state"] | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          benefit?: Database["public"]["Enums"]["health"] | null
          benefit_reason?: string | null
          code?: string | null
          computed_at?: string
          computed_overall?: Database["public"]["Enums"]["health"] | null
          declared?: Database["public"]["Enums"]["health"] | null
          divergence_alert?: boolean | null
          divergence_days?: number | null
          divergence_kind?: string | null
          divergence_since?: string | null
          divergent?: boolean | null
          divergent_prev_month_end?: boolean | null
          effective_portfolio_id?: string | null
          effort?: Database["public"]["Enums"]["health"] | null
          evidenced?: Database["public"]["Enums"]["health"] | null
          financial?: Database["public"]["Enums"]["health"] | null
          finish_slip_health?: Database["public"]["Enums"]["health"] | null
          finish_vs_baseline_days?: number | null
          forecast_basis?: string | null
          forecast_finish_date?: string | null
          is_overridden?: boolean | null
          issue?: Database["public"]["Enums"]["health"] | null
          justification?: string | null
          justification_at?: string | null
          justification_author_id?: string | null
          justified?: boolean | null
          last_report_date?: string | null
          latest_report_id?: string | null
          milestones_after_baseline_finish?: number | null
          next_report_due?: string | null
          organisation_id: string
          overall?: Database["public"]["Enums"]["health"] | null
          phase_index?: number | null
          programme_id?: string | null
          project_id: string
          report_overdue?: boolean | null
          risk_score?: number | null
          schedule?: Database["public"]["Enums"]["health"] | null
          state?: Database["public"]["Enums"]["project_state"] | null
          workspace_id: string
        }
        Update: {
          benefit?: Database["public"]["Enums"]["health"] | null
          benefit_reason?: string | null
          code?: string | null
          computed_at?: string
          computed_overall?: Database["public"]["Enums"]["health"] | null
          declared?: Database["public"]["Enums"]["health"] | null
          divergence_alert?: boolean | null
          divergence_days?: number | null
          divergence_kind?: string | null
          divergence_since?: string | null
          divergent?: boolean | null
          divergent_prev_month_end?: boolean | null
          effective_portfolio_id?: string | null
          effort?: Database["public"]["Enums"]["health"] | null
          evidenced?: Database["public"]["Enums"]["health"] | null
          financial?: Database["public"]["Enums"]["health"] | null
          finish_slip_health?: Database["public"]["Enums"]["health"] | null
          finish_vs_baseline_days?: number | null
          forecast_basis?: string | null
          forecast_finish_date?: string | null
          is_overridden?: boolean | null
          issue?: Database["public"]["Enums"]["health"] | null
          justification?: string | null
          justification_at?: string | null
          justification_author_id?: string | null
          justified?: boolean | null
          last_report_date?: string | null
          latest_report_id?: string | null
          milestones_after_baseline_finish?: number | null
          next_report_due?: string | null
          organisation_id?: string
          overall?: Database["public"]["Enums"]["health"] | null
          phase_index?: number | null
          programme_id?: string | null
          project_id?: string
          report_overdue?: boolean | null
          risk_score?: number | null
          schedule?: Database["public"]["Enums"]["health"] | null
          state?: Database["public"]["Enums"]["project_state"] | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_health_current_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "project_health_current_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_health_current_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_health_current_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_health_current_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_health_current_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_health_current_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "project_health_current_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      project_metric_history: {
        Row: {
          as_of: string
          created_at: string
          id: string
          metrics: NonNullable<Json>
          organisation_id: string
          project_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          as_of: string
          created_at?: string
          id?: string
          metrics: NonNullable<Json>
          organisation_id: string
          project_id: string
          workspace_id: string
        }
        Update: {
          as_of?: string
          created_at?: string
          id?: string
          metrics?: NonNullable<Json>
          organisation_id?: string
          project_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_metric_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "project_metric_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_metric_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_metric_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_metric_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_metric_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_metric_history_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "project_metric_history_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      project_plan_links: {
        Row: {
          created_at: string
          created_by: string | null
          health: Database["public"]["Enums"]["sync_health"]
          kind: Database["public"]["Enums"]["plan_kind"]
          last_sync_at: string | null
          mode: Database["public"]["Enums"]["sync_mode"]
          organisation_id: string
          plan_id: string
          project_id: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          health?: Database["public"]["Enums"]["sync_health"]
          kind: Database["public"]["Enums"]["plan_kind"]
          last_sync_at?: string | null
          mode?: Database["public"]["Enums"]["sync_mode"]
          organisation_id: string
          plan_id: string
          project_id: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          health?: Database["public"]["Enums"]["sync_health"]
          kind?: Database["public"]["Enums"]["plan_kind"]
          last_sync_at?: string | null
          mode?: Database["public"]["Enums"]["sync_mode"]
          organisation_id?: string
          plan_id?: string
          project_id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_plan_links_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_plan_links_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "project_plan_links_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_plan_links_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_plan_links_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_plan_links_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_plan_links_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_plan_links_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "project_plan_links_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      project_requests: {
        Row: {
          alignment: number | null
          appraisal_years: number | null
          created_at: string
          created_by: string | null
          estimated_benefit: number
          estimated_cost: number
          id: string
          organisation_id: string
          portfolio_id: string
          priority: Database["public"]["Enums"]["priority"]
          ref: string
          requester_id: string | null
          sponsor_id: string | null
          status: Database["public"]["Enums"]["request_status"]
          themes: string[]
          title: string
          updated_at: string
          whole_life_cost: number | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          alignment?: number | null
          appraisal_years?: number | null
          created_at?: string
          created_by?: string | null
          estimated_benefit?: number
          estimated_cost?: number
          id?: string
          organisation_id: string
          portfolio_id: string
          priority?: Database["public"]["Enums"]["priority"]
          ref: string
          requester_id?: string | null
          sponsor_id?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          themes?: string[]
          title: string
          updated_at?: string
          whole_life_cost?: number | null
          workspace_id: string
        }
        Update: {
          alignment?: number | null
          appraisal_years?: number | null
          created_at?: string
          created_by?: string | null
          estimated_benefit?: number
          estimated_cost?: number
          id?: string
          organisation_id?: string
          portfolio_id?: string
          priority?: Database["public"]["Enums"]["priority"]
          ref?: string
          requester_id?: string | null
          sponsor_id?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          themes?: string[]
          title?: string
          updated_at?: string
          whole_life_cost?: number | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_requests_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_requests_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "project_requests_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_requests_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_requests_requester_id_organisation_id_fkey"
            columns: ["requester_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "project_requests_sponsor_id_organisation_id_fkey"
            columns: ["sponsor_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "project_requests_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      project_shares: {
        Row: {
          access: string
          created_at: string
          created_by: string | null
          id: string
          organisation_id: string
          profile_id: string | null
          project_id: string
          target_workspace_id: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          access?: string
          created_at?: string
          created_by?: string | null
          id?: string
          organisation_id: string
          profile_id?: string | null
          project_id: string
          target_workspace_id?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          access?: string
          created_at?: string
          created_by?: string | null
          id?: string
          organisation_id?: string
          profile_id?: string | null
          project_id?: string
          target_workspace_id?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_shares_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_shares_organisation_id_profile_id_fkey"
            columns: ["organisation_id", "profile_id"]
            isOneToOne: false
            referencedRelation: "organisation_members"
            referencedColumns: ["organisation_id", "profile_id"]
          },
          {
            foreignKeyName: "project_shares_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "project_shares_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_shares_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_shares_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_shares_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_shares_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_shares_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "project_shares_target_workspace_id_organisation_id_fkey"
            columns: ["target_workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "project_shares_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      project_team_members: {
        Row: {
          allocated_effort_hours: number
          created_at: string
          created_by: string | null
          finish_date: string | null
          id: string
          organisation_id: string
          project_id: string
          resource_id: string
          role: Database["public"]["Enums"]["project_role"]
          start_date: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          allocated_effort_hours?: number
          created_at?: string
          created_by?: string | null
          finish_date?: string | null
          id?: string
          organisation_id: string
          project_id: string
          resource_id: string
          role: Database["public"]["Enums"]["project_role"]
          start_date?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          allocated_effort_hours?: number
          created_at?: string
          created_by?: string | null
          finish_date?: string | null
          id?: string
          organisation_id?: string
          project_id?: string
          resource_id?: string
          role?: Database["public"]["Enums"]["project_role"]
          start_date?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_team_members_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_team_members_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "project_team_members_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_team_members_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_team_members_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_team_members_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_team_members_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_team_members_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "project_team_members_resource_id_organisation_id_fkey"
            columns: ["resource_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "project_team_members_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      project_templates: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          name: string
          organisation_id: string
          task_buckets: string[]
          tier: Database["public"]["Enums"]["project_tier"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name: string
          organisation_id: string
          task_buckets?: string[]
          tier: Database["public"]["Enums"]["project_tier"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name?: string
          organisation_id?: string
          task_buckets?: string[]
          tier?: Database["public"]["Enums"]["project_tier"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_templates_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          actual: number
          archived_at: string | null
          baseline_finish_date: string | null
          benefits_summary: string | null
          budget: number
          business_case: string | null
          closed_reason: string | null
          code: string
          converted_from_request_id: string | null
          created_at: string
          created_by: string | null
          finish_date: string | null
          forecast: number
          health_override: Database["public"]["Enums"]["health"] | null
          health_override_reason: string | null
          id: string
          is_sample: boolean
          manager_id: string | null
          name: string
          organisation_id: string
          phase_id: string | null
          portfolio_id: string | null
          priority: Database["public"]["Enums"]["priority"]
          programme_id: string | null
          project_officer_id: string | null
          reporting_cadence: Database["public"]["Enums"]["reporting_cadence"]
          sponsor_id: string | null
          start_date: string | null
          state: Database["public"]["Enums"]["project_state"]
          task_source: Database["public"]["Enums"]["task_source"]
          tier: Database["public"]["Enums"]["project_tier"]
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          actual?: number
          archived_at?: string | null
          baseline_finish_date?: string | null
          benefits_summary?: string | null
          budget?: number
          business_case?: string | null
          closed_reason?: string | null
          code: string
          converted_from_request_id?: string | null
          created_at?: string
          created_by?: string | null
          finish_date?: string | null
          forecast?: number
          health_override?: Database["public"]["Enums"]["health"] | null
          health_override_reason?: string | null
          id?: string
          is_sample?: boolean
          manager_id?: string | null
          name: string
          organisation_id: string
          phase_id?: string | null
          portfolio_id?: string | null
          priority?: Database["public"]["Enums"]["priority"]
          programme_id?: string | null
          project_officer_id?: string | null
          reporting_cadence?: Database["public"]["Enums"]["reporting_cadence"]
          sponsor_id?: string | null
          start_date?: string | null
          state?: Database["public"]["Enums"]["project_state"]
          task_source?: Database["public"]["Enums"]["task_source"]
          tier?: Database["public"]["Enums"]["project_tier"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          actual?: number
          archived_at?: string | null
          baseline_finish_date?: string | null
          benefits_summary?: string | null
          budget?: number
          business_case?: string | null
          closed_reason?: string | null
          code?: string
          converted_from_request_id?: string | null
          created_at?: string
          created_by?: string | null
          finish_date?: string | null
          forecast?: number
          health_override?: Database["public"]["Enums"]["health"] | null
          health_override_reason?: string | null
          id?: string
          is_sample?: boolean
          manager_id?: string | null
          name?: string
          organisation_id?: string
          phase_id?: string | null
          portfolio_id?: string | null
          priority?: Database["public"]["Enums"]["priority"]
          programme_id?: string | null
          project_officer_id?: string | null
          reporting_cadence?: Database["public"]["Enums"]["reporting_cadence"]
          sponsor_id?: string | null
          start_date?: string | null
          state?: Database["public"]["Enums"]["project_state"]
          task_source?: Database["public"]["Enums"]["task_source"]
          tier?: Database["public"]["Enums"]["project_tier"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_converted_from_request_fkey"
            columns: ["converted_from_request_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "project_requests"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_manager_id_organisation_id_fkey"
            columns: ["manager_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "projects_phase_id_organisation_id_fkey"
            columns: ["phase_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "lifecycle_phases"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "projects_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_project_officer_id_organisation_id_fkey"
            columns: ["project_officer_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "projects_sponsor_id_organisation_id_fkey"
            columns: ["sponsor_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "projects_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      rating_schemes: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_assurance: boolean
          key: string
          levels: NonNullable<Json>
          name: string
          organisation_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_assurance?: boolean
          key: string
          levels: NonNullable<Json>
          name: string
          organisation_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_assurance?: boolean
          key?: string
          levels?: NonNullable<Json>
          name?: string
          organisation_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rating_schemes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rating_schemes_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      record_links: {
        Row: {
          attributes: Json | null
          created_at: string
          created_by: string | null
          from_id: string
          from_type: string
          id: string
          link_type: string
          organisation_id: string
          to_id: string
          to_type: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          attributes?: Json | null
          created_at?: string
          created_by?: string | null
          from_id: string
          from_type: string
          id?: string
          link_type: string
          organisation_id: string
          to_id: string
          to_type: string
          workspace_id: string
        }
        Update: {
          attributes?: Json | null
          created_at?: string
          created_by?: string | null
          from_id?: string
          from_type?: string
          id?: string
          link_type?: string
          organisation_id?: string
          to_id?: string
          to_type?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "record_links_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "record_links_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      report_approval_reminders: {
        Row: {
          created_at: string
          id: string
          organisation_id: string
          recipients: NonNullable<Json>
          remind_on: string
          report_id: string
          result: Json | null
          sent_at: string | null
          skipped_at: string | null
          submitted_at: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organisation_id: string
          recipients?: NonNullable<Json>
          remind_on: string
          report_id: string
          result?: Json | null
          sent_at?: string | null
          skipped_at?: string | null
          submitted_at: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          organisation_id?: string
          recipients?: NonNullable<Json>
          remind_on?: string
          report_id?: string
          result?: Json | null
          sent_at?: string | null
          skipped_at?: string | null
          submitted_at?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_approval_reminders_report_id_organisation_id_fkey"
            columns: ["report_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "report_approval_reminders_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      report_events: {
        Row: {
          actor: string | null
          created_at: string
          event: string
          id: number
          organisation_id: string
          payload: Json | null
          report_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          created_at?: string
          event: string
          id?: number
          organisation_id: string
          payload?: Json | null
          report_id: string
          workspace_id?: string | null
        }
        Update: {
          actor?: string | null
          created_at?: string
          event?: string
          id?: number
          organisation_id?: string
          payload?: Json | null
          report_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_events_actor_fkey"
            columns: ["actor"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_events_report_id_organisation_id_fkey"
            columns: ["report_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "report_events_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      report_inclusions: {
        Row: {
          created_at: string
          entity_id: string
          entity_type: string
          mode: string
          organisation_id: string
          pinned_by: string | null
          reasons: NonNullable<Json>
          report_id: string
          severity: number | null
          sort_order: number | null
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id: string
          entity_type?: string
          mode: string
          organisation_id: string
          pinned_by?: string | null
          reasons?: NonNullable<Json>
          report_id: string
          severity?: number | null
          sort_order?: number | null
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          entity_id?: string
          entity_type?: string
          mode?: string
          organisation_id?: string
          pinned_by?: string | null
          reasons?: NonNullable<Json>
          report_id?: string
          severity?: number | null
          sort_order?: number | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_inclusions_pinned_by_fkey"
            columns: ["pinned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_inclusions_report_id_organisation_id_fkey"
            columns: ["report_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "report_inclusions_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      report_metric_snapshots: {
        Row: {
          created_at: string
          entity_id: string
          entity_type: string
          metrics: NonNullable<Json>
          organisation_id: string
          report_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id: string
          entity_type: string
          metrics: NonNullable<Json>
          organisation_id: string
          report_id: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          entity_id?: string
          entity_type?: string
          metrics?: NonNullable<Json>
          organisation_id?: string
          report_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_metric_snapshots_report_id_organisation_id_fkey"
            columns: ["report_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "report_metric_snapshots_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      report_narratives: {
        Row: {
          block_instance_id: string
          body: NonNullable<Json>
          created_at: string
          entity_id: string | null
          id: string
          organisation_id: string
          report_id: string
          source: string
          updated_at: string
          updated_by: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          block_instance_id: string
          body: NonNullable<Json>
          created_at?: string
          entity_id?: string | null
          id?: string
          organisation_id: string
          report_id: string
          source?: string
          updated_at?: string
          updated_by?: string | null
          workspace_id?: string | null
        }
        Update: {
          block_instance_id?: string
          body?: NonNullable<Json>
          created_at?: string
          entity_id?: string | null
          id?: string
          organisation_id?: string
          report_id?: string
          source?: string
          updated_at?: string
          updated_by?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_narratives_report_id_organisation_id_fkey"
            columns: ["report_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "report_narratives_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_narratives_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      report_notifications: {
        Row: {
          created_at: string
          id: string
          kind: string
          organisation_id: string
          recipients: NonNullable<Json>
          report_id: string
          result: Json | null
          sent_at: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          organisation_id: string
          recipients?: NonNullable<Json>
          report_id: string
          result?: Json | null
          sent_at?: string | null
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          organisation_id?: string
          recipients?: NonNullable<Json>
          report_id?: string
          result?: Json | null
          sent_at?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_notifications_report_id_organisation_id_fkey"
            columns: ["report_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "report_notifications_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      report_snapshot_objects: {
        Row: {
          organisation_id: string
          report_id: string
          snapshot_id: string
          storage_path: string
          uploaded_at: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          organisation_id: string
          report_id: string
          snapshot_id: string
          storage_path: string
          uploaded_at?: string
          workspace_id?: string | null
        }
        Update: {
          organisation_id?: string
          report_id?: string
          snapshot_id?: string
          storage_path?: string
          uploaded_at?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_snapshot_objects_report_id_organisation_id_fkey"
            columns: ["report_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "report_snapshot_objects_snapshot_id_fkey"
            columns: ["snapshot_id"]
            isOneToOne: true
            referencedRelation: "report_snapshots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_snapshot_objects_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      report_snapshots: {
        Row: {
          block_instance_id: string
          block_key: string
          created_at: string
          data: NonNullable<Json>
          entity_id: string | null
          hidden_from_partners: boolean
          id: string
          metrics: Json | null
          organisation_id: string
          overflowed: boolean
          payload_bytes: number | null
          payload_sha256: string | null
          report_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          block_instance_id: string
          block_key: string
          created_at?: string
          data: NonNullable<Json>
          entity_id?: string | null
          hidden_from_partners?: boolean
          id?: string
          metrics?: Json | null
          organisation_id: string
          overflowed?: boolean
          payload_bytes?: number | null
          payload_sha256?: string | null
          report_id: string
          workspace_id?: string | null
        }
        Update: {
          block_instance_id?: string
          block_key?: string
          created_at?: string
          data?: NonNullable<Json>
          entity_id?: string | null
          hidden_from_partners?: boolean
          id?: string
          metrics?: Json | null
          organisation_id?: string
          overflowed?: boolean
          payload_bytes?: number | null
          payload_sha256?: string | null
          report_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_snapshots_report_id_organisation_id_fkey"
            columns: ["report_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "report_snapshots_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      report_templates: {
        Row: {
          archived_at: string | null
          blocks: NonNullable<Json>
          created_at: string
          created_by: string | null
          description: string | null
          forum_type: string | null
          id: string
          is_system: boolean
          name: string
          organisation_id: string | null
          rating_scheme_key: string | null
          risk_matrix_key: string | null
          scope_type: string
          selection_rules: NonNullable<Json>
          updated_at: string
          version: number
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          blocks?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          description?: string | null
          forum_type?: string | null
          id?: string
          is_system?: boolean
          name: string
          organisation_id?: string | null
          rating_scheme_key?: string | null
          risk_matrix_key?: string | null
          scope_type?: string
          selection_rules?: NonNullable<Json>
          updated_at?: string
          version?: number
          workspace_id?: string | null
        }
        Update: {
          archived_at?: string | null
          blocks?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          description?: string | null
          forum_type?: string | null
          id?: string
          is_system?: boolean
          name?: string
          organisation_id?: string | null
          rating_scheme_key?: string | null
          risk_matrix_key?: string | null
          scope_type?: string
          selection_rules?: NonNullable<Json>
          updated_at?: string
          version?: number
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_templates_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_templates_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      reports: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          as_at: string
          blocks: NonNullable<Json>
          created_at: string
          created_by: string | null
          forum_id: string | null
          id: string
          meeting_id: string | null
          organisation_id: string
          overall_rating: string | null
          overall_rating_rationale: string | null
          previous_report_id: string | null
          published_at: string | null
          published_by: string | null
          rating_scheme_id: string | null
          scope_entity_id: string | null
          scope_items: Json | null
          scope_type: string
          selection_rules: NonNullable<Json>
          status: Database["public"]["Enums"]["report_status"]
          submitted_at: string | null
          template_id: string | null
          template_version: number | null
          title: string
          updated_at: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          as_at: string
          blocks?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          forum_id?: string | null
          id?: string
          meeting_id?: string | null
          organisation_id: string
          overall_rating?: string | null
          overall_rating_rationale?: string | null
          previous_report_id?: string | null
          published_at?: string | null
          published_by?: string | null
          rating_scheme_id?: string | null
          scope_entity_id?: string | null
          scope_items?: Json | null
          scope_type: string
          selection_rules?: NonNullable<Json>
          status?: Database["public"]["Enums"]["report_status"]
          submitted_at?: string | null
          template_id?: string | null
          template_version?: number | null
          title: string
          updated_at?: string
          workspace_id?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          as_at?: string
          blocks?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          forum_id?: string | null
          id?: string
          meeting_id?: string | null
          organisation_id?: string
          overall_rating?: string | null
          overall_rating_rationale?: string | null
          previous_report_id?: string | null
          published_at?: string | null
          published_by?: string | null
          rating_scheme_id?: string | null
          scope_entity_id?: string | null
          scope_items?: Json | null
          scope_type?: string
          selection_rules?: NonNullable<Json>
          status?: Database["public"]["Enums"]["report_status"]
          submitted_at?: string | null
          template_id?: string | null
          template_version?: number | null
          title?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reports_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_forum_id_organisation_id_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "reports_forum_id_organisation_id_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "reports_meeting_id_organisation_id_fkey"
            columns: ["meeting_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "reports_meeting_id_organisation_id_fkey"
            columns: ["meeting_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_meetings"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "reports_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_previous_report_id_organisation_id_fkey"
            columns: ["previous_report_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "reports_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_rating_scheme_id_fkey"
            columns: ["rating_scheme_id"]
            isOneToOne: false
            referencedRelation: "rating_schemes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "report_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      request_benefit_drafts: {
        Row: {
          annual_value: number
          baseline: string | null
          category_id: string
          category_list: string
          classification: Database["public"]["Enums"]["benefit_classification"]
          created_at: string
          created_by: string | null
          id: string
          measure: string | null
          organisation_id: string
          owner_id: string | null
          request_id: string
          sort_order: number
          strategic_objective_id: string | null
          target: string | null
          title: string
          updated_at: string
          workspace_id: string
          years_counted: number
        }
        ComputedFields: never
        Insert: {
          annual_value?: number
          baseline?: string | null
          category_id: string
          category_list?: never
          classification: Database["public"]["Enums"]["benefit_classification"]
          created_at?: string
          created_by?: string | null
          id?: string
          measure?: string | null
          organisation_id: string
          owner_id?: string | null
          request_id: string
          sort_order?: number
          strategic_objective_id?: string | null
          target?: string | null
          title: string
          updated_at?: string
          workspace_id: string
          years_counted?: number
        }
        Update: {
          annual_value?: number
          baseline?: string | null
          category_id?: string
          category_list?: never
          classification?: Database["public"]["Enums"]["benefit_classification"]
          created_at?: string
          created_by?: string | null
          id?: string
          measure?: string | null
          organisation_id?: string
          owner_id?: string | null
          request_id?: string
          sort_order?: number
          strategic_objective_id?: string | null
          target?: string | null
          title?: string
          updated_at?: string
          workspace_id?: string
          years_counted?: number
        }
        Relationships: [
          {
            foreignKeyName: "request_benefit_drafts_category_id_organisation_id_categor_fkey"
            columns: ["category_id", "organisation_id", "category_list"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["id", "organisation_id", "list_key"]
          },
          {
            foreignKeyName: "request_benefit_drafts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_benefit_drafts_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "request_benefit_drafts_request_id_workspace_id_fkey"
            columns: ["request_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "project_requests"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "request_benefit_drafts_strategic_objective_id_workspace_id_fkey"
            columns: ["strategic_objective_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "strategic_objectives"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "request_benefit_drafts_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      resend_webhook_events: {
        Row: {
          email_id: string | null
          error: string | null
          id: string
          processed_at: string | null
          received_at: string
          type: string
        }
        ComputedFields: never
        Insert: {
          email_id?: string | null
          error?: string | null
          id: string
          processed_at?: string | null
          received_at?: string
          type: string
        }
        Update: {
          email_id?: string | null
          error?: string | null
          id?: string
          processed_at?: string | null
          received_at?: string
          type?: string
        }
        Relationships: []
      }
      resource_assignments: {
        Row: {
          booking_type: Database["public"]["Enums"]["booking_type"]
          created_at: string
          created_by: string | null
          finish_date: string
          hours_per_week: number
          id: string
          organisation_id: string
          project_id: string
          resource_id: string
          role: string | null
          start_date: string
          updated_at: string
          work_item_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          booking_type?: Database["public"]["Enums"]["booking_type"]
          created_at?: string
          created_by?: string | null
          finish_date: string
          hours_per_week: number
          id?: string
          organisation_id: string
          project_id: string
          resource_id: string
          role?: string | null
          start_date: string
          updated_at?: string
          work_item_id?: string | null
          workspace_id: string
        }
        Update: {
          booking_type?: Database["public"]["Enums"]["booking_type"]
          created_at?: string
          created_by?: string | null
          finish_date?: string
          hours_per_week?: number
          id?: string
          organisation_id?: string
          project_id?: string
          resource_id?: string
          role?: string | null
          start_date?: string
          updated_at?: string
          work_item_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_assignments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "resource_assignments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "resource_assignments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "resource_assignments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "resource_assignments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "resource_assignments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "resource_assignments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "resource_assignments_resource_id_organisation_id_fkey"
            columns: ["resource_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "resource_assignments_work_item_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_issued_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "resource_assignments_work_item_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "resource_assignments_work_item_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "resource_assignments_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      resource_leave: {
        Row: {
          created_at: string
          created_by: string | null
          finish_date: string
          id: string
          leave_type: Database["public"]["Enums"]["leave_type"]
          organisation_id: string
          resource_id: string
          start_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          finish_date: string
          id?: string
          leave_type?: Database["public"]["Enums"]["leave_type"]
          organisation_id: string
          resource_id: string
          start_date: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          finish_date?: string
          id?: string
          leave_type?: Database["public"]["Enums"]["leave_type"]
          organisation_id?: string
          resource_id?: string
          start_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_leave_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_leave_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_leave_resource_id_organisation_id_fkey"
            columns: ["resource_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      resource_skills: {
        Row: {
          level: number
          organisation_id: string
          resource_id: string
          skill_id: string
          skill_list: string
        }
        ComputedFields: never
        Insert: {
          level: number
          organisation_id: string
          resource_id: string
          skill_id: string
          skill_list?: never
        }
        Update: {
          level?: number
          organisation_id?: string
          resource_id?: string
          skill_id?: string
          skill_list?: never
        }
        Relationships: [
          {
            foreignKeyName: "resource_skills_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_skills_resource_id_organisation_id_fkey"
            columns: ["resource_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "resource_skills_skill_id_organisation_id_skill_list_fkey"
            columns: ["skill_id", "organisation_id", "skill_list"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["id", "organisation_id", "list_key"]
          },
        ]
      }
      resources: {
        Row: {
          bau_percentage: number | null
          contracted_hours_per_week: number | null
          created_at: string
          created_by: string | null
          email: string | null
          fte: number | null
          id: string
          is_active: boolean
          is_bookable: boolean
          is_placeholder: boolean
          job_title: string | null
          line_manager_id: string | null
          name: string
          needs_staffing: boolean
          organisation_id: string
          placeholder_role: string | null
          profile_id: string | null
          team_id: string | null
          team_list: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bau_percentage?: number | null
          contracted_hours_per_week?: number | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          fte?: number | null
          id?: string
          is_active?: boolean
          is_bookable?: boolean
          is_placeholder?: boolean
          job_title?: string | null
          line_manager_id?: string | null
          name: string
          needs_staffing?: boolean
          organisation_id: string
          placeholder_role?: string | null
          profile_id?: string | null
          team_id?: string | null
          team_list?: never
          updated_at?: string
        }
        Update: {
          bau_percentage?: number | null
          contracted_hours_per_week?: number | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          fte?: number | null
          id?: string
          is_active?: boolean
          is_bookable?: boolean
          is_placeholder?: boolean
          job_title?: string | null
          line_manager_id?: string | null
          name?: string
          needs_staffing?: boolean
          organisation_id?: string
          placeholder_role?: string | null
          profile_id?: string | null
          team_id?: string | null
          team_list?: never
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "resources_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resources_line_manager_id_organisation_id_fkey"
            columns: ["line_manager_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "resources_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resources_organisation_id_profile_id_fkey"
            columns: ["organisation_id", "profile_id"]
            isOneToOne: true
            referencedRelation: "organisation_members"
            referencedColumns: ["organisation_id", "profile_id"]
          },
          {
            foreignKeyName: "resources_team_id_organisation_id_team_list_fkey"
            columns: ["team_id", "organisation_id", "team_list"]
            isOneToOne: false
            referencedRelation: "lookup_values"
            referencedColumns: ["id", "organisation_id", "list_key"]
          },
        ]
      }
      risk_matrices: {
        Row: {
          bands: NonNullable<Json>
          consequence_levels: NonNullable<Json>
          created_at: string
          created_by: string | null
          id: string
          is_default: boolean
          key: string
          likelihood_levels: NonNullable<Json>
          name: string
          organisation_id: string | null
          score_lookup: Json | null
          score_method: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bands: NonNullable<Json>
          consequence_levels: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          id?: string
          is_default?: boolean
          key: string
          likelihood_levels: NonNullable<Json>
          name: string
          organisation_id?: string | null
          score_lookup?: Json | null
          score_method?: string
          updated_at?: string
        }
        Update: {
          bands?: NonNullable<Json>
          consequence_levels?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          id?: string
          is_default?: boolean
          key?: string
          likelihood_levels?: NonNullable<Json>
          name?: string
          organisation_id?: string | null
          score_lookup?: Json | null
          score_method?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "risk_matrices_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "risk_matrices_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      risks: {
        Row: {
          closed_at: string | null
          created_at: string
          created_by: string | null
          description: string | null
          escalated_at: string | null
          escalated_to_forum_id: string | null
          id: string
          impact: number
          is_sample: boolean
          organisation_id: string
          owner_id: string | null
          portfolio_id: string | null
          probability: number
          programme_id: string | null
          project_id: string | null
          ref: string
          response: Database["public"]["Enums"]["risk_response"]
          review_date: string | null
          risk_matrix_id: string | null
          score: number | null
          status: Database["public"]["Enums"]["open_closed"]
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          escalated_at?: string | null
          escalated_to_forum_id?: string | null
          id?: string
          impact: number
          is_sample?: boolean
          organisation_id: string
          owner_id?: string | null
          portfolio_id?: string | null
          probability: number
          programme_id?: string | null
          project_id?: string | null
          ref: string
          response?: Database["public"]["Enums"]["risk_response"]
          review_date?: string | null
          risk_matrix_id?: string | null
          score?: never
          status?: Database["public"]["Enums"]["open_closed"]
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          escalated_at?: string | null
          escalated_to_forum_id?: string | null
          id?: string
          impact?: number
          is_sample?: boolean
          organisation_id?: string
          owner_id?: string | null
          portfolio_id?: string | null
          probability?: number
          programme_id?: string | null
          project_id?: string | null
          ref?: string
          response?: Database["public"]["Enums"]["risk_response"]
          review_date?: string | null
          risk_matrix_id?: string | null
          score?: never
          status?: Database["public"]["Enums"]["open_closed"]
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "risks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "risks_escalated_forum_fkey"
            columns: ["escalated_to_forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "risks_escalated_forum_fkey"
            columns: ["escalated_to_forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "risks_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "risks_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "risks_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "risks_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "risks_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "risks_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "risks_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "risks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "risks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "risks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "risks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "risks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "risks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "risks_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "risks_risk_matrix_id_fkey"
            columns: ["risk_matrix_id"]
            isOneToOne: false
            referencedRelation: "risk_matrices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "risks_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      roadmap_item_collections: {
        Row: {
          collection_id: string
          organisation_id: string
          roadmap_item_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          collection_id: string
          organisation_id: string
          roadmap_item_id: string
          workspace_id: string
        }
        Update: {
          collection_id?: string
          organisation_id?: string
          roadmap_item_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_item_collections_collection_id_workspace_id_fkey"
            columns: ["collection_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_item_collections_roadmap_item_id_workspace_id_fkey"
            columns: ["roadmap_item_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "roadmap_items"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_item_collections_roadmap_item_id_workspace_id_fkey"
            columns: ["roadmap_item_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_roadmap_items"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_item_collections_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      roadmap_items: {
        Row: {
          created_at: string
          created_by: string | null
          finish_date: string | null
          health: Database["public"]["Enums"]["health"] | null
          id: string
          organisation_id: string
          owner_id: string | null
          priority: Database["public"]["Enums"]["priority"] | null
          progress: number | null
          project_id: string | null
          roadmap_id: string
          row_id: string
          sort_order: number
          start_date: string | null
          title: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          finish_date?: string | null
          health?: Database["public"]["Enums"]["health"] | null
          id?: string
          organisation_id: string
          owner_id?: string | null
          priority?: Database["public"]["Enums"]["priority"] | null
          progress?: number | null
          project_id?: string | null
          roadmap_id: string
          row_id: string
          sort_order?: number
          start_date?: string | null
          title?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          finish_date?: string | null
          health?: Database["public"]["Enums"]["health"] | null
          id?: string
          organisation_id?: string
          owner_id?: string | null
          priority?: Database["public"]["Enums"]["priority"] | null
          progress?: number | null
          project_id?: string | null
          roadmap_id?: string
          row_id?: string
          sort_order?: number
          start_date?: string | null
          title?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roadmap_items_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "roadmap_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_items_roadmap_id_workspace_id_fkey"
            columns: ["roadmap_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_items_row_id_roadmap_id_fkey"
            columns: ["row_id", "roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmap_rows"
            referencedColumns: ["id", "roadmap_id"]
          },
          {
            foreignKeyName: "roadmap_items_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      roadmap_key_dates: {
        Row: {
          created_at: string
          created_by: string | null
          date: string
          id: string
          milestone_id: string | null
          organisation_id: string
          owner_id: string | null
          roadmap_id: string
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          date: string
          id?: string
          milestone_id?: string | null
          organisation_id: string
          owner_id?: string | null
          roadmap_id: string
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          milestone_id?: string | null
          organisation_id?: string
          owner_id?: string | null
          roadmap_id?: string
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_key_dates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roadmap_key_dates_milestone_fkey"
            columns: ["milestone_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_key_dates_milestone_fkey"
            columns: ["milestone_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_milestones"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_key_dates_milestone_fkey"
            columns: ["milestone_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_gates"
            referencedColumns: ["milestone_id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_key_dates_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "roadmap_key_dates_roadmap_id_workspace_id_fkey"
            columns: ["roadmap_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_key_dates_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      roadmap_rows: {
        Row: {
          collection_id: string | null
          created_at: string
          created_by: string | null
          id: string
          name: string
          organisation_id: string
          programme_id: string | null
          roadmap_id: string
          sort_order: number
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          collection_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          organisation_id: string
          programme_id?: string | null
          roadmap_id: string
          sort_order?: number
          updated_at?: string
          workspace_id: string
        }
        Update: {
          collection_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          organisation_id?: string
          programme_id?: string | null
          roadmap_id?: string
          sort_order?: number
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_rows_collection_id_workspace_id_fkey"
            columns: ["collection_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_rows_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roadmap_rows_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_rows_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_rows_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_rows_roadmap_id_workspace_id_fkey"
            columns: ["roadmap_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_rows_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      roadmaps: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          name: string
          organisation_id: string
          owner_id: string | null
          portfolio_id: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name: string
          organisation_id: string
          owner_id?: string | null
          portfolio_id?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name?: string
          organisation_id?: string
          owner_id?: string | null
          portfolio_id?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roadmaps_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roadmaps_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "roadmaps_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmaps_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmaps_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmaps_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      saved_views: {
        Row: {
          board_key: string
          config: NonNullable<Json>
          created_at: string
          id: string
          is_default: boolean
          is_shared: boolean
          name: string
          organisation_id: string
          owner_id: string
          updated_at: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          board_key: string
          config: NonNullable<Json>
          created_at?: string
          id?: string
          is_default?: boolean
          is_shared?: boolean
          name: string
          organisation_id: string
          owner_id?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Update: {
          board_key?: string
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          is_default?: boolean
          is_shared?: boolean
          name?: string
          organisation_id?: string
          owner_id?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "saved_views_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_views_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_views_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      sprint_commitments: {
        Row: {
          added_after_start: boolean
          committed_at: string
          organisation_id: string
          project_id: string
          removed_at: string | null
          sprint_id: string
          units_at_start: number
          work_item_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          added_after_start?: boolean
          committed_at?: string
          organisation_id: string
          project_id: string
          removed_at?: string | null
          sprint_id: string
          units_at_start?: number
          work_item_id: string
          workspace_id: string
        }
        Update: {
          added_after_start?: boolean
          committed_at?: string
          organisation_id?: string
          project_id?: string
          removed_at?: string | null
          sprint_id?: string
          units_at_start?: number
          work_item_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sprint_commitments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_commitments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_commitments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_commitments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_commitments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_commitments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_commitments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_commitments_sprint_id_project_id_fkey"
            columns: ["sprint_id", "project_id"]
            isOneToOne: false
            referencedRelation: "sprints"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "sprint_commitments_sprint_id_project_id_fkey"
            columns: ["sprint_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_sprint_velocity"
            referencedColumns: ["sprint_id", "project_id"]
          },
          {
            foreignKeyName: "sprint_commitments_work_item_id_project_id_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_issued_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "sprint_commitments_work_item_id_project_id_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "sprint_commitments_work_item_id_project_id_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "sprint_commitments_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      sprint_daily_snapshots: {
        Row: {
          captured_at: string
          done_items: number
          done_units: number
          organisation_id: string
          project_id: string
          scope_items: number
          scope_units: number
          snapshot_date: string
          sprint_done_units: number | null
          sprint_id: string | null
          sprint_scope_units: number | null
          todo_units: number
          wip_items: number
          wip_units: number
          work_unit: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          done_items: number
          done_units: number
          organisation_id: string
          project_id: string
          scope_items: number
          scope_units: number
          snapshot_date: string
          sprint_done_units?: number | null
          sprint_id?: string | null
          sprint_scope_units?: number | null
          todo_units: number
          wip_items: number
          wip_units: number
          work_unit: string
          workspace_id: string
        }
        Update: {
          captured_at?: string
          done_items?: number
          done_units?: number
          organisation_id?: string
          project_id?: string
          scope_items?: number
          scope_units?: number
          snapshot_date?: string
          sprint_done_units?: number | null
          sprint_id?: string | null
          sprint_scope_units?: number | null
          todo_units?: number
          wip_items?: number
          wip_units?: number
          work_unit?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sprint_daily_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_daily_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_daily_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_daily_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_daily_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_daily_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_daily_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_daily_snapshots_sprint_id_project_id_fkey"
            columns: ["sprint_id", "project_id"]
            isOneToOne: false
            referencedRelation: "sprints"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "sprint_daily_snapshots_sprint_id_project_id_fkey"
            columns: ["sprint_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_sprint_velocity"
            referencedColumns: ["sprint_id", "project_id"]
          },
          {
            foreignKeyName: "sprint_daily_snapshots_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      sprints: {
        Row: {
          added_units: number | null
          capacity_units: number | null
          closed_at: string | null
          closed_by: string | null
          committed_units: number | null
          completed_units: number | null
          created_at: string
          created_by: string | null
          end_date: string
          goal: string | null
          id: string
          name: string
          organisation_id: string
          project_id: string
          removed_units: number | null
          start_date: string
          started_at: string | null
          started_by: string | null
          state: Database["public"]["Enums"]["sprint_state"]
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          added_units?: number | null
          capacity_units?: number | null
          closed_at?: string | null
          closed_by?: string | null
          committed_units?: number | null
          completed_units?: number | null
          created_at?: string
          created_by?: string | null
          end_date: string
          goal?: string | null
          id?: string
          name: string
          organisation_id: string
          project_id: string
          removed_units?: number | null
          start_date: string
          started_at?: string | null
          started_by?: string | null
          state?: Database["public"]["Enums"]["sprint_state"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          added_units?: number | null
          capacity_units?: number | null
          closed_at?: string | null
          closed_by?: string | null
          committed_units?: number | null
          completed_units?: number | null
          created_at?: string
          created_by?: string | null
          end_date?: string
          goal?: string | null
          id?: string
          name?: string
          organisation_id?: string
          project_id?: string
          removed_units?: number | null
          start_date?: string
          started_at?: string | null
          started_by?: string | null
          state?: Database["public"]["Enums"]["sprint_state"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sprints_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sprints_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sprints_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "sprints_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprints_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprints_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprints_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprints_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprints_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "sprints_started_by_fkey"
            columns: ["started_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sprints_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      status_report_decisions: {
        Row: {
          created_at: string
          created_by: string | null
          decision_id: string
          organisation_id: string
          project_id: string
          sort_order: number
          status_report_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          decision_id: string
          organisation_id: string
          project_id: string
          sort_order?: number
          status_report_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          decision_id?: string
          organisation_id?: string
          project_id?: string
          sort_order?: number
          status_report_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "status_report_decisions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "status_report_decisions_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "status_report_decisions_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "status_report_decisions_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["pending_successor_id", "workspace_id"]
          },
          {
            foreignKeyName: "status_report_decisions_decision_id_workspace_id_fkey"
            columns: ["decision_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["superseded_by_id", "workspace_id"]
          },
          {
            foreignKeyName: "status_report_decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "status_report_decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "status_report_decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "status_report_decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "status_report_decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "status_report_decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "status_report_decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "status_report_decisions_status_report_id_project_id_fkey"
            columns: ["status_report_id", "project_id"]
            isOneToOne: false
            referencedRelation: "status_reports"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "status_report_decisions_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      status_reports: {
        Row: {
          accomplished: string | null
          ai_draft: Json | null
          comments: string | null
          created_at: string
          created_by: string | null
          decisions_needed: string | null
          declared_benefit: Database["public"]["Enums"]["health"]
          effort: Database["public"]["Enums"]["health"]
          evidenced_benefit: Database["public"]["Enums"]["health"] | null
          evidenced_effort: Database["public"]["Enums"]["health"] | null
          evidenced_financial: Database["public"]["Enums"]["health"] | null
          evidenced_issue: Database["public"]["Enums"]["health"] | null
          evidenced_overall: Database["public"]["Enums"]["health"] | null
          evidenced_schedule: Database["public"]["Enums"]["health"] | null
          financial: Database["public"]["Enums"]["health"]
          id: string
          is_sample: boolean
          issue: Database["public"]["Enums"]["health"]
          organisation_id: string
          overall: Database["public"]["Enums"]["health"]
          override_reasons: NonNullable<Json>
          planned: string | null
          project_id: string
          ref: string
          reporting_date: string
          schedule: Database["public"]["Enums"]["health"]
          source: string
          status: Database["public"]["Enums"]["status_report_status"]
          submitted_at: string | null
          submitter_id: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          accomplished?: string | null
          ai_draft?: Json | null
          comments?: string | null
          created_at?: string
          created_by?: string | null
          decisions_needed?: string | null
          declared_benefit?: Database["public"]["Enums"]["health"]
          effort?: Database["public"]["Enums"]["health"]
          evidenced_benefit?: Database["public"]["Enums"]["health"] | null
          evidenced_effort?: Database["public"]["Enums"]["health"] | null
          evidenced_financial?: Database["public"]["Enums"]["health"] | null
          evidenced_issue?: Database["public"]["Enums"]["health"] | null
          evidenced_overall?: Database["public"]["Enums"]["health"] | null
          evidenced_schedule?: Database["public"]["Enums"]["health"] | null
          financial?: Database["public"]["Enums"]["health"]
          id?: string
          is_sample?: boolean
          issue?: Database["public"]["Enums"]["health"]
          organisation_id: string
          overall?: Database["public"]["Enums"]["health"]
          override_reasons?: NonNullable<Json>
          planned?: string | null
          project_id: string
          ref: string
          reporting_date: string
          schedule?: Database["public"]["Enums"]["health"]
          source?: string
          status?: Database["public"]["Enums"]["status_report_status"]
          submitted_at?: string | null
          submitter_id?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          accomplished?: string | null
          ai_draft?: Json | null
          comments?: string | null
          created_at?: string
          created_by?: string | null
          decisions_needed?: string | null
          declared_benefit?: Database["public"]["Enums"]["health"]
          effort?: Database["public"]["Enums"]["health"]
          evidenced_benefit?: Database["public"]["Enums"]["health"] | null
          evidenced_effort?: Database["public"]["Enums"]["health"] | null
          evidenced_financial?: Database["public"]["Enums"]["health"] | null
          evidenced_issue?: Database["public"]["Enums"]["health"] | null
          evidenced_overall?: Database["public"]["Enums"]["health"] | null
          evidenced_schedule?: Database["public"]["Enums"]["health"] | null
          financial?: Database["public"]["Enums"]["health"]
          id?: string
          is_sample?: boolean
          issue?: Database["public"]["Enums"]["health"]
          organisation_id?: string
          overall?: Database["public"]["Enums"]["health"]
          override_reasons?: NonNullable<Json>
          planned?: string | null
          project_id?: string
          ref?: string
          reporting_date?: string
          schedule?: Database["public"]["Enums"]["health"]
          source?: string
          status?: Database["public"]["Enums"]["status_report_status"]
          submitted_at?: string | null
          submitter_id?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "status_reports_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "status_reports_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "status_reports_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "status_reports_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "status_reports_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "status_reports_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "status_reports_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "status_reports_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "status_reports_submitter_id_organisation_id_fkey"
            columns: ["submitter_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "status_reports_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      strategic_objectives: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          organisation_id: string
          owner_id: string | null
          portfolio_id: string
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          organisation_id: string
          owner_id?: string | null
          portfolio_id: string
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          organisation_id?: string
          owner_id?: string | null
          portfolio_id?: string
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strategic_objectives_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strategic_objectives_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "strategic_objectives_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "strategic_objectives_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "strategic_objectives_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "strategic_objectives_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      strategic_risk_actions: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string | null
          due_date: string | null
          id: string
          notes: string | null
          organisation_id: string
          owner_id: string | null
          status: string
          strategic_risk_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          id?: string
          notes?: string | null
          organisation_id: string
          owner_id?: string | null
          status?: string
          strategic_risk_id: string
          title: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          id?: string
          notes?: string | null
          organisation_id?: string
          owner_id?: string | null
          status?: string
          strategic_risk_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "strategic_risk_actions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strategic_risk_actions_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "strategic_risk_actions_strategic_risk_id_organisation_id_fkey"
            columns: ["strategic_risk_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "strategic_risks"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "strategic_risk_actions_strategic_risk_id_organisation_id_fkey"
            columns: ["strategic_risk_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_strategic_risks"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      strategic_risk_scores: {
        Row: {
          consequence: number
          id: string
          likelihood: number
          organisation_id: string
          recorded_at: string
          recorded_by: string | null
          risk_matrix_id: string | null
          score: number | null
          strategic_risk_id: string
        }
        ComputedFields: never
        Insert: {
          consequence: number
          id?: string
          likelihood: number
          organisation_id: string
          recorded_at?: string
          recorded_by?: string | null
          risk_matrix_id?: string | null
          score?: number | null
          strategic_risk_id: string
        }
        Update: {
          consequence?: number
          id?: string
          likelihood?: number
          organisation_id?: string
          recorded_at?: string
          recorded_by?: string | null
          risk_matrix_id?: string | null
          score?: number | null
          strategic_risk_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strategic_risk_scores_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strategic_risk_scores_risk_matrix_id_fkey"
            columns: ["risk_matrix_id"]
            isOneToOne: false
            referencedRelation: "risk_matrices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strategic_risk_scores_strategic_risk_id_organisation_id_fkey"
            columns: ["strategic_risk_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "strategic_risks"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "strategic_risk_scores_strategic_risk_id_organisation_id_fkey"
            columns: ["strategic_risk_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_strategic_risks"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      strategic_risks: {
        Row: {
          appetite_score: number | null
          assurance_first_line: string | null
          assurance_rating: string | null
          assurance_second_line: string | null
          assurance_third_line: string | null
          closed_at: string | null
          created_at: string
          created_by: string | null
          current_consequence: number
          current_likelihood: number
          description: string | null
          executive_lead_id: string | null
          gaps_in_assurance: string | null
          gaps_in_control: string | null
          id: string
          initial_consequence: number | null
          initial_likelihood: number | null
          is_sample: boolean
          key_controls: string | null
          lead_forum_id: string | null
          organisation_id: string
          rating_scheme_id: string | null
          ref: string
          review_date: string | null
          risk_appetite: string | null
          risk_matrix_id: string | null
          status: string
          strategic_objective_id: string | null
          target_consequence: number | null
          target_likelihood: number | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appetite_score?: number | null
          assurance_first_line?: string | null
          assurance_rating?: string | null
          assurance_second_line?: string | null
          assurance_third_line?: string | null
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          current_consequence: number
          current_likelihood: number
          description?: string | null
          executive_lead_id?: string | null
          gaps_in_assurance?: string | null
          gaps_in_control?: string | null
          id?: string
          initial_consequence?: number | null
          initial_likelihood?: number | null
          is_sample?: boolean
          key_controls?: string | null
          lead_forum_id?: string | null
          organisation_id: string
          rating_scheme_id?: string | null
          ref: string
          review_date?: string | null
          risk_appetite?: string | null
          risk_matrix_id?: string | null
          status?: string
          strategic_objective_id?: string | null
          target_consequence?: number | null
          target_likelihood?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          appetite_score?: number | null
          assurance_first_line?: string | null
          assurance_rating?: string | null
          assurance_second_line?: string | null
          assurance_third_line?: string | null
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          current_consequence?: number
          current_likelihood?: number
          description?: string | null
          executive_lead_id?: string | null
          gaps_in_assurance?: string | null
          gaps_in_control?: string | null
          id?: string
          initial_consequence?: number | null
          initial_likelihood?: number | null
          is_sample?: boolean
          key_controls?: string | null
          lead_forum_id?: string | null
          organisation_id?: string
          rating_scheme_id?: string | null
          ref?: string
          review_date?: string | null
          risk_appetite?: string | null
          risk_matrix_id?: string | null
          status?: string
          strategic_objective_id?: string | null
          target_consequence?: number | null
          target_likelihood?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "strategic_risks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strategic_risks_executive_lead_id_organisation_id_fkey"
            columns: ["executive_lead_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "strategic_risks_lead_forum_id_organisation_id_fkey"
            columns: ["lead_forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "strategic_risks_lead_forum_id_organisation_id_fkey"
            columns: ["lead_forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "strategic_risks_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strategic_risks_rating_scheme_id_fkey"
            columns: ["rating_scheme_id"]
            isOneToOne: false
            referencedRelation: "rating_schemes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strategic_risks_risk_matrix_id_fkey"
            columns: ["risk_matrix_id"]
            isOneToOne: false
            referencedRelation: "risk_matrices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strategic_risks_strategic_objective_id_fkey"
            columns: ["strategic_objective_id"]
            isOneToOne: false
            referencedRelation: "strategic_objectives"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_webhook_events: {
        Row: {
          error: string | null
          id: string
          processed_at: string | null
          received_at: string
          type: string
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          id: string
          processed_at?: string | null
          received_at?: string
          type: string
        }
        Update: {
          error?: string | null
          id?: string
          processed_at?: string | null
          received_at?: string
          type?: string
        }
        Relationships: []
      }
      sync_conflicts: {
        Row: {
          changed_in_planner_by: string | null
          created_at: string
          created_by: string | null
          field: string
          id: string
          occurred_at: string
          organisation_id: string
          our_value: string | null
          planner_value: string | null
          project_id: string
          resolution: Database["public"]["Enums"]["conflict_resolution"] | null
          task: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          changed_in_planner_by?: string | null
          created_at?: string
          created_by?: string | null
          field: string
          id?: string
          occurred_at?: string
          organisation_id: string
          our_value?: string | null
          planner_value?: string | null
          project_id: string
          resolution?: Database["public"]["Enums"]["conflict_resolution"] | null
          task: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          changed_in_planner_by?: string | null
          created_at?: string
          created_by?: string | null
          field?: string
          id?: string
          occurred_at?: string
          organisation_id?: string
          our_value?: string | null
          planner_value?: string | null
          project_id?: string
          resolution?: Database["public"]["Enums"]["conflict_resolution"] | null
          task?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sync_conflicts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sync_conflicts_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_conflicts_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_conflicts_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_conflicts_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_conflicts_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_conflicts_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_conflicts_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_conflicts_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      sync_log: {
        Row: {
          id: string
          kind: Database["public"]["Enums"]["sync_log_kind"]
          message: string
          occurred_at: string
          organisation_id: string
          project_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          kind: Database["public"]["Enums"]["sync_log_kind"]
          message: string
          occurred_at?: string
          organisation_id: string
          project_id?: string | null
          workspace_id: string
        }
        Update: {
          id?: string
          kind?: Database["public"]["Enums"]["sync_log_kind"]
          message?: string
          occurred_at?: string
          organisation_id?: string
          project_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sync_log_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_log_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_log_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_log_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_log_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_log_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_log_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_log_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      sync_outbox: {
        Row: {
          attempts: number
          change: string
          created_at: string
          created_by: string | null
          id: string
          last_error: string | null
          organisation_id: string
          project_id: string
          queued_at: string
          queued_by_id: string | null
          status: Database["public"]["Enums"]["outbox_status"]
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          change: string
          created_at?: string
          created_by?: string | null
          id?: string
          last_error?: string | null
          organisation_id: string
          project_id: string
          queued_at?: string
          queued_by_id?: string | null
          status?: Database["public"]["Enums"]["outbox_status"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          attempts?: number
          change?: string
          created_at?: string
          created_by?: string | null
          id?: string
          last_error?: string | null
          organisation_id?: string
          project_id?: string
          queued_at?: string
          queued_by_id?: string | null
          status?: Database["public"]["Enums"]["outbox_status"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sync_outbox_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sync_outbox_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_outbox_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_outbox_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_outbox_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_outbox_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_outbox_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_outbox_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "sync_outbox_queued_by_id_fkey"
            columns: ["queued_by_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sync_outbox_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      terms_acceptances: {
        Row: {
          accepted_at: string
          id: string
          method: string
          organisation_id: string
          profile_id: string
          recorded_at: string
          terms_version: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          id?: string
          method: string
          organisation_id: string
          profile_id: string
          recorded_at?: string
          terms_version: string
        }
        Update: {
          accepted_at?: string
          id?: string
          method?: string
          organisation_id?: string
          profile_id?: string
          recorded_at?: string
          terms_version?: string
        }
        Relationships: [
          {
            foreignKeyName: "terms_acceptances_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "terms_acceptances_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_favourites: {
        Row: {
          created_at: string
          id: string
          organisation_id: string
          profile_id: string
          programme_id: string | null
          project_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organisation_id: string
          profile_id?: string
          programme_id?: string | null
          project_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          organisation_id?: string
          profile_id?: string
          programme_id?: string | null
          project_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_favourites_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_favourites_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_favourites_programme_id_fkey"
            columns: ["programme_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_favourites_programme_id_fkey"
            columns: ["programme_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id"]
          },
          {
            foreignKeyName: "user_favourites_programme_id_fkey"
            columns: ["programme_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id"]
          },
          {
            foreignKeyName: "user_favourites_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_favourites_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "user_favourites_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "user_favourites_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "user_favourites_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "user_favourites_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "user_favourites_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      work_item_assignees: {
        Row: {
          organisation_id: string
          project_id: string
          resource_id: string
          work_item_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          organisation_id: string
          project_id: string
          resource_id: string
          work_item_id: string
          workspace_id: string
        }
        Update: {
          organisation_id?: string
          project_id?: string
          resource_id?: string
          work_item_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_item_assignees_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_assignees_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_assignees_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_assignees_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_assignees_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_assignees_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_assignees_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_assignees_resource_id_organisation_id_fkey"
            columns: ["resource_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "work_item_assignees_work_item_id_project_id_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_issued_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_assignees_work_item_id_project_id_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_assignees_work_item_id_project_id_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_assignees_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      work_item_attachments: {
        Row: {
          created_at: string
          created_by: string | null
          file_name: string
          id: string
          organisation_id: string
          project_id: string
          size_bytes: number | null
          storage_path: string
          updated_at: string
          work_item_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          file_name: string
          id?: string
          organisation_id: string
          project_id: string
          size_bytes?: number | null
          storage_path: string
          updated_at?: string
          work_item_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          file_name?: string
          id?: string
          organisation_id?: string
          project_id?: string
          size_bytes?: number | null
          storage_path?: string
          updated_at?: string
          work_item_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_item_attachments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_item_attachments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_attachments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_attachments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_attachments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_attachments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_attachments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_attachments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_attachments_work_item_id_project_id_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_issued_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_attachments_work_item_id_project_id_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_attachments_work_item_id_project_id_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_attachments_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      work_item_checklist_items: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_done: boolean
          label: string
          organisation_id: string
          project_id: string
          sort_order: number
          updated_at: string
          work_item_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_done?: boolean
          label: string
          organisation_id: string
          project_id: string
          sort_order?: number
          updated_at?: string
          work_item_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_done?: boolean
          label?: string
          organisation_id?: string
          project_id?: string
          sort_order?: number
          updated_at?: string
          work_item_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_item_checklist_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_item_checklist_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_checklist_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_checklist_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_checklist_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_checklist_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_checklist_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_checklist_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_checklist_items_work_item_id_project_id_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_issued_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_checklist_items_work_item_id_project_id_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_checklist_items_work_item_id_project_id_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_checklist_items_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      work_item_events: {
        Row: {
          changed_at: string
          changed_by: string | null
          field: string
          id: string
          new_value: string | null
          old_value: string | null
          organisation_id: string
          project_id: string
          work_item_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          field: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          organisation_id: string
          project_id: string
          work_item_id: string
          workspace_id: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          field?: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          organisation_id?: string
          project_id?: string
          work_item_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_item_events_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_item_events_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_events_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_events_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_events_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_events_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_events_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_events_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_events_work_item_id_project_id_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_issued_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_events_work_item_id_project_id_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_events_work_item_id_project_id_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_events_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      work_item_links: {
        Row: {
          created_at: string
          link_type: string
          organisation_id: string
          predecessor_id: string
          project_id: string
          successor_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          link_type?: string
          organisation_id: string
          predecessor_id: string
          project_id: string
          successor_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          link_type?: string
          organisation_id?: string
          predecessor_id?: string
          project_id?: string
          successor_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_item_links_predecessor_id_project_id_fkey"
            columns: ["predecessor_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_issued_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_links_predecessor_id_project_id_fkey"
            columns: ["predecessor_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_links_predecessor_id_project_id_fkey"
            columns: ["predecessor_id", "project_id"]
            isOneToOne: false
            referencedRelation: "work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_links_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_links_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_links_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_links_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_links_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_links_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_links_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_links_successor_id_project_id_fkey"
            columns: ["successor_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_issued_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_links_successor_id_project_id_fkey"
            columns: ["successor_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_links_successor_id_project_id_fkey"
            columns: ["successor_id", "project_id"]
            isOneToOne: false
            referencedRelation: "work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_links_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      work_item_offers: {
        Row: {
          acknowledgement_due_date: string | null
          comment: string | null
          created_at: string
          created_by: string | null
          id: string
          issued_at: string
          issued_by: string
          issued_to: string
          organisation_id: string
          project_id: string
          proposed_date: string | null
          reminder_sent_at: string | null
          responded_at: string | null
          responded_by: string | null
          response: Database["public"]["Enums"]["offer_response"] | null
          work_item_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledgement_due_date?: string | null
          comment?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          issued_at?: string
          issued_by: string
          issued_to: string
          organisation_id: string
          project_id: string
          proposed_date?: string | null
          reminder_sent_at?: string | null
          responded_at?: string | null
          responded_by?: string | null
          response?: Database["public"]["Enums"]["offer_response"] | null
          work_item_id: string
          workspace_id: string
        }
        Update: {
          acknowledgement_due_date?: string | null
          comment?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          issued_at?: string
          issued_by?: string
          issued_to?: string
          organisation_id?: string
          project_id?: string
          proposed_date?: string | null
          reminder_sent_at?: string | null
          responded_at?: string | null
          responded_by?: string | null
          response?: Database["public"]["Enums"]["offer_response"] | null
          work_item_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_item_offers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_item_offers_issued_by_organisation_id_fkey"
            columns: ["issued_by", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "work_item_offers_issued_to_organisation_id_fkey"
            columns: ["issued_to", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "work_item_offers_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_offers_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_offers_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_offers_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_offers_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_offers_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_offers_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "work_item_offers_responded_by_fkey"
            columns: ["responded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_item_offers_work_item_id_project_id_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_issued_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_offers_work_item_id_project_id_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_offers_work_item_id_project_id_fkey"
            columns: ["work_item_id", "project_id"]
            isOneToOne: false
            referencedRelation: "work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_item_offers_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      work_items: {
        Row: {
          backlog_rank: number
          baseline_finish_date: string | null
          bucket_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          done_at: string | null
          effort_completed_hours: number | null
          estimated_effort_hours: number | null
          external_etag: string | null
          external_id: string | null
          external_source: Database["public"]["Enums"]["external_source"] | null
          finish_date: string | null
          id: string
          is_sample: boolean
          item_type: Database["public"]["Enums"]["work_item_type"]
          labels: string[]
          milestone_id: string | null
          organisation_id: string
          parent_id: string | null
          percent_complete: number | null
          priority: Database["public"]["Enums"]["priority"]
          project_id: string
          ref: string
          sprint_id: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["work_item_status"]
          status_category: Database["public"]["Enums"]["status_category"]
          story_points: number | null
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          backlog_rank?: number
          baseline_finish_date?: string | null
          bucket_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          done_at?: string | null
          effort_completed_hours?: number | null
          estimated_effort_hours?: number | null
          external_etag?: string | null
          external_id?: string | null
          external_source?:
            | Database["public"]["Enums"]["external_source"]
            | null
          finish_date?: string | null
          id?: string
          is_sample?: boolean
          item_type?: Database["public"]["Enums"]["work_item_type"]
          labels?: string[]
          milestone_id?: string | null
          organisation_id: string
          parent_id?: string | null
          percent_complete?: number | null
          priority?: Database["public"]["Enums"]["priority"]
          project_id: string
          ref: string
          sprint_id?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["work_item_status"]
          status_category?: never
          story_points?: number | null
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          backlog_rank?: number
          baseline_finish_date?: string | null
          bucket_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          done_at?: string | null
          effort_completed_hours?: number | null
          estimated_effort_hours?: number | null
          external_etag?: string | null
          external_id?: string | null
          external_source?:
            | Database["public"]["Enums"]["external_source"]
            | null
          finish_date?: string | null
          id?: string
          is_sample?: boolean
          item_type?: Database["public"]["Enums"]["work_item_type"]
          labels?: string[]
          milestone_id?: string | null
          organisation_id?: string
          parent_id?: string | null
          percent_complete?: number | null
          priority?: Database["public"]["Enums"]["priority"]
          project_id?: string
          ref?: string
          sprint_id?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["work_item_status"]
          status_category?: never
          story_points?: number | null
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_items_bucket_id_project_id_fkey"
            columns: ["bucket_id", "project_id"]
            isOneToOne: false
            referencedRelation: "project_buckets"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_items_milestone_id_project_id_fkey"
            columns: ["milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_items_milestone_id_project_id_fkey"
            columns: ["milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_milestones"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_items_milestone_id_project_id_fkey"
            columns: ["milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_project_gates"
            referencedColumns: ["milestone_id", "project_id"]
          },
          {
            foreignKeyName: "work_items_parent_id_project_id_fkey"
            columns: ["parent_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_issued_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_items_parent_id_project_id_fkey"
            columns: ["parent_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_items_parent_id_project_id_fkey"
            columns: ["parent_id", "project_id"]
            isOneToOne: false
            referencedRelation: "work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_sprint_fkey"
            columns: ["sprint_id", "project_id"]
            isOneToOne: false
            referencedRelation: "sprints"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_items_sprint_fkey"
            columns: ["sprint_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_sprint_velocity"
            referencedColumns: ["sprint_id", "project_id"]
          },
          {
            foreignKeyName: "work_items_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          created_at: string
          created_by: string | null
          organisation_id: string
          profile_id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          organisation_id: string
          profile_id: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          organisation_id?: string
          profile_id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_members_organisation_id_profile_id_fkey"
            columns: ["organisation_id", "profile_id"]
            isOneToOne: false
            referencedRelation: "organisation_members"
            referencedColumns: ["organisation_id", "profile_id"]
          },
          {
            foreignKeyName: "workspace_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_members_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      workspaces: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          name: string
          organisation_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name: string
          organisation_id: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name?: string
          organisation_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspaces_archived_by_fkey"
            columns: ["archived_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspaces_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspaces_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      v_benefit_period_values: {
        Row: {
          actual_fraction: number | null
          actual_value: number | null
          benefit_id: string | null
          finish_date: string | null
          idx: number | null
          n: number | null
          organisation_id: string | null
          period_id: string | null
          period_label: string | null
          planned_fraction: number | null
          start_date: string | null
          target_value: number | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "benefits_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_benefit_readiness: {
        Row: {
          benefit_id: string | null
          has_pathway: boolean | null
          needs_realisation_start: boolean | null
          organisation_id: string | null
          phase: string | null
          portfolio_id: string | null
          programme_id: string | null
          rag: Database["public"]["Enums"]["health"] | null
          realisation_start_date: string | null
          reason: string | null
          ref: string | null
          title: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "benefits_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "benefits_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefits_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefits_programme_id_portfolio_id_fkey"
            columns: ["programme_id", "portfolio_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "portfolio_id"]
          },
          {
            foreignKeyName: "benefits_programme_id_portfolio_id_fkey"
            columns: ["programme_id", "portfolio_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "portfolio_id"]
          },
          {
            foreignKeyName: "benefits_programme_id_portfolio_id_fkey"
            columns: ["programme_id", "portfolio_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "portfolio_id"]
          },
          {
            foreignKeyName: "benefits_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_benefit_realisation: {
        Row: {
          achieved_fraction: number | null
          attribution_total: number | null
          attribution_warning: boolean | null
          behind_profile: boolean | null
          benefit_id: string | null
          expected_fraction: number | null
          health: Database["public"]["Enums"]["health"] | null
          lifecycle_valid: boolean | null
          measurement_overdue: boolean | null
          next_measurement_due: string | null
          organisation_id: string | null
          portfolio_id: string | null
          programme_id: string | null
          realised_percent: number | null
          realised_value: number | null
          variance_percent: number | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "benefits_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "benefits_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefits_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "benefits_programme_id_portfolio_id_fkey"
            columns: ["programme_id", "portfolio_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "portfolio_id"]
          },
          {
            foreignKeyName: "benefits_programme_id_portfolio_id_fkey"
            columns: ["programme_id", "portfolio_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "portfolio_id"]
          },
          {
            foreignKeyName: "benefits_programme_id_portfolio_id_fkey"
            columns: ["programme_id", "portfolio_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "portfolio_id"]
          },
          {
            foreignKeyName: "benefits_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_capability_health: {
        Row: {
          awaiting_acceptance_past_target: boolean | null
          capability_id: string | null
          forecast_date: string | null
          is_complete: boolean | null
          organisation_id: string | null
          programme_id: string | null
          rag: Database["public"]["Enums"]["health"] | null
          reason: string | null
          slip_days: number | null
          status: Database["public"]["Enums"]["capability_status"] | null
          target_date: string | null
          title: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "capabilities_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "capabilities_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "capabilities_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "capabilities_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_clinical_safety_projects: {
        Row: {
          acceptable_rating: number | null
          applies: boolean | null
          blockers: string[] | null
          cso_name: string | null
          cso_profile_id: string | null
          documents: Json | null
          gate_enabled: boolean | null
          go_live_actual: string | null
          go_live_forecast: string | null
          go_live_milestone_id: string | null
          go_live_ref: string | null
          go_live_title: string | null
          id: string | null
          is_sample: boolean | null
          notes: string | null
          open_hazards: number | null
          organisation_id: string | null
          over_threshold: number | null
          phase_id: string | null
          project_code: string | null
          project_id: string | null
          project_name: string | null
          standard: string | null
          updated_at: string | null
          workspace_id: string | null
          worst_rating: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "project_clinical_safety_go_live_milestone_id_project_id_fkey"
            columns: ["go_live_milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_go_live_milestone_id_project_id_fkey"
            columns: ["go_live_milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_milestones"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_go_live_milestone_id_project_id_fkey"
            columns: ["go_live_milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_project_gates"
            referencedColumns: ["milestone_id", "project_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_organisation_id_cso_profile_id_fkey"
            columns: ["organisation_id", "cso_profile_id"]
            isOneToOne: false
            referencedRelation: "organisation_members"
            referencedColumns: ["organisation_id", "profile_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "project_clinical_safety_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_decisions: {
        Row: {
          can_record: boolean | null
          can_write: boolean | null
          chosen_option_id: string | null
          context: string | null
          created_at: string | null
          created_by: string | null
          days_overdue: number | null
          decided_by_forum_id: string | null
          decided_by_resource_id: string | null
          decision_date: string | null
          decision_maker_id: string | null
          deferral_count: number | null
          evidence_link: string | null
          forum_id: string | null
          forum_list: string | null
          id: string | null
          impact_benefits: boolean | null
          impact_benefits_note: string | null
          impact_cost: boolean | null
          impact_cost_note: string | null
          impact_scope: boolean | null
          impact_scope_note: string | null
          impact_time: boolean | null
          impact_time_note: string | null
          last_deferred_on: string | null
          needed_by_before_papers_deadline: boolean | null
          needed_by_date: string | null
          organisation_id: string | null
          overdue: boolean | null
          papers_deadline_passed: boolean | null
          pending_successor_id: string | null
          pending_successor_ref: string | null
          portfolio_id: string | null
          programme_id: string | null
          project_id: string | null
          rationale: string | null
          recorded_at: string | null
          recorded_by: string | null
          ref: string | null
          status: Database["public"]["Enums"]["decision_status"] | null
          superseded_by_id: string | null
          superseded_by_ref: string | null
          superseded_by_status:
            | Database["public"]["Enums"]["decision_status"]
            | null
          supersedes_id: string | null
          target_meeting_after_needed_by: boolean | null
          target_meeting_date: string | null
          target_meeting_id: string | null
          target_meeting_status:
            | Database["public"]["Enums"]["meeting_status"]
            | null
          target_papers_deadline: string | null
          title: string | null
          today: string | null
          updated_at: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "decisions_chosen_option_fkey"
            columns: ["chosen_option_id", "id"]
            isOneToOne: false
            referencedRelation: "decision_options"
            referencedColumns: ["id", "decision_id"]
          },
          {
            foreignKeyName: "decisions_chosen_option_fkey"
            columns: ["chosen_option_id", "pending_successor_id"]
            isOneToOne: false
            referencedRelation: "decision_options"
            referencedColumns: ["id", "decision_id"]
          },
          {
            foreignKeyName: "decisions_chosen_option_fkey"
            columns: ["chosen_option_id", "superseded_by_id"]
            isOneToOne: false
            referencedRelation: "decision_options"
            referencedColumns: ["id", "decision_id"]
          },
          {
            foreignKeyName: "decisions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "decisions_decided_by_forum_id_forums_fkey"
            columns: ["decided_by_forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decisions_decided_by_forum_id_forums_fkey"
            columns: ["decided_by_forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decisions_decided_by_resource_fkey"
            columns: ["decided_by_resource_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decisions_decision_maker_id_organisation_id_fkey"
            columns: ["decision_maker_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decisions_forum_id_forums_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decisions_forum_id_forums_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decisions_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "decisions_supersedes_id_workspace_id_fkey"
            columns: ["supersedes_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_supersedes_id_workspace_id_fkey"
            columns: ["supersedes_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_supersedes_id_workspace_id_fkey"
            columns: ["supersedes_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["pending_successor_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_supersedes_id_workspace_id_fkey"
            columns: ["supersedes_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_decisions"
            referencedColumns: ["superseded_by_id", "workspace_id"]
          },
          {
            foreignKeyName: "decisions_target_meeting_fkey"
            columns: ["target_meeting_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decisions_target_meeting_fkey"
            columns: ["target_meeting_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_meetings"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "decisions_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_dependency_health: {
        Row: {
          acceptance_state: string | null
          boundary: string | null
          dependency_id: string | null
          giver_end_programme_id: string | null
          health: Database["public"]["Enums"]["health"] | null
          organisation_id: string | null
          receiver_end_programme_id: string | null
          slip_working_days: number | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "dependencies_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_efficiency_schemes: {
        Row: {
          actual_in_year: number | null
          assessment_id: string | null
          assessment_status: string | null
          benefit_id: string | null
          business_unit: string | null
          category: string | null
          confidence: string | null
          created_at: string | null
          delivery_plan: string | null
          description: string | null
          executive_lead_id: string | null
          executive_lead_name: string | null
          finance_comment: string | null
          finance_lead_id: string | null
          finance_lead_name: string | null
          finance_validated_at: string | null
          finance_validated_by: string | null
          financial_year: number | null
          forecast_in_year: number | null
          full_year_effect: number | null
          id: string | null
          is_sample: boolean | null
          organisation_id: string | null
          plan_in_year: number | null
          plan_recurrent_in_year: number | null
          programme_id: string | null
          programme_name: string | null
          project_code: string | null
          project_id: string | null
          project_name: string | null
          recurrence: string | null
          ref: string | null
          risk_adjusted_in_year: number | null
          savings_type: string | null
          scheme_lead_id: string | null
          scheme_lead_name: string | null
          stage: string | null
          stage_changed_at: string | null
          start_month: string | null
          title: string | null
          updated_at: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "efficiency_schemes_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "benefits"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_period_values"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_readiness"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_benefit_id_workspace_id_fkey"
            columns: ["benefit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_benefit_realisation"
            referencedColumns: ["benefit_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_executive_lead_id_organisation_id_fkey"
            columns: ["executive_lead_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_finance_lead_id_organisation_id_fkey"
            columns: ["finance_lead_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_finance_validated_by_fkey"
            columns: ["finance_validated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "efficiency_schemes_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_scheme_lead_id_organisation_id_fkey"
            columns: ["scheme_lead_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "efficiency_schemes_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_efficiency_values: {
        Row: {
          business_unit: string | null
          category: string | null
          confidence: string | null
          financial_year: number | null
          id: string | null
          is_sample: boolean | null
          kind: string | null
          month: string | null
          non_recurrent: number | null
          organisation_id: string | null
          recurrent: number | null
          savings_type: string | null
          scheme_id: string | null
          stage: string | null
          total: number | null
          updated_at: string | null
          validated_at: string | null
          validated_by: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "efficiency_values_scheme_id_workspace_id_fkey"
            columns: ["scheme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "efficiency_schemes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_values_scheme_id_workspace_id_fkey"
            columns: ["scheme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_efficiency_schemes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "efficiency_values_validated_by_fkey"
            columns: ["validated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "efficiency_values_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_forums: {
        Row: {
          active: boolean | null
          cadence: Database["public"]["Enums"]["forum_cadence"] | null
          chair_name: string | null
          chair_resource_id: string | null
          created_at: string | null
          created_by: string | null
          id: string | null
          level: Database["public"]["Enums"]["forum_level"] | null
          member_count: number | null
          name: string | null
          next_meeting_date: string | null
          next_meeting_id: string | null
          next_papers_deadline: string | null
          organisation_id: string | null
          papers_deadline_days: number | null
          pending_decisions: number | null
          sort_order: number | null
          updated_at: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "forums_chair_resource_id_organisation_id_fkey"
            columns: ["chair_resource_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "forums_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forums_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forums_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_hazards: {
        Row: {
          causes: string | null
          controls_done: number | null
          controls_total: number | null
          created_at: string | null
          current_band: Json | null
          current_rating: number | null
          description: string | null
          effect: string | null
          existing_controls: string | null
          id: string | null
          initial_likelihood: number | null
          initial_rating: number | null
          initial_severity: number | null
          is_sample: boolean | null
          organisation_id: string | null
          over_threshold: boolean | null
          owner_id: string | null
          owner_name: string | null
          potential_harm: string | null
          project_code: string | null
          project_id: string | null
          project_name: string | null
          raised_on: string | null
          ref: string | null
          residual_likelihood: number | null
          residual_rating: number | null
          residual_severity: number | null
          reviewed_on: string | null
          risk_matrix_id: string | null
          source: string | null
          status: string | null
          status_reason: string | null
          supplier_ref: string | null
          title: string | null
          updated_at: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "hazards_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "hazards_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "hazards_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazards_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazards_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazards_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazards_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "hazards_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "hazards_risk_matrix_id_fkey"
            columns: ["risk_matrix_id"]
            isOneToOne: false
            referencedRelation: "risk_matrices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hazards_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_impact_assessments: {
        Row: {
          approved_at: string | null
          efficiency_scheme_id: string | null
          entity_id: string | null
          entity_type: string | null
          full_required: boolean | null
          has_conditions: boolean | null
          id: string | null
          is_sample: boolean | null
          material_change_at: string | null
          negative_domains: number | null
          negative_equality: number | null
          organisation_id: string | null
          programme_id: string | null
          project_code: string | null
          project_id: string | null
          review_date: string | null
          review_overdue: boolean | null
          screening_max_score: number | null
          status: string | null
          steps: Json | null
          steps_approved: number | null
          steps_total: number | null
          submitted_at: string | null
          target_name: string | null
          template_version: number | null
          title: string | null
          updated_at: string | null
          version: number | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "impact_assessments_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_scheme_fkey"
            columns: ["efficiency_scheme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "efficiency_schemes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_scheme_fkey"
            columns: ["efficiency_scheme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_efficiency_schemes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "impact_assessments_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_issued_work_items: {
        Row: {
          acknowledgement_due_date: string | null
          backlog_rank: number | null
          baseline_finish_date: string | null
          bucket_id: string | null
          checklist_count: number | null
          checklist_done_count: number | null
          created_at: string | null
          created_by: string | null
          deleted_at: string | null
          delivery_status: Database["public"]["Enums"]["delivery_status"] | null
          description: string | null
          done_at: string | null
          effort_completed_hours: number | null
          estimated_effort_hours: number | null
          external_etag: string | null
          external_id: string | null
          external_source: Database["public"]["Enums"]["external_source"] | null
          finish_date: string | null
          id: string | null
          issued_at: string | null
          issued_by: string | null
          issued_status: string | null
          issued_to: string | null
          item_type: Database["public"]["Enums"]["work_item_type"] | null
          labels: string[] | null
          milestone_id: string | null
          offer_id: string | null
          organisation_id: string | null
          parent_id: string | null
          percent_complete: number | null
          planner_sync: string | null
          priority: Database["public"]["Enums"]["priority"] | null
          project_id: string | null
          proposed_date: string | null
          ref: string | null
          reminder_sent_at: string | null
          responded_at: string | null
          response: Database["public"]["Enums"]["offer_response"] | null
          response_comment: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["work_item_status"] | null
          status_category: Database["public"]["Enums"]["status_category"] | null
          story_points: number | null
          title: string | null
          updated_at: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "work_items_bucket_id_project_id_fkey"
            columns: ["bucket_id", "project_id"]
            isOneToOne: false
            referencedRelation: "project_buckets"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_items_milestone_id_project_id_fkey"
            columns: ["milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_items_milestone_id_project_id_fkey"
            columns: ["milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_milestones"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_items_milestone_id_project_id_fkey"
            columns: ["milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_project_gates"
            referencedColumns: ["milestone_id", "project_id"]
          },
          {
            foreignKeyName: "work_items_parent_id_project_id_fkey"
            columns: ["parent_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_issued_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_items_parent_id_project_id_fkey"
            columns: ["parent_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_items_parent_id_project_id_fkey"
            columns: ["parent_id", "project_id"]
            isOneToOne: false
            referencedRelation: "work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_meetings: {
        Row: {
          created_at: string | null
          created_by: string | null
          decisions_pending: number | null
          decisions_targeted: number | null
          forum_id: string | null
          forum_name: string | null
          id: string | null
          is_past: boolean | null
          meeting_date: string | null
          minutes_link: string | null
          notes: string | null
          organisation_id: string | null
          papers_deadline: string | null
          papers_deadline_passed: boolean | null
          status: Database["public"]["Enums"]["meeting_status"] | null
          today: string | null
          updated_at: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "meetings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetings_forum_id_organisation_id_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "meetings_forum_id_organisation_id_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "meetings_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_milestones: {
        Row: {
          actual_date: string | null
          baseline_date: string | null
          created_at: string | null
          created_by: string | null
          forecast_date: string | null
          id: string | null
          organisation_id: string | null
          owner_id: string | null
          past_baseline: boolean | null
          phase_id: string | null
          project_id: string | null
          ref: string | null
          report_to_committee: boolean | null
          slip_band: string | null
          slip_days: number | null
          status: Database["public"]["Enums"]["delivery_status"] | null
          title: string | null
          type: Database["public"]["Enums"]["milestone_type"] | null
          updated_at: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          actual_date?: string | null
          baseline_date?: string | null
          created_at?: string | null
          created_by?: string | null
          forecast_date?: string | null
          id?: string | null
          organisation_id?: string | null
          owner_id?: string | null
          past_baseline?: never
          phase_id?: string | null
          project_id?: string | null
          ref?: string | null
          report_to_committee?: boolean | null
          slip_band?: never
          slip_days?: never
          status?: never
          title?: string | null
          type?: Database["public"]["Enums"]["milestone_type"] | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Update: {
          actual_date?: string | null
          baseline_date?: string | null
          created_at?: string | null
          created_by?: string | null
          forecast_date?: string | null
          id?: string | null
          organisation_id?: string | null
          owner_id?: string | null
          past_baseline?: never
          phase_id?: string | null
          project_id?: string | null
          ref?: string | null
          report_to_committee?: boolean | null
          slip_band?: never
          slip_days?: never
          status?: never
          title?: string | null
          type?: Database["public"]["Enums"]["milestone_type"] | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "milestones_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "milestones_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "milestones_phase_id_fkey"
            columns: ["phase_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "lifecycle_phases"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_outcome_health: {
        Row: {
          indicator_driven: boolean | null
          is_complete: boolean | null
          organisation_id: string | null
          outcome_id: string | null
          programme_id: string | null
          rag: Database["public"]["Enums"]["health"] | null
          reason: string | null
          status: Database["public"]["Enums"]["outcome_status"] | null
          target_date: string | null
          title: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "outcomes_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "outcomes_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "outcomes_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "outcomes_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_outcome_indicator_health: {
        Row: {
          actual_value: number | null
          baseline_date: string | null
          baseline_value: number | null
          expected_value: number | null
          indicator_id: string | null
          measured_on: string | null
          measurement_id: string | null
          measurement_overdue: boolean | null
          measurement_status:
            | Database["public"]["Enums"]["measurement_status"]
            | null
          name: string | null
          organisation_id: string | null
          outcome_id: string | null
          rag: Database["public"]["Enums"]["health"] | null
          reason: string | null
          shortfall_percent: number | null
          target_date: string | null
          target_value: number | null
          unit: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "outcome_indicators_outcome_id_workspace_id_fkey"
            columns: ["outcome_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "outcomes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "outcome_indicators_outcome_id_workspace_id_fkey"
            columns: ["outcome_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_outcome_health"
            referencedColumns: ["outcome_id", "workspace_id"]
          },
          {
            foreignKeyName: "outcome_indicators_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_portfolio_financials: {
        Row: {
          actual_open_months: number | null
          actual_to_date: number | null
          allocated: number | null
          baselined_count: number | null
          budget: number | null
          eac: number | null
          forecast_remaining: number | null
          open_month_overrun: boolean | null
          organisation_id: string | null
          portfolio_id: string | null
          project_count: number | null
          variance: number | null
          variance_percent: number | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "portfolios_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_portfolio_health: {
        Row: {
          computed_overall: Database["public"]["Enums"]["health"] | null
          forecast_basis: string | null
          forecast_finish_date: string | null
          is_overridden: boolean | null
          organisation_id: string | null
          overall: Database["public"]["Enums"]["health"] | null
          portfolio_id: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "portfolios_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_programme_assurance: {
        Row: {
          colour: string | null
          created_by: string | null
          direction: string | null
          forum_id: string | null
          forum_name: string | null
          is_sample: boolean | null
          label: string | null
          organisation_id: string | null
          previous_label: string | null
          previous_rated_on: string | null
          previous_rating: string | null
          programme_id: string | null
          rank: number | null
          rated_by_name: string | null
          rated_on: string | null
          rating: string | null
          rating_count: number | null
          rating_id: string | null
          rating_scheme_id: string | null
          rationale: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "programme_assurance_ratings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programme_assurance_ratings_forum_id_organisation_id_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "programme_assurance_ratings_forum_id_organisation_id_fkey"
            columns: ["forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "programme_assurance_ratings_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "programme_assurance_ratings_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "programme_assurance_ratings_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "programme_assurance_ratings_rating_scheme_id_fkey"
            columns: ["rating_scheme_id"]
            isOneToOne: false
            referencedRelation: "rating_schemes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programme_assurance_ratings_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_programme_financials: {
        Row: {
          actual_open_months: number | null
          actual_to_date: number | null
          allocated: number | null
          baselined_count: number | null
          budget: number | null
          eac: number | null
          forecast_remaining: number | null
          open_month_overrun: boolean | null
          organisation_id: string | null
          portfolio_id: string | null
          programme_id: string | null
          project_count: number | null
          variance: number | null
          variance_percent: number | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "programmes_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "programmes_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "programmes_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "programmes_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_programme_health: {
        Row: {
          benefit: Database["public"]["Enums"]["health"] | null
          benefit_reason: string | null
          computed_overall: Database["public"]["Enums"]["health"] | null
          forecast_basis: string | null
          forecast_finish_date: string | null
          is_overridden: boolean | null
          organisation_id: string | null
          overall: Database["public"]["Enums"]["health"] | null
          portfolio_id: string | null
          programme_id: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "programmes_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "programmes_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "programmes_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "programmes_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_project_cumulative_flow: {
        Row: {
          done_units: number | null
          organisation_id: string | null
          project_id: string | null
          scope_units: number | null
          snapshot_date: string | null
          todo_units: number | null
          wip_units: number | null
          work_unit: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          done_units?: number | null
          organisation_id?: string | null
          project_id?: string | null
          scope_units?: number | null
          snapshot_date?: string | null
          todo_units?: number | null
          wip_units?: number | null
          work_unit?: string | null
          workspace_id?: string | null
        }
        Update: {
          done_units?: number | null
          organisation_id?: string | null
          project_id?: string | null
          scope_units?: number | null
          snapshot_date?: string | null
          todo_units?: number | null
          wip_units?: number | null
          work_unit?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sprint_daily_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_daily_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_daily_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_daily_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_daily_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_daily_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_daily_snapshots_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "sprint_daily_snapshots_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_project_delivery_health: {
        Row: {
          baseline_finish_date: string | null
          code: string | null
          delivery: Database["public"]["Enums"]["health"] | null
          effective_portfolio_id: string | null
          effort: Database["public"]["Enums"]["health"] | null
          financial: Database["public"]["Enums"]["health"] | null
          finish_date: string | null
          finish_slip_health: Database["public"]["Enums"]["health"] | null
          forecast_finish_date: string | null
          health_override: Database["public"]["Enums"]["health"] | null
          issue: Database["public"]["Enums"]["health"] | null
          milestone_forecast_finish: string | null
          milestones_after_baseline_finish: number | null
          organisation_id: string | null
          phase_index: number | null
          programme_id: string | null
          project_id: string | null
          schedule: Database["public"]["Enums"]["health"] | null
          state: Database["public"]["Enums"]["project_state"] | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "projects_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_project_divergence: {
        Row: {
          code: string | null
          declared: Database["public"]["Enums"]["health"] | null
          divergence_alert: boolean | null
          divergence_days: number | null
          divergence_kind: string | null
          divergence_since: string | null
          divergent: boolean | null
          divergent_prev_month_end: boolean | null
          evidenced: Database["public"]["Enums"]["health"] | null
          finish_vs_baseline_days: number | null
          justification: string | null
          justification_at: string | null
          justification_author_id: string | null
          justified: boolean | null
          last_report_date: string | null
          latest_report_id: string | null
          next_report_due: string | null
          organisation_id: string | null
          programme_id: string | null
          project_id: string | null
          report_overdue: boolean | null
          risk_score: number | null
          state: Database["public"]["Enums"]["project_state"] | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "divergence_justifications_author_id_fkey"
            columns: ["justification_author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_project_financials: {
        Row: {
          actual_open_months: number | null
          actual_to_date: number | null
          actuals_through: string | null
          baseline_version: number | null
          budget: number | null
          budget_phased: number | null
          eac: number | null
          effective_portfolio_id: string | null
          forecast_remaining: number | null
          has_baseline: boolean | null
          open_month_overrun: boolean | null
          organisation_id: string | null
          overrun_month: string | null
          phasing_gap: number | null
          programme_id: string | null
          project_id: string | null
          variance: number | null
          variance_percent: number | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "projects_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_project_gates: {
        Row: {
          actual_date: string | null
          forecast_date: string | null
          gate_name: string | null
          gate_phase: number | null
          gate_phase_name: string | null
          is_current: boolean | null
          milestone_id: string | null
          not_passed: boolean | null
          organisation_id: string | null
          phase_id: string | null
          project_id: string | null
          project_phase: number | null
          project_phase_id: string | null
          project_phase_name: string | null
          ref: string | null
          title: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "milestones_phase_id_fkey"
            columns: ["phase_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "lifecycle_phases"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "milestones_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_project_health: {
        Row: {
          benefit: Database["public"]["Enums"]["health"] | null
          benefit_reason: string | null
          code: string | null
          computed_overall: Database["public"]["Enums"]["health"] | null
          effective_portfolio_id: string | null
          effort: Database["public"]["Enums"]["health"] | null
          financial: Database["public"]["Enums"]["health"] | null
          finish_slip_health: Database["public"]["Enums"]["health"] | null
          forecast_basis: string | null
          forecast_finish_date: string | null
          is_overridden: boolean | null
          issue: Database["public"]["Enums"]["health"] | null
          organisation_id: string | null
          overall: Database["public"]["Enums"]["health"] | null
          phase_index: number | null
          programme_id: string | null
          project_id: string | null
          schedule: Database["public"]["Enums"]["health"] | null
          state: Database["public"]["Enums"]["project_state"] | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "projects_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_project_task_stats: {
        Row: {
          avg_percent_complete: number | null
          done_count: number | null
          organisation_id: string | null
          overdue_count: number | null
          project_id: string | null
          task_count: number | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "projects_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_projects: {
        Row: {
          actual: number | null
          archived_at: string | null
          baseline_finish_date: string | null
          benefits_summary: string | null
          budget: number | null
          business_case: string | null
          closed_reason: string | null
          code: string | null
          converted_from_request_id: string | null
          converted_from_request_ref: string | null
          created_at: string | null
          created_by: string | null
          effective_portfolio_id: string | null
          finish_date: string | null
          forecast: number | null
          has_baseline: boolean | null
          health_override: Database["public"]["Enums"]["health"] | null
          health_override_reason: string | null
          id: string | null
          manager_id: string | null
          name: string | null
          organisation_id: string | null
          phase_count: number | null
          phase_id: string | null
          phase_index: number | null
          portfolio_id: string | null
          priority: Database["public"]["Enums"]["priority"] | null
          programme_id: string | null
          project_officer_id: string | null
          sponsor_id: string | null
          start_date: string | null
          state: Database["public"]["Enums"]["project_state"] | null
          task_source: Database["public"]["Enums"]["task_source"] | null
          tier: Database["public"]["Enums"]["project_tier"] | null
          updated_at: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "projects_converted_from_request_fkey"
            columns: ["converted_from_request_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "project_requests"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_manager_id_organisation_id_fkey"
            columns: ["manager_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "projects_phase_id_organisation_id_fkey"
            columns: ["phase_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "lifecycle_phases"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "projects_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_financials"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_portfolio_id_workspace_id_fkey"
            columns: ["portfolio_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_health"
            referencedColumns: ["portfolio_id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_financials"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_programme_id_workspace_id_fkey"
            columns: ["programme_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_programme_health"
            referencedColumns: ["programme_id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_project_officer_id_organisation_id_fkey"
            columns: ["project_officer_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "projects_sponsor_id_organisation_id_fkey"
            columns: ["sponsor_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "projects_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_record_links: {
        Row: {
          attributes: Json | null
          from_id: string | null
          from_type: string | null
          id: string | null
          link_type: string | null
          organisation_id: string | null
          source: string | null
          to_id: string | null
          to_type: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_roadmap_items: {
        Row: {
          finish_date: string | null
          health: Database["public"]["Enums"]["health"] | null
          id: string | null
          is_done: boolean | null
          is_linked: boolean | null
          organisation_id: string | null
          owner_id: string | null
          priority: Database["public"]["Enums"]["priority"] | null
          programme_id: string | null
          progress: number | null
          project_id: string | null
          roadmap_id: string | null
          row_id: string | null
          sort_order: number | null
          start_date: string | null
          title: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "roadmap_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_items_roadmap_id_workspace_id_fkey"
            columns: ["roadmap_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_items_row_id_roadmap_id_fkey"
            columns: ["row_id", "roadmap_id"]
            isOneToOne: false
            referencedRelation: "roadmap_rows"
            referencedColumns: ["id", "roadmap_id"]
          },
          {
            foreignKeyName: "roadmap_items_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_roadmap_key_dates: {
        Row: {
          created_at: string | null
          created_by: string | null
          date: string | null
          id: string | null
          milestone_id: string | null
          organisation_id: string | null
          owner_id: string | null
          roadmap_id: string | null
          status: Database["public"]["Enums"]["delivery_status"] | null
          title: string | null
          updated_at: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          date?: string | null
          id?: string | null
          milestone_id?: string | null
          organisation_id?: string | null
          owner_id?: string | null
          roadmap_id?: string | null
          status?: never
          title?: string | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          date?: string | null
          id?: string | null
          milestone_id?: string | null
          organisation_id?: string | null
          owner_id?: string | null
          roadmap_id?: string | null
          status?: never
          title?: string | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_key_dates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roadmap_key_dates_milestone_fkey"
            columns: ["milestone_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_key_dates_milestone_fkey"
            columns: ["milestone_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_milestones"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_key_dates_milestone_fkey"
            columns: ["milestone_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_gates"
            referencedColumns: ["milestone_id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_key_dates_owner_id_organisation_id_fkey"
            columns: ["owner_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "roadmap_key_dates_roadmap_id_workspace_id_fkey"
            columns: ["roadmap_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "roadmaps"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "roadmap_key_dates_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_sprint_velocity: {
        Row: {
          added_units: number | null
          closed_at: string | null
          committed_units: number | null
          completed_units: number | null
          end_date: string | null
          name: string | null
          organisation_id: string | null
          project_id: string | null
          recency: number | null
          removed_units: number | null
          rolling_average: number | null
          say_do_ratio: number | null
          sprint_id: string | null
          start_date: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "sprints_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "sprints_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprints_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprints_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprints_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprints_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "sprints_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "sprints_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
      v_strategic_risks: {
        Row: {
          above_appetite: boolean | null
          appetite_score: number | null
          assurance_colour: string | null
          assurance_first_line: string | null
          assurance_label: string | null
          assurance_rank: number | null
          assurance_rating: string | null
          assurance_second_line: string | null
          assurance_third_line: string | null
          closed_at: string | null
          created_at: string | null
          current_band: Json | null
          current_consequence: number | null
          current_likelihood: number | null
          current_score: number | null
          description: string | null
          executive_lead_id: string | null
          gaps_in_assurance: string | null
          gaps_in_control: string | null
          id: string | null
          initial_consequence: number | null
          initial_likelihood: number | null
          initial_score: number | null
          is_sample: boolean | null
          key_controls: string | null
          lead_forum_id: string | null
          linked_risk_count: number | null
          open_action_count: number | null
          organisation_id: string | null
          overdue_action_count: number | null
          previous_score: number | null
          rating_scheme_id: string | null
          ref: string | null
          review_date: string | null
          review_overdue: boolean | null
          risk_appetite: string | null
          risk_matrix_id: string | null
          risk_matrix_key: string | null
          risk_matrix_name: string | null
          status: string | null
          strategic_objective_id: string | null
          target_consequence: number | null
          target_likelihood: number | null
          target_score: number | null
          title: string | null
          trend: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "strategic_risks_executive_lead_id_organisation_id_fkey"
            columns: ["executive_lead_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "strategic_risks_lead_forum_id_organisation_id_fkey"
            columns: ["lead_forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "strategic_risks_lead_forum_id_organisation_id_fkey"
            columns: ["lead_forum_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "v_forums"
            referencedColumns: ["id", "organisation_id"]
          },
          {
            foreignKeyName: "strategic_risks_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strategic_risks_rating_scheme_id_fkey"
            columns: ["rating_scheme_id"]
            isOneToOne: false
            referencedRelation: "rating_schemes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strategic_risks_risk_matrix_id_fkey"
            columns: ["risk_matrix_id"]
            isOneToOne: false
            referencedRelation: "risk_matrices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strategic_risks_strategic_objective_id_fkey"
            columns: ["strategic_objective_id"]
            isOneToOne: false
            referencedRelation: "strategic_objectives"
            referencedColumns: ["id"]
          },
        ]
      }
      v_work_items: {
        Row: {
          backlog_rank: number | null
          baseline_finish_date: string | null
          bucket_id: string | null
          checklist_count: number | null
          checklist_done_count: number | null
          created_at: string | null
          created_by: string | null
          deleted_at: string | null
          delivery_status: Database["public"]["Enums"]["delivery_status"] | null
          description: string | null
          done_at: string | null
          effort_completed_hours: number | null
          estimated_effort_hours: number | null
          external_etag: string | null
          external_id: string | null
          external_source: Database["public"]["Enums"]["external_source"] | null
          finish_date: string | null
          id: string | null
          item_type: Database["public"]["Enums"]["work_item_type"] | null
          labels: string[] | null
          milestone_id: string | null
          organisation_id: string | null
          parent_id: string | null
          percent_complete: number | null
          priority: Database["public"]["Enums"]["priority"] | null
          project_id: string | null
          ref: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["work_item_status"] | null
          status_category: Database["public"]["Enums"]["status_category"] | null
          story_points: number | null
          title: string | null
          updated_at: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "work_items_bucket_id_project_id_fkey"
            columns: ["bucket_id", "project_id"]
            isOneToOne: false
            referencedRelation: "project_buckets"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_items_milestone_id_project_id_fkey"
            columns: ["milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_items_milestone_id_project_id_fkey"
            columns: ["milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_milestones"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_items_milestone_id_project_id_fkey"
            columns: ["milestone_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_project_gates"
            referencedColumns: ["milestone_id", "project_id"]
          },
          {
            foreignKeyName: "work_items_parent_id_project_id_fkey"
            columns: ["parent_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_issued_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_items_parent_id_project_id_fkey"
            columns: ["parent_id", "project_id"]
            isOneToOne: false
            referencedRelation: "v_work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_items_parent_id_project_id_fkey"
            columns: ["parent_id", "project_id"]
            isOneToOne: false
            referencedRelation: "work_items"
            referencedColumns: ["id", "project_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_delivery_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_divergence"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_financials"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_health"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_project_task_stats"
            referencedColumns: ["project_id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_project_id_workspace_id_fkey"
            columns: ["project_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "v_projects"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "work_items_workspace_id_organisation_id_fkey"
            columns: ["workspace_id", "organisation_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id", "organisation_id"]
          },
        ]
      }
    }
    Functions: {
      accept_invite: { Args: { p_token: string }; Returns: Json }
      accept_partner_invite: {
        Args: { p_organisation: string; p_token: string }
        Returns: Json
      }
      accept_terms: {
        Args: {
          p_method: string
          p_organisation_id: string
          p_terms_version: string
        }
        Returns: string
      }
      account_closures_pending: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      acknowledge_ai_draft: {
        Args: { p_narrative_id: string }
        Returns: undefined
      }
      add_join_domain: {
        Args: { p_kind: string; p_organisation_id: string }
        Returns: string
      }
      add_meeting_action: {
        Args: {
          p_due_date: string
          p_owner_id: string
          p_project_id?: string
          p_report_id: string
          p_title: string
        }
        Returns: {
          closed_at: string | null
          created_at: string
          created_by: string | null
          due_date: string | null
          forum_id: string
          id: string
          meeting_id: string | null
          organisation_id: string
          owner_id: string | null
          project_id: string | null
          report_id: string | null
          status: string
          title: string
          updated_at: string
          workspace_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "forum_actions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ai_drafts_today: { Args: { p_report_id: string }; Returns: number }
      apply_sector_pack: {
        Args: { p_modules?: string[]; p_org: string; p_pack: string }
        Returns: Json
      }
      approve_join_request_new_workspace: {
        Args: {
          p_request_id: string
          p_role?: Database["public"]["Enums"]["app_role"]
          p_workspace_ids?: string[]
          p_workspace_name?: string
        }
        Returns: string
      }
      approve_report: {
        Args: { p_report_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          as_at: string
          blocks: NonNullable<Json>
          created_at: string
          created_by: string | null
          forum_id: string | null
          id: string
          meeting_id: string | null
          organisation_id: string
          overall_rating: string | null
          overall_rating_rationale: string | null
          previous_report_id: string | null
          published_at: string | null
          published_by: string | null
          rating_scheme_id: string | null
          scope_entity_id: string | null
          scope_items: Json | null
          scope_type: string
          selection_rules: NonNullable<Json>
          status: Database["public"]["Enums"]["report_status"]
          submitted_at: string | null
          template_id: string | null
          template_version: number | null
          title: string
          updated_at: string
          workspace_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "reports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cancel_organisation_deletion: {
        Args: { p_organisation_id: string }
        Returns: undefined
      }
      change_member_role: {
        Args: {
          p_organisation_id: string
          p_profile_id: string
          p_role: Database["public"]["Enums"]["app_role"]
        }
        Returns: undefined
      }
      change_project_tier: {
        Args: {
          p_last_seen?: string
          p_project: string
          p_reason: string
          p_tier: Database["public"]["Enums"]["project_tier"]
        }
        Returns: string
      }
      claim_join_approval_notification: {
        Args: { p_actor: string; p_request_id: string }
        Returns: Json
      }
      claim_join_request_notification: {
        Args: { p_request_id: string; p_requester: string }
        Returns: Json
      }
      clinical_safety_gaps: {
        Args: { p_org: string }
        Returns: {
          blockers: string[]
          code: string
          go_live_done: boolean
          name: string
          phase_name: string
          project_id: string
        }[]
      }
      clinical_safety_readiness: { Args: { p_project: string }; Returns: Json }
      close_financial_period: {
        Args: { p_month: string; p_organisation_id: string }
        Returns: {
          closed_at: string | null
          closed_by: string | null
          created_at: string
          organisation_id: string
          period_month: string
          reopen_reason: string | null
          reopened_at: string | null
          reopened_by: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "financial_periods"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      close_my_account: { Args: { p_confirm_email: string }; Returns: Json }
      close_sprint: {
        Args: { p_carry_to?: string; p_sprint: string }
        Returns: {
          added_units: number | null
          capacity_units: number | null
          closed_at: string | null
          closed_by: string | null
          committed_units: number | null
          completed_units: number | null
          created_at: string
          created_by: string | null
          end_date: string
          goal: string | null
          id: string
          name: string
          organisation_id: string
          project_id: string
          removed_units: number | null
          start_date: string
          started_at: string | null
          started_by: string | null
          state: Database["public"]["Enums"]["sprint_state"]
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "sprints"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      commit_actuals_import: {
        Args: {
          p_file_name: string
          p_mode: Database["public"]["Enums"]["actuals_import_mode"]
          p_rows: Json
          p_workspace_id: string
        }
        Returns: Json
      }
      complete_snapshot_overflow: {
        Args: {
          p_sha256: string
          p_snapshot_id: string
          p_storage_path: string
        }
        Returns: undefined
      }
      contribute_project: {
        Args: { p_programme: string; p_project: string }
        Returns: string
      }
      convert_request_to_project: {
        Args: { p_overrides?: Json; p_request_id: string }
        Returns: string
      }
      create_invites: {
        Args: {
          p_invites: Json
          p_organisation_id: string
          p_workspace_ids?: string[]
        }
        Returns: Json
      }
      create_organisation:
        | {
            Args: {
              p_currency?: string
              p_fy_start_month?: number
              p_name: string
              p_region?: string
              p_sector: string
              p_slug?: string
              p_workspace_name?: string
            }
            Returns: string
          }
        | {
            Args: {
              p_currency?: string
              p_fy_start_month?: number
              p_name: string
              p_region?: string
              p_slug?: string
              p_workspace_name?: string
            }
            Returns: string
          }
      create_nhs_organisation: {
        Args: {
          p_first_workspace: string
          p_key: string
          p_terms_version: string
        }
        Returns: string
      }
      create_partner_invite: {
        Args: { p_access?: string; p_email: string; p_programme: string }
        Returns: Json
      }
      create_report: { Args: { p: Json }; Returns: string }
      decide_approval_step: {
        Args: { p_comment?: string; p_decision: string; p_step_id: string }
        Returns: {
          approver_id: string | null
          comment: string | null
          created_at: string
          decided_at: string | null
          decision: string | null
          gate_id: string
          governance_role: string | null
          id: string
          organisation_id: string
          required_role: string
          step_order: number
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "approval_steps"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      decide_business_case: {
        Args: { p_comment?: string; p_decision: string; p_version_id: string }
        Returns: {
          appraisal_years: number
          business_case_id: string
          created_at: string
          created_by: string | null
          decided_at: string | null
          decision_id: string | null
          discount_rate: number
          funding_requested: number | null
          id: string
          organisation_id: string
          preferred_option_id: string | null
          price_base_year: number | null
          recorded_by: string | null
          stage: string
          status: Database["public"]["Enums"]["business_case_status"]
          submitted_at: string | null
          submitted_by: string | null
          updated_at: string
          version: number
          whole_life_cost: number | null
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "business_case_versions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      decide_clinical_safety_document: {
        Args: { p_comment?: string; p_decision: string; p_step: string }
        Returns: {
          created_at: string
          created_by: string | null
          decided_at: string | null
          document_id: string | null
          gate_id: string | null
          hazard_snapshot: Json | null
          id: string
          is_sample: boolean
          kind: string
          organisation_id: string
          project_id: string
          status: string
          submitted_at: string | null
          submitted_by: string | null
          summary: string | null
          superseded_at: string | null
          title: string
          updated_at: string
          version: number
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "clinical_safety_documents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      decide_impact_assessment: {
        Args: {
          p_comment?: string
          p_conditions?: string
          p_decision: string
          p_step: string
        }
        Returns: {
          approved_at: string | null
          created_at: string
          created_by: string | null
          efficiency_scheme_id: string | null
          entity_id: string
          entity_type: string
          equality: NonNullable<Json>
          full_required: boolean
          gate_id: string | null
          id: string
          is_sample: boolean
          material_change_at: string | null
          material_change_reason: string | null
          organisation_id: string
          programme_id: string | null
          project_id: string | null
          quality: NonNullable<Json>
          review_date: string | null
          screening: NonNullable<Json>
          screening_max_score: number
          status: string
          submitted_at: string | null
          submitted_by: string | null
          summary: string | null
          template: NonNullable<Json>
          template_version: number
          title: string
          updated_at: string
          version: number
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "impact_assessments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      decide_join_request: {
        Args: {
          p_approve: boolean
          p_request_id: string
          p_role?: Database["public"]["Enums"]["app_role"]
          p_workspace_ids?: string[]
        }
        Returns: undefined
      }
      defer_decision: {
        Args: {
          p_decision_id: string
          p_event_date?: string
          p_expected_updated_at?: string
          p_forum_id?: string
          p_new_needed_by: string
          p_reason: string
        }
        Returns: {
          chosen_option_id: string | null
          context: string | null
          created_at: string
          created_by: string | null
          decided_by_forum_id: string | null
          decided_by_resource_id: string | null
          decided_meeting_id: string | null
          decision_date: string | null
          decision_maker_id: string | null
          evidence_link: string | null
          forum_id: string | null
          forum_list: string
          id: string
          impact_benefits: boolean
          impact_benefits_note: string | null
          impact_cost: boolean
          impact_cost_note: string | null
          impact_scope: boolean
          impact_scope_note: string | null
          impact_time: boolean
          impact_time_note: string | null
          is_sample: boolean
          needed_by_date: string | null
          organisation_id: string
          portfolio_id: string | null
          programme_id: string | null
          project_id: string | null
          rationale: string | null
          recorded_at: string | null
          recorded_by: string | null
          ref: string
          report_id: string | null
          status: Database["public"]["Enums"]["decision_status"]
          supersedes_id: string | null
          target_meeting_id: string | null
          title: string
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "decisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      disconnect_planner: { Args: Record<PropertyKey, never>; Returns: number }
      efficiency_run_rate_fye: { Args: { p_scheme: string }; Returns: number }
      efficiency_settings: { Args: { p_org: string }; Returns: Json }
      efficiency_stage_check: {
        Args: { p_id: string; p_stage: string }
        Returns: string[]
      }
      efficiency_summary: {
        Args: { p_org: string; p_workspace?: string; p_year?: number }
        Returns: Json
      }
      fail_snapshot_overflow: {
        Args: { p_error: string; p_snapshot_id: string }
        Returns: number
      }
      find_joinable_organisations: {
        Args: Record<PropertyKey, never>
        Returns: {
          matched_by: string
          organisation_id: string
          organisation_name: string
          request_status: string
          requested_at: string
        }[]
      }
      flag_impact_assessment_change: {
        Args: { p_id: string; p_reason: string }
        Returns: {
          approved_at: string | null
          created_at: string
          created_by: string | null
          efficiency_scheme_id: string | null
          entity_id: string
          entity_type: string
          equality: NonNullable<Json>
          full_required: boolean
          gate_id: string | null
          id: string
          is_sample: boolean
          material_change_at: string | null
          material_change_reason: string | null
          organisation_id: string
          programme_id: string | null
          project_id: string | null
          quality: NonNullable<Json>
          review_date: string | null
          screening: NonNullable<Json>
          screening_max_score: number
          status: string
          submitted_at: string | null
          submitted_by: string | null
          summary: string | null
          template: NonNullable<Json>
          template_version: number
          title: string
          updated_at: string
          version: number
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "impact_assessments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_forecast_ranges: {
        Args: {
          p_org: string
          p_programme_ids?: string[]
          p_project_ids: string[]
          p_scope?: string
          p_to_month: string
        }
        Returns: {
          count_high: number
          count_low: number
          forecast_high: number
          forecast_low: number
          period_month: string
          series: string
          total: number
        }[]
      }
      get_invite_preview: { Args: { p_token: string }; Returns: Json }
      get_long_blocked_items: {
        Args: { p_min_days?: number; p_project: string }
        Returns: {
          blocked_since: string
          title: string
          work_item_id: string
          working_days: number
        }[]
      }
      get_portfolio_overview: {
        Args: {
          p_portfolio?: string
          p_programme?: string
          p_range?: string
          p_workspace: string
        }
        Returns: Json
      }
      get_project_overview: { Args: { p_project: string }; Returns: Json }
      get_seat_usage: { Args: { p_organisation_id: string }; Returns: Json }
      get_sprint_burndown: { Args: { p_sprint: string }; Returns: Json }
      get_sprint_forecast: {
        Args: {
          p_basis?: string
          p_project: string
          p_scope_growth?: number
          p_velocity?: number
        }
        Returns: Json
      }
      impact_assessment_gaps: {
        Args: { p_org: string }
        Returns: {
          assessment_id: string
          code: string
          name: string
          phase_name: string
          project_id: string
          status: string
        }[]
      }
      impact_assessment_template: { Args: { p_org: string }; Returns: Json }
      issue_invite_token: {
        Args: { p_actor: string; p_invite_id: string; p_token_hash: string }
        Returns: Json
      }
      issue_report_print_token: {
        Args: { p_report_id: string }
        Returns: string
      }
      join_demo_as_viewer: { Args: Record<PropertyKey, never>; Returns: string }
      join_demo_organisation: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      joinable_workspaces: {
        Args: { p_organisation_id: string }
        Returns: {
          description: string
          name: string
          workspace_id: string
        }[]
      }
      link_person_to_member: {
        Args: { p_profile: string; p_resource: string }
        Returns: undefined
      }
      link_planner_plan: {
        Args: {
          p_group_id?: string
          p_plan_id: string
          p_plan_title: string
          p_project: string
        }
        Returns: {
          created_at: string
          created_by: string | null
          group_id: string | null
          last_error: string | null
          last_synced_at: string | null
          organisation_id: string
          plan_id: string
          plan_title: string
          project_id: string
          status: string
          sync_as_profile_id: string | null
          task_count: number
          unmatched_assignees: number
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "planner_plan_imports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      list_organisation_members: {
        Args: { p_organisation_id: string }
        Returns: {
          display_name: string
          email: string
          joined_at: string
          last_sign_in_at: string
          profile_id: string
          providers: string[]
          role: Database["public"]["Enums"]["app_role"]
          tier: string
        }[]
      }
      mark_approval_reminder_sent: {
        Args: { p_id: string; p_result: Json }
        Returns: undefined
      }
      mark_billing_notice: {
        Args: {
          p_error: string
          p_id: string
          p_outcome: string
          p_recipient_count: number
          p_skipped_count: number
        }
        Returns: undefined
      }
      mark_invite_sent: {
        Args: { p_actor: string; p_error?: string; p_invite_id: string }
        Returns: undefined
      }
      mark_nhs_claim_notified: {
        Args: { p_claim_id: string }
        Returns: undefined
      }
      mark_notification_digest_done: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      mark_notification_emails: {
        Args: { p_ids: string[]; p_outcome: string }
        Returns: number
      }
      mark_notifications_read: {
        Args: { p_ids?: string[]; p_organisation: string }
        Returns: number
      }
      mark_report_notification_sent: {
        Args: { p_id: string; p_result: Json }
        Returns: undefined
      }
      my_access_blocks: {
        Args: Record<PropertyKey, never>
        Returns: {
          organisation_id: string
          organisation_name: string
          reason: string
        }[]
      }
      my_microsoft_signin_blocks: {
        Args: Record<PropertyKey, never>
        Returns: {
          organisation_id: string
          organisation_name: string
        }[]
      }
      my_system_drafted_packs: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          report_id: string
          title: string
        }[]
      }
      my_team_admin_workspaces: {
        Args: { p_organisation_id: string }
        Returns: string[]
      }
      my_workspace_roles: {
        Args: Record<PropertyKey, never>
        Returns: {
          organisation_id: string
          role: Database["public"]["Enums"]["app_role"]
          workspace_id: string
        }[]
      }
      nhs_directory_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          also_known_as: string[]
          area: string
          confirmed: boolean
          is_member: boolean
          key: string
          kind: string
          name: string
          nation: string
          on_ormo: boolean
          request_status: string
          takes_requests: boolean
        }[]
      }
      nhs_joinable_workspaces: {
        Args: { p_key: string }
        Returns: {
          description: string
          name: string
          workspace_id: string
        }[]
      }
      nhs_merger_notice: {
        Args: { p_organisation_id: string }
        Returns: {
          nhs_name: string
          successors: string[]
        }[]
      }
      nhs_operator_access: { Args: never; Returns: string }
      nhs_operator_work: { Args: never; Returns: Json }
      operator_decide_nhs_claim: {
        Args: {
          p_claim_id: string
          p_decision: string
          p_nhs_key?: string
          p_note?: string
        }
        Returns: undefined
      }
      operator_nhs_checks: {
        Args: never
        Returns: {
          changes: Json
          error: string
          ran_at: string
          since: string
        }[]
      }
      operator_nhs_claims: {
        Args: never
        Returns: {
          claimed_at: string
          claimed_by_email: string
          claimed_by_name: string
          decided_at: string
          directory_status: string
          id: string
          members: number
          nhs_key: string
          nhs_name: string
          note: string
          organisation_id: string
          organisation_name: string
          status: string
          successors: string[]
          workspaces: number
          writable: boolean
        }[]
      }
      org_member_security: {
        Args: { p_organisation_id: string }
        Returns: {
          last_sign_in_at: string
          last_sign_in_method: string
          profile_id: string
          two_step_enabled: boolean
        }[]
      }
      org_session_settings: {
        Args: { p_organisation_id: string }
        Returns: {
          microsoft_signin_required: boolean
          session_idle_minutes: number
          session_max_hours: number
          session_started_at: string
          two_step_required: boolean
        }[]
      }
      org_sign_in_events: {
        Args: { p_from: string; p_organisation_id: string; p_to: string }
        Returns: {
          display_name: string
          event: string
          ip: string
          method: string
          occurred_at: string
          profile_id: string
          user_agent: string
        }[]
      }
      organisation_export_plan: {
        Args: { p_organisation_id: string }
        Returns: Json
      }
      organisation_export_rows: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_organisation_id: string
          p_table: string
        }
        Returns: Json
      }
      organisation_purge_mode: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      organisation_writable: {
        Args: { p_organisation_id: string }
        Returns: boolean
      }
      partner_invite_preview: { Args: { p_token: string }; Returns: Json }
      people_without_project_access: {
        Args: { p_project: string }
        Returns: string[]
      }
      pending_approval_reminders: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      pending_billing_notices: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      pending_notification_emails: { Args: { p_mode: string }; Returns: Json }
      pending_report_notifications: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      planner_account_token: { Args: { p_profile: string }; Returns: Json }
      planner_account_update: {
        Args: { p_error?: string; p_profile: string; p_token_enc: string }
        Returns: undefined
      }
      planner_apply_sync: {
        Args: {
          p_buckets: Json
          p_plan_title: string
          p_project: string
          p_tasks: Json
          p_users: Json
        }
        Returns: Json
      }
      planner_can_manage: { Args: { p_project: string }; Returns: boolean }
      planner_log_conflict: {
        Args: {
          p_field: string
          p_item: string
          p_ormo: Json
          p_planner: Json
          p_winner: string
        }
        Returns: string
      }
      planner_my_account: { Args: Record<PropertyKey, never>; Returns: Json }
      planner_outbox_finish: {
        Args: { p_error?: string; p_id: number }
        Returns: undefined
      }
      planner_outbox_take: {
        Args: { p_limit?: number }
        Returns: {
          attempts: number
          fields: string[]
          id: number
          op: string
          plan_id: string
          project_id: string
          sync_as_profile_id: string
          sync_mode: string
          work_item_id: string
        }[]
      }
      planner_record_base: {
        Args: {
          p_base: Json
          p_etag: string
          p_item: string
          p_planner_task_id: string
        }
        Returns: undefined
      }
      planner_save_account: {
        Args: {
          p_display_name: string
          p_object: string
          p_profile: string
          p_scopes: string
          p_tenant: string
          p_token_enc: string
          p_username: string
        }
        Returns: undefined
      }
      planner_save_oauth_state: {
        Args: {
          p_code_verifier: string
          p_profile: string
          p_redirect_uri: string
          p_state_hash: string
        }
        Returns: undefined
      }
      planner_settings: { Args: { p_org: string }; Returns: Json }
      planner_sync_failed: {
        Args: { p_error: string; p_project: string }
        Returns: undefined
      }
      planner_sync_targets: {
        Args: { p_limit?: number; p_min_age?: string; p_project?: string }
        Returns: {
          organisation_id: string
          plan_id: string
          project_id: string
          sync_as_profile_id: string
        }[]
      }
      planner_take_oauth_state: {
        Args: { p_profile: string; p_state_hash: string }
        Returns: Json
      }
      preview_sector_pack: {
        Args: { p_modules?: string[]; p_org: string; p_pack: string }
        Returns: Json
      }
      programme_partners: { Args: { p_programme: string }; Returns: Json }
      project_metrics: {
        Args: {
          p_as_at: string
          p_forum_id?: string
          p_previous_report_id?: string
          p_project_ids: string[]
        }
        Returns: {
          metrics: Json
          project_id: string
        }[]
      }
      project_permissions: {
        Args: { p_project: string }
        Returns: {
          can_delete: boolean
          can_edit: boolean
          can_manage_project: boolean
        }[]
      }
      project_permissions_4b: {
        Args: { p_project: string }
        Returns: {
          can_delete_records: boolean
          can_edit: boolean
          can_manage_project: boolean
        }[]
      }
      project_share_targets: { Args: { p_project: string }; Returns: Json }
      project_sharing: { Args: { p_project: string }; Returns: Json }
      project_tier_history: {
        Args: { p_project: string }
        Returns: {
          changed_at: string
          changed_by: string
          from_tier: Database["public"]["Enums"]["project_tier"]
          reason: string
          to_tier: Database["public"]["Enums"]["project_tier"]
        }[]
      }
      projects_shared_with_me: {
        Args: { p_org: string }
        Returns: {
          access: string
          code: string
          home_workspace_id: string
          home_workspace_name: string
          name: string
          overall: string
          project_id: string
          shared_at: string
          shared_by: string
          state: string
        }[]
      }
      publish_report: { Args: { p_report_id: string }; Returns: Json }
      purge_organisation: {
        Args: { p_dry_run?: boolean; p_organisation_id: string }
        Returns: Json
      }
      record_ai_draft: {
        Args: {
          p_block_instance_id: string
          p_model: string
          p_report_id: string
          p_text: string
        }
        Returns: string
      }
      record_billing_request: {
        Args: { p_action: string; p_detail: Json; p_organisation_id: string }
        Returns: undefined
      }
      record_decision: {
        Args: {
          p_actions?: Json
          p_chosen_option_id: string
          p_decided_by_forum_id?: string
          p_decided_by_resource_id?: string
          p_decision_date: string
          p_decision_id: string
          p_expected_updated_at?: string
          p_rationale: string
        }
        Returns: {
          chosen_option_id: string | null
          context: string | null
          created_at: string
          created_by: string | null
          decided_by_forum_id: string | null
          decided_by_resource_id: string | null
          decided_meeting_id: string | null
          decision_date: string | null
          decision_maker_id: string | null
          evidence_link: string | null
          forum_id: string | null
          forum_list: string
          id: string
          impact_benefits: boolean
          impact_benefits_note: string | null
          impact_cost: boolean
          impact_cost_note: string | null
          impact_scope: boolean
          impact_scope_note: string | null
          impact_time: boolean
          impact_time_note: string | null
          is_sample: boolean
          needed_by_date: string | null
          organisation_id: string
          portfolio_id: string | null
          programme_id: string | null
          project_id: string | null
          rationale: string | null
          recorded_at: string | null
          recorded_by: string | null
          ref: string
          report_id: string | null
          status: Database["public"]["Enums"]["decision_status"]
          supersedes_id: string | null
          target_meeting_id: string | null
          title: string
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "decisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_invite_email_event: {
        Args: { p_email_id: string; p_event: string; p_note?: string }
        Returns: boolean
      }
      record_invite_email_id: {
        Args: { p_email_id: string; p_invite_id: string }
        Returns: undefined
      }
      record_meeting_decision: {
        Args: {
          p_actions?: Json
          p_decision_id: string
          p_option_id: string
          p_outcome: string
          p_report_id: string
        }
        Returns: {
          chosen_option_id: string | null
          context: string | null
          created_at: string
          created_by: string | null
          decided_by_forum_id: string | null
          decided_by_resource_id: string | null
          decided_meeting_id: string | null
          decision_date: string | null
          decision_maker_id: string | null
          evidence_link: string | null
          forum_id: string | null
          forum_list: string
          id: string
          impact_benefits: boolean
          impact_benefits_note: string | null
          impact_cost: boolean
          impact_cost_note: string | null
          impact_scope: boolean
          impact_scope_note: string | null
          impact_time: boolean
          impact_time_note: string | null
          is_sample: boolean
          needed_by_date: string | null
          organisation_id: string
          portfolio_id: string | null
          programme_id: string | null
          project_id: string | null
          rationale: string | null
          recorded_at: string | null
          recorded_by: string | null
          ref: string
          report_id: string | null
          status: Database["public"]["Enums"]["decision_status"]
          supersedes_id: string | null
          target_meeting_id: string | null
          title: string
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "decisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_nhs_directory_check: {
        Args: { p_changes: Json; p_error?: string; p_since: string }
        Returns: undefined
      }
      record_report_event: {
        Args: { p_event: string; p_payload: Json; p_report_id: string }
        Returns: undefined
      }
      refresh_report_selection: {
        Args: { p_report_id: string }
        Returns: undefined
      }
      remove_join_domain: { Args: { p_domain_id: string }; Returns: undefined }
      remove_member: {
        Args: { p_organisation_id: string; p_profile_id: string }
        Returns: undefined
      }
      remove_person: { Args: { p_resource: string }; Returns: string }
      remove_sample_data: { Args: { p_org: string }; Returns: Json }
      reopen_financial_period: {
        Args: { p_month: string; p_organisation_id: string; p_reason: string }
        Returns: {
          closed_at: string | null
          closed_by: string | null
          created_at: string
          organisation_id: string
          period_month: string
          reopen_reason: string | null
          reopened_at: string | null
          reopened_by: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "financial_periods"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reorder_lifecycle_phases: {
        Args: { p_organisation_id: string; p_phase_ids: string[] }
        Returns: undefined
      }
      reorder_report_inclusions: {
        Args: { p_entity_ids: string[]; p_report_id: string }
        Returns: undefined
      }
      report_block_data: {
        Args: { p_block: Json; p_entity?: string; p_input: Json }
        Returns: Json
      }
      report_blocks_data: {
        Args: { p_input: Json; p_items: Json }
        Returns: Json
      }
      report_context: { Args: { p_input: Json }; Returns: Json }
      report_distribution: { Args: { p_report_id: string }; Returns: Json }
      report_overflow_by_token: {
        Args: { p_report_id: string; p_snapshot_ids: string[]; p_token: string }
        Returns: {
          payload: string
          snapshot_id: string
          storage_path: string
        }[]
      }
      report_permissions: { Args: { p_report_id: string }; Returns: Json }
      report_scope_metrics: { Args: { p_input: Json }; Returns: Json }
      report_snapshot_by_token: {
        Args: { p_report_id: string; p_token: string }
        Returns: Json
      }
      report_snapshot_staged: {
        Args: { p_report_id?: string }
        Returns: {
          attempts: number
          organisation_id: string
          payload: string
          report_id: string
          sha256: string
          snapshot_id: string
          storage_path: string
        }[]
      }
      report_snapshot_staged_payload: {
        Args: { p_snapshot_id: string }
        Returns: string
      }
      request_organisation_deletion: {
        Args: { p_confirm_name: string; p_organisation_id: string }
        Returns: string
      }
      request_to_join: {
        Args: { p_message?: string; p_organisation_id: string }
        Returns: string
      }
      request_to_join_nhs: {
        Args: {
          p_key: string
          p_message?: string
          p_new_workspace_name?: string
          p_workspace_id?: string
        }
        Returns: string
      }
      request_to_join_team: {
        Args: {
          p_message?: string
          p_new_workspace_name?: string
          p_organisation_id: string
          p_workspace_id?: string
        }
        Returns: string
      }
      rescore_risks: { Args: { p_items: Json; p_org: string }; Returns: number }
      resend_invite: { Args: { p_invite_id: string }; Returns: undefined }
      return_report: {
        Args: { p_comment: string; p_report_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          as_at: string
          blocks: NonNullable<Json>
          created_at: string
          created_by: string | null
          forum_id: string | null
          id: string
          meeting_id: string | null
          organisation_id: string
          overall_rating: string | null
          overall_rating_rationale: string | null
          previous_report_id: string | null
          published_at: string | null
          published_by: string | null
          rating_scheme_id: string | null
          scope_entity_id: string | null
          scope_items: Json | null
          scope_type: string
          selection_rules: NonNullable<Json>
          status: Database["public"]["Enums"]["report_status"]
          submitted_at: string | null
          template_id: string | null
          template_version: number | null
          title: string
          updated_at: string
          workspace_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "reports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reverse_decision: {
        Args: {
          p_decision_id: string
          p_event_date?: string
          p_expected_updated_at?: string
          p_rationale: string
        }
        Returns: {
          chosen_option_id: string | null
          context: string | null
          created_at: string
          created_by: string | null
          decided_by_forum_id: string | null
          decided_by_resource_id: string | null
          decided_meeting_id: string | null
          decision_date: string | null
          decision_maker_id: string | null
          evidence_link: string | null
          forum_id: string | null
          forum_list: string
          id: string
          impact_benefits: boolean
          impact_benefits_note: string | null
          impact_cost: boolean
          impact_cost_note: string | null
          impact_scope: boolean
          impact_scope_note: string | null
          impact_time: boolean
          impact_time_note: string | null
          is_sample: boolean
          needed_by_date: string | null
          organisation_id: string
          portfolio_id: string | null
          programme_id: string | null
          project_id: string | null
          rationale: string | null
          recorded_at: string | null
          recorded_by: string | null
          ref: string
          report_id: string | null
          status: Database["public"]["Enums"]["decision_status"]
          supersedes_id: string | null
          target_meeting_id: string | null
          title: string
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "decisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      revoke_invite: { Args: { p_invite_id: string }; Returns: undefined }
      revoke_partner_invite: { Args: { p_invite: string }; Returns: undefined }
      revoke_programme_share: { Args: { p_share: string }; Returns: undefined }
      revoke_project_share: { Args: { p_share: string }; Returns: undefined }
      risk_band: { Args: { p_risk_id: string }; Returns: Json }
      risk_rescore_candidates: {
        Args: { p_org: string }
        Returns: {
          band_changes: boolean
          band_colour: string
          band_label: string
          from_matrix_key: string
          from_matrix_name: string
          impact: number
          portfolio_id: string
          probability: number
          programme_id: string
          project_id: string
          proposed_band_colour: string
          proposed_band_label: string
          proposed_impact: number
          proposed_probability: number
          proposed_score: number
          ref: string
          risk_id: string
          score: number
          title: string
          to_matrix_key: string
          to_matrix_name: string
          updated_at: string
          workspace_id: string
        }[]
      }
      risk_score: { Args: { p_risk_id: string }; Returns: number }
      save_report_as_template: {
        Args: { p_description?: string; p_name: string; p_report_id: string }
        Returns: string
      }
      save_status_report_draft: {
        Args: {
          p_decision_ids?: string[]
          p_expected_updated_at?: string
          p_project_id: string
          p_report: Json
          p_report_id?: string
        }
        Returns: {
          accomplished: string | null
          ai_draft: Json | null
          comments: string | null
          created_at: string
          created_by: string | null
          decisions_needed: string | null
          declared_benefit: Database["public"]["Enums"]["health"]
          effort: Database["public"]["Enums"]["health"]
          evidenced_benefit: Database["public"]["Enums"]["health"] | null
          evidenced_effort: Database["public"]["Enums"]["health"] | null
          evidenced_financial: Database["public"]["Enums"]["health"] | null
          evidenced_issue: Database["public"]["Enums"]["health"] | null
          evidenced_overall: Database["public"]["Enums"]["health"] | null
          evidenced_schedule: Database["public"]["Enums"]["health"] | null
          financial: Database["public"]["Enums"]["health"]
          id: string
          is_sample: boolean
          issue: Database["public"]["Enums"]["health"]
          organisation_id: string
          overall: Database["public"]["Enums"]["health"]
          override_reasons: NonNullable<Json>
          planned: string | null
          project_id: string
          ref: string
          reporting_date: string
          schedule: Database["public"]["Enums"]["health"]
          source: string
          status: Database["public"]["Enums"]["status_report_status"]
          submitted_at: string | null
          submitter_id: string | null
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "status_reports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      seed_nhs_sample_data: { Args: { p_org: string }; Returns: Json }
      seed_sample_data: { Args: { p_org: string }; Returns: Json }
      set_business_case_approval_routes: {
        Args: { p_org: string; p_routes: Json }
        Returns: Json
      }
      set_clinical_safety_settings: {
        Args: { p_org: string; p_settings: Json }
        Returns: Json
      }
      set_efficiency_settings: {
        Args: { p_org: string; p_settings: Json }
        Returns: Json
      }
      set_impact_assessment_gate: {
        Args: { p_org: string; p_phase_id: string }
        Returns: Json
      }
      set_impact_assessment_template: {
        Args: { p_org: string; p_template: Json }
        Returns: Json
      }
      set_join_requests_enabled: {
        Args: { p_enabled: boolean; p_organisation_id: string }
        Returns: undefined
      }
      set_microsoft_signin_required: {
        Args: { p_organisation_id: string; p_required: boolean }
        Returns: undefined
      }
      set_my_notification_preferences: {
        Args: { p_preferences: Json }
        Returns: Json
      }
      set_organisation_module: {
        Args: { p_enabled: boolean; p_key: string; p_org: string }
        Returns: Json
      }
      set_planner_create_people: {
        Args: { p_on: boolean; p_org: string }
        Returns: Json
      }
      set_planner_sync_mode: {
        Args: { p_mode: string; p_project: string }
        Returns: {
          created_at: string
          created_by: string | null
          group_id: string | null
          last_error: string | null
          last_synced_at: string | null
          organisation_id: string
          plan_id: string
          plan_title: string
          project_id: string
          status: string
          sync_as_profile_id: string | null
          sync_mode: string
          sync_mode_changed_at: string | null
          sync_mode_changed_by: string | null
          task_count: number
          unmatched_assignees: number
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "planner_plan_imports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_planner_two_way_allowed: {
        Args: { p_on: boolean; p_org: string }
        Returns: Json
      }
      set_programme_share_access: {
        Args: { p_access: string; p_share: string }
        Returns: undefined
      }
      set_project_share_access: {
        Args: { p_access: string; p_share: string }
        Returns: undefined
      }
      set_register_risk_matrix: {
        Args: { p_matrix_key: string; p_org: string }
        Returns: Json
      }
      set_report_inclusion: {
        Args: { p_entity_id: string; p_mode: string; p_report_id: string }
        Returns: undefined
      }
      set_session_rules: {
        Args: {
          p_idle_minutes: number
          p_max_hours: number
          p_organisation_id: string
        }
        Returns: undefined
      }
      set_team_admins_add_people: {
        Args: { p_enabled: boolean; p_organisation_id: string }
        Returns: undefined
      }
      set_two_step_required: {
        Args: { p_organisation_id: string; p_required: boolean }
        Returns: undefined
      }
      shared_join_domain_ids: {
        Args: { p_organisation_id: string }
        Returns: string[]
      }
      share_project: {
        Args: {
          p_access?: string
          p_profile?: string
          p_project: string
          p_workspace?: string
        }
        Returns: string
      }
      shared_programme_overview: {
        Args: { p_programme: string }
        Returns: Json
      }
      shared_programmes: { Args: Record<PropertyKey, never>; Returns: Json }
      start_business_case_stage: {
        Args: { p_business_case_id: string; p_stage: string }
        Returns: string
      }
      start_business_case_version: {
        Args: { p_business_case_id: string }
        Returns: string
      }
      start_organisation_export: {
        Args: { p_organisation_id: string }
        Returns: string
      }
      start_sprint: {
        Args: { p_sprint: string }
        Returns: {
          added_units: number | null
          capacity_units: number | null
          closed_at: string | null
          closed_by: string | null
          committed_units: number | null
          completed_units: number | null
          created_at: string
          created_by: string | null
          end_date: string
          goal: string | null
          id: string
          name: string
          organisation_id: string
          project_id: string
          removed_units: number | null
          start_date: string
          started_at: string | null
          started_by: string | null
          state: Database["public"]["Enums"]["sprint_state"]
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "sprints"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_business_case: {
        Args: { p_version_id: string }
        Returns: {
          appraisal_years: number
          business_case_id: string
          created_at: string
          created_by: string | null
          decided_at: string | null
          decision_id: string | null
          discount_rate: number
          funding_requested: number | null
          id: string
          organisation_id: string
          preferred_option_id: string | null
          price_base_year: number | null
          recorded_by: string | null
          stage: string
          status: Database["public"]["Enums"]["business_case_status"]
          submitted_at: string | null
          submitted_by: string | null
          updated_at: string
          version: number
          whole_life_cost: number | null
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "business_case_versions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_clinical_safety_document: {
        Args: { p_id: string; p_updated_at?: string }
        Returns: {
          created_at: string
          created_by: string | null
          decided_at: string | null
          document_id: string | null
          gate_id: string | null
          hazard_snapshot: Json | null
          id: string
          is_sample: boolean
          kind: string
          organisation_id: string
          project_id: string
          status: string
          submitted_at: string | null
          submitted_by: string | null
          summary: string | null
          superseded_at: string | null
          title: string
          updated_at: string
          version: number
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "clinical_safety_documents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_impact_assessment: {
        Args: { p_id: string; p_updated_at?: string }
        Returns: {
          approved_at: string | null
          created_at: string
          created_by: string | null
          efficiency_scheme_id: string | null
          entity_id: string
          entity_type: string
          equality: NonNullable<Json>
          full_required: boolean
          gate_id: string | null
          id: string
          is_sample: boolean
          material_change_at: string | null
          material_change_reason: string | null
          organisation_id: string
          programme_id: string | null
          project_id: string | null
          quality: NonNullable<Json>
          review_date: string | null
          screening: NonNullable<Json>
          screening_max_score: number
          status: string
          submitted_at: string | null
          submitted_by: string | null
          summary: string | null
          template: NonNullable<Json>
          template_version: number
          title: string
          updated_at: string
          version: number
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "impact_assessments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_report: {
        Args: { p_report_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          as_at: string
          blocks: NonNullable<Json>
          created_at: string
          created_by: string | null
          forum_id: string | null
          id: string
          meeting_id: string | null
          organisation_id: string
          overall_rating: string | null
          overall_rating_rationale: string | null
          previous_report_id: string | null
          published_at: string | null
          published_by: string | null
          rating_scheme_id: string | null
          scope_entity_id: string | null
          scope_items: Json | null
          scope_type: string
          selection_rules: NonNullable<Json>
          status: Database["public"]["Enums"]["report_status"]
          submitted_at: string | null
          template_id: string | null
          template_version: number | null
          title: string
          updated_at: string
          workspace_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "reports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_status_report: {
        Args: {
          p_decision_ids?: string[]
          p_expected_updated_at?: string
          p_project_id: string
          p_report: Json
          p_report_id?: string
        }
        Returns: {
          accomplished: string | null
          ai_draft: Json | null
          comments: string | null
          created_at: string
          created_by: string | null
          decisions_needed: string | null
          declared_benefit: Database["public"]["Enums"]["health"]
          effort: Database["public"]["Enums"]["health"]
          evidenced_benefit: Database["public"]["Enums"]["health"] | null
          evidenced_effort: Database["public"]["Enums"]["health"] | null
          evidenced_financial: Database["public"]["Enums"]["health"] | null
          evidenced_issue: Database["public"]["Enums"]["health"] | null
          evidenced_overall: Database["public"]["Enums"]["health"] | null
          evidenced_schedule: Database["public"]["Enums"]["health"] | null
          financial: Database["public"]["Enums"]["health"]
          id: string
          is_sample: boolean
          issue: Database["public"]["Enums"]["health"]
          organisation_id: string
          overall: Database["public"]["Enums"]["health"]
          override_reasons: NonNullable<Json>
          planned: string | null
          project_id: string
          ref: string
          reporting_date: string
          schedule: Database["public"]["Enums"]["health"]
          source: string
          status: Database["public"]["Enums"]["status_report_status"]
          submitted_at: string | null
          submitter_id: string | null
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "status_reports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      supersede_decision: {
        Args: {
          p_decision_id: string
          p_expected_updated_at?: string
          p_needed_by: string
        }
        Returns: {
          chosen_option_id: string | null
          context: string | null
          created_at: string
          created_by: string | null
          decided_by_forum_id: string | null
          decided_by_resource_id: string | null
          decided_meeting_id: string | null
          decision_date: string | null
          decision_maker_id: string | null
          evidence_link: string | null
          forum_id: string | null
          forum_list: string
          id: string
          impact_benefits: boolean
          impact_benefits_note: string | null
          impact_cost: boolean
          impact_cost_note: string | null
          impact_scope: boolean
          impact_scope_note: string | null
          impact_time: boolean
          impact_time_note: string | null
          is_sample: boolean
          needed_by_date: string | null
          organisation_id: string
          portfolio_id: string | null
          programme_id: string | null
          project_id: string | null
          rationale: string | null
          recorded_at: string | null
          recorded_by: string | null
          ref: string
          report_id: string | null
          status: Database["public"]["Enums"]["decision_status"]
          supersedes_id: string | null
          target_meeting_id: string | null
          title: string
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "decisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      unlink_planner_plan: { Args: { p_project: string }; Returns: number }
      unsubscribe_notification_emails: {
        Args: { p_token: string }
        Returns: boolean
      }
      update_pending_decision: {
        Args: {
          p_decision?: Json
          p_decision_id: string
          p_expected_updated_at?: string
          p_links?: Json
          p_options?: Json
        }
        Returns: {
          chosen_option_id: string | null
          context: string | null
          created_at: string
          created_by: string | null
          decided_by_forum_id: string | null
          decided_by_resource_id: string | null
          decided_meeting_id: string | null
          decision_date: string | null
          decision_maker_id: string | null
          evidence_link: string | null
          forum_id: string | null
          forum_list: string
          id: string
          impact_benefits: boolean
          impact_benefits_note: string | null
          impact_cost: boolean
          impact_cost_note: string | null
          impact_scope: boolean
          impact_scope_note: string | null
          impact_time: boolean
          impact_time_note: string | null
          is_sample: boolean
          needed_by_date: string | null
          organisation_id: string
          portfolio_id: string | null
          programme_id: string | null
          project_id: string | null
          rationale: string | null
          recorded_at: string | null
          recorded_by: string | null
          ref: string
          report_id: string | null
          status: Database["public"]["Enums"]["decision_status"]
          supersedes_id: string | null
          target_meeting_id: string | null
          title: string
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "decisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_report_to_template: {
        Args: { p_report_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          as_at: string
          blocks: NonNullable<Json>
          created_at: string
          created_by: string | null
          forum_id: string | null
          id: string
          meeting_id: string | null
          organisation_id: string
          overall_rating: string | null
          overall_rating_rationale: string | null
          previous_report_id: string | null
          published_at: string | null
          published_by: string | null
          rating_scheme_id: string | null
          scope_entity_id: string | null
          scope_items: Json | null
          scope_type: string
          selection_rules: NonNullable<Json>
          status: Database["public"]["Enums"]["report_status"]
          submitted_at: string | null
          template_id: string | null
          template_version: number | null
          title: string
          updated_at: string
          workspace_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "reports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      use_my_planner_account: {
        Args: { p_project: string }
        Returns: {
          created_at: string
          created_by: string | null
          group_id: string | null
          last_error: string | null
          last_synced_at: string | null
          organisation_id: string
          plan_id: string
          plan_title: string
          project_id: string
          status: string
          sync_as_profile_id: string | null
          task_count: number
          unmatched_assignees: number
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "planner_plan_imports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      validate_efficiency_actuals: {
        Args: { p_months?: string[]; p_scheme: string }
        Returns: number
      }
      validate_efficiency_scheme: {
        Args: {
          p_comment?: string
          p_id: string
          p_updated_at?: string
          p_validate?: boolean
        }
        Returns: {
          benefit_id: string | null
          business_unit: string | null
          category: string | null
          confidence: string | null
          created_at: string
          created_by: string | null
          delivery_plan: string | null
          description: string | null
          executive_lead_id: string | null
          finance_comment: string | null
          finance_lead_id: string | null
          finance_validated_at: string | null
          finance_validated_by: string | null
          full_year_effect: number | null
          id: string
          is_sample: boolean
          organisation_id: string
          programme_id: string | null
          project_id: string | null
          recurrence: string
          ref: string
          savings_type: string
          scheme_lead_id: string | null
          stage: string
          stage_changed_at: string
          start_month: string | null
          title: string
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "efficiency_schemes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      withdraw_contribution: {
        Args: { p_contribution: string }
        Returns: undefined
      }
      withdraw_decision: {
        Args: {
          p_decision_id: string
          p_expected_updated_at?: string
          p_reason: string
        }
        Returns: {
          chosen_option_id: string | null
          context: string | null
          created_at: string
          created_by: string | null
          decided_by_forum_id: string | null
          decided_by_resource_id: string | null
          decided_meeting_id: string | null
          decision_date: string | null
          decision_maker_id: string | null
          evidence_link: string | null
          forum_id: string | null
          forum_list: string
          id: string
          impact_benefits: boolean
          impact_benefits_note: string | null
          impact_cost: boolean
          impact_cost_note: string | null
          impact_scope: boolean
          impact_scope_note: string | null
          impact_time: boolean
          impact_time_note: string | null
          is_sample: boolean
          needed_by_date: string | null
          organisation_id: string
          portfolio_id: string | null
          programme_id: string | null
          project_id: string | null
          rationale: string | null
          recorded_at: string | null
          recorded_by: string | null
          ref: string
          report_id: string | null
          status: Database["public"]["Enums"]["decision_status"]
          supersedes_id: string | null
          target_meeting_id: string | null
          title: string
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "decisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      withdraw_join_request: {
        Args: { p_request_id: string }
        Returns: undefined
      }
      withdraw_report: {
        Args: { p_reason: string; p_report_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          as_at: string
          blocks: NonNullable<Json>
          created_at: string
          created_by: string | null
          forum_id: string | null
          id: string
          meeting_id: string | null
          organisation_id: string
          overall_rating: string | null
          overall_rating_rationale: string | null
          previous_report_id: string | null
          published_at: string | null
          published_by: string | null
          rating_scheme_id: string | null
          scope_entity_id: string | null
          scope_items: Json | null
          scope_type: string
          selection_rules: NonNullable<Json>
          status: Database["public"]["Enums"]["report_status"]
          submitted_at: string | null
          template_id: string | null
          template_version: number | null
          title: string
          updated_at: string
          workspace_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "reports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      action_status: "open" | "in_progress" | "done"
      actuals_import_mode: "replace" | "add"
      app_role: "viewer" | "contributor" | "manager" | "pmo" | "admin"
      assumption_status: "open" | "validated" | "invalidated"
      baseline_source:
        | "initial"
        | "business_case"
        | "change_request"
        | "pmo_adjustment"
        | "migration"
      benefit_classification:
        | "cash_releasing"
        | "non_cash_releasing"
        | "qualitative"
        | "societal"
      benefit_review_type: "scheduled" | "post_implementation"
      benefit_status:
        | "identified"
        | "validated"
        | "planned"
        | "in_realisation"
        | "realised"
        | "partially_realised"
        | "not_realised"
        | "closed"
      benefit_type: "benefit" | "disbenefit"
      booking_type: "soft" | "hard"
      business_case_status:
        | "draft"
        | "submitted"
        | "approved"
        | "rejected"
        | "superseded"
      capability_status: "planned" | "in_progress" | "delivered" | "accepted"
      change_status: "proposed" | "approved" | "rejected"
      confidence: "low" | "medium" | "high"
      conflict_resolution: "kept_planner" | "reapplied"
      criticality: "low" | "medium" | "high"
      decision_event_type:
        | "edited"
        | "deferred"
        | "made"
        | "superseded"
        | "reversed"
        | "withdrawn"
      decision_status:
        | "pending"
        | "made"
        | "superseded"
        | "reversed"
        | "withdrawn"
      delivery_status: "on_track" | "future" | "late" | "overdue" | "completed"
      dependency_type:
        | "sequencing"
        | "alignment"
        | "information"
        | "resource"
        | "external"
      dependency_validation:
        | "inferred"
        | "proposed"
        | "confirmed"
        | "closed"
        | "broken"
      document_scope: "project" | "programme" | "capability" | "business_case"
      entity_state: "active" | "closed"
      external_source: "planner_basic" | "planner_premium" | "import"
      financial_kind: "budget" | "actual" | "forecast"
      forecast_capture_source: "close" | "scheduled"
      forum_cadence:
        | "weekly"
        | "fortnightly"
        | "monthly"
        | "quarterly"
        | "ad_hoc"
      forum_level: "project" | "programme" | "portfolio" | "organisation"
      forum_role: "chair" | "secretary" | "member" | "contributor" | "observer"
      gate_check_key:
        | "benefit_profiles_owned"
        | "benefit_baselines"
        | "benefits_handover"
        | "lessons_reviewed"
        | "phase_lessons_review"
      health: "not_set" | "green" | "amber" | "red"
      issue_severity: "low" | "medium" | "high"
      leave_type: "annual_leave" | "training" | "other"
      lesson_applicability: "this_project" | "similar_projects" | "all_projects"
      lesson_status: "identified" | "action_agreed" | "embedded" | "closed"
      lesson_type: "success" | "problem"
      measure_frequency: "monthly" | "quarterly" | "annually"
      measurement_status: "submitted" | "validated" | "queried"
      meeting_status: "planned" | "held" | "cancelled"
      milestone_type:
        | "delivery"
        | "gate"
        | "key_date"
        | "external_dependency"
        | "approval"
      ms_connection_status:
        | "not_connected"
        | "pending_approval"
        | "connected"
        | "needs_reconnect"
      offer_response: "accepted" | "declined" | "proposed_date"
      open_closed: "open" | "closed"
      outbox_status: "queued" | "sending" | "retrying" | "failed"
      outcome_status: "planned" | "emerging" | "achieved" | "not_achieved"
      plan_kind: "basic" | "premium"
      priority: "low" | "moderate" | "high" | "critical"
      project_role:
        | "project_manager"
        | "project_officer"
        | "programme_manager"
        | "team_member"
        | "sponsor"
      project_state: "proposed" | "active" | "on_hold" | "closed"
      project_tier: "small" | "medium" | "large"
      report_status:
        | "draft"
        | "in_review"
        | "approved"
        | "published"
        | "withdrawn"
      reporting_cadence: "weekly" | "fortnightly" | "monthly"
      request_status: "new" | "in_review" | "on_hold" | "approved" | "rejected"
      risk_response: "avoid" | "reduce" | "transfer" | "accept"
      spend_type: "capital" | "operating"
      sprint_state: "planned" | "active" | "closed"
      status_category: "todo" | "in_progress" | "done"
      status_report_status: "draft" | "submitted"
      sync_health: "healthy" | "warning" | "failing"
      sync_log_kind:
        | "read"
        | "write"
        | "throttled"
        | "failed"
        | "deleted"
        | "directory"
      sync_mode: "polling" | "live_updates" | "change_tracking"
      task_source: "native" | "planner_basic" | "planner_premium"
      work_item_status:
        | "issued"
        | "not_started"
        | "in_progress"
        | "blocked"
        | "done"
        | "cancelled"
      work_item_type: "task" | "story" | "bug" | "spike" | "milestone_task"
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
      action_status: ["open", "in_progress", "done"],
      actuals_import_mode: ["replace", "add"],
      app_role: ["viewer", "contributor", "manager", "pmo", "admin"],
      assumption_status: ["open", "validated", "invalidated"],
      baseline_source: [
        "initial",
        "business_case",
        "change_request",
        "pmo_adjustment",
        "migration",
      ],
      benefit_classification: [
        "cash_releasing",
        "non_cash_releasing",
        "qualitative",
        "societal",
      ],
      benefit_review_type: ["scheduled", "post_implementation"],
      benefit_status: [
        "identified",
        "validated",
        "planned",
        "in_realisation",
        "realised",
        "partially_realised",
        "not_realised",
        "closed",
      ],
      benefit_type: ["benefit", "disbenefit"],
      booking_type: ["soft", "hard"],
      business_case_status: [
        "draft",
        "submitted",
        "approved",
        "rejected",
        "superseded",
      ],
      capability_status: ["planned", "in_progress", "delivered", "accepted"],
      change_status: ["proposed", "approved", "rejected"],
      confidence: ["low", "medium", "high"],
      conflict_resolution: ["kept_planner", "reapplied"],
      criticality: ["low", "medium", "high"],
      decision_event_type: [
        "edited",
        "deferred",
        "made",
        "superseded",
        "reversed",
        "withdrawn",
      ],
      decision_status: [
        "pending",
        "made",
        "superseded",
        "reversed",
        "withdrawn",
      ],
      delivery_status: ["on_track", "future", "late", "overdue", "completed"],
      dependency_type: [
        "sequencing",
        "alignment",
        "information",
        "resource",
        "external",
      ],
      dependency_validation: [
        "inferred",
        "proposed",
        "confirmed",
        "closed",
        "broken",
      ],
      document_scope: ["project", "programme", "capability", "business_case"],
      entity_state: ["active", "closed"],
      external_source: ["planner_basic", "planner_premium", "import"],
      financial_kind: ["budget", "actual", "forecast"],
      forecast_capture_source: ["close", "scheduled"],
      forum_cadence: [
        "weekly",
        "fortnightly",
        "monthly",
        "quarterly",
        "ad_hoc",
      ],
      forum_level: ["project", "programme", "portfolio", "organisation"],
      forum_role: ["chair", "secretary", "member", "contributor", "observer"],
      gate_check_key: [
        "benefit_profiles_owned",
        "benefit_baselines",
        "benefits_handover",
        "lessons_reviewed",
        "phase_lessons_review",
      ],
      health: ["not_set", "green", "amber", "red"],
      issue_severity: ["low", "medium", "high"],
      leave_type: ["annual_leave", "training", "other"],
      lesson_applicability: [
        "this_project",
        "similar_projects",
        "all_projects",
      ],
      lesson_status: ["identified", "action_agreed", "embedded", "closed"],
      lesson_type: ["success", "problem"],
      measure_frequency: ["monthly", "quarterly", "annually"],
      measurement_status: ["submitted", "validated", "queried"],
      meeting_status: ["planned", "held", "cancelled"],
      milestone_type: [
        "delivery",
        "gate",
        "key_date",
        "external_dependency",
        "approval",
      ],
      ms_connection_status: [
        "not_connected",
        "pending_approval",
        "connected",
        "needs_reconnect",
      ],
      offer_response: ["accepted", "declined", "proposed_date"],
      open_closed: ["open", "closed"],
      outbox_status: ["queued", "sending", "retrying", "failed"],
      outcome_status: ["planned", "emerging", "achieved", "not_achieved"],
      plan_kind: ["basic", "premium"],
      priority: ["low", "moderate", "high", "critical"],
      project_role: [
        "project_manager",
        "project_officer",
        "programme_manager",
        "team_member",
        "sponsor",
      ],
      project_state: ["proposed", "active", "on_hold", "closed"],
      project_tier: ["small", "medium", "large"],
      report_status: [
        "draft",
        "in_review",
        "approved",
        "published",
        "withdrawn",
      ],
      reporting_cadence: ["weekly", "fortnightly", "monthly"],
      request_status: ["new", "in_review", "on_hold", "approved", "rejected"],
      risk_response: ["avoid", "reduce", "transfer", "accept"],
      spend_type: ["capital", "operating"],
      sprint_state: ["planned", "active", "closed"],
      status_category: ["todo", "in_progress", "done"],
      status_report_status: ["draft", "submitted"],
      sync_health: ["healthy", "warning", "failing"],
      sync_log_kind: [
        "read",
        "write",
        "throttled",
        "failed",
        "deleted",
        "directory",
      ],
      sync_mode: ["polling", "live_updates", "change_tracking"],
      task_source: ["native", "planner_basic", "planner_premium"],
      work_item_status: [
        "issued",
        "not_started",
        "in_progress",
        "blocked",
        "done",
        "cancelled",
      ],
      work_item_type: ["task", "story", "bug", "spike", "milestone_task"],
    },
  },
} as const
