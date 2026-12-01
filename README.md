# TR-os

TR-os med egen Node-server för webbproxy, online-status, gruppchatt och privata meddelanden. Frontend, teman, spelkatalog och filmkatalog ingår.

## Starta

Använd Node.js 22.12 eller senare.

```sh
npm ci
npm start
```

Öppna `http://localhost:8173/index.html`. Kör `npm test` för serverns integrationstester. Chatt och online-sessioner hålls i minnet och nollställs när servern startas om.

## Publicera på en server

GitHub lagrar koden; GitHub Pages kan inte köra Node-backenden. Kör `npm start` på en Node-kompatibel host eller bygg den medföljande Dockerfilen. Sätt `HOST=0.0.0.0` på en host som kräver det, använd HTTPS och vidarebefordra WebSocket-uppgraderingar i reverse proxyn. Frontend, service worker och backend ska ligga på samma domän.

Servern blockerar åtkomst till serverkod, miljöfiler och paketmappar. Med PROXY_PROVIDER=direct tillåter den lokala direktproxyn webbportarna 80 och 443; privata och lokala IP-adresser blockeras.

För Northflank, bygg `Dockerfile` från `main` och exponera port `8173` med publik HTTP-ingress. Lägg befintlig Redis-anslutning och `ADMIN_PASSWORD` i körmiljön och sätt `NODE_ENV=production`. Använd `TR_OS_INGRESS=northflank` för en isolerad tjänst med Cloudflare-poster i läget DNS only. Då använder hastighetsgränserna klientadressen som Northflanks publika ingress skriver över.

Kontrollera `/api/health`, `/api/ready` och WebSocket på tjänstens testadress före flytt av domänen. Verifiera domänen hos Northflank och använd deras angivna DNS-poster för `tr-os.me` och `www.tr-os.me`.

## AI, VPN och molnspel

Kopiera `.env.example` till `.env` lokalt och fyll i de tjänster du äger. Miljöfilen ska aldrig läggas på GitHub.

- AI: ange `AI_URL` till en OpenAI-kompatibel chat-completions-endpoint, `AI_KEY` och eventuellt `AI_MODEL`. Alternativt används en lokal Ollama-server på `OLLAMA_URL` med modellen `OLLAMA_MODEL`; Ollama och modellen måste redan finnas och vara startade. Inga AI-svar simuleras.
- Proxy: standardläget `PROXY_PROVIDER=direct` använder TR-os egen Wisp-server. En egen VPN kräver `VPN_API_URL` och `VPN_WISP_URL`. Gamla installationer med `PROXY_PROVIDER=reference` använder lokal Wisp eller den egna proxy de har konfigurerat i `PROXY_WISP_URL`.
- Molnspel: ange `CLOUD_API_URL` till en egen leverantör som implementerar `/cloud/v1/*`. Spara leverantörens `CLOUD_API_KEY` på servern. En giltig leverantör och spelrättigheter krävs.
- Quiz: knapparna i TR-os öppnar officiella anslutningssidor för Gimkit, Kahoot och Blooket i samma flik. Miljövariabeln `JOIN_URL` kan fortfarande styra den fristående adressen `/join`.
- Filmmetadata: `TMDB_API_KEY` kan sättas på servern. Filmplanschernas proxy följer samma API-bas som övriga anrop.

Roblox-vyn sparar egna spellänkar i webbläsaren och öppnar spelen via Roblox. Cloud erbjuder också mobilströmning via CloudMoon för katalogens mobilspel. Music söker öppen musik via Openverse och spelar lokala ljudfiler och direkta ljudlänkar. Biblioteket sparas lokalt i webbläsaren.

## Bibliotek

