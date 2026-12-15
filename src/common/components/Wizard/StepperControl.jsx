import React from "react";
import { useTranslation } from "react-i18next";

const StepperControl = ({
  handleClick,
  currentStep,
  steps,
  isSavingSkills,
}) => {
  const { t } = useTranslation();

  const isNextDisabled = currentStep === 3 && isSavingSkills;

  return (
    <div className="container flex justify-around mt-16 mb-8">
      <div className="px-4 w-24">
        <button
          className={`bg-white text-slate-400 uppercase py-2 px-4 rounded-xl font-semibold border-2 border-slate-300 transition duration-200 ease-in-out ${
            currentStep === 1
              ? "opacity-50 cursor-not-allowed"
              : "cursor-pointer hover:bg-slate-700 hover:text-white"
          }`}
          onClick={() => handleClick("prev")}
          disabled={currentStep === 1 || isSavingSkills}
        >
          {t("BACK")}
        </button>
      </div>

      <div className="px-4 w-24">
        <button
          onClick={() => handleClick("next")}
          disabled={isNextDisabled}
          className={`bg-green-500 text-white uppercase py-2 px-4 rounded-xl font-semibold border-2 border-slate-300 transition duration-200 ease-in-out ${
            isNextDisabled
              ? "opacity-50 cursor-not-allowed"
              : "cursor-pointer hover:bg-slate-700 hover:text-white"
          }`}
        >
          {isSavingSkills && currentStep === 3
            ? "Saving..."
            : currentStep === steps.length
              ? "Confirm"
              : "Next"}
        </button>
      </div>
    </div>
  );
};

export default StepperControl;
