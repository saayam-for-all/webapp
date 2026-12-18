import { fireEvent, render, screen } from "@testing-library/react";
import i18next from "i18next";
import { I18nextProvider } from "react-i18next";
import NewsOurStories from "./NewsOurStories";
import newsCards from "./newsCards.json";

import en from "../../common/i18n/locales/en/news.json";
import hi from "../../common/i18n/locales/hi/news.json";
import te from "../../common/i18n/locales/te/news.json";
import bn from "../../common/i18n/locales/bn/news.json";
import de from "../../common/i18n/locales/de/news.json";
import es from "../../common/i18n/locales/es/news.json";
import fr from "../../common/i18n/locales/fr/news.json";
import pt from "../../common/i18n/locales/pt/news.json";
import ru from "../../common/i18n/locales/ru/news.json";
import zh from "../../common/i18n/locales/zh/news.json";
import ar from "../../common/i18n/locales/ar/news.json";
import ur from "../../common/i18n/locales/ur/news.json";

jest.unmock("react-i18next");

jest.mock("react-router-dom", () => ({
  Link: "a",
}));

const locales = { en, hi, te, bn, de, es, fr, pt, ru, zh, ar, ur };

const urls = {
  ceo: "https://www.linkedin.com/in/raobhethanabotla",
  raja: "https://en.wikipedia.org/wiki/Raja_Krishnamoorthi",
  rao: "https://www.linkedin.com/in/charagondla/",
  aria: "https://aria.edu/",
  grant: "https://walmart.org",
  store: "https://www.walmart.com/store/2486-san-jose-ca",
  jensen: "https://www.linkedin.com/in/jenhsunhuang/",
  nvidia: "https://www.nvidia.com/",
  vishal: "https://www.linkedin.com/in/vishal-sikka-869a6b2/",
  company: "https://hangtensystem.com/",
  ramesh: "https://www.linkedin.com/in/rameshmaturu/",
  ramana: "https://www.linkedin.com/in/ramanayerneni/",
  sateesh: "https://www.linkedin.com/in/mucharla/",
  srikar: "https://www.linkedin.com/in/srikar-reddy-koppula-b966aa293/",
  consular: "https://www.cgisf.gov.in/",
  amit: "https://www.linkedin.com/in/amitzavery/",
  servicenow: "https://www.servicenow.com/",
  broadridge: "https://www.broadridge.com/",
  madhusudhan: "https://srimadhusudansai.com/",
  anand: "https://www.linkedin.com/in/anandkuchibhotla/",
  university: "https://www.aria.edu/",
  murali: "https://www.linkedin.com/in/muralikrishnamurthy/",
  foundation: "https://sankaraeye.com/",
  jimmy: "https://panetta.house.gov/",
  domingo: "https://www.domingocandelas.com/",
  city: "https://www.sanjoseca.gov/",
};

const expectedLinks = {
  europe_roadtrip: [["ceo"], ["ceo"]],
  aria_university: [
    ["ceo", "raja", "rao"],
    ["raja", "rao", "aria"],
  ],
  walmart: [["grant"], ["grant", "store"]],
  jensen_huang: [
    ["jensen", "nvidia"],
    ["ceo", "jensen", "nvidia"],
  ],
  vishal_sikka: [["vishal", "company"], ["vishal"]],
  ramesh_ramana: [
    ["ceo", "ramesh", "ramana"],
    ["ramesh", "ramana"],
  ],
  san_ramon_walk: [[], ["ceo", "sateesh"]],
  indian_consular: [
    ["srikar", "consular"],
    ["ceo", "consular"],
  ],
  amit_zavery: [["ceo", "amit", "servicenow", "broadridge"], []],
  madhusudhan_sai: [["ceo", "madhusudhan", "anand", "university"], []],
  murali_krishnamurthy: [
    ["murali", "foundation"],
    ["murali", "foundation"],
  ],
  jimmy_panetta: [
    ["ceo", "jimmy", "domingo", "city"],
    ["jimmy", "domingo", "city"],
  ],
};

function plainText(value) {
  return value.replace(/<\/?[a-zA-Z][a-zA-Z0-9]*>/g, "");
}

function validateLinks(element, translation, expected, links) {
  const anchors = Array.from(element.querySelectorAll("a"));

  expect(anchors.map((anchor) => anchor.getAttribute("href")).sort()).toEqual(
    expected.map((name) => urls[name]).sort(),
  );

  const placeholders = Array.from(
    translation.matchAll(/<([a-zA-Z][a-zA-Z0-9]*)>([^<>]+)<\/\1>/g),
  );

  expect(anchors).toHaveLength(placeholders.length);

  placeholders.forEach(([, name, label], index) => {
    const anchor = anchors[index];

    expect(links[name]).toBeDefined();
    expect(anchor.textContent).toBe(label);
    expect(anchor.getAttribute("href")).toBe(links[name].url);
    expect(anchor.getAttribute("target")).toBe("_blank");
    expect(anchor.getAttribute("rel")).toBe("noopener noreferrer");
    expect(anchor.classList.contains("news-name-link")).toBe(true);
  });

  expect(element.textContent).toBe(plainText(translation));
  expect(element.textContent).not.toMatch(/<\/?[a-zA-Z][^>]*>/);
}

describe("Multilingual news card rendering", () => {
  test.each(Object.entries(locales))(
    "%s renders all 12 cards with correct localized hyperlinks",
    async (language, locale) => {
      const instance = i18next.createInstance();

      await instance.init({
        lng: language,
        fallbackLng: false,
        resources: { [language]: { news: locale } },
        ns: ["news"],
        defaultNS: "news",
        interpolation: { escapeValue: false },
        react: { useSuspense: false },
      });

      const { container } = render(
        <I18nextProvider i18n={instance}>
          <NewsOurStories />
        </I18nextProvider>,
      );

      const page = container.querySelector(".news-our-stories-container");

      expect(page.getAttribute("lang")).toBe(language);
      expect(page.getAttribute("dir")).toBe(
        ["ar", "ur"].includes(language) ? "rtl" : "ltr",
      );

      const cardsPerPage = 6;
      const totalPages = Math.ceil(newsCards.length / cardsPerPage);
      let validatedCards = 0;

      for (let index = 0; index < totalPages; index++) {
        if (index > 0) {
          fireEvent.click(
            screen.getByRole("button", {
              name: locale.PAGINATION_NEXT,
            }),
          );
        }

        const renderedCards = Array.from(
          container.querySelectorAll(".news-card"),
        );

        const expectedCards = newsCards.slice(
          index * cardsPerPage,
          (index + 1) * cardsPerPage,
        );

        expect(renderedCards).toHaveLength(expectedCards.length);

        expectedCards.forEach((card, position) => {
          const element = renderedCards[position];
          const title = element.querySelector(".news-title");
          const description = element.querySelector(".news-desc");
          const image = element.querySelector("img");
          const [titleLinks, descriptionLinks] = expectedLinks[card.id];

          validateLinks(title, locale[card.titleKey], titleLinks, card.links);

          validateLinks(
            description,
            locale[card.descriptionKey],
            descriptionLinks,
            card.links,
          );

          expect(image.getAttribute("alt")).toBe(
            plainText(locale[card.titleKey]),
          );

          expect(image.getAttribute("src")).toBe(card.image);

          validatedCards++;
        });
      }

      expect(validatedCards).toBe(12);
    },
  );
});
