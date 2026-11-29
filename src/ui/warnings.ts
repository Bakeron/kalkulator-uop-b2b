/**
 * The warnings of the calculation in words (assumptions A1, A5; audit of functions 29.11.2026,
 * point 1): the calculation only gives codes - here each one gets one sentence, the act it comes
 * from and the group of "Założenia" it belongs to (that group's sentence gets a mark).
 */
import type { B2bWarning } from "../calc/b2b";
import { formatZl, type Money } from "../calc/money";
import type { CombinedWarning } from "../calc/multi";
import type { Rates } from "../calc/rates";
import { ACTS } from "./guide";
import type { HintText } from "./Hint";
import type { MainResult, Scenario } from "./model";

/** The groups of "Założenia", in their order on the screen. */
export type AssumeGroup = "uop" | "b2b" | "costs" | "vat" | "days" | "family" | "extra";

export interface Warning {
  key: B2bWarning | CombinedWarning | "ip-box-lepszy" | "firma-po-roku";
  group: AssumeGroup;
  /** One sentence. */
  text: string;
  /** The "?" next to it: a longer word and the act. */
  hint: HintText;
}

const zl = (m: Money) => formatZl(m, m % 100 !== 0);
const more = (label: string, url: string) => ({ label, url });

/** The most important first: the ones that change the result, then the advice. */
const ORDER: Warning["key"][] = [
  "firma-po-roku",
  "maly-zus-plus-niedostepny",
  "byly-pracodawca",
  "limit-zwolnienia-vat",
  "limit-ryczaltu",
  "chorobowe-bez-zasilku",
  "wspolne-niedostepne",
  "ulga-na-dzieci-ponad-limit",
  "koszty-kilku-etatow",
  "zlecenie-obowiazkowy-zus",
  "dzielo-u-pracodawcy",
  "ip-box-ewidencja",
  "ryczalt-bez-kosztow",
  "srodek-trwaly",
  "ip-box-lepszy",
  "jeden-klient",
];

/** The business starts after the end of the year counted (audit of functions, point 5 a). */
export function startText(startDate: string, year: number): string | null {
  return startDate > `${year}-12-31` ? `Firma zaczyna się po końcu roku ${year} - na B2B w tym roku nie ma przychodu. Wybierz przepisy od 1.01.${year + 1} albo wcześniejszą datę.` : null;
}

