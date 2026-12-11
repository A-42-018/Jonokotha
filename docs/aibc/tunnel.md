# Temporary tunnel: checking on a real phone, and reaching the audit server

For development only. A tunnel gives your machine a **public address** that anyone who learns it can open. Close it when you finish.

**Not run yet:** `cloudflared` was not installed on the machine where these notes were written, so the commands below are untried. Installing it is a download; whoever owns the machine decides.

## Install (once)

```powershell
winget install Cloudflare.cloudflared
```

## Check the app on a phone

Use the production build, not the dev server: the dev server shows source code in its error screens.

```powershell
npm run build
```

```powershell
npm start
```

In a second window:

```powershell
cloudflared tunnel --url http://localhost:3000
```

Open the `https://….trycloudflare.com` address it prints on the phone. The app uses the database in your `.env`, so anything you save is saved for real: use sample data and a test account. Sign-in links sent by email point at the configured site address, not the tunnel.

## Reach `jonokotha-audit` from another machine

The server listens only on your own machine and refuses every request without the token. Make a new token each time:

```powershell
$env:AUDIT_MCP_TOKEN = [guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N")
```

```powershell
node scripts/mcp-audit.mjs --http 8787
```

In a second window:

```powershell
cloudflared tunnel --url http://localhost:8787
```

The client posts to `https://….trycloudflare.com/mcp` with the header `Authorization: Bearer <token>`. Share the token privately and never write it into a file in the project.

## Close

Press Ctrl+C in the tunnel window, then in the server window. The address stops working at once.
