# Submission and demo

## Before recording
1. `npm run seed -- --reset` with `.env.local` pointing at the live Supabase project.
2. Connect Claude to the live link and open the live dashboard beside it.
3. Have the buyer link ready to open on a real phone.

## Demo (2 minutes)
1. Paste into Claude:
   > I completed a website redesign for Northstar Coffee. Invoice INV-2026-041 for ₹45,000 was issued on December 1, 2026 and due December 15, 2026. They confirmed on WhatsApp on December 12: "Site looks great, everything is complete." They haven't paid. Create a payment case and draft a polite reminder.
2. Open the case. Point out that the chat is marked **Private to you**.
3. Edit the description, save, refresh. Then switch the chat to **Buyer can see**.
4. **Share with buyer**, turn on the link, show Claude's reminder ready to send, then open the link on the phone, promise a date.
5. Refresh the case: status, date and history have changed.
6. Ask Claude: "Which buyers have promised to pay me this week?"

The seeded Northstar case (INV-2026-032) also has a promise, so Claude will list both.

## What to send
- Video link, 5 minutes or less
- Live app link, plus the demo email and password
- MCP link: create one named "Volopay judges", with the four connection steps from the README. Don't disconnect it.
- Tell judges to remove an existing custom connector first if Claude says they've reached their limit.
