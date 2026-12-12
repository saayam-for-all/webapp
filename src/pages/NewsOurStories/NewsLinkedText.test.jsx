import { render, screen } from "@testing-library/react";
import i18next from "i18next";
import { I18nextProvider } from "react-i18next";
import NewsLinkedText from "./NewsLinkedText";
import { getNewsPlainText } from "./newsTextUtils";

jest.unmock("react-i18next");

const translations = {
  en: {
    news: {
      TEST_TITLE: "Our CEO met <person/> at an event.",
    },
  },
  es: {
    news: {
      TEST_TITLE: "Nuestro CEO se reunió con <person/> en un evento.",
    },
  },
};

const links = {
  person: {
    text: "Jensen Huang",
    url: "https://www.linkedin.com/in/jenhsunhuang/",
  },
};

async function renderWithLanguage(language) {
  const instance = i18next.createInstance();

  await instance.init({
    lng: language,
    fallbackLng: "en",
    resources: translations,
    defaultNS: "news",
    ns: ["news"],
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  });

  return render(
    <I18nextProvider i18n={instance}>
      <NewsLinkedText translationKey="TEST_TITLE" links={links} />
    </I18nextProvider>,
  );
}

describe("NewsLinkedText", () => {
  test("renders plain translations without a links configuration", async () => {
    const instance = i18next.createInstance();

    await instance.init({
      lng: "en",
      resources: {
        en: {
          news: {
            PLAIN_TITLE: "Community volunteering event",
          },
        },
      },
      defaultNS: "news",
      ns: ["news"],
      interpolation: { escapeValue: false },
      react: { useSuspense: false },
    });

    render(
      <I18nextProvider i18n={instance}>
        <NewsLinkedText translationKey="PLAIN_TITLE" />
      </I18nextProvider>,
    );

    expect(screen.getByText("Community volunteering event")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  test("renders an English sentence with a clickable name", async () => {
    await renderWithLanguage("en");

    const link = screen.getByRole("link", { name: "Jensen Huang" });

    expect(link.getAttribute("href")).toBe(links.person.url);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  test("preserves the original name in Spanish", async () => {
    await renderWithLanguage("es");

    expect(screen.getByText(/Nuestro CEO se reunió con/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Jensen Huang" })).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Jensen Huang" })).toHaveLength(
      1,
    );
  });
});

describe("News image alternative text", () => {
  test("preserves localized paired placeholder labels", () => {
    expect(getNewsPlainText("हमारे <ceo>CEO</ceo> के साथ")).toBe(
      "हमारे CEO के साथ",
    );
  });

  test("resolves self-closing placeholders", () => {
    expect(getNewsPlainText("Meeting with <person/>", links)).toBe(
      "Meeting with Jensen Huang",
    );
  });

  test("preserves ordinary plain text", () => {
    expect(getNewsPlainText("Community walk")).toBe("Community walk");
  });

  test("handles an unknown self-closing placeholder", () => {
    expect(getNewsPlainText("News<unknown/>")).toBe("News");
  });
});
