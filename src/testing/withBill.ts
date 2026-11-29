/**
 * Test data only: a rates file with a passed bill that is not in force yet ("pending"), so the
 * tests of the "z-projektami" variant do not depend on what the real files happen to hold.
 * The numbers are those of print 3293 (vetoed 27.11.2026) - a realistic passed bill.
 */
import type { RatesFile } from "../calc/rates";

const SOURCE = { url: "https://api.sejm.gov.pl/sejm/term10/processes/3293", checked: "2026-11-24", status: "uchwalone" as const };

export function withBill(file: RatesFile): RatesFile {
  const it = file.items;
  return {
    ...file,
    items: {
      ...it,
      authorsCostsLimit: { ...it.authorsCostsLimit, pending: { value: 130000, source: "druk 3293 - pierwszy próg skali 130 000 zł", ...SOURCE } },
      pitScale: {
        ...it.pitScale,
        pending: {
          value: [
            [130000, 12],
            [150000, 24],
            [null, 32],
          ],
          source: "ustawa o zmianie ustaw o PIT, CIT i ryczałcie - druk 3293",
          ...SOURCE,
        },
      },
      ryczaltLimit: { ...it.ryczaltLimit, pending: { value: 1094250, source: "druk 3293 - 250 000 euro po kursie NBP 4,3770 z 1.10.2026", ...SOURCE } },
    },
  };
}