function words(key: Warning["key"], r: Rates, s: Scenario): Omit<Warning, "key"> {
  switch (key) {
    case "firma-po-roku":
      return {
        group: "b2b",
        text: startText(s.b2b.startDate, r.year)!,
        hint: { text: "Kalkulator liczy jeden rok - ten z wybranych przepisów. Firma założona później nie ma w nim ani przychodu, ani składek.", more: more("Prawo przedsiębiorców", ACTS.business.url) },
      };
    case "maly-zus-plus-niedostepny":
      return {
        group: "b2b",
        text: `Mały ZUS Plus nie przysługuje - przychód z firmy w zeszłym roku ponad ${zl(r.smallZusRevenueLimit)}${s.b2b.formerEmployer ? " albo klient to były pracodawca" : ""}. Liczone bez niego.`,
        hint: { text: `Mały ZUS Plus wolno wybrać tylko po roku z przychodem do ${zl(r.smallZusRevenueLimit)} i nie dla byłego pracodawcy. Kalkulator liczy wtedy pełny ZUS po preferencyjnym.`, more: more("ustawa o systemie ubezpieczeń społecznych art. 18c", ACTS.zus.url) },
      };
    case "byly-pracodawca":
      return {
        group: "b2b",
        text: "Klient to były pracodawca - bez liniowego, ryczałtu i ulg w ZUS. B2B liczone na skali z pełnym ZUS.",
        hint: { text: "Przy tej samej pracy dla obecnego albo byłego pracodawcy (w tym i poprzednim roku) nie wolno wybrać liniowego ani ryczałtu, a ulga na start i preferencyjny ZUS nie przysługują.", more: more("ustawa o PIT art. 9a ust. 3", ACTS.pit.url) },
      };
    case "limit-zwolnienia-vat":
      return {
        group: "vat",
        text: `Sprzedaż w roku ponad ${zl(r.vatExemptLimit)} - zwolnienie z VAT się kończy. Od przekroczenia trzeba doliczać VAT do faktur.`,
        hint: { text: "Zwolnienie z VAT traci się od faktury, która przekracza limit. Kalkulator liczy cały rok jak przy zwolnieniu - w praktyce część faktur byłaby z VAT.", more: more("ustawa o VAT art. 113", ACTS.vat.url) },
      };
    case "limit-ryczaltu":
      return {
        group: "b2b",
        text: `Przychód ponad limit ryczałtu (${zl(r.ryczaltLimit)}) - w następnym roku ryczałt nie będzie możliwy.`,
        hint: { text: "Ryczałt wolno wybrać, gdy przychód z poprzedniego roku nie przekroczył limitu (2 mln euro po kursie z 1 października).", more: more("ustawa o ryczałcie art. 6 ust. 4", ACTS.ryczalt.url) },
      };
    case "chorobowe-bez-zasilku":
      return {
        group: "days",
        text: `Część choroby bez zasiłku - zasiłek z dobrowolnego chorobowego przysługuje dopiero po ${r.voluntarySicknessWaitDays} dniach opłacania.`,
        hint: { text: "Przy nowej firmie pierwsze tygodnie z dobrowolnym chorobowym to okres wyczekiwania - choroba w tym czasie jest bez pieniędzy.", more: more("ustawa zasiłkowa art. 4", ACTS.sickness.url) },
      };
    case "wspolne-niedostepne":
      return {
        group: "family",
        text: "Wspólne rozliczenie z małżonkiem nie działa przy liniowym, ryczałcie i IP Box - po stronie B2B liczone samodzielnie.",
        hint: { text: "Wspólnie rozlicza się tylko dochody ze skali. Kto ma firmę na liniowym albo ryczałcie, nie może rozliczyć się z małżonkiem.", more: more("ustawa o PIT art. 6 ust. 8", ACTS.pit.url) },
      };
    case "ulga-na-dzieci-ponad-limit":
      return {
        group: "family",
        text: "Ulga na jedno dziecko nie przysługuje - dochód ponad limit.",
        hint: { text: `Na jedno dziecko ulga jest tylko przy dochodzie do ${zl(r.childReliefIncomeLimitSingle)} (samotnie) albo ${zl(r.childReliefIncomeLimitMarried)} (z małżonkiem).`, more: more("ustawa o PIT art. 27f", ACTS.pit.url) },
      };
    case "koszty-kilku-etatow":
      return {
        group: "extra",
        text: "Koszty pracy z kilku umów o pracę ponad roczny limit - nadwyżka wraca do dochodu w zeznaniu.",
        hint: { text: "Przy kilku umowach o pracę koszty pracy w zeznaniu rocznym mają górny limit. Kalkulator dolicza nadwyżkę do dochodu.", more: more("ustawa o PIT art. 22 ust. 2", ACTS.pit.url) },
      };
    case "zlecenie-obowiazkowy-zus":
      return {
        group: "extra",
        text: "Ze zlecenia trzeba płacić składki społeczne - inne umowy nie dają razem płacy minimalnej.",
        hint: { text: "Zlecenie jest zwolnione ze składek społecznych tylko wtedy, gdy z innej umowy podstawa wynosi co najmniej płacę minimalną.", more: more("ustawa o systemie ubezpieczeń społecznych art. 9", ACTS.zus.url) },
      };
    case "dzielo-u-pracodawcy":
      return {
        group: "extra",
        text: "Dzieło u własnego pracodawcy - ZUS liczy z niego składki jak z pensji.",
        hint: { text: "Umowa o dzieło z własnym pracodawcą jest oskładkowana tak jak umowa o pracę.", more: more("ustawa o systemie ubezpieczeń społecznych art. 8 ust. 2a", ACTS.zus.url) },
      };
    case "ip-box-ewidencja":
      return {
        group: "b2b",
        text: "IP Box wymaga osobnej ewidencji dla każdego programu - bez niej podatek jak na skali albo liniowym.",
        hint: { text: "Ulgę IP Box daje się tylko z ewidencją przychodów i kosztów każdego prawa oraz wskaźnikiem nexus. Warto potwierdzić ją interpretacją podatkową.", more: more("ustawa o PIT art. 30cb", ACTS.pit.url) },
      };
    case "ryczalt-bez-kosztow":
      return {
        group: "costs",
        text: "Na ryczałcie koszty firmy nie zmniejszają podatku - płacisz je z tego, co zostaje.",
        hint: { text: "Ryczałt liczy się od całego przychodu. Koszty firmy są w wyliczeniu jako wydatek, ale podatku nie obniżają.", more: more("ustawa o ryczałcie art. 12", ACTS.ryczalt.url) },
      };
    case "srodek-trwaly":
      return {
        group: "costs",
        text: `Zakup ponad ${zl(r.fixedAssetLimit)} to zwykle środek trwały - koszt rozkłada się wtedy na lata (amortyzacja).`,
        hint: { text: "Kalkulator wlicza cały zakup od razu. Rzecz droższa niż limit, używana dłużej niż rok, wchodzi w koszty przez amortyzację - chyba że przysługuje jednorazowy odpis.", more: more("ustawa o PIT art. 22d", ACTS.pit.url) },
      };
    case "ip-box-lepszy":
      return {
        group: "b2b",
        text: "IP Box dałby więcej na rękę - jeśli tworzysz programy i prowadzisz ewidencję, wybierz go w Założeniach.",
        hint: { text: "Kalkulator sam nie wybiera IP Box, bo wymaga on ewidencji i praw do programów. Część dochodu z IP Box ma podatek 5%.", more: more("ustawa o PIT art. 30ca", ACTS.pit.url) },
      };
    case "jeden-klient":
      return {
        group: "b2b",
        text: "Jeden klient: koniec zlecenia to brak przychodu, a praca jak etat może zostać uznana za umowę o pracę.",
        hint: { text: "Gdy praca na B2B wygląda jak etat (stałe godziny, polecenia, jedno miejsce), urząd albo sąd może uznać ją za umowę o pracę.", more: more("Kodeks pracy art. 22", ACTS.labour.url) },
      };
  }
}

/** Every warning of the result, the most important first, each one once. */
export function warningsOf(r: MainResult, s: Scenario, rates: Rates): Warning[] {
  const keys = new Set<Warning["key"]>([...(r.b2bShown.b2b?.warnings ?? []), ...r.b2bShown.warnings, ...r.comparison.uop.warnings]);
  if (startText(s.b2b.startDate, rates.year)) keys.add("firma-po-roku");
  if (r.formShown !== "ipbox" && r.comparison.b2b.ipBoxBetter && s.b2b.ipBoxPercent > 0) keys.add("ip-box-lepszy");
  return ORDER.filter((k) => keys.has(k)).map((key) => ({ key, ...words(key, rates, s) }));
}
