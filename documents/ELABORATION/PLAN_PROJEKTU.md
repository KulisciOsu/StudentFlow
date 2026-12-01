# Aktualizovaný plán projektu

> Výstup fáze Elaboration. Navazuje na [prototyp](PROTOTYP.md) a [risk-list](../INCEPTION/RISK_LIST.md).

Stav k 1. 12. 2026, po sloučení PR #26 (správa úkolů) do `main`.

## Fáze podle OpenUP

| Fáze | Období | Otázka | Stav |
| --- | --- | --- | --- |
| Inception | říjen 2026 | Co chceme vytvořit a proč? Vize, problém, stakeholdeři, risk-list, rozsah, cíle, požadavky, případy užití, kandidát architektury. | Hotovo |
| Elaboration | konec října až prosinec 2026 | Jak bude systém fungovat? Architektura, technologie, wireframy, aktualizovaný risk-list, prototyp (20 % implementace). | Probíhá |
| Construction | letní semestr 2027 | Zbylých 80 % funkcí podle iterací níže. | Plán |
| Transition | konec letního semestru 2027 | Závěrečné testy, dokumentace a předání. | Plán |

## Jak plán vede Jira

Práce je v Jiře (prostor Kulíšci) rozdělená podle oblastí produktu, ne podle lidí ani fází:

- **Epika** sdružuje jednu oblast: Účty, role a oprávnění; Projekty a týmy; Úkoly a nástěnka; Spolupráce a odevzdávání; Přehledy a plánování. Společné jsou epiky Analýza a UX/UI design, Technický základ, Bezpečnost a GDPR a Testování a QA.
- **Storka** je jeden případ užití nebo jiná funkce, kterou jde ukázat zákazníkovi. Má user story, krátký popis a nejvýš pět akceptačních kritérií.
- **Task a subtask** jsou práce pro programátory: frontend, API, databáze, testy.
- **Definition of Ready a Definition of Done** platí pro všechny storky a jsou zapsané ve vzorové storce KAN-166 (UC05).

Pohled „Epiky, storky, tasky“ v Jiře ukazuje položky rozdělené podle typu.

## Do konce listopadu 2026: dokumentace a prezentace

