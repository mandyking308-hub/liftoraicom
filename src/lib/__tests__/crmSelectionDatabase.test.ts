import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const socket = process.env.CRM_SELECTION_TEST_PGHOST;
const local = socket?.startsWith("/tmp/") ? describe : describe.skip;
const env = { ...process.env, PGHOST: socket, PGPORT: "55441", PGUSER: "postgres", PGDATABASE: "postgres", PGPASSWORD: "", PGSSLMODE: "disable" };
function sql(body: string) {
  return execFileSync("psql", ["-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1"], { input: body, env, encoding: "utf8" });
}
local("CRM complete selection migration", () => {
  it("returns all 6,107 IDs and pages identical creation timestamps exactly once", () => {
    const output = sql(`BEGIN;
      CREATE TABLE public.contacts(id integer PRIMARY KEY, created_at timestamptz);
      INSERT INTO public.contacts SELECT i, '2026-12-04T07:00:00Z' FROM generate_series(1,6107) i;
      CREATE FUNCTION public.crm_people_search(text,text,text,text,boolean,integer,boolean,integer,integer,boolean)
      RETURNS jsonb LANGUAGE plpgsql AS $$
      DECLARE v_ids jsonb; v_rows jsonb;
      BEGIN
        CREATE TEMP TABLE _crm_hits ON COMMIT DROP AS SELECT id FROM contacts;
        IF $10 THEN
          SELECT jsonb_agg(id) INTO v_ids FROM (SELECT id FROM _crm_hits LIMIT 5000) x;
          DROP TABLE _crm_hits;
          RETURN v_ids;
        END IF;
        SELECT jsonb_agg(id) INTO v_rows FROM (SELECT c.id FROM contacts c ORDER BY c.created_at DESC LIMIT least($8,200) OFFSET $9) t;
        DROP TABLE _crm_hits;
        RETURN v_rows;
      END $$;
      ${readFileSync("docs/candidates/crm-complete-selection.sql", "utf8")}
      SELECT jsonb_array_length(public.crm_people_search(null,null,null,null,false,null,false,200,0,true));
      SELECT public.crm_people_search(null,null,null,null,false,null,false,200,0,false)->>0;
      SELECT public.crm_people_search(null,null,null,null,false,null,false,200,200,false)->>0;
      ROLLBACK;`);
    expect(output.trim().split("\n")).toEqual(["6107", "6107", "5907"]);
  });
});