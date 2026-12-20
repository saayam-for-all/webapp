import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import "./NewsOurStories.css";

import newsCards from "./newsCards.json";
import NewsLinkedText from "./NewsLinkedText";
import { getNewsPlainText } from "./newsTextUtils";
import NewsPagination from "./NewsPagination";

const CARDS_PER_PAGE = 6;

export default function NewsOurStories() {
  const { t, i18n } = useTranslation(["news"]);
  const language = (i18n.resolvedLanguage || i18n.language || "en").split(
    "-",
  )[0];
  const isRtl = ["ar", "ur"].includes(language);
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.ceil(newsCards.length / CARDS_PER_PAGE);
  const startIndex = (currentPage - 1) * CARDS_PER_PAGE;
  const visibleCards = newsCards.slice(startIndex, startIndex + CARDS_PER_PAGE);

  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  return (
    <div
      className="news-our-stories-container px-4 md:px-0"
      lang={language}
      dir={isRtl ? "rtl" : "ltr"}
    >
      <section className="news-our-stories-hero">
        <h1 className="news-our-stories-title">{t("TITLE")}</h1>
        <p className="news-our-stories-subtitle">{t("SUBTITLE")}</p>
        <p className="news-our-stories-desc">{t("DESCRIPTION")}</p>
      </section>

      <section className="news-our-stories-section">
        <div className="news-grid">
          {visibleCards.map((story) => (
            <div key={story.id} className="news-card">
              <div
                className={`news-img-wrap${
                  story.imageFit === "contain" ? " news-img-wrap-contained" : ""
                }`}
              >
                <img
                  src={story.image}
                  alt={getNewsPlainText(t(story.titleKey), story.links)}
                  className="news-img"
                />
              </div>

              <div className="news-card-body">
                {/* <div className="news-date">{story.date}</div> */}

                <h2 className="news-title">
                  <NewsLinkedText
                    translationKey={story.titleKey}
                    links={story.links}
                  />
                </h2>

                <p className="news-desc">
                  <NewsLinkedText
                    translationKey={story.descriptionKey}
                    links={story.links}
                  />
                </p>

                {/* ✅ Read more ONLY when readMoreLink is provided (Titan news only) */}
                {story.readMoreLink && story.readMoreLink !== "#" && (
                  <a
                    href={story.readMoreLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="news-link"
                  >
                    {t("READ_MORE")}
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>

        <NewsPagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
          t={t}
          isRtl={isRtl}
        />
      </section>

      <div className="text-center mt-16 mb-16">
        <h2 className="text-3xl font-bold mb-4">{t("JOIN_TITLE")}</h2>
        <p className="text-base mb-8">{t("JOIN_BODY")}</p>
        <Link
          to="/contact"
          className="bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-6 rounded-full inline-block"
        >
          {t("JOIN_BUTTON")}
        </Link>
      </div>
    </div>
  );
}
