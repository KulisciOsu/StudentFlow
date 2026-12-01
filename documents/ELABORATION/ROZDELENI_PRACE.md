# Rozdělení práce v týmu

> Výstup fází Inception (složení týmu a rozdělení rolí) a Elaboration (rozdělení práce). Navazuje na [plán projektu](PLAN_PROJEKTU.md).

## Tým Kulíšci

| Člen | Oblast odpovědnosti |
| --- | --- |
| Adam Gebauer | Vedení týmu, design |
| Vladimír Pospíšil | Kvalita kódu |
| Marek Szczepanik | Backend, frontend |
| Honza Sebroň | Databáze |
| Kryštof Kristuf | Testování |

Vedoucí oblasti koordinuje svou oblast a kontroluje výstupy ostatních (riziko R9). Neznamená to, že na oblasti pracuje sám: všichni členové si navzájem pomáhají a pracují napříč oblastmi.

## Princip: každý člen staví celou funkční část

Pro implementaci si tým rozdělil práci podle funkčních částí systému (storek v Jiře), ne podle vrstev. Každý člen dodal svou funkční část celou: wireframe nebo návrh, frontend, backend, databázi a testy. Díky tomu:

- každý člen prakticky pracoval se všemi vrstvami architektury a je zastupitelný (zadání kap. 10),
- funkční části se propojují přes dohodnutá rozhraní REST API, takže integrace ověřuje architekturu (riziko R6),
- přínos každého člena je dohledatelný v Jiře i v Gitu podle klíče úkolu v názvu větve a commitu.

| Člen | Funkční část (storka v Jiře) | Případ užití | Tasky v Jiře |
| --- | --- | --- | --- |
| Kryštof Kristuf | Registrace, přihlášení a session (KAN-46) | UC12 | KAN-75 až KAN-79, KAN-100 až KAN-117, KAN-131 až KAN-133 |
| Honza Sebroň | Přehled projektů a úkolů člena (KAN-47) | UC06 | KAN-80 až KAN-84 |
| Honza Sebroň | Správa úkolů na nástěnce (KAN-166) | UC05 | KAN-167 až KAN-172 |
| Vladimír Pospíšil | Založení projektu a týmu (KAN-48) | UC04 | KAN-85 až KAN-89, KAN-145 až KAN-147 |
| Vladimír Pospíšil | Úvodní dashboard studenta (KAN-148) | UC06 (FP11, FP12) | KAN-149 až KAN-156 |
| Adam Gebauer | Členové projektu (KAN-50) | UC13 | KAN-90 až KAN-94 |
| Marek Szczepanik | Kanban nástěnka a oprávnění na ní (KAN-51) | UC01, UC06 | KAN-96 až KAN-99, KAN-122, KAN-144 |

Stav jednotlivých částí je v dokumentu [prototyp](PROTOTYP.md).

## Autorství dokumentace

Některé dokumenty nahrál do repozitáře jiný člen, než který je psal, proto historie Gitu sama autorství nedokládá. Tabulka uvádí hlavního autora.

| Dokument | Hlavní autor |
| --- | --- |
| [Vize](../INCEPTION/VIZE_PROJEKTU.md), [popis problému](../INCEPTION/PROBLEM_DESCRIPTION.md), [stakeholdeři](../INCEPTION/STAKEHOLDERS.md), [rozsah](../INCEPTION/SCOPE_OF_PROJECT.md), [cíle](../INCEPTION/PROJECT_OBJECTIVES.md) | Adam Gebauer |
| [Risk-list](../INCEPTION/RISK_LIST.md), první verze | Adam Gebauer podle podkladů týmu |
| [Risk-list](../INCEPTION/RISK_LIST.md), aktualizace v Elaboration | Kryštof Kristuf |
| [Případy užití](../INCEPTION/USE_CASE.md) | Honza Sebroň |
| [Kandidát architektury](../INCEPTION/Kandidat-architektury.png) | Adam Gebauer |
| [Návrh architektury](ARCHITECTURAL_DESIGN.md), [technologický návrh](TECHNOLOGICAL_DESIGN.md) | Vladimír Pospíšil, aktualizace Marek Szczepanik |
| [Wireframy](Wireframe.pdf) | Adam Gebauer |
| [Návrh autentizace](auth/README.md) včetně doplňků wireframů | Kryštof Kristuf |
| [ER model](StudentFlow_ER.svg) | Kryštof Kristuf |
| [Členové projektu](projects/MEMBERS.md) | Adam Gebauer |
| [Vývojové prostředí](../DEVELOPMENT.md), [testování](../TESTING.md) | Kryštof Kristuf |
| [Prototyp](PROTOTYP.md), [plán projektu](PLAN_PROJEKTU.md), toto rozdělení práce | Adam Gebauer |

## Jak tým spolupracuje

- **Jira (prostor Kulíšci):** epiky podle oblastí produktu (například Účty, role a oprávnění nebo Úkoly a nástěnka) a společné epiky (Analýza a UX/UI design, Technický základ, Bezpečnost a GDPR, Testování a QA). Pod epikou jsou storky pro zákazníka, jedna storka na případ užití s popisem a akceptačními kritérii, a tasky pro programátory. Definition of Ready a Definition of Done jsou ve vzorové storce KAN-166. Pohled „Epiky, storky, tasky“ je ukazuje rozdělené podle typu. Větve a commity k úkolům z Jiry obsahují klíč úkolu, takže Jira ukazuje související kód. Průběžné úpravy kvality celého projektu (například revize dokumentace) se do Jiry nezapisují.
- **GitHub:** jedna větev na úkol, sloučení do `main` přes pull request se schválením od dalších členů. CI spouští build a testy u každého pull requestu. Pull requesty se slučují merge commitem, aby zůstala vidět postupná práce každého člena.
- **Discord:** pravidelné schůzky týmu a hlášení chyb při společném testování.

## Příští semestr

V letním semestru zůstane v týmu jeden člen (riziko R2). Předání proto stojí na třech věcech: každý člen dokumentuje svou funkční část (například [členové projektu](projects/MEMBERS.md) nebo [návrh autentizace](auth/README.md)), aplikace jde spustit podle [vývojového prostředí](../DEVELOPMENT.md) a před koncem semestru proběhne předávací schůzka, na které zůstávající člen aplikaci sám spustí (cíl C10). Postup je v [plánu projektu](PLAN_PROJEKTU.md).
