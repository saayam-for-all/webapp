import { fireEvent, render, screen, within } from "@testing-library/react";
import i18next from "i18next";
import { I18nextProvider } from "react-i18next";
import NewsOurStories from "./NewsOurStories";
import arabic from "../../common/i18n/locales/ar/news.json";
import urdu from "../../common/i18n/locales/ur/news.json";

jest.mock("react-router-dom", () => ({
  useNavigate: () => jest.fn(),
  Link: "a",
}));

jest.unmock("react-i18next");

describe.each([
  [
    "Arabic",
    "ar",
    arabic,
    "رئيسنا التنفيذي",
    "القنصل الهندي",
    "الفريق القنصلي الهندي",
  ],
  ["Urdu", "ur", urdu, "CEO", "بھارتی قونصل", "بھارتی قونصلر ٹیم"],
])(
  "%s news hyperlinks",
  (_, language, locale, ceoText, consulText, teamText) => {
    let i18n;

    beforeEach(async () => {
      i18n = i18next.createInstance();

      await i18n.init({
        lng: language,
        resources: { [language]: { news: locale } },
        ns: ["news"],
        defaultNS: "news",
        interpolation: { escapeValue: false },
        react: { useSuspense: false },
      });
    });

    function renderNews() {
      return render(
        <I18nextProvider i18n={i18n}>
          <NewsOurStories />
        </I18nextProvider>,
      );
    }

    test("links our CEO to Rao's LinkedIn", () => {
      const { container } = renderNews();

      const links = Array.from(
        container.querySelectorAll(
          'a[href="https://www.linkedin.com/in/raobhethanabotla"]',
        ),
      );

      expect(links.length).toBeGreaterThan(0);
      expect(links.some((link) => link.textContent.includes(ceoText))).toBe(
        true,
      );
    });

    test("links the Indian Consul and consular team", () => {
      const { container } = renderNews();

      fireEvent.click(
        screen.getByRole("button", { name: locale.PAGINATION_NEXT }),
      );

      const consularCard = Array.from(
        container.querySelectorAll(".news-card"),
      ).find((card) => card.textContent.includes("Srikar Reddy Koppula"));

      expect(consularCard).toBeTruthy();

      const consulateLinks = within(consularCard)
        .getAllByRole("link")
        .filter(
          (link) => link.getAttribute("href") === "https://www.cgisf.gov.in/",
        );

      expect(
        consulateLinks.some((link) => link.textContent.includes(consulText)),
      ).toBe(true);
      expect(
        consulateLinks.some((link) => link.textContent.includes(teamText)),
      ).toBe(true);
    });
  },
);
