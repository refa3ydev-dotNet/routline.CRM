export interface Property {
  id: string
  label: string
  required?: boolean
  selected: boolean
  type?: string
}

export const DEFAULT_FIELDS: Property[] = [
  // Contact Activity
  { id: "act_membership_notes", label: "Membership notes", selected: true, type: "textarea" },
  { id: "act_message", label: "Message", selected: true, type: "textarea" },
  { id: "act_status", label: "Status", selected: true, type: "select" },

  // Contact Information
  { id: "annual_revenue", label: "Annual revenue", selected: true, type: "number" },
  { id: "chat_iql_date", label: "Chat Assistant IQL Date", selected: true, type: "date" },
  { id: "chat_source", label: "Chat Assistant Source", selected: true, type: "text" },
  { id: "chat_summary", label: "Chat Assistant:Summary", selected: true, type: "textarea" },
  { id: "city", label: "City", selected: true, type: "text" },
  { id: "company_name", label: "Company name", selected: true, type: "text" },
  { id: "country", label: "Country/Region", selected: true, type: "select" },
  { id: "country_code", label: "Country/Region Code", selected: true, type: "text" },
  { id: "email", label: "Email", required: true, selected: true, type: "email" },
  { id: "employment_role", label: "Employment Role", selected: true, type: "text" },
  { id: "employment_seniority", label: "Employment Seniority", selected: true, type: "select" },
  { id: "employment_sub_role", label: "Employment Sub Role", selected: true, type: "text" },
  { id: "fav_topics", label: "Favorite Content Topics", selected: true, type: "text" },
  { id: "fax", label: "Fax number", selected: true, type: "tel" },
  { id: "first_name", label: "First name", required: true, selected: true, type: "text" },
  { id: "industry", label: "Industry", selected: true, type: "select" },
  { id: "inferred_langs", label: "Inferred Language Codes", selected: true, type: "text" },
  { id: "job_title", label: "Job title", selected: true, type: "text" },
  { id: "last_name", label: "Last name", required: true, selected: true, type: "text" },
  { id: "lifecycle_stage", label: "Lifecycle stage", selected: true, type: "select" },
  { id: "member_email", label: "Member email", selected: true, type: "email" },
  { id: "mobile_phone", label: "Mobile phone number", selected: true, type: "tel" },
  { id: "num_employees", label: "Number of employees", selected: true, type: "number" },
  { id: "persona", label: "Persona", selected: true, type: "select" },
  { id: "phone", label: "Phone number", selected: true, type: "tel" },
  { id: "postal_code", label: "Postal code", selected: true, type: "text" },
  { id: "pref_channels", label: "Preferred channels", selected: true, type: "select" },
  { id: "pref_lang", label: "Preferred language", selected: true, type: "select" },
  { id: "salutation", label: "Salutation", selected: true, type: "select" },
  { id: "state_region", label: "State/Region", selected: true, type: "select" },
  { id: "state_region_code", label: "State/Region Code", selected: true, type: "text" },
  { id: "street_address", label: "Street address", selected: true, type: "text" },
  { id: "timezone", label: "Time zone", selected: true, type: "select" },
  { id: "twitter", label: "Twitter username", selected: true, type: "text" },
  { id: "website", label: "Website URL", selected: true, type: "url" },
  { id: "whatsapp", label: "WhatsApp Phone Number", selected: true, type: "tel" },

  // Conversion Information
  { id: "fb_click_id", label: "Facebook click id", selected: true, type: "text" },
  { id: "google_click_id", label: "Google ad click id", selected: true, type: "text" },
  { id: "linkedin_click_id", label: "LinkedIn click id", selected: true, type: "text" },
  { id: "tiktok_click_id", label: "TikTok click id", selected: true, type: "text" },

  // Deal Information
  { id: "buying_role", label: "Buying Role", selected: true, type: "select" },
  { id: "deal_close_date", label: "Close date", selected: true, type: "date" },

  // Email Information
  { id: "email_quarantine_reason", label: "Email address quarantine reason", selected: true, type: "text" },
  { id: "email_type", label: "Email type", selected: true, type: "select" },
  { id: "email_legal_basis", label: "Legal basis for processing contact's data", required: true, selected: true, type: "select" },

  // Facebook Ads properties
  { id: "fb_company_size", label: "Company size", selected: true, type: "select" },
  { id: "fb_dob", label: "Date of birth", selected: true, type: "date" },
  { id: "fb_degree", label: "Degree", selected: true, type: "text" },
  { id: "fb_field_study", label: "Field of study", selected: true, type: "text" },
  { id: "fb_gender", label: "Gender", selected: true, type: "select" },
  { id: "fb_grad_date", label: "Graduation date", selected: true, type: "date" },
  { id: "fb_job_function", label: "Job function", selected: true, type: "text" },
  { id: "fb_marital", label: "Marital status", selected: true, type: "select" },
  { id: "fb_military", label: "Military status", selected: true, type: "select" },
  { id: "fb_rel_status", label: "Relationship status", selected: true, type: "select" },
  { id: "fb_school", label: "School", selected: true, type: "text" },
  { id: "fb_seniority", label: "Seniority", selected: true, type: "select" },
  { id: "fb_start_date", label: "Start date", selected: true, type: "date" },
  { id: "fb_work_email", label: "Work email", selected: true, type: "email" },

  // Sales properties
  { id: "owner", label: "Contact owner", selected: true, type: "select" },
  { id: "lead_status", label: "Lead status", selected: true, type: "select" },

  // Social media information
  { id: "linkedin_url", label: "LinkedIn URL", selected: true, type: "url" },

  // Web analytics history
  { id: "latest_traffic_source", label: "Latest Traffic Source", selected: true, type: "select" },
  { id: "latest_traffic_source_date", label: "Latest Traffic Source Date", selected: true, type: "date" },
  { id: "orig_traffic_source", label: "Original Traffic Source", selected: true, type: "select" },
]
