# Self-hosting Evenly's database

Evenly talks to Supabase (database, live sync, QR image storage). Supabase is
open source, so instead of the free cloud plan, which pauses after a week without
activity, you can run the same software on your own server. It never pauses, and
the app only needs a new URL and key.

The trade-off: the server must stay up, and backups and updates are now your job.

## What you need

- **A Linux server**, running 24/7, with at least **4 GB RAM, 2 CPU cores and
  40 GB SSD** (Supabase's minimum; 8 GB is more comfortable). Ubuntu 24.04 is
  assumed below. A 1 GB "$5" server is too small.
  - Free: Oracle Cloud's Always Free tier (Arm VM). Sign-up can be fussy.
  - Cheap: a 4 GB VPS from Hetzner, DigitalOcean, Vultr etc. (around $5–$25/month).
- **A domain or subdomain** pointing at the server, e.g. `db.yourdomain.com`.
  The site on Vercel is HTTPS, so browsers will only talk to an HTTPS database
  address. A free DuckDNS name (`yourname.duckdns.org`) works too.
- Your old Supabase project **resumed** for the copy (step 6). You can pause or
  delete it afterwards.

## 1. Create the server and open only the web ports

In your provider's firewall (often called "security group" or "security list"),
allow inbound **22** (SSH), **80** and **443** only. Use the provider's firewall,
not `ufw`: ports Docker publishes skip `ufw` rules, so 8000 and 5432 would stay open.

Point your domain at the server: a DNS **A record** for `db.yourdomain.com` →
the server's public IP.

## 2. Install Docker

SSH in, then:

```sh
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER   # then log out and back in
```

## 3. Install Supabase

Supabase's official setup script downloads the Docker files into
`supabase-project/` and generates every password and key:

```sh
curl -fsSL https://supabase.link/setup.sh | sh
cd supabase-project
```

Then open `.env` (`nano .env`) and set these lines, using your own domain and
your Vercel site's address:

```
SUPABASE_PUBLIC_URL=https://db.yourdomain.com
API_EXTERNAL_URL=https://db.yourdomain.com/auth/v1
SITE_URL=https://your-evenly-site.vercel.app
PROXY_DOMAIN=db.yourdomain.com
```

Leave the generated secrets alone. Show them any time with `sh run.sh secrets`.
Keep `SERVICE_ROLE_KEY`, `POSTGRES_PASSWORD` and `DASHBOARD_PASSWORD` private.

## 4. Start it, with HTTPS

The Caddy add-on that comes with the Docker files gets a free HTTPS certificate
for `PROXY_DOMAIN`:

```sh
docker compose -f docker-compose.yml -f docker-compose.caddy.yml up -d
docker compose ps        # every service should say "healthy" after a minute or two
```

Open `https://db.yourdomain.com`. You should get the Supabase Studio login. Sign
in with `DASHBOARD_USERNAME` and `DASHBOARD_PASSWORD` from `.env`.

## 5. Create Evenly's tables

In Studio, open **SQL Editor**, paste the whole of [`schema.sql`](schema.sql) and
click **Run**. It creates the tables, the access rules, live sync and the
`qr-codes` image bucket. It is safe to run again.

## 6. Copy your data from the cloud project

Resume the old project in the Supabase dashboard first. Then, on your PC, in the
project folder:

1. Copy `selfhost/migrate.example.env` to `selfhost/.env.migrate` and fill it in.
   The old values are in `.env.local`; the new key is `SERVICE_ROLE_KEY` from the
   server's `.env`.
2. Run:

   ```sh
   node --env-file=selfhost/.env.migrate selfhost/migrate-from-cloud.mjs
   ```

It first checks that the new tables have every column the old ones have. If one
is missing, add it to `schema.sql`, run it again in Studio, and re-run the copy.
Then it copies the QR images and every row, keeping the same ids, so existing tab
links keep working. Running it twice does no harm.

## 7. Point the app at your server

Set these two values, in `.env.local` for your PC and in Vercel under
**Settings → Environment Variables** for the live site:

```
NEXT_PUBLIC_SUPABASE_URL=https://db.yourdomain.com
NEXT_PUBLIC_SUPABASE_ANON_KEY=<ANON_KEY from the server's .env>
```

Redeploy on Vercel (the values are built into the site). Open a tab and check
that adding an expense shows up live on a second device, and that a QR upload works.

The daily keep-alive job from `vercel.json` is no longer needed once you've
switched; it does no harm if you keep it.

## 8. Back up every night

On the server:

```sh
cp /path/to/backup.sh ~/supabase-project/      # copy selfhost/backup.sh over (e.g. with scp)
chmod +x ~/supabase-project/backup.sh
crontab -e
```

and add this line (runs at 03:00 every day):

```
0 3 * * * $HOME/supabase-project/backup.sh >> $HOME/supabase-project/backup.log 2>&1
```

Backups land in `~/supabase-project/backups/` and are kept for 14 days. Download
them to your PC from time to time: a backup on the server's own disk is lost with it.

To restore a database backup:

```sh
docker exec -i supabase-db pg_restore -U postgres -d postgres --clean --if-exists < backups/db_<date>.dump
```

## Keeping it running

- **Updates:** every month or two, back up, then run `sh update.sh` in
  `supabase-project/`.
- **Logs:** `docker compose logs -f <service>` (for example `realtime` or `storage`).
- **After a reboot**, the containers restart on their own. If not, run the
  command from step 4 again.

## If something doesn't work

| Symptom | Likely cause |
|---|---|
| Browser can't reach `https://db…` | DNS not pointing at the server yet, or port 80/443 closed in the provider firewall |
| App says "Failed to fetch" | Wrong `NEXT_PUBLIC_SUPABASE_URL`, or the site wasn't redeployed after changing it |
| Changes don't appear live on other devices | `schema.sql` wasn't run (it turns on live sync for the tables) |
| QR upload fails | `qr-codes` bucket missing: run `schema.sql` again |
