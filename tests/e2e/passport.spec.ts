import { expect, test } from "@playwright/test";

test("opens the candidate workspace from the public header in any role", async ({ page }) => {
  const nav = page.getByRole("navigation", { name: "Główna nawigacja" });
  const entry = nav.getByRole("link", { name: "Strefa kandydata", exact: true });
  const employer = nav.getByRole("link", { name: "Strefa pracodawcy", exact: true });
  const transparent = "rgba(0, 0, 0, 0)";
  const pink = "rgb(255, 144, 232)";
  await page.goto("/#/");
  await expect(entry).toHaveCSS("background-color", transparent);
  await expect(employer).toHaveCSS("background-color", transparent);
  await entry.click();
  await expect(page.getByRole("button", { name: "Wejdź jako Anna Kowalska" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Wejdź jako Karolina Wiśniewska" })).toHaveCount(0);

  await page.goto("/#/auth/sign-in");
  await page.getByRole("button", { name: "Wejdź jako Karolina Wiśniewska" }).click();
  await expect(page).toHaveURL(/#\/app\/oferty$/);
  await page.setViewportSize({ width: 320, height: 812 });
  await page.goto("/#/oferty");
  await expect(entry).toBeInViewport();
  const neutral = await entry.evaluate((link) => getComputedStyle(link).color);
  await expect(employer).toHaveCSS("color", neutral);
  await entry.hover();
  await expect(entry).toHaveCSS("color", neutral);
  await expect(entry).toHaveCSS("background-color", transparent);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await entry.click();
  await expect(entry).toHaveAttribute("aria-current", "true");
  await entry.hover();
  await expect(entry).toHaveCSS("color", neutral);
  await expect(entry).toHaveCSS("background-color", pink);
  await expect(employer).toHaveCSS("color", neutral);
  await page.getByRole("button", { name: "Wejdź jako Anna Kowalska" }).click();
  await expect(page.getByRole("heading", { name: "Witaj, Anna" })).toBeVisible();
  await page.goto("/#/");
  await expect(entry).toHaveCSS("color", neutral);
  await expect(employer).toHaveCSS("color", neutral);
  await employer.click();
  await page.mouse.move(0, 0);
  await expect(entry).toHaveCSS("color", neutral);
  await expect(employer).toHaveCSS("color", neutral);
  await expect(employer).toHaveCSS("background-color", pink);
  await page.goBack();
  await entry.click();
  await expect(page.getByRole("heading", { name: "Witaj, Anna" })).toBeVisible();
});

test("keeps only the two role entries and opens the employer workspace on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 812 });
  await page.goto("/#/");
  const nav = page.getByRole("navigation", { name: "Główna nawigacja" });
  await expect(nav.getByRole("link")).toHaveText(["Strefa kandydata", "Strefa pracodawcy"]);
  const employer = nav.getByRole("link", { name: "Strefa pracodawcy", exact: true });
  await expect(employer).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await employer.click();
  await expect(page.getByRole("button", { name: "Wejdź jako Anna Kowalska" })).toHaveCount(0);
  await page.getByRole("button", { name: "Wejdź jako Karolina Wiśniewska" }).click();
  await expect(page).toHaveURL(/#\/app\/oferty$/);
  await page.goto("/#/");
  await employer.click();
  await expect(page).toHaveURL(/#\/app\/oferty$/);
});

test("confirms, edits and rejects story suggestions and shares only confirmed highlights", async ({
  page,
}) => {
  await page.goto("/#/auth/sign-in");
  await page.getByRole("button", { name: "Wejdź jako Anna Kowalska" }).click();
  await expect(page).toHaveURL(/#\/app$/);
  await page.goto("/#/app/paszport");
  await page.getByRole("button", { name: "3. Sugestie AI" }).click();
  const suggestion = (title: string) =>
    page
      .locator("article")
      .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  const work = suggestion("Jak powstało rozwiązanie?");
  await expect(work.locator("blockquote")).toContainText("Przygotowałam zbiór testowy");
  await expect(work.getByRole("status")).toHaveText("Do sprawdzenia");
  await work.getByRole("button", { name: "Potwierdzam" }).click();
  const outcome = suggestion("Co wyszło w praktyce?");
  await outcome.getByRole("button", { name: "Edytuję" }).click();
  await outcome
    .getByRole("textbox", { name: "Własny tytuł fragmentu" })
    .fill("Wynik pilotażu wyszukiwarki");
  await outcome.getByRole("button", { name: "Zapisz i potwierdź" }).click();
  await suggestion("Jak sprawdzono jakość?").getByRole("button", { name: "Odrzucam" }).click();
  await page.getByRole("button", { name: "4. Udostępnij" }).click();
  await expect(
    page.getByRole("listitem").filter({ hasText: "Wynik pilotażu wyszukiwarki" }),
  ).toBeVisible();
  await expect(page.getByText("Jak sprawdzono jakość?", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await page.getByRole("button", { name: "Zapisz i udostępnij Paszport" }).click();
  await expect(
    page.getByText("Zapisano. Rekruter widzi Paszport w tej przeglądarce."),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "3. Sugestie AI" }).click();
  await expect(work.getByRole("status")).toHaveText("Potwierdzone");
  await expect(suggestion("Jak sprawdzono jakość?").getByRole("status")).toHaveText("Odrzucone");
  await expect(suggestion("Wynik pilotażu wyszukiwarki").getByRole("status")).toHaveText(
    "Edytowane i potwierdzone",
  );
  await page.goto("/#/auth/sign-in");
  await page.getByRole("button", { name: "Wejdź jako Karolina Wiśniewska" }).click();
  await expect(page).toHaveURL(/#\/app\/oferty$/);
  await page.goto("/#/app/porownanie?sciezka=build&wariant=paszport");
  const highlights = page.getByRole("region", { name: "Wyróżnione fragmenty historii" });
  await expect(highlights.getByRole("listitem")).toHaveText([
    "Jak powstało rozwiązanie?",
    "Wynik pilotażu wyszukiwarki",
  ]);
});

test("withdraws a Passport locally and keeps the ordinary application available on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/auth/sign-in");
  await page.getByRole("button", { name: "Wejdź jako Anna Kowalska" }).click();
  await expect(page).toHaveURL(/#\/app$/);
  await page.goto("/#/app/paszport");
  await page.getByRole("button", { name: "2. Twój wkład" }).click();
  const reach = page.getByRole("slider", { name: "Zasięg efektu" });
  await expect(reach).toHaveCSS("accent-color", "rgb(255, 144, 232)");
  await reach.press("End");
  await expect(reach).toHaveAttribute("aria-valuetext", "Cała organizacja");
  await page.getByRole("button", { name: "4. Udostępnij" }).click();
  const withdraw = page.getByRole("button", { name: "Cofnij udostępnienie" });
  await withdraw.click();
  await expect(page.getByText("Zapisano. Paszport nie jest udostępniony.")).toBeInViewport();
  await expect(withdraw).toHaveCount(0);
  await page.goto("/#/auth/sign-in");
  await page.getByRole("button", { name: "Wejdź jako Karolina Wiśniewska" }).click();
  await expect(page).toHaveURL(/#\/app\/oferty$/);
  await page.goto("/#/app/porownanie?sciezka=build&wariant=paszport");
  await expect(page.getByText("Paszport nie został udostępniony.")).toBeVisible();
  await expect(page.getByText("32 z 40 odpowiedzi uznano za przydatne.")).toHaveCount(0);
  const outcome = page.getByRole("region", { name: "Rezultat", exact: true });
  await expect(outcome).toContainText("Nie udostępniono");
  await expect(outcome).toContainText("78% zgłoszeń skierowano poprawnie");
  const reachAxis = page.getByRole("region", { name: "Zasięg efektu", exact: true });
  await expect(reachAxis).toContainText("Nie udostępniono");
  await expect(reachAxis.locator("[data-impact-point]")).toHaveCount(1);
  await expect(reachAxis.locator('[data-impact-point="2"]')).toBeVisible();
  await page.getByRole("link", { name: "Bez Paszportu", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Alicja Nowak" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Decyzja o rozmowie" })).toBeVisible();
  await expect(outcome).toHaveCount(0);
  await expect(reachAxis).toHaveCount(0);
});

test("plots both self-ratings on the same axis without overlapping tied ratings", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 812 });
  await page.goto("/#/auth/sign-in");
  await page.getByRole("button", { name: "Wejdź jako Karolina Wiśniewska" }).click();
  await expect(page).toHaveURL(/#\/app\/oferty$/);
  await page.goto("/#/app/porownanie?sciezka=build&wariant=paszport");
  const reach = page.getByRole("region", { name: "Zasięg efektu", exact: true });
  await expect(reach.getByRole("definition")).toHaveText([
    "1/5 · Jedno stanowisko",
    "2/5 · Jeden zespół",
  ]);
  const first = await reach.locator('[data-impact-point="1"]').boundingBox();
  const second = await reach.locator('[data-impact-point="2"]').boundingBox();
  expect(first!.x).toBeLessThan(second!.x);
  await page.goto("/#/app/porownanie?sciezka=lead&wariant=paszport");
  const contribution = page.getByRole("region", { name: "Osobisty wkład", exact: true });
  await expect(contribution).toContainText("3/5 · Samodzielny obszar pracy");
  await expect(contribution).toContainText("5/5 · Odpowiedzialność za cały projekt");
  const middle = await contribution.locator('[data-impact-point="3"]').boundingBox();
  const end = await contribution.locator('[data-impact-point="5"]').boundingBox();
  expect(middle!.x).toBeLessThan(end!.x);
  const evidence = page.getByRole("region", { name: "Potwierdzenie rezultatu", exact: true });
  const markers = evidence.locator('[data-impact-point="4"]');
  await expect(markers).toHaveCount(2);
  const top = await markers.first().boundingBox();
  const bottom = await markers.last().boundingBox();
  expect(top!.x).toBe(bottom!.x);
  expect(top!.y + top!.height).toBeLessThanOrEqual(bottom!.y);
  const durability = page.getByRole("region", { name: "Trwałość efektu" });
  await expect(durability.getByRole("definition")).toHaveText([
    "4/5 · Co najmniej trzy miesiące",
    "Nie podano",
  ]);
  await expect(durability.locator("[data-impact-point]")).toHaveCount(1);
  const results = page.getByRole("region", { name: "Rezultat", exact: true });
  await expect(results).toContainText("Po trzech miesiącach nadal wynosił 5 minut");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("records both conditions without mixing their timings or sending an invitation", async ({
  page,
}) => {
  await page.goto("/#/auth/sign-in");
  await page.getByRole("button", { name: "Wejdź jako Karolina Wiśniewska" }).click();
  await page.getByRole("link", { name: "Porównaj zgłoszenia" }).click();
  await expect(page.getByRole("heading", { name: "Alicja Nowak" })).toBeVisible();
  await expect(page.getByText("32 z 40 odpowiedzi uznano za przydatne.")).toHaveCount(0);
  await page.getByRole("radio", { name: "Potrzebuję dodatkowych informacji" }).check();
  await page
    .getByLabel("Co zaważyło na decyzji?")
    .fill("Nie wiem, jak kandydatka sprawdzała jakość.");
  await page.getByRole("combobox", { name: "Jak łatwe było porównanie?" }).click();
  await page.getByRole("option", { name: "4", exact: true }).click();
  await page.getByRole("button", { name: "Zapisz decyzję" }).click();
  await expect(page.getByRole("alert")).toContainText("czego brakuje");
  await page
    .getByLabel("Czego jeszcze potrzebujesz się dowiedzieć?")
    .fill("Czy był pomiar jakości?");
  await page.getByRole("button", { name: "Zapisz decyzję" }).click();
  await expect(page.getByText("Zapisano decyzję. Nikt nie otrzyma wiadomości.")).toBeVisible();
  await page.getByRole("link", { name: "Z Paszportem", exact: true }).click();
  const areas = page.getByRole("region", { name: "Paszport doświadczenia", exact: true });
  await expect(areas.getByRole("region")).toHaveCount(9);
  const outcome = areas.getByRole("region", { name: "Rezultat", exact: true });
  await expect(outcome.getByRole("term")).toHaveText(["Alicja Nowak", "Bartek Zieliński"]);
  await expect(outcome).toContainText("32 z 40 odpowiedzi uznano za przydatne.");
  await expect(outcome).toContainText("78% zgłoszeń skierowano poprawnie");
  await expect(areas.getByRole("region", { name: "Trwałość efektu" })).toContainText("Nie podano");
  await page.getByRole("radio", { name: "Nie zapraszam nikogo" }).check();
  await page
    .getByLabel("Co zaważyło na decyzji?")
    .fill("Brak porównania z wcześniejszym rozwiązaniem.");
  await page.getByRole("combobox", { name: "Jak łatwe było porównanie?" }).click();
  await page.getByRole("option", { name: "5", exact: true }).click();
  const satisfaction = page.getByRole("slider", { name: "Zadowolenie z Paszportu" });
  await expect(satisfaction).toHaveCSS("accent-color", "rgb(255, 144, 232)");
  await satisfaction.press("End");
  await page.getByRole("button", { name: "Zapisz decyzję" }).click();
  await expect(page.getByText("Zapisano decyzję. Nikt nie otrzyma wiadomości.")).toBeVisible();
  await page.goto("/#/auth/sign-in");
  await page.getByRole("button", { name: "Wejdź jako Prowadzący" }).click();
  await page.getByRole("link", { name: "Wyniki Paszportu" }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Wyniki sesji Paszportu" })).toBeVisible();
  await expect(page.getByText("Czy był pomiar jakości?")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Nie zapraszam nikogo" })).toBeVisible();
  await expect(page.getByText(/decyzje: 1/)).toHaveCount(2);
});
