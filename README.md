# Spectrum Outlet – katalóg

Webová aplikácia outletového katalógu Spectrum Outlet (zákaznícky pohľad, partnerský režim s heslom, export do PDF a JPG).

- `public/` – všetky súbory webu (stránka, dáta, písma, strany katalógu, fotografie produktov)
- `wrangler.jsonc` – nastavenie pre Cloudflare: web sa zverejňuje priamo z priečinka `public/`, bez zostavovania

Každá zmena nahraná do vetvy `main` sa na Cloudflare zverejní automaticky.
