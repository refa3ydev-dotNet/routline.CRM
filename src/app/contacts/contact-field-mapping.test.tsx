import { describe, expect, it } from "vitest"
import { CONTACT_FIELD_MAPPING, STANDARD_CONTACT_FIELDS } from "./contact-field-mapping"

describe("contact-field-mapping", () => {
  it("maps every UI alias strictly to a canonical writable Contacts API field", () => {
    for (const [alias, target] of Object.entries(CONTACT_FIELD_MAPPING)) {
      expect(STANDARD_CONTACT_FIELDS.has(target), `Alias '${alias}' maps to non-standard field '${target}'`).toBe(true)
    }
  })

  it("reconciles formerly mismatched legacy aliases to canonical backend keys", () => {
    expect(CONTACT_FIELD_MAPPING["state_region"]).toBe("state")
    expect(CONTACT_FIELD_MAPPING["state_region_code"]).toBe("state_code")
    expect(CONTACT_FIELD_MAPPING["timezone"]).toBe("time_zone")
    expect(CONTACT_FIELD_MAPPING["num_employees"]).toBe("number_of_employees")
    expect(CONTACT_FIELD_MAPPING["pref_lang"]).toBe("preferred_language")
    expect(CONTACT_FIELD_MAPPING["pref_channels"]).toBe("preferred_channels")
    expect(CONTACT_FIELD_MAPPING["whatsapp"]).toBe("whatsapp_phone")
    expect(CONTACT_FIELD_MAPPING["fax"]).toBe("fax_number")
    expect(CONTACT_FIELD_MAPPING["website"]).toBe("website_url")
    expect(CONTACT_FIELD_MAPPING["twitter"]).toBe("twitter_username")
    expect(CONTACT_FIELD_MAPPING["job-title"]).toBe("job_title")
    expect(CONTACT_FIELD_MAPPING["Job Title"]).toBe("job_title")
  })

  it("excludes non-writable legacy fields from STANDARD_CONTACT_FIELDS", () => {
    for (const legacy of [
      "state_region", "state_region_code", "timezone", "company_name", "num_employees",
      "pref_lang", "whatsapp", "fax", "website", "twitter", "sales_score", "sales_unworked",
      "record_id", "record_source", "email_confirmed", "email_domain", "enrichment_opt_out",
      "buying_role_secondary",
    ]) {
      expect(STANDARD_CONTACT_FIELDS.has(legacy)).toBe(false)
    }
  })
})
