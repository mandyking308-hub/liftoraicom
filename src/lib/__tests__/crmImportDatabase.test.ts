import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

const socket = process.env.CRM_IMPORT_TEST_PGHOST;
const local = socket?.startsWith("/tmp/") ? describe : describe.skip;
const env = { ...process.env, PGHOST: socket, PGPORT: "55441", PGUSER: "postgres", PGDATABASE: "postgres", PGPASSWORD: "", PGSSLMODE: "disable" };
function sql(query: string) {
  return execFileSync("psql", ["-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1"], { input: query, env, encoding: "utf8" });
}
function check(body: string) {
  sql(`BEGIN; TRUNCATE public.contacts; DO $test$ DECLARE result jsonb; BEGIN ${body} END $test$; ROLLBACK;`);
}

local("CRM import blank-field regression (disposable database only)", () => {
  beforeAll(() => {
    sql(`CREATE ROLE authenticated; CREATE ROLE anon;
      CREATE TYPE public.contact_sendable_status AS ENUM ('sendable','needs_review');
      CREATE FUNCTION public._is_founder_or_admin() RETURNS boolean LANGUAGE sql AS $$ SELECT coalesce(current_setting('test.founder',true),'true')='true' $$;
      CREATE TABLE public.contacts (
        id uuid DEFAULT gen_random_uuid(), email text, first_name text, last_name text,
        name text NOT NULL DEFAULT '', company text NOT NULL DEFAULT '', role text NOT NULL DEFAULT '',
        country text, phone text, linkedin_url text, industry text, tags text[], source text, data_source text,
        source_collected_at timestamptz, email_verified_status text, sendable_status public.contact_sendable_status,
        compliance_status text, lawful_basis text, lawful_basis_recorded_at timestamptz, updated_at timestamptz,
        is_globally_suppressed boolean DEFAULT false, hard_bounced boolean DEFAULT false,
        unsubscribed_at timestamptz, do_not_contact_at timestamptz);
      ${readFileSync("docs/candidates/crm-import-blank-fields.sql", "utf8")}`);
  });
  it.each(["", null, undefined])("keeps a missing company without aborting later rows (%s)", (company) => {
    const rows = JSON.stringify([{ email: "blank@example.invalid", company }, { email: "next@example.invalid", company: "Recorded School" }]);
    expect(() => check(`
      result:=public.crm_import_contacts('${rows}'::jsonb,'Education');
      IF result->>'new'<>'2' OR (SELECT company FROM contacts WHERE email='blank@example.invalid') IS DISTINCT FROM ''
        OR (SELECT company FROM contacts WHERE email='next@example.invalid')<>'Recorded School' THEN RAISE EXCEPTION 'Blank company stopped import'; END IF;
    `)).not.toThrow();
  });
  it("keeps missing names and job titles as empty recorded fields", () => {
    expect(() => check(`
      PERFORM public.crm_import_contacts('[{"email":"blank@example.invalid"}]','Education');
      IF (SELECT name<>'' OR role<>'' FROM contacts LIMIT 1) THEN RAISE EXCEPTION 'Invented required fields'; END IF;
    `)).not.toThrow();
  });
  it("retries merge by case-insensitive email and preserve nonempty details", () => {
    expect(() => check(`
      PERFORM public.crm_import_contacts('[{"email":"person@example.invalid","company":"Original","role":"Head","first_name":"Jane"}]','Education');
      result:=public.crm_import_contacts('[{"email":"PERSON@example.invalid","company":"Replacement","role":"Other","first_name":"Other"}]','Education');
      IF result->>'new'<>'0' OR result->>'merged'<>'1' OR (SELECT count(*) FROM contacts)<>1
        OR (SELECT company<>'Original' OR role<>'Head' OR name<>'Jane' FROM contacts LIMIT 1) THEN RAISE EXCEPTION 'Retry duplicated or overwrote'; END IF;
    `)).not.toThrow();
  });
  it("fills blank required fields without clearing suppression or email status", () => {
    expect(() => check(`
      PERFORM public.crm_import_contacts('[{"email":"person@example.invalid"}]','Education');
      UPDATE contacts SET is_globally_suppressed=true;
      result:=public.crm_import_contacts('[{"email":"person@example.invalid","company":"Recorded School","role":"Head","first_name":"Jane","email_status":"verified"}]','Education');
      IF result->>'do_not_contact'<>'1' OR (SELECT company<>'Recorded School' OR role<>'Head' OR name<>'Jane'
        OR NOT is_globally_suppressed OR email_verified_status<>'unknown' OR sendable_status<>'needs_review' FROM contacts LIMIT 1) THEN RAISE EXCEPTION 'Blank merge changed safeguards'; END IF;
    `)).not.toThrow();
  });
  it("still refuses non-founders", () => {
    expect(() => sql(`BEGIN; SET LOCAL test.founder='false'; SELECT public.crm_import_contacts('[]','Education'); ROLLBACK;`)).toThrow();
  });
});