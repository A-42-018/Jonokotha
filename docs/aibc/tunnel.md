# Temporary tunnel: checking on a real phone, and reaching the audit server

For development only. A tunnel gives your machine a **public address** that anyone who learns it can open. Close it when you finish.

**Used once, on 11 December 2026,** to reach the `jonokotha-audit` server from the public internet (below). The phone check of the app further down has not been tried.

## What happened on 11 December 2026

`cloudflared` 2026.12.0 for Windows, downloaded from Cloudflare's GitHub release (checksum matched, signature valid). A quick tunnel, no Cloudflare account.

**What was exposed:** only the audit MCP server on port 8787. It is read-only, has no database connection and no key, and was given an empty folder as the only place it may read files. The web app and its settings file were not exposed. A new 64-character token was made for this one run, kept in memory and never printed or saved.

| Test through the public address | Result |
|---|---|
| Request with no token | refused, HTTP 401 |
| Request with a wrong token | refused, HTTP 401 |
| `initialize` with the token | HTTP 200, `jonokotha-audit`, 35 ms |
| `tools/list` | the three tools |
| `chain_status` | answered: the chain started on 6 December and **no daily fingerprint has been recorded yet** |
| `verify_case_chain` asking for a file outside its folder | an error, no file read |
| Any other path, no token | refused, HTTP 401 |

**Lifecycle:** the tunnel took 8 seconds to come up, was open for 16 seconds, and was then closed together with the server. Five seconds later the address answered HTTP 530 (Cloudflare's "tunnel is gone") and nothing was listening on the port.

**Learned:** a new address needs a few seconds before it resolves, so a client should wait or retry. The token is the only protection, because anyone can reach the address; that is why the server checks it before reading anything else about a request.

## Install (once)

```powershell
winget install Cloudflare.cloudflared
```

Or download `cloudflared-windows-amd64.exe` from https://github.com/cloudflare/cloudflared/releases.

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
