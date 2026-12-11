# Switching on SMS and WhatsApp

Built and tested with fake providers. **No real SMS or WhatsApp message has ever been sent**: that needs the accounts below.

## What the team needs

1. An SMS gateway account in Bangladesh that accepts an HTTPS `POST` of `{to, text, sender}` with a bearer key. A gateway with another shape needs a few lines in `src/lib/channels/provider.ts`.
2. For WhatsApp: a Meta Business account that has passed verification, a phone number, and one **approved message template** in Bangla with a single text variable, for announcements.

## Settings on the host

| Setting | For |
|---|---|
| `SMS_API_URL`, `SMS_API_KEY`, `SMS_SENDER` | Sending SMS |
| `SMS_WEBHOOK_SECRET`, `SMS_SHORT_CODE` | Receiving SMS |
| `SMS_COST_PER_SEGMENT_USD` | The price on your contract, so statements show cost. Left empty, no cost is shown |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_DISPLAY_NUMBER` | WhatsApp |
| `WHATSAPP_ANNOUNCEMENT_TEMPLATE` | The approved template's name. Without it, announcements cannot go by WhatsApp |
| `WHATSAPP_COST_PER_MESSAGE_USD` | As for SMS |
| `NEXT_PUBLIC_FLAG_CHANNELS=1` | Shows the screens |

Migration `0147_announcement_channels.sql` must be applied (it is numbered below migrations already live: dry run first, then `supabase db push --include-all` only if the list is what you expect). The delivery job must be running (`scheduling.md`).

## Test with your own phone

1. Sign in as a citizen, open Settings, link your number and send the code.
2. Follow the area and switch announcements on.
3. As the office, set a monthly budget (`/admin`), publish an announcement with SMS ticked.
4. Run the delivery job. The message should arrive, and the office's usage statement should count it.

## Limits

- Only the headline and the announcement number are sent, cut to three SMS parts.
- A message goes only to someone who follows the area, switched announcements on, switched the channel on and confirmed their number.
- When the month's budget is used up, announcements stop; messages about a person's own report still go.
- WhatsApp templates are sent in Bangla only.
