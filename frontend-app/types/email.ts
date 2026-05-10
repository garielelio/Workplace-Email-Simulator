export type EmailFolder = "inbox" | "sent" | "drafts" | "trash" | "starred";

export interface Email {
  id: string;
  thread_id: string;
  created_at: string;
  evaluation_score: number;
  evaluation_feedback: string;
  sent_by: "profile" | "persona";
  profile_id: string | null
  persona_id: string | null
  subject: string;
  body: string;

  profile?: {
    id: string;
    full_name: string;
  };

  persona?: {
    id: string;
    name: string;
    system_prompt?: string | null;
  };
  // Optional enriched fields (join with profiles table if you have one)
  // sender_name?: string;
  // sender_email?: string;
  // recipient_name?: string;
  // recipient_email?: string;
  is_read?: boolean;
  // is_starred?: boolean;
}

export interface EmailThread {
  thread_id: string;
  emails: Email[];
  latestEmail: Email;
}
