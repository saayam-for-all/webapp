import { Country, State } from "country-state-city";
import PropTypes from "prop-types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import Select from "react-select";
import CountryList from "react-select-country-list";
import PhoneNumberInputWithCountry from "../../common/components/PhoneNumberInputWithCountry";
import countryCodes from "../../utils/country-codes-en.json";
import {
  isValidStreetAddress,
  isValidCityName,
  verifyAddressWithOpenStreetMap,
} from "./addressValidation";

const genderOptions = [
  { value: "Female", labelKey: "GENDER_OPTIONS.FEMALE" },
  { value: "Male", labelKey: "GENDER_OPTIONS.MALE" },
  { value: "Non-binary", labelKey: "GENDER_OPTIONS.NON_BINARY" },
  { value: "Transgender", labelKey: "GENDER_OPTIONS.TRANSGENDER" },
  { value: "Intersex", labelKey: "GENDER_OPTIONS.INTERSEX" },
  {
    value: "Gender-nonconforming",
    labelKey: "GENDER_OPTIONS.GENDER_NONCONFORMING",
  },
];

const countryNameToCode = Object.entries(countryCodes).reduce(
  (acc, [code, name]) => {
    acc[name] = code;
    return acc;
  },
  {},
);

const getCountryIsoCode = (countryName) => {
  if (!countryName) return null;
  if (Country.getCountryByCode(countryName)) return countryName;
  const country = Country.getAllCountries().find(
    (c) => c.name.toLowerCase() === countryName.toLowerCase(),
  );
  return country ? country.isoCode : null;
};

const restorePersonalInfo = (saved) => {
  const country = getCountryIsoCode(saved.country) || "";
  const state =
    State.getStatesOfCountry(country).find(
      (item) => item.isoCode === saved.state || item.name === saved.state,
    )?.isoCode || "";
  return {
    ...saved,
    country,
    state,
    city: saved.city || "",
    dateOfBirth: saved.dateOfBirth ? new Date(saved.dateOfBirth) : null,
  };
};

export const getLocaleAndFormat = async (countryName) => {
  try {
    const countryCode = countryNameToCode[countryName] || "US";
    const locale = new Intl.Locale("en", {
      region: countryCode,
    }).toString();
    const dateFormatter = new Intl.DateTimeFormat(locale);
    const parts = dateFormatter.formatToParts(new Date());
    const formatOrder = parts
      .filter((part) => ["day", "month", "year"].includes(part.type))
      .map((part) => {
        if (part.type === "day") return "dd";
        if (part.type === "month") return "MM";
        if (part.type === "year") return "yyyy";
        return "";
      })
      .join("/");

    return {
      locale,
      dateFormat: formatOrder || "MM/dd/yyyy",
      placeholder: (formatOrder || "MM/dd/yyyy")
        .replace("dd", "DD")
        .replace("MM", "MM")
        .replace("yyyy", "YYYY"),
    };
  } catch (error) {
    return {
      locale: "en-US",
      dateFormat: "MM/dd/yyyy",
      placeholder: "MM/DD/YYYY",
    };
  }
};

