# Town Mart Cloudflare API

This Worker stores Town Mart accounts and inventory data in the `townmart_inventory` D1 database configured in `wrangler.jsonc`. The first migration creates its tables. The Worker must be deployed before any app can use the API.

## Deploy the API

From this directory, in a terminal signed in to the Cloudflare account that owns the database:

```powershell
npm install
npx wrangler login
npm run db:remote
npm run deploy
npx wrangler secret put BOOTSTRAP_SECRET
npx wrangler secret put OWNER_ACCESS_CODE
```

Use a long, unique value for each secret when Wrangler prompts. Keep `BOOTSTRAP_SECRET` private; it authorizes creation of the first Team Admin. `OWNER_ACCESS_CODE` protects the separate Owner console. Neither belongs in browser code.

Wrangler prints the deployed Worker URL, usually `https://townmart-api.<account-subdomain>.workers.dev`. Check it by opening `<Worker URL>/api/health`; it should report that D1 is connected.

## Create the first Team Admin

After deployment, send one `POST` to `<Worker URL>/api/setup/admin` with the `x-bootstrap-secret` header and JSON containing `name`, `username`, `email`, `password`, and optionally `businessName`. Use a unique password of at least 12 characters. Example PowerShell:

```powershell
$api = 'https://townmart-api.<account-subdomain>.workers.dev'
$secret = Read-Host 'BOOTSTRAP_SECRET'
$password = Read-Host 'New Team Admin password' -AsSecureString
$plainPassword = [System.Net.NetworkCredential]::new('', $password).Password
$payload = @{
  name = 'Team Admin'
  username = 'teamadmin'
  email = 'you@example.com'
  password = $plainPassword
  businessName = 'Town Mart'
} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "$api/api/setup/admin" `
  -Headers @{ 'x-bootstrap-secret' = $secret } `
  -ContentType 'application/json' -Body $payload
Remove-Variable plainPassword, secret, password
```

Setup is one time: it refuses to create an initial admin after one already exists. After creating that account, remove the bootstrap secret with `npx wrangler secret delete BOOTSTRAP_SECRET`.

## Connect the Flutter app

Provide the deployed Worker URL when building or running `app/`:

```powershell
flutter run --dart-define=API_BASE=https://townmart-api.<account-subdomain>.workers.dev
```

The Flutter app otherwise continues to use its local repository. The TownMart web pages now use the Worker for sign-in, accounts, inventory, checkout, requests, history, and business settings. The protected Team Admin Console uses the separate `OWNER_ACCESS_CODE` secret. Existing Firebase records are not copied into D1 by these migrations.
