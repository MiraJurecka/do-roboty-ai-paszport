import { z } from "zod";

export const passportPaths = {
  build: {
    label: "Build",
    brief:
      "Wybierz osobę do budowy asystenta dokumentacji. Ważne są testy jakości, integracja i obsługa błędów.",
  },
  apply: {
    label: "Apply",
    brief:
      "Wybierz osobę do usprawniania pracy operacyjnej z AI. Liczy się efekt i kontrola jakości.",
  },
  lead: {
    label: "Lead",
    brief:
      "Wybierz osobę do prowadzenia pilotażu AI i decyzji o jego rozszerzeniu na podstawie wyników.",
  },
};
export const pathSchema = z.enum(["build", "apply", "lead"]);
const note = z.string().trim().max(2000);
const storySourceSchema = z.enum(["context", "contribution", "outcome", "evidence"]);
export type StorySource = z.infer<typeof storySourceSchema>;
export const storyTitleLimit = 160;
export const passportSchema = z.object({
  context: note,
  contribution: note,
  outcome: note,
  evidence: note,
  impact: z.array(z.number().int().min(0).max(5)).length(5),
  shared: z.boolean(),
  storyChoices: z
    .partialRecord(
      storySourceSchema,
      z.discriminatedUnion("status", [
        z.object({
          status: z.literal("confirmed"),
          title: z.string().trim().min(1).max(storyTitleLimit),
        }),
        z.object({ status: z.literal("rejected") }),
      ]),
    )
    .default({}),
});
export type Passport = z.infer<typeof passportSchema>;

const cases = [
  [
    "build",
    "Alicja Nowak",
    "Pracowałam nad wyszukiwarką dokumentacji technicznej, używając Pythona i wyszukiwania wektorowego.",
    "Przygotowałam zbiór testowy, zaprojektowałam wyszukiwanie i porównałam dwa modele. Inna osoba prowadziła infrastrukturę.",
    "32 z 40 odpowiedzi uznano za przydatne.",
    "Ręczny przegląd 40 pytań, bez porównywalnego pomiaru wcześniejszej wyszukiwarki.",
    [3, 1, 0, 0, 3],
  ],
  [
    "build",
    "Bartek Zieliński",
    "Współtworzyłem usługę klasyfikującą zgłoszenia klientów w sklepie internetowym.",
    "Zbudowałem integrację i monitoring. Zespół operacyjny przygotował etykiety, a model wybrał cały zespół.",
    "78% zgłoszeń skierowano poprawnie; pozostałe poprawiano ręcznie.",
    "Porównanie z ręcznie sprawdzonym zbiorem; nie zmierzono oszczędności czasu.",
    [3, 2, 0, 0, 3],
  ],
  [
    "apply",
    "Celina Wójcik",
    "Używałam asystenta AI i bazy wiedzy do przygotowania odpowiedzi klientom.",
    "Opracowałam instrukcje i weryfikowałam odpowiedzi. Kierowniczka zatwierdziła ich użycie.",
    "W próbie 30 zgłoszeń czas przygotowania odpowiedzi spadł z 9 do 6 minut.",
    "Druga osoba sprawdziła odpowiedzi; nie mierzono trwałości efektu.",
    [3, 1, 3, 0, 4],
  ],
  [
    "apply",
    "Daniel Mazur",
    "Używałem AI do analizy przyczyn opóźnień dostaw i raportowałem wyniki operacjom.",
    "Grupowałem opisy, sprawdzałem niejednoznaczne grupy i rekomendowałem zmianę. Decyzję podjął kierownik.",
    "Raport powstawał w 2 zamiast 4 godzin.",
    "Przejrzano 50 opisów; nie mierzono dokładności na oddzielnym zbiorze.",
    [3, 2, 4, 0, 4],
  ],
  [
    "lead",
    "Ewa Kamińska",
    "Prowadziłam pilotaż asystenta AI dla pracowników obsługi firmy finansowej.",
    "Przygotowałam 25 zadań do sprawdzenia asystenta. Zmierzyłam czas wyszukiwania przed wdrożeniem, po nim i po trzech miesiącach. Kryteria bezpieczeństwa uzgodniłam z osobą odpowiedzialną za ich zatwierdzenie.",
    "W jednym zespole średni czas wyszukiwania spadł z 8 do 5 minut. Po trzech miesiącach nadal wynosił 5 minut.",
    "W każdym pomiarze użyłam tego samego zestawu zadań i sprawdziłam błędne odpowiedzi. Nie badaliśmy innych zespołów ani nowych typów spraw. Nie podjęto decyzji o rozszerzeniu.",
    [3, 2, 3, 4, 4],
  ],
  [
    "lead",
    "Filip Lewandowski",
    "Koordynowałem wdrożenie analizy zgłoszeń jakościowych z AI w projekcie obejmującym trzy zakłady.",
    "Odpowiadałem za program i budżet. Po pilotażu zdecydowałem o wdrożeniu w drugim zakładzie i uzgodniłem z jego zespołem sposób raportowania. Rozwiązanie budowali specjaliści techniczni.",
    "Przegląd skrócił się z 3 godzin do 90 minut w dwóch zakładach.",
    "Porównano cztery przeglądy. Trzeci zakład nie był objęty pomiarem; nie znamy trwałości efektu.",
    [5, 3, 4, 0, 4],
  ],
] as const;
export const passportCases = cases.map(
  ([path, name, context, contribution, outcome, evidence, impact], index) => ({
    id: `passport-${index + 1}`,
    path,
    name,
    application: context,
    initial: {
      context,
      contribution,
      outcome,
      evidence,
      impact: [...impact],
      shared: true,
      storyChoices: {},
    } satisfies Passport,
  }),
);

export const decisionSchema = z
  .object({
    path: pathSchema,
    variant: z.enum(["standard", "passport"]),
    choice: z.string().min(1),
    reason: note.min(1),
    gap: note,
    seconds: z.number().finite().nonnegative(),
    ease: z.number().int().min(1).max(7),
    satisfaction: z.number().int().min(1).max(5).nullable(),
  })
  .superRefine((entry, ctx) => {
    if (
      !["none", "more"].includes(entry.choice) &&
      !passportCases.some((item) => item.path === entry.path && item.id === entry.choice)
    ) {
      ctx.addIssue({ code: "custom", path: ["choice"], message: "Wybierz decyzję dla tej pary." });
    }
    if (entry.choice === "more" && !entry.gap)
      ctx.addIssue({ code: "custom", path: ["gap"], message: "Podaj brakującą informację." });
    if ((entry.variant === "passport") !== (entry.satisfaction !== null))
      ctx.addIssue({ code: "custom", path: ["satisfaction"], message: "Sprawdź ocenę Paszportu." });
  });
export type PassportDecision = z.infer<typeof decisionSchema>;
export const passportRecordSchema = decisionSchema.safeExtend({ id: z.string() });