function PersonalInformation({ setHasUnsavedChanges }) {
  const { t, i18n } = useTranslation("profile");
  const location = useLocation();
  const [isEditing, setIsEditing] = useState(Boolean(location.state?.edit));
  const [isVerifyingAddress, setIsVerifyingAddress] = useState(false);
  const verificationRef = useRef(null);
  useEffect(() => () => verificationRef.current?.abort(), []);
  const streetAddressRef = useRef(null);
  const dateOfBirthRef = useRef(null);
  const { user } = useSelector((state) => state.auth);

  const getCountryCodeFromZoneInfo = useCallback((zoneinfo) => {
    if (!zoneinfo) return "";
    if (countryNameToCode[zoneinfo]) return countryNameToCode[zoneinfo];
    if (zoneinfo.length === 2 && zoneinfo === zoneinfo.toUpperCase())
      return zoneinfo;
    return "";
  }, []);

  const localizedGenderOptions = useMemo(
    () =>
      genderOptions.map((option) => ({
        value: option.value,
        label: t(option.labelKey),
      })),
    [t, i18n.language],
  );

  const getGenderLabel = useCallback(
    (value) =>
      localizedGenderOptions.find((option) => option.value === value)?.label ||
      "",
    [localizedGenderOptions],
  );

  const [personalInfo, setPersonalInfo] = useState({
    dateOfBirth: null,
    gender: "",
    streetAddress: "",
    streetAddress2: "",
    city: "",
    country: getCountryCodeFromZoneInfo(user?.zoneinfo) || "",
    state: "",
    zipCode: "",
    secondaryEmail: "",
    secondaryPhone: "",
    secondaryPhoneCountryCode: "US",
  });

  const countries = useMemo(() => CountryList().getData(), []);
  const [states, setStates] = useState([]);

  const getLatestStatesList = (countryCodeSelected) => {
    if (countryCodeSelected) {
      const statesList = State.getStatesOfCountry(countryCodeSelected).map(
        (state) => ({
          value: state.isoCode,
          label: state.name,
        }),
      );
      setStates(statesList);
    } else {
      setStates([]);
    }
  };

  const [errors, setErrors] = useState({});
  const [locale, setLocale] = useState("en-US");
  const [dateFormat, setDateFormat] = useState("MM/dd/yyyy");
  const [placeholder, setPlaceholder] = useState("MM/DD/YYYY");

  useEffect(() => {
    const updateDateFormat = async () => {
      const selectedCountry = countries.find(
        (option) => option.value === personalInfo.country,
      );
      const countryName = selectedCountry?.label || "United States";
      const { locale, dateFormat, placeholder } =
        await getLocaleAndFormat(countryName);
      setLocale(locale);
      setDateFormat(dateFormat);
      setPlaceholder(placeholder);
    };

    updateDateFormat();
  }, [personalInfo.country, countries]);

  useEffect(() => {
    const savedPersonalInfo = JSON.parse(localStorage.getItem("personalInfo"));
    if (savedPersonalInfo) {
      setPersonalInfo(restorePersonalInfo(savedPersonalInfo));
      // If savedInfo, need to set the State list.
      const iso = getCountryIsoCode(savedPersonalInfo.country);
      if (iso) getLatestStatesList(iso);
    }
  }, []);

  useEffect(() => {
    if (user?.zoneinfo) {
      const countryCode = getCountryCodeFromZoneInfo(user.zoneinfo);
      // Initial states list based on country
      getLatestStatesList(countryCode);

      setPersonalInfo((prev) => ({
        ...prev,
        country: countryCode || prev.country || "",
      }));
    }
  }, [getCountryCodeFromZoneInfo, user]);

  const handleInputChange = (name, value) => {
    if (verificationRef.current) return;
    setPersonalInfo((prevInfo) => ({
      ...prevInfo,
      [name]: value,
    }));
    const error = validateField(name, value);
    setErrors((prev) => ({ ...prev, [name]: error, addressVerification: "" }));
    setHasUnsavedChanges(true);
  };

  const handleEditClick = () => {
    setIsEditing(true);
    setTimeout(() => {
      if (dateOfBirthRef.current) {
        dateOfBirthRef.current.setFocus
          ? dateOfBirthRef.current.setFocus()
          : dateOfBirthRef.current.focus();
      }
    }, 0);
  };

  const handleSaveClick = async () => {
    if (verificationRef.current) return;
    const newErrors = {};
    const fieldsToValidate = [
      "dateOfBirth",
      "streetAddress",
      "streetAddress2",
      "city",
      "country",
      "state",
      "zipCode",
    ];
    fieldsToValidate.forEach((field) => {
      const error = validateField(field, personalInfo[field]);
      if (error) {
        newErrors[field] = error;
      }
    });

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return; // Prevent saving if there are errors
    }

    const selectedState = states.find(
      (option) => option.value === personalInfo.state,
    );
    if (!selectedState) {
      setErrors({ state: t("ADDRESS_STATE_INVALID") });
      return;
    }

    const controller = new AbortController();
    verificationRef.current = controller;
    setIsVerifyingAddress(true);
    setErrors({});
    try {
      const result = await verifyAddressWithOpenStreetMap(
        {
          street: personalInfo.streetAddress,
          city: personalInfo.city,
          state: selectedState.label,
          stateCode: selectedState.value,
          countryCode: personalInfo.country,
          postalCode: personalInfo.zipCode,
          language: i18n.language,
        },
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      if (!result.isValid) {
        setErrors({
          addressVerification: t(
            result.reason === "unavailable"
              ? "ADDRESS_VERIFICATION_UNAVAILABLE"
              : "ADDRESS_MISMATCH",
          ),
        });
        return;
      }
      localStorage.setItem("personalInfo", JSON.stringify(personalInfo));
      localStorage.setItem("addressFlag", "true");
      window.dispatchEvent(new Event("personal-info-updated"));
      setIsEditing(false);
      setHasUnsavedChanges(false);
    } catch {
      if (!controller.signal.aborted)
        setErrors({ addressVerification: t("PROFILE_UPDATE_FAILED") });
    } finally {
      if (!controller.signal.aborted) setIsVerifyingAddress(false);
      verificationRef.current = null;
    }
  };

  const validateField = (name, value) => {
    let error = "";

    if (name === "streetAddress") {
      if (!value?.trim()) {
        error = t("STREET_ADDRESS_REQUIRED");
      } else if (!isValidStreetAddress(value)) {
        error = t("STREET_ADDRESS_INVALID");
      }
    }

    if (name === "streetAddress2") {
      if (value && value.length < 5) {
        error = "Street Address 2 must be at least 5 characters long.";
      }
    }

    if (name === "dateOfBirth") {
      if (!value) {
        return "";
      }
      const dob = new Date(value);
      if (isNaN(dob.getTime())) {
        error = "Invalid Date of Birth.";
      } else if (dob > new Date()) {
        error = "Date of Birth cannot be in the future.";
      } else {
        const today = new Date();
        let age = today.getFullYear() - dob.getFullYear();
        const monthDiff = today.getMonth() - dob.getMonth();
        if (
          monthDiff < 0 ||
          (monthDiff === 0 && today.getDate() < dob.getDate())
        ) {
          age--;
        }
        if (age < 21) {
          error = "You must be at least 21 years old.";
        }
      }
    }

    if (name === "country") {
      if (!value) {
        error = "Country is required.";
      }
    }

    if (name === "state") {
      if (!value) {
        error = "State is required.";
      }
    }

    if (name === "city") {
      if (!value?.trim()) {
        error = t("CITY_REQUIRED");
      } else if (!isValidCityName(value)) {
        error = t("CITY_INVALID");
      }
    }

    if (name === "zipCode") {
      if (!value?.trim() || !/^[\p{L}\p{N} -]+$/u.test(value)) {
        error = t("POSTAL_CODE_INVALID");
      }
    }

    return error;
  };

  return (
    <fieldset
      disabled={isVerifyingAddress}
      aria-busy={isVerifyingAddress}
      aria-label={t("PERSONAL_INFORMATION")}
      className="flex min-w-0 flex-col p-4 rounded-lg w-full max-w-4xl mb-8 bg-white shadow-md"
    >
      {/* Date of Birth and Gender */}
      <div className="grid grid-cols-2 gap-8 mb-6">
        <div>
          {/* Label and Tooltip */}
          <div className="flex items-center gap-1 mb-2">
            <label className="tracking-wide text-gray-700 text-xs font-bold">
              {t("BIRTHDAY")}
            </label>
            <div className="relative group cursor-pointer">
              <div className="w-4 h-4 flex items-center justify-center rounded-full bg-gray-500 text-white text-xs font-bold">
                ?
              </div>
              <div className="absolute left-5 top-0 w-52 bg-gray-700 text-white text-xs rounded py-1 px-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-10">
                {t("BIRTHDAY_TOOLTIP")}
              </div>
            </div>
          </div>

          {isEditing ? (
            <>
              <DatePicker
                ref={dateOfBirthRef}
                selected={personalInfo.dateOfBirth || null}
                onChange={(date) => handleInputChange("dateOfBirth", date)}
                dateFormat={dateFormat}
                showMonthDropdown
                showYearDropdown
                dropdownMode="scroll"
                scrollableYearDropdown
                yearDropdownItemNumber={100}
                maxDate={new Date()}
                placeholderText={placeholder}
                className={`appearance-none block w-full bg-white-200 text-gray-700 border ${
                  errors.dateOfBirth ? "border-red-500" : "border-gray-200"
                } rounded py-3 px-4 leading-tight focus:outline-none focus:bg-white focus:border-gray-500`}
              />
              {errors.dateOfBirth && (
                <p className="text-red-500 text-xs italic">
                  {errors.dateOfBirth}
                </p>
              )}
            </>
          ) : (
            <p className="text-lg text-gray-900">
              {personalInfo.dateOfBirth ? (
                new Intl.DateTimeFormat(locale).format(personalInfo.dateOfBirth)
              ) : (
                <span className="text-gray-500">{placeholder}</span>
              )}
            </p>
          )}
        </div>

        <div>
          <label className="block tracking-wide text-gray-700 text-xs font-bold mb-2">
            {t("GENDER")}
          </label>
          {isEditing ? (
            <>
              <Select
                isDisabled={isVerifyingAddress}
                value={localizedGenderOptions.find(
                  (option) => option.value === personalInfo.gender,
                )}
                options={localizedGenderOptions}
                onChange={(selectedOption) =>
                  handleInputChange("gender", selectedOption?.value || "")
                }
                className="w-full"
              />
              {errors.gender && (
                <p className="text-red-500 text-xs mt-1">{errors.gender}</p>
              )}
            </>
          ) : (
            <p className="text-lg text-gray-900">
              {getGenderLabel(personalInfo.gender)}
            </p>
          )}
        </div>
      </div>

      {/* Street Address */}
      <div className="grid grid-cols-1 gap-8 mb-6">
        <div>
          <label
            htmlFor="profile-street-address"
            className="block tracking-wide text-gray-700 text-xs font-bold mb-2"
          >
            {isEditing && (
              <>
                <span className="text-red-500 mr-1" aria-hidden="true">
                  *
                </span>
                <span className="sr-only">
                  {" "}
                  ({t("required") || "required"})
                </span>
              </>
            )}
            {t("ADDRESS", { optional: "" })}
          </label>
          {isEditing ? (
            <>
              <input
                id="profile-street-address"
                ref={streetAddressRef}
                type="text"
                name="streetAddress"
                value={personalInfo.streetAddress}
                onChange={(e) =>
                  handleInputChange("streetAddress", e.target.value)
                }
                className={`appearance-none block w-full bg-white-200 text-gray-700 border ${
                  errors.streetAddress ? "border-red-500" : "border-gray-200"
                } rounded py-3 px-4 leading-tight focus:outline-none focus:bg-white focus:border-gray-500`}
              />
              {errors.streetAddress && (
                <p className="text-red-500 text-xs italic">
                  {errors.streetAddress}
                </p>
              )}
            </>
          ) : (
            <p className="text-lg text-gray-900">
              {personalInfo.streetAddress || ""}
            </p>
          )}
        </div>

        <div>
          <label className="block tracking-wide text-gray-700 text-xs font-bold mb-2">
            {t("ADDRESS", { optional: " 2" })}
          </label>
          {isEditing ? (
            <>
              <input
                type="text"
                name="streetAddress2"
                value={personalInfo.streetAddress2}
                onChange={(e) =>
                  handleInputChange("streetAddress2", e.target.value)
                }
                //className="appearance-none block w-full bg-white-200 text-gray-700 border border-gray-200 rounded py-3 px-4 leading-tight focus:outline-none focus:bg-white focus:border-gray-500"
                className={`appearance-none block w-full bg-white-200 text-gray-700 border ${
                  errors.streetAddress2 ? "border-red-500" : "border-gray-200"
                } rounded py-3 px-4 leading-tight focus:outline-none focus:bg-white focus:border-gray-500`}
              />
              {errors.streetAddress2 && (
                <p className="text-red-500 text-xs italic">
                  {errors.streetAddress2}
                </p>
              )}
            </>
          ) : (
            <p className="text-lg text-gray-900">
              {personalInfo.streetAddress2 || ""}
            </p>
          )}
        </div>
      </div>

      {/* City, State, Country, Zip Code */}
      <div className="grid grid-cols-2 gap-8 mb-6">
        {/* City */}
        <div>
          <label
            htmlFor="profile-city"
            className="block tracking-wide text-gray-700 text-xs font-bold mb-2"
          >
            {isEditing && (
              <>
                <span className="text-red-500 mr-1" aria-hidden="true">
                  *
                </span>
                <span className="sr-only">
                  {" "}
                  ({t("required") || "required"})
                </span>
              </>
            )}
            {t("CITY")}
          </label>
          {isEditing ? (
            <>
              <input
                type="text"
                id="profile-city"
                name="city"
                value={personalInfo.city}
                onChange={(e) => handleInputChange("city", e.target.value)}
                className={`appearance-none block w-full bg-white-200 text-gray-700 border ${
                  errors.city ? "border-red-500" : "border-gray-200"
                } rounded py-3 px-4 leading-tight focus:outline-none focus:bg-white focus:border-gray-500`}
              />
              {errors.city && (
                <p className="text-red-500 text-xs italic mt-1">
                  {errors.city}
                </p>
              )}
            </>
          ) : (
            <p className="text-lg text-gray-900">{personalInfo.city || ""}</p>
          )}
        </div>

        {/* State */}
        <div>
          <label
            htmlFor="profile-state"
            className="block tracking-wide text-gray-700 text-xs font-bold mb-2"
          >
            {isEditing && (
              <>
                <span className="text-red-500 mr-1" aria-hidden="true">
                  *
                </span>
                <span className="sr-only">
                  {" "}
                  ({t("required") || "required"})
                </span>
              </>
            )}
            {t("STATE")}
          </label>
          {isEditing ? (
            <>
              <Select
                inputId="profile-state"
                isDisabled={isVerifyingAddress}
                value={
                  states.find(
                    (option) => option.value === personalInfo.state,
                  ) || null
                }
                options={states}
                onChange={(selectedOption) =>
                  handleInputChange("state", selectedOption?.value || "")
                }
              />
              {errors.state && (
                <p className="text-red-500 text-xs mt-1">{errors.state}</p>
              )}
            </>
          ) : (
            <p className="text-lg text-gray-900">
              {
                states.find((option) => option.value === personalInfo.state)
                  ?.label
              }
            </p>
          )}
        </div>

        {/* Country */}
        <div>
          <label className="block tracking-wide text-gray-700 text-xs font-bold mb-2">
            {t("COUNTRY")}
          </label>
          {isEditing ? (
            <>
              <Select
                value={countries.find(
                  (option) => option.value === personalInfo.country,
                )}
                options={countries}
                // If you ever re-enable country change, also reset state + update state list
                // onChange={(selectedOption) => {
                //   handleInputChange("country", selectedOption?.value || "");
                //   setPersonalInfo((prevInfo) => ({
                //     ...prevInfo,
                //     state: "",
                //   }));
                //   getLatestStatesList(selectedOption?.value || "");
                // }}
                isDisabled={true}
                className={`w-full ${
                  errors.country ? "border border-red-500" : ""
                }`}
              />
              {errors.country && (
                <p className="text-red-500 text-xs italic mt-1">
                  {errors.country}
                </p>
              )}
            </>
          ) : (
            <p className="text-lg text-gray-900">
              {countries.find((option) => option.value === personalInfo.country)
                ?.label ||
                user?.zoneinfo ||
                ""}
            </p>
          )}
        </div>

        {/* ZIP Code */}
        <div>
          <label
            htmlFor="profile-postal-code"
            className="block tracking-wide text-gray-700 text-xs font-bold mb-2"
          >
            {isEditing && (
              <>
                <span className="text-red-500 mr-1" aria-hidden="true">
                  *
                </span>
                <span className="sr-only">
                  {" "}
                  ({t("required") || "required"})
                </span>
              </>
            )}
            {t("ZIP_CODE")}
          </label>
          {isEditing ? (
            <>
              <input
                type="text"
                id="profile-postal-code"
                name="zipCode"
                value={personalInfo.zipCode}
                onChange={(e) => handleInputChange("zipCode", e.target.value)}
                className={`appearance-none block w-full bg-white-200 text-gray-700 border ${
                  errors.zipCode ? "border-red-500" : "border-gray-200"
                } rounded py-3 px-4 leading-tight focus:outline-none focus:bg-white focus:border-gray-500`}
              />
              {errors.zipCode && (
                <p className="text-red-500 text-xs italic mt-1">
                  {errors.zipCode}
                </p>
              )}
            </>
          ) : (
            <p className="text-lg text-gray-900">
              {personalInfo.zipCode || ""}
            </p>
          )}
        </div>
      </div>

      {/* Secondary Email and Secondary Phone */}
      <div className="grid grid-cols-2 gap-8 mb-6">
        <div>
          <label className="block tracking-wide text-gray-700 text-xs font-bold mb-2">
            {t("SECONDARY_EMAIL")}
          </label>
          {isEditing ? (
            <>
              <input
                type="email"
                name="secondaryEmail"
                value={personalInfo.secondaryEmail}
                onChange={(e) =>
                  handleInputChange("secondaryEmail", e.target.value)
                }
                className="appearance-none block w-full bg-white-200 text-gray-700 border border-gray-200 rounded py-3 px-4 leading-tight focus:outline-none focus:bg-white focus:border-gray-500"
              />
              {errors.secondaryEmail && (
                <p className="text-red-500 text-xs mt-1">
                  {errors.secondaryEmail}
                </p>
              )}
            </>
          ) : (
            <p className="text-lg text-gray-900">
              {personalInfo.secondaryEmail || ""}
            </p>
          )}
        </div>

        <div>
          {isEditing ? (
            <PhoneNumberInputWithCountry
              phone={personalInfo.secondaryPhone}
              setPhone={(value) => handleInputChange("secondaryPhone", value)}
              countryCode={personalInfo.secondaryPhoneCountryCode}
              setCountryCode={(value) =>
                handleInputChange("secondaryPhoneCountryCode", value)
              }
              error={errors.secondaryPhone}
              setError={(err) =>
                setErrors((prev) => ({ ...prev, secondaryPhone: err }))
              }
              label={t("SECONDARY PHONE")}
              required={false}
              t={t}
            />
          ) : (
            <>
              <label className="block tracking-wide text-gray-700 text-xs font-bold mb-2">
                {t("SECONDARY PHONE")}
              </label>
              <p className="text-lg text-gray-900">
                {personalInfo.secondaryPhoneCountryCode}{" "}
                {personalInfo.secondaryPhone || ""}
              </p>
            </>
          )}
        </div>
      </div>

      {errors.addressVerification && (
        <p role="alert" className="text-red-500 text-sm mb-4">
          {errors.addressVerification}
        </p>
      )}
      {isVerifyingAddress && <p role="status">{t("VERIFYING_ADDRESS")}</p>}
      {isEditing && (
        <p className="text-xs text-gray-600 mt-4">
          {t("ADDRESS_VERIFICATION_NOTICE")}{" "}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            © OpenStreetMap contributors
          </a>
        </p>
      )}
      {/* Save/Cancel Buttons */}
      <div className="flex justify-center mt-6">
        {!isEditing ? (
          <button
            className="py-2 px-4 bg-blue-500 text-white rounded-md hover:bg-blue-600"
            onClick={handleEditClick}
          >
            {t("EDIT")}
          </button>
        ) : (
          <>
            <button
              className="py-2 px-4 bg-blue-500 text-white rounded-md mr-2 hover:bg-blue-600"
              onClick={handleSaveClick}
              disabled={isVerifyingAddress}
            >
              {isVerifyingAddress ? t("VERIFYING_ADDRESS") : t("SAVE")}
            </button>
            <button
              className="py-2 px-4 bg-gray-500 text-white rounded-md hover:bg-gray-600"
              onClick={() => {
                const savedPersonalInfo = JSON.parse(
                  localStorage.getItem("personalInfo"),
                );
                if (savedPersonalInfo) {
                  setPersonalInfo(restorePersonalInfo(savedPersonalInfo));
                } else {
                  setPersonalInfo({
                    dateOfBirth: null,
                    gender: "",
                    streetAddress: "",
                    streetAddress2: "",
                    city: "",
                    country: getCountryCodeFromZoneInfo(user?.zoneinfo) || "US",
                    state: "",
                    zipCode: "",
                    secondaryEmail: "",
                    secondaryPhone: "",
                    secondaryPhoneCountryCode: "US",
                  });
                }
                setIsEditing(false);
                setErrors({});
                setHasUnsavedChanges(false);
              }}
            >
              {t("CANCEL")}
            </button>
          </>
        )}
      </div>
    </fieldset>
  );
}

export default PersonalInformation;

PersonalInformation.propTypes = {
  setHasUnsavedChanges: PropTypes.func.isRequired,
};
