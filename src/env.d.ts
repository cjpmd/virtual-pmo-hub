/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "false" switches off self-service organisation creation (the kill switch). Default on. */
  readonly VITE_SELF_SIGNUP?: string;
  /** "true" shows board automations (hidden until work package 4.3). Default off. */
  readonly VITE_BOARD_AUTOMATIONS?: string;
  /** "true" shows Microsoft Planner sync (hidden until Phase 5). Default off. */
  readonly VITE_PLANNER_SYNC?: string;
  readonly VITE_PLANNER_IMPORT?: string;
  /** "true" shows the project Delivery tab (sprints, hidden until Phase 3). Default off. */
  readonly VITE_SPRINT_DELIVERY?: string;
  /** Address that receives access and demo requests from /request-access. */
  readonly VITE_CONTACT_EMAIL?: string;
  /** Supabase project URL; the client falls back to production only when unset (RB-47). */
  readonly VITE_SUPABASE_URL?: string;
  /** Supabase publishable (anon) key for the same project. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