Proxybiblioteken och deras licensnotiser finns kvar i källkoden. Serverns Wisp-implementation kommer från [MercuryWorkshop/wisp-js](https://github.com/MercuryWorkshop/wisp-js) och installeras som en separat npm-dependency. Lokala AI-anrop använder [Ollamas chat-API](https://docs.ollama.com/api/chat).

Den speglade Scramjet-filen är korrigerad på två ställen: service workerns IndexedDB-namn återställs från `%24scramjet.html` till `$scramjet`, samma namn som klienten använder. Även klientens modulgrupper (./dom/, ./worker/, ./shared/) och absoluta biblioteksadresser har återställts. Övriga tredjepartsnotiser behålls.

Sätt miljövariabeln `TR_OS_NETWORK_TEST=1` vid testkörning för det extra testet av en riktig utgående Wisp-ström. Övriga tester kräver ingen extern AI- eller molnspelsleverantör.

Spelens HTML filtreras före start och får ett annonsfilter för kända annonsdomäner och popupfönster. Appfönstren blockerar `window.open`, och inbäddat innehåll har sandbox utan tillstånd att öppna popupfönster eller navigera appen. Safari använder en direkt inbäddad filmkälla i en popupskyddad sandbox; andra webbläsare använder VidFast och VidLink genom proxyn. Tredjepartskällors innehåll/tillgänglighet kan inte garanteras.

## Cloud launcher

Cloud visar TR-os egen spelkatalog. Speltillgång och köer styrs av den anslutna spelleverantören.

## Vercel

Importera detta GitHub-repo i ditt Vercel-team. `vercel.json` väljer Other, bygger frontendfiler till `public/` och skickar serveranrop till `api/index.js`. Även startsidan och HTML-sidorna går via servern så att medlemskapsspärren används. API-funktionen exporterar samma HTTP-server som den lokala versionen, inklusive WebSocket-uppgraderingar. Miljöfil, serverkod, tester och dependencies kopieras inte till den publika katalogen. `/tr-os.config.js` genereras av servern.

Välj projektets Settings → Domains för att koppla din domän efter en lyckad driftsättning. Använd DNS-värdena som Vercel visar för just domänen. Leverantörernas API-nycklar läggs i Vercels Environment Variables, aldrig i frontend.

Vercel-funktioner kan startas om och köras i flera instanser. Nuvarande chatt/presens använder minne och behöver delad lagring för pålitlig produktion med flera användare. WebSocket-klienter kan behöva återansluta vid funktionens tidsgräns. VPN, AI och molnspel kräver fortfarande att respektive anslutna tjänst är tillgänglig och har giltig åtkomst. Vercel-publicering tar inte bort dessa krav.

Lokal AI: TR-os lokal AI kör SmolLM2 360M med WebLLM på besökarens WebGPU. Modellfiler hämtas vid första meddelandet och cachelagras av WebLLM. Kräver några hundra MB nedladdning och cirka 580 MB GPU-minne. Det är ingen Duck.ai-API-integration. Serveralternativen kräver fortfarande AI_URL/AI_KEY/AI_MODEL. Cloud gaming kräver egna spelservrar; katalogen är ingen spelserver.




## Supportchatt, push och driftlarm

Spärrade webbläsare kan skriva till admin. Samtalet ligger kvar efter att spärren hävts och fortsätter på `/support.html`. Admin svar och nya användarmeddelanden uppdateras i panelen och skickar push om mottagaren har aktiverat det på sin enhet. Admin kan radera ett valt supportärende och dess meddelanden. Nya spärrar och felrapporter skickar också push till adminenheter.

Tryck **Aktivera push** i adminpanelen på varje enhet som ska få notiser. På iPhone måste TR-os först läggas på hemskärmen och öppnas som app. Användaren kan aktivera avisering för adminsvar i supportchatten. Prenumerationer och en VAPID-nyckel lagras på servern i Redis; den privata nyckeln skickas aldrig till klienten. Notiser kan inte tas emot om användaren nekat systemnotiser, saknar nätanslutning eller om operativsystemet stoppar bakgrundsaviseringar.

En extern GitHub Actions-kontroll kör var femte minut. Vid driftstopp öppnar den ett issue i GitHub och stänger det när TR-os svarar igen. Det kräver att GitHub Actions är aktiverat. Mobilaviseringar för detta driftlarm styrs av GitHubs egna repo- och appnotisinställningar; en server som ligger nere kan inte skicka sina egna pushnotiser.

## Konton och åtkomst

TR-os kräver ett konto för hemsidans sidor och API. Kunden kan skapa ett konto eller få ett av administratören. Nya konton får ingen automatisk provperiod. Administratören bestämmer åtkomsttiden i dagar och kan lägga till fler dagar eller timmar när som helst. Ingen månadsprenumeration startas. På `/account.html` ser kunden återstående dagar, slutdatum och vilka enheter som används.

I adminpanelen kan du skapa ett kundkonto med valfritt antal åtkomstdagar, söka kunder på namn eller e-post, ändra namn och slutdatum, återställa enhetsinloggningar, pausa eller ta bort kontot samt lägga till tid till en eller flera kunder. Admininloggningen kan sparas på enheten i 30 dagar, eller i 12 timmar om rutan avmarkeras. När du tar bort ett konto raderas kundens inloggning och betalningshistorik. Kunden kan anmäla en Swishbetalning på 40 kr för 30 dagars åtkomst från kontosidan. Admin kontrollerar och godkänner betalningen innan åtkomst läggs till; nya anmälningar visas överst i adminens kundöversikt. Pushnotiser kräver att admin har aktiverat notiser i webbläsaren.

Konton kan vara inloggade på en dator och en mobil. Medlemsdata sparas i den anslutna Redis-/Valkey-databasen. Databasanslutningen väljs på servern enligt avsnittet nedan; utan en giltig anslutning är medlems-API:t avstängt. Lösenord lagras som scrypt-hashar och sessionscookies är HttpOnly.

## Databasanslutning och säker flytt

Standardläget `REDIS_BACKEND=rest` behåller Upstash REST. Ange `UPSTASH_REDIS_REST_URL` och `UPSTASH_REDIS_REST_TOKEN` på servern. Aliasen `KV_REST_API_URL` och `KV_REST_API_TOKEN` stöds; respektive `UPSTASH_*`-värde har företräde. URL och token måste höra till samma databas. Undvik motstridiga alias.

För en befintlig Aiven Valkey-instans väljer du uttryckligen `REDIS_BACKEND=valkey` och anger dess TLS-anslutning i `VALKEY_URL` (`rediss://...`). `REDIS_URL` är ett alternativt namn, men `VALKEY_URL` har företräde. Anslutningen delas av serverns lagringsmoduler och stängs när servern stängs. REST-uppgifter används inte som reserv när Valkey valts. Lägg databaslösenord, REST-token och anslutningsadresser som innehåller lösenord i hostens hemliga miljövariabler; de ska aldrig hamna i GitHub, klientkod eller loggar. Byte av miljövariabler kräver en ny driftsättning eller omstart.

Om leverantörens TLS-certifikat kräver en egen CA anger du PEM-certifikatet i `VALKEY_CA_CERT`. Fler-radig PEM eller text med bokstavliga `\n` stöds. Certifikatkontroll är fortsatt aktiverad; stäng inte av verifieringen för att kringgå anslutningsfel.

En ny anslutning kopierar ingen data automatiskt. Behåll källanslutningen tills en fullständig kopia har kontrollerats. Flytta alla nycklar med oförändrade namn, datatyper, värden och återstående TTL: medlemskonton, lösenordshashar, åtkomsttid, betalningar, inloggningssessioner, support, spärrar, rapporter, pushnycklar och statistik. Måldatabasen ska vara tom eller kontrolleras för konflikter; skriv aldrig över befintliga målposter automatiskt. En kopiering som avbryts eller saknar nycklar är inte klar för drift.

Om Upstashs kvot redan blockerar läsningar går det inte att exportera all data genom att bara byta nycklar eller host. Återställ läsåtkomsten, använd en verifierad fullständig export/backup eller få hjälp från leverantören. Byt först efter att kopians innehåll och TTL har verifierats, källan kontrollerats för nya ändringar under kopieringen och befintliga medlemssessioner samt adminens medlems- och betalningslistor fungerar mot målet. `/api/ready` testar anslutningen men bevisar inte att rätt medlemmar finns. Behåll källan för återställning och radera inga uppgifter vid publiceringen.

[Instruktioner för export, import och verifiering](docs/database-migration.md) finns för `scripts/migrate-redis.cjs`. Verktyget kopierar bara till en tom isolerad databas och behåller nycklarnas absoluta sluttider. Det körs separat från serverns start och byter ingen driftsanslutning automatiskt.

## Gemensam besöksräkning

Närvaro lagras i samma Redis-/Valkey-anslutning som medlemsdata. Webbläsaren skickar ett anonymt ID var 60:e sekund. Databasen räknar gemensamt över alla instanser: aktiva under 90 sekunder och unika webbläsare under ett rullande 30-minutersfönster. Flera flikar delar ID. Närvaronycklarna sparar bara en hash av ID och senaste tidsstämpeln, inga IP-adresser. Gamla poster rensas och nyckeln löper ut efter en timme utan livssignaler. Vid databasfel visas okänt, inte falskt noll eller lokala sessionsantal.

Adminens servervärden gäller fortfarande den aktuella serverinstansen. Chattmeddelanden och sessionsautentisering använder befintlig serverlagring och omfattas inte av närvarodatabasen. Production har databasanslutning; Preview delar inte besöksdata.


### Snapchat compatibility view
The Snapchat shortcut uses `snapchat.html` with a separate Scramjet 2.0.67-alpha.2 controller (0.0.14) and Epoxy transport 3.0.1. The existing Scramjet/bare-mux proxy remains in place for other pages. The worker dispatches only the new controller's registered `/snap-proxy/` requests to that controller. See `snapchat-notices.html` for upstream source/license information.

App startup and its automatic redirect to Snapchat Web's account login were verified. Account login, security verification and private chat still require user testing; this integration does not bypass Snapchat authentication or security checks.

### Hosted Snapchat experiment removed
The rejected Browserbase test flow is disabled. Its former page redirects to the TR-os home page, the admin navigation entry is removed, and all hosted Snapchat API endpoints return HTTP 410 without loading the provider module or using credentials. The normal Snapchat shortcut remains inside TR-os; full account login and private chat are not verified. Previously created provider profiles are not automatically deleted.
