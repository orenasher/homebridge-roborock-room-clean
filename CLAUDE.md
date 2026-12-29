# Notes for Claude

## Community promo – must stay in every version

Every update of this plugin keeps the Apple Home Israel community promo. Never remove or shorten it:

- **WhatsApp channel (the most important – always the biggest, first link):** https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M
- WhatsApp community: https://chat.whatsapp.com/CeHGsakbDbu6c12ygPSpp5
- Facebook group (Apple HomeKit Israel): https://www.facebook.com/share/g/1DbzBW7MWB/
- Facebook page: https://www.facebook.com/share/18DkzAx47R/
- Telegram: https://t.me/homekitisrael
- Instagram: https://www.instagram.com/homekitisrael
- TikTok: https://www.tiktok.com/@homekitisrael

Design (the same in every plugin and every update): the WhatsApp channel is one big button at the very top, with the WhatsApp logo; every other link has its network's own logo (not an emoji).

Where it lives (texts in `.github/scripts/promo.json`):
- README.md (and README.he.md): `<!-- community-links:start -->` banner and `<!-- community-links-footer:start -->` section, plus the "📢 Stay updated / רוצים להתעדכן?" line at the end of the install steps.
- Settings screen: the `<!-- community-links:start -->` banner in `homebridge-ui/public/index.html`, or the top of `headerDisplay` in `config.schema.json`.
- Release notes: added automatically by `.github/scripts/whats-new.cjs`.

`.github/scripts/ensure-promo.cjs` runs before every npm publish and puts anything missing back and updates the banners to the design in `promo.json` (so change the design there, in all the plugins). `node .github/scripts/ensure-promo.cjs --check` shows whether it is all in place.

## Every update
- Bump the version in package.json (regular `latest` release, never a beta tag).
- Add the version to CHANGELOG.md with "What's new" (English) first, then "מה חדש" (Hebrew).
- Docs: English first, then Hebrew. Settings screen: English by default, with a switch to Hebrew.
