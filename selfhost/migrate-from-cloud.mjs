// Copies Evenly's data from the Supabase Cloud project to a self-hosted Supabase.
//
//   1. Copy selfhost/migrate.example.env to selfhost/.env.migrate and fill it in.
//   2. From the project folder:  node --env-file=selfhost/.env.migrate selfhost/migrate-from-cloud.mjs
//
// Keeps every row's id, so existing tab links keep working. Copies the QR images
// and points qr_image_url at the new server. Safe to re-run: rows are upserted.
// Add --force to copy even if the column check finds differences.

import { createClient } from "@supabase/supabase-js";

const TABLES = ["tabs", "tab_members", "expenses", "expense_splits", "payments"]; // parent tables first
const BUCKET = "qr-codes";
const PAGE = 1000;

const env = (name) => {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(`Missing ${name}. Fill in selfhost/.env.migrate (see migrate.example.env).`);
    process.exit(1);
  }
  return value.replace(/\/+$/, "");
};

const OLD_URL = env("OLD_SUPABASE_URL");
const OLD_KEY = env("OLD_SUPABASE_ANON_KEY");
const NEW_URL = env("NEW_SUPABASE_URL");
const NEW_KEY = env("NEW_SUPABASE_SERVICE_ROLE_KEY");
const force = process.argv.includes("--force");

const options = { auth: { persistSession: false, autoRefreshToken: false } };
const oldDb = createClient(OLD_URL, OLD_KEY, options);
const newDb = createClient(NEW_URL, NEW_KEY, options);

// Column lists per table, from PostgREST's OpenAPI description.
async function columns(url, key) {
  const res = await fetch(`${url}/rest/v1/`, {
    headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/openapi+json" },
  });
  if (!res.ok) throw new Error(`${url}/rest/v1/ answered ${res.status}: ${await res.text()}`);
  const spec = await res.json();
  const defs = spec.definitions ?? spec.components?.schemas ?? {};
  return Object.fromEntries(TABLES.map((t) => [t, Object.keys(defs[t]?.properties ?? {})]));
}

async function checkSchema() {
  const [oldCols, newCols] = await Promise.all([columns(OLD_URL, OLD_KEY), columns(NEW_URL, NEW_KEY)]);
  let problems = 0;
  for (const t of TABLES) {
    if (newCols[t].length === 0) {
      console.error(`  ✗ ${t}: table missing on the new server (did you run selfhost/schema.sql?)`);
      problems++;
      continue;
    }
    const missing = oldCols[t].filter((c) => !newCols[t].includes(c));
    if (missing.length) {
      console.error(`  ✗ ${t}: new server lacks column(s) ${missing.join(", ")}`);
      problems++;
    } else {
      console.log(`  ✓ ${t}`);
    }
  }
  if (problems && !force) {
    console.error("\nAdd the missing columns to selfhost/schema.sql and run it again, or re-run with --force.");
    process.exit(1);
  }
}

async function readAll(table) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await oldDb.from(table).select("*").range(from, from + PAGE - 1);
    if (error) throw new Error(`Reading ${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

async function writeAll(table, rows) {
  for (let i = 0; i < rows.length; i += 500) {
    const batch = rows.slice(i, i + 500);
    const { error } = batch[0] && "id" in batch[0]
      ? await newDb.from(table).upsert(batch, { onConflict: "id" })
      : await newDb.from(table).insert(batch);
    if (error) throw new Error(`Writing ${table}: ${error.message}`);
  }
}

// Download each uploaded QR image and re-upload it under the same name.
async function copyQrImages(members) {
  const oldPrefix = `${OLD_URL}/storage/v1/object/public/${BUCKET}/`;
  let copied = 0;
  for (const member of members) {
    const url = member.qr_image_url;
    if (!url?.startsWith(oldPrefix)) continue;
    const path = decodeURIComponent(url.slice(oldPrefix.length).split("?")[0]);

    const res = await fetch(url);
    if (!res.ok) {
      console.warn(`  ! could not download ${path} (${res.status}); leaving ${member.name}'s QR as is`);
      continue;
    }
    const body = await res.blob();
    const { error } = await newDb.storage
      .from(BUCKET)
      .upload(path, body, { upsert: true, contentType: body.type || undefined });
    if (error) throw new Error(`Uploading ${path}: ${error.message}`);

    member.qr_image_url = newDb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    copied++;
  }
  return copied;
}

console.log(`From ${OLD_URL}\nTo   ${NEW_URL}\n\nChecking columns...`);
await checkSchema();

const data = {};
for (const t of TABLES) data[t] = await readAll(t);

console.log("\nCopying QR images...");
console.log(`  ${await copyQrImages(data.tab_members)} image(s) copied`);

console.log("\nCopying rows...");
for (const t of TABLES) {
  await writeAll(t, data[t]);
  console.log(`  ${t}: ${data[t].length}`);
}

console.log("\nDone. Open a tab from your recent list on the new server to check it.");
