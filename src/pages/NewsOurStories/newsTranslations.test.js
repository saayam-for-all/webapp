import english from "../../common/i18n/locales/en/news.json";
import arabic from "../../common/i18n/locales/ar/news.json";
import urdu from "../../common/i18n/locales/ur/news.json";

describe("News page translations", () => {
  const translations = [
    ["Arabic", arabic],
    ["Urdu", urdu],
  ];

  test.each(translations)("%s contains every English news key", (_, locale) => {
    expect(Object.keys(locale).sort()).toEqual(Object.keys(english).sort());
  });

  test.each(translations)("%s contains no empty translations", (_, locale) => {
    Object.values(locale).forEach((value) => {
      expect(typeof value).toBe("string");
      expect(value.trim().length).toBeGreaterThan(0);
    });
  });

  test("Arabic uses the expected CEO and consular phrases", () => {
    expect(arabic.ARIA_UNIVERSITY_TITLE).toContain("رئيسنا التنفيذي");
    expect(arabic.INDIAN_CONSULAR_TITLE).toContain("القنصل الهندي");
    expect(arabic.INDIAN_CONSULAR_DESC).toContain("الفريق القنصلي الهندي");
  });

  test("Urdu uses the expected CEO and consular phrases", () => {
    expect(urdu.ARIA_UNIVERSITY_TITLE).toContain("ہمارے <ceo>CEO</ceo>");
    expect(urdu.INDIAN_CONSULAR_TITLE).toContain("بھارتی قونصل");
    expect(urdu.INDIAN_CONSULAR_DESC).toContain("بھارتی قونصلر ٹیم");
  });
});

describe("All supported news locales", () => {
  const languages = [
    "en",
    "hi",
    "te",
    "bn",
    "de",
    "es",
    "fr",
    "pt",
    "ru",
    "zh",
    "ar",
    "ur",
  ];

  const cards = require("./newsCards.json");

  test.each(languages)("%s has complete news translations", (language) => {
    const locale = require(`../../common/i18n/locales/${language}/news.json`);

    expect(Object.keys(locale).sort()).toEqual(Object.keys(english).sort());

    Object.values(locale).forEach((value) => {
      expect(typeof value).toBe("string");
      expect(value.trim().length).toBeGreaterThan(0);
    });
  });

  test.each(languages)("%s has valid hyperlink placeholders", (language) => {
    const locale = require(`../../common/i18n/locales/${language}/news.json`);

    cards.forEach((card) => {
      expect(card.links).toBeDefined();
      expect(card.titleLinks).toBeUndefined();

      const usedTags = new Set();

      [card.titleKey, card.descriptionKey].forEach((key) => {
        const value = locale[key];

        const remaining = value.replace(
          /<([a-zA-Z][a-zA-Z0-9]*)>([^<>]+)<\/\1>/g,
          (_, name, label) => {
            expect(card.links[name]).toBeDefined();
            expect(label.trim().length).toBeGreaterThan(0);
            usedTags.add(name);
            return "";
          },
        );

        expect(remaining).not.toMatch(/[<>]/);
      });

      expect(Array.from(usedTags).sort()).toEqual(
        Object.keys(card.links).sort(),
      );
    });
  });
});
