# Kontrola kvality webu (QA)

Každá změna projde `npm run check` (build, 12 povinných adres, odkazy, citlivé údaje) a `npm test`
(Playwright, počítač 1440 px + telefon Pixel 7). GitHub Actions spustí obojí před každým nasazením –
když něco selže, web se nenasadí a zpráva testů je v artefaktu `playwright-report`.

## Co testy hlídají (tests/)

| Oblast | Test |
|---|---|
| Adresy pro Google OAuth a patičku e-mailů | všech 12 stránek se načte bez chyb v konzoli, má jeden `h1` a odkaz na ochranu soukromí |
| Jazyky | `lang`, titulek, všech 6 sekcí, přepínač jazyků (UA / CZ / EN) |
| Mobil | žádné vodorovné posouvání; menu přes celou obrazovku (i po odscrollování), skok na sekci, zavření, Escape |
| Menu na počítači | „pilulka“ jede přesně pod položku |
| Hlavička | logo vždy, nápis POSMTRADE jen na počítači |
| 3D stojan – model | všechny díly, souměrnost, každé zboží stojí přesně na své polici a nedotkne se police nad sebou, spodní lišta nad soklem, patro (police + lišta + zboží) se při rozložení hýbe jako celek, patra se nepředbíhají |
| 3D stojan – v prohlížeči | složí se, tlačítko rozloží a složí, popisek odpovídá stavu, při rozložení zůstanou všechny díly v obraze z úhlů 0°, −40°, −90°, 180° |
| Projekty | 8 záložek, každá ukáže svůj panel, šipky na klávesnici, graf 2021–2026 |
| Kontakty | Marina a Gergel: telefon a e-mail jako odkazy, telefon kanceláře, tlačítko Kopírovat |
| Obsah | agenti jsou kreslené ikony (žádné fotky), obrázky mají `alt`, tlačítka mají název |
| Bez animací | při „omezit pohyb“ v systému je všechen obsah vidět |
| Ilustrace (geometrie) | `build/scene-check.mjs`: zboží stojí na podložce, nic se neprolíná, pořadí kreslení odpovídá hloubce, zboží není schované víc, než dovoluje limit scény |
| Ilustrace v kartách | 3D kresba, celá uvnitř karty; každý typ projektu má vlastní kresbu |
| Nálezy nezávislé kontroly 2026-11-23 | hlavička zůstává nahoře, otevřené menu zamkne stránku, menu funguje i na právních stránkách, stojan nezajede pod čísla, úvod se vejde na notebook 1280×720, aktivní záložka projektů je vidět, výkres 3D makety sedí v rámečku, jednopísmenná slova nekončí řádek, kontrast WCAG AA, jména agentů latinkou v CZ/EN, vlastní popis právních stránek + hreflang/canonical, ikony kontaktů na řádku s textem |

| Audit 2026-12-11 (`audit.spec.js`) | chyby formuláře u pole (`aria-invalid="true"`, `aria-describedby`, fokus), telefon/e-mail i mezinárodní, mezery, `maxlength`, dvojklik = 1 požadavek, 429/500/`success:false`/výpadek sítě/offline/timeout → e-mailová aplikace a vyplněná pole zůstanou, upozornění na Web3Forms + sekce `#form` v zásadách, OG/X/JSON-LD, sitemap, CSP bez porušení, axe WCAG 2.2 AA ve 3 jazycích a v chybovém stavu, pořadí Tab |
| Rozpočty (`budget.spec.js`) | HTML/CSS/JS (raw i gzip), počet prvků DOM, obrázky, bajty prvního načtení, LCP a CLS – laboratorní čísla z localhostu, ne data skutečných návštěvníků |

## Další sady (spouští se ručně, ne v GitHub Actions)

- `npm run test:cross` – stejné testy ve Firefoxu, WebKitu (jádro Safari) a na iPhonu 15. Skutečné Safari se kontroluje
  ručně. Známé rozdíly nástroje, ne webu: schránka (Kopírovat) ve Firefoxu/WebKitu, kolečko myši v mobilním WebKitu,
  `page.reload()` ve Firefoxu (skutečné obnovení stránky ověřeno ručně).
- `npm run test:visual:baseline` na staré verzi, pak `npm run test:visual` na nové – 3 jazyky × 320/390/430/768/1024/
  1440/1920 px, celé stránky, animace vypnuté, 3D stojan a fotky showroomu zamaskované. Základ je v `.visual-baseline/`
  (mimo git, závisí na počítači).

## Ruční kontrola před větší změnou

1. `npm run dev` – projít stránku na počítači i v úzkém okně (390 px) ve všech třech jazycích.
2. Stojan: otočit myší, rozložit, složit; nic se neprolíná, nic neodletí z obrazu.
3. Projekty: kliknout na několik záložek; kontakty: Zavolat / Napsat / Kopírovat.
4. Nový prvek s animací = nový test v `tests/site.spec.js`.

## Nezávislá kontrola

U větší změny vzhledu nech projít web dvěma nezávislými kontrolory (agenty s Playwrightem): jeden ilustrace a 3D
stojan detail po detailu, druhý celý web ve 3 jazycích na počítači, notebooku, tabletu a telefonech. Každý nález,
který se opraví, dostane test, aby se nevrátil.