| Úkol | Kdo | Stav |
| --- | --- | --- |
| Sloučit úpravy Vladimíra a větev KAN-140 (úklid kódu a dokumentace) | Vladimír Pospíšil, Marek Szczepanik | Hotovo (PR #20, PR #24) |
| Spustit aplikaci podle návodu, chyby hlásit na Discordu | všichni | Na řadě, všechny větve jsou sloučené |
| Zkontrolovat dokumentaci podle zadání a doplnit návaznost, prototyp, plán a rozdělení práce | Adam Gebauer, kontrola všichni | Hotovo (PR #21) |
| Aktualizovaný risk-list: upravit stávající rizika a doplnit nová z Elaboration | Kryštof Kristuf | Hotovo (KAN-131) |
| Zapsat ochranu osobních údajů (GDPR) do backlogu | Kryštof Kristuf | Epika Bezpečnost a GDPR je založená, položky doplní Kryštof |
| Registrace podle zpětné vazby (heslo, GDPR, texty), otestovat „Zůstat přihlášen“ | Kryštof Kristuf | Hotovo (PR #19) |
| Základní branding | Adam Gebauer | Návrh hotový, tým rozhodne na schůzce (KAN-191) |
| Aktualizovat wireframy podle implementace | Adam Gebauer | Hotovo |
| Prezentace projektu podle zadání (kap. 9) | Adam Gebauer | Hotovo (první verze) |

## Do konce prosince 2026: dokončení 20 %

| Úkol | Kdo | Vazba |
| --- | --- | --- |
| Rozhodnout způsob ukládání souborů | vedoucí databáze a backendu | NP05, riziko R4 |
| Doplnit ER model o milníky, verze výstupů a historii změn | vedoucí databáze | [Mezery v návrhu](#mezery-v-návrhu) |
| Úvodní stránka pro návštěvníky: wireframe a grafický návrh | Adam Gebauer | KAN-174 |
| Rozhodnout o vizuálním stylu a brandingu | celý tým | KAN-191 |
| Předávací schůzka: zůstávající člen samostatně spustí aplikaci | všichni | Cíl C10, riziko R2 |

**Vyřešeno v PR #24:** KAN-143 odstranil omezení A02 doplněním CSRF ochrany s odpovědí `403 CSRF_INVALID`; KAN-145 odstranil A03 kontrolou typu účtu před validací (`TEACHER` dostává `403`); KAN-146 odstranil A04 sjednocením limitů a povinného termínu, který nesmí být v minulosti. Dokládají to API integrační a frontendové testy. Omezení A01 zůstává.

### Úvodní dashboard KAN-148

Storka KAN-148 doplnila samostatný studentský přehled: statistiky, graf stavů
úkolů, postup projektů, kalendář termínů a navigaci. Je sloučená v PR #25.

| Oblast | Jira | Stav |
| --- | --- | --- |
| Návrh UI | KAN-149 | Implementováno |
| REST API | KAN-151 | Implementováno |
| Datový model a SQL | KAN-152 | Implementováno bez migrace |
| Komponenty dashboardu | KAN-153 | Implementováno |
| Grafy, statistiky a kalendář | KAN-154 | Implementováno |
| Integrace a navigace | KAN-155 | Implementováno |
| Automatizované testy | KAN-156 | Implementováno, CI prošlo |

Do backlogu zůstává automatická aktualizace termínů při přechodu
pražského kalendářního dne bez obnovení stránky.

### Správa úkolů KAN-166 (UC05)

Storka KAN-166 umožňuje na nástěnce úkol vytvořit, zobrazit v detailu, upravit
a smazat. Je sloučená v PR #26, takže UC05 je hotový už v prototypu a nástěnka
pracuje se skutečnými úkoly místo ukázkových.

| Oblast | Jira | Stav |
| --- | --- | --- |
| Formulář a API pro vytvoření úkolu | KAN-167 | Implementováno |
| Detail úkolu | KAN-168 | Implementováno |
| Úprava úkolu | KAN-169 | Implementováno |
| Smazání úkolu a přečíslování pořadí ve sloupci | KAN-170 | Implementováno |
| Databáze: popis úkolu | KAN-171 | Implementováno (migrace `V20261129_2100__task_description`) |
| Testy API, repozitáře, frontendu a E2E | KAN-172 | Implementováno, CI prošlo |
| Dokumentace | KAN-173 | Tento dokument, [prototyp](PROTOTYP.md), [API kontrakt](auth/API_CONTRACT.md) |

## Mezery v návrhu

Wireframy pokrývají cílový stav všech případů užití. Datový návrh zatím pokrývá jen části, které tvoří prototyp:

- **ER model** zatím nemá entity pro milníky (UC10), verze odevzdaných výstupů a jejich posouzení (UC03) a historii změn úkolů (rozšíření UC01, UC07). Doplní je návrh databáze před implementací těchto případů užití.
- **Stavy úkolů:** ER model pracuje se společným číselníkem stavů, implementace má sloupce nástěnky pro každý projekt zvlášť, aby si je tým mohl upravit. ER model se při další revizi sladí s implementací.
- Rozhraní REST API pro případy užití z letního semestru se navrhne vždy na začátku příslušné iterace.

## Letní semestr 2027: iterace

Pořadí iterací určují závislosti mezi funkcemi a otevřená rizika. Složení týmu v letním semestru zatím není známé, proto se iterace rozdělí mezi řešitele na začátku semestru. Každý případ užití má v Jiře připravenou storku s popisem a akceptačními kritérii.

| Iterace | Obsah | Případy užití | Požadavky | Storky v Jiře | Proč v tomto pořadí |
| --- | --- | --- | --- | --- | --- |
| I1 | Úprava projektu | UC14 | FP03 | KAN-186 | Malá iterace na rozjezd: navazuje na hotové založení projektu (UC04) a správu úkolů (UC05), které jsou hotové už v prototypu. |
| I2 | Soubory a odevzdané výstupy | UC03, UC08 | FP10, NP05 | KAN-180, KAN-181 | Ošetří riziko R4, jediné zatím neošetřené riziko. |
| I3 | Přístup vyučujícího a zpětná vazba | UC09, UC06, UC02 | FP09, FP13 | KAN-185, KAN-179 | Odstraní dočasné omezení A01 a doplní roli vyučujícího, která odlišuje StudentFlow od obecných nástrojů (N3). |
| I4 | Historie, statistiky a oznámení | rozšíření UC01, UC07, UC11 | FP12, FP15 | KAN-183, KAN-182 | Statistiky a oznámení stojí na historii změn úkolů. |
| I5 | Plán a milníky | UC10 | FP14 | KAN-184 | Nejmenší riziko, potřebuje hotové úkoly. |
| I6 | Dokončení a předání | | cíle C9 a C10 | KAN-187 až KAN-190 | Uživatelské testování po rolích, testy všech oblastí rozsahu, dokumentace a předání. |

Každá iterace končí sloučením do `main` s úspěšným během CI a aktualizací [prototypu](PROTOTYP.md) a [risk-listu](../INCEPTION/RISK_LIST.md).
