import { StandaloneSearchBox } from "@react-google-maps/api";
import { useEffect, useRef, useState } from "react"; //added for testing
import { useTranslation } from "react-i18next";
import { IoMdInformationCircle } from "react-icons/io";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router";
import { useParams } from "react-router-dom";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css"; // Don't forget to import the CSS
import { Tabs, Tab } from "../../common/components/Tabs/Tabs";
import { loadCategories } from "../../redux/features/help_request/requestActions";
import { FiPaperclip } from "react-icons/fi";
import { changeUiLanguage } from "../../common/i18n/utils";
import { mapHelpRequestPayload } from "../../utils/mapHelpRequestPayload";
import { fileToPayload } from "../../utils/fileToPayload";
import PhoneNumberInputWithCountry from "../../common/components/PhoneNumberInputWithCountry";
import {
  createRequest,
  updateRequest,
  predictCategories,
  generateSubject,
  getAdditionalFields,
  getCategories,
} from "../../services/requestServices";
import HousingCategory from "./Categories/HousingCategory";
import JobsCategory from "./Categories/JobCategory";
// Popup modal for subcategory - Import ElderlySupport component
import ElderlySupport from "./Categories/ElderlySupport";
import DynamicAdditionalFields from "./Categories/DynamicAdditionalFields";
import LoadingIndicator from "../../common/components/Loading/Loading.jsx";
import usePlacesSearchBox from "./location/usePlacesSearchBox";
import { HiChevronDown } from "react-icons/hi";
import languagesData from "../../common/i18n/languagesData";
import { uploadRequestFile } from "../../services/requestServices";
import VoiceRecordingComponent from "../../common/components/VoiceRecordingComponent";
import { blobToBase64, speechDetectV2 } from "../../services/audioServices";
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Button,
  Typography,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Snackbar,
  Alert,
  RadioGroup,
  Radio,
  FormControlLabel,
  LinearProgress,
  IconButton,
  Box,
} from "@mui/material";
import {
  extractAdditionalFieldsFromResponse,
  normalizeAdditionalFieldValues,
} from "../../utils/normalizeAdditionalFieldValues";

const genderOptions = [
  { value: "Select", label: "Select" },
  { value: "Female", label: "Female" },
  { value: "Male", label: "Male" },
  { value: "Non-binary", label: "Non-binary" },
  { value: "Transgender", label: "Transgender" },
  { value: "Intersex", label: "Intersex" },
  { value: "Gender-nonconforming", label: "Gender-nonconforming" },
];

const MAX_FILES = 5;
const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_MIME_TYPES = ["image/png", "image/jpeg", "application/pdf"];

// Map language names to Google Cloud Speech-to-Text language codes
const mapLanguageToCode = (languageName) => {
  const languageMap = {
    English: "en-US",
    Spanish: "es-ES",
    French: "fr-FR",
    German: "de-DE",
    Hindi: "hi-IN",
    "Mandarin Chinese": "zh-CN",
    Chinese: "zh-CN",
    Arabic: "ar-SA",
    Portuguese: "pt-BR",
    Russian: "ru-RU",
    Japanese: "ja-JP",
    Bengali: "bn-IN",
    Telugu: "te-IN",
    Urdu: "ur-PK",
  };
  return languageMap[languageName] || "en-US"; // Default to English
};

const HelpRequestForm = ({ isEdit = false, onClose, editRequestData }) => {
  const { t, i18n } = useTranslation(["common", "categories", "profile"]);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { categories, categoriesFetched } = useSelector(
    (state) => state.request,
  );
  const groups = useSelector((state) => state.auth.user?.groups);
  const userDbId =
    useSelector((state) => state.auth.user?.userDbId) ||
    localStorage.getItem("userDbId");
  const user = useSelector((state) => state.auth.user);
  const [location, setLocation] = useState("");
  const [locationCoordinates, setLocationCoordinates] = useState(null);
  const { inputRef, suggestions, handleSearchChange, handleSelectSuggestion } =
    usePlacesSearchBox(setLocation, (coords) => {
      setLocationCoordinates(coords);
      setFormData((prev) => ({ ...prev, locationCoordinates: coords }));
    });

  // NEW (SAAYAM-1622): separate location state/hook for the "Other" requester's
  // address. Intentionally kept OUT of formData/submissionData for now since
  // there is no API/DB field mapped for it yet. Once the API adds support for
  // storing this in the geography column, wire otherPersonLocation /
  // otherPersonLocationCoordinates into submissionData in handleSubmit below.
  const [otherPersonLocation, setOtherPersonLocation] = useState("");
  const [otherPersonLocationCoordinates, setOtherPersonLocationCoordinates] =
    useState(null);
  const {
    inputRef: otherLocationInputRef,
    suggestions: otherLocationSuggestions,
    handleSearchChange: handleOtherLocationSearchChange,
    handleSelectSuggestion: handleOtherLocationSelectSuggestion,
  } = usePlacesSearchBox(setOtherPersonLocation, (coords) => {
    setOtherPersonLocationCoordinates(coords);
  });
  const [otherPersonCountryCode, setOtherPersonCountryCode] = useState("US");
  const [otherPersonPhoneError, setOtherPersonPhoneError] = useState(undefined);
  const [otherPersonAgeError, setOtherPersonAgeError] = useState("");

  const [languages, setLanguages] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("General");
  const [filteredCategories, setFilteredCategories] = useState([]);
  const [searchInput, setSearchInput] = useState("");
  const [requestType, setRequestType] = useState("");
  const [hoveredCategory, setHoveredCategory] = useState(null);
  const [hoveredSubcategory, setHoveredSubcategory] = useState(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [suggestedCategories, setSuggestedCategories] = useState([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [categoryConfirmed, setCategoryConfirmed] = useState(false);
  const [enums, setEnums] = useState(null);
  // Popup modal for subcategory - State for Elderly Support inline form
  const [showElderlySupportForm, setShowElderlySupportForm] = useState(false);
  const [selectedElderlySubcategory, setSelectedElderlySubcategory] =
    useState(null);
  const [elderlySupportData, setElderlySupportData] = useState({});
  // Popup modal for subcategory - Track which subcategory is currently saved
  const [savedSubcategoryId, setSavedSubcategoryId] = useState(null);
  // stores multiple file errors
  const [fileErrorMessages, setFileErrorMessages] = useState([]);
  // Dynamic additional fields state
  const [additionalFieldValues, setAdditionalFieldValues] = useState({});
  const hasUserEditedAdditionalFieldsRef = useRef(false);

  // useEffect(() => {
  //   const fetchEnumsData = async () => {
  //     try {
  //       const data = await getEnums();
  //       // console.log("Enums API response:", data);

  //       setEnums(data);
  //     } catch (error) {
  //       console.error("Failed to fetch enums:", error);
  //     }
  //   };

  //   fetchEnumsData();
  // }, []);

  useEffect(() => {
    const storedEnums = localStorage.getItem("enums");
    if (storedEnums) {
      setEnums(JSON.parse(storedEnums));
    } else {
      console.warn("Enums not found in localStorage, please re-login.");
    }
  }, []);

  const invertEnum = (obj) =>
    Object.entries(obj).reduce((acc, [key, value]) => {
      acc[value] = Number(key);
      return acc;
    }, {});

  const enumMaps = enums
    ? {
        requestFor: invertEnum(enums.requestFor),
        requestPriority: invertEnum(enums.requestPriority),
        requestType: invertEnum(enums.requestType),
      }
    : null;

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "info", // 'success', 'error', 'warning' also valid
  });

  const { id } = useParams();

  const inputref = useRef(null);
  const dropdownRef = useRef(null);
  const fileInputRef = useRef(null);
  // Tracks whether the user has manually edited the subject field.
  // When true, auto-generation from description is suppressed.
  const hasUserEditedSubjectRef = useRef(false);
  const isVolunteer = groups?.includes("Volunteers");

  const [formData, setFormData] = useState({
    is_self: "yes",
    requester_first_name: "",
    requester_last_name: "",
    email: "",
    phone: "",
    age: "",
    gender: "Select",
    lead_volunteer: isVolunteer ? "Yes" : "No",
    is_calamity: false,
    preferred_language: (() => {
      const saved = JSON.parse(localStorage.getItem("userPreferences") || "{}");
      return saved.languagePreference1 || "English";
    })(),
    request_language: (() => {
      const saved = JSON.parse(localStorage.getItem("userPreferences") || "{}");
      return saved.languagePreference1 || "English";
    })(),
    category: "General",
    request_type: "REMOTE",
    location: "",
    subject: "",
    description: "",
    priority: "MEDIUM",
    detected_language: "", // Language detected from audio transcription (e.g., "hi", "en", "es")
  });

  // One-time prefill: when requesting on behalf of someone else (For Self
  // = Other) with an In Person request, default the In Person location to
  // the Other person's location - it's logically the same place (e.g. a
  // roadside location, a friend's address). Fires once; both fields are
  // freely/independently editable afterward.
  const hasPrefilledInPersonFromOtherRef = useRef(false);
  useEffect(() => {
    if (
      formData.request_for === "OTHER" &&
      formData.request_type === "IN_PERSON" &&
      otherPersonLocation &&
      !hasPrefilledInPersonFromOtherRef.current
    ) {
      hasPrefilledInPersonFromOtherRef.current = true;
      setLocation(otherPersonLocation);
      setFormData((prev) => ({ ...prev, location: otherPersonLocation }));
      if (otherPersonLocationCoordinates) {
        setLocationCoordinates(otherPersonLocationCoordinates);
        setFormData((prev) => ({
          ...prev,
          locationCoordinates: otherPersonLocationCoordinates,
        }));
      }
    }
  }, [
    formData.request_for,
    formData.request_type,
    otherPersonLocation,
    otherPersonLocationCoordinates,
  ]);

  // If user changes category to a non-elderly option, ensure any open ElderlySupport panel is closed
  useEffect(() => {
    // Resolve whether current formData.category corresponds to an Elderly subcategory
    const isElderlySubcategory = (() => {
      if (!formData.category || !categories) return false;
      // check if category matches a subcategory id or name under ELDERLY_SUPPORT
      for (const cat of categories) {
        if (!cat.subCategories || cat.subCategories.length === 0) continue;
        if (cat.catName === "ELDERLY_SUPPORT") {
          const match = cat.subCategories.find(
            (s) =>
              s.catId === formData.category || s.catName === formData.category,
          );
          if (match) return true;
        }
      }
      return false;
    })();

    if (!isElderlySubcategory) {
      // close any inline elderly support form if it's open and the selected category is not elderly
      if (showElderlySupportForm || selectedElderlySubcategory) {
        setShowElderlySupportForm(false);
        setSelectedElderlySubcategory(null);
      }
    }
  }, [formData.category, categories]);

  // FILE UPLOAD STATE
  // attachedFiles: array of File objects selected by user (not yet uploaded)
  const [attachedFiles, setAttachedFiles] = useState([]);
  // uploadProgress: { fileId: progressNumber (0-100) }
  const [uploadProgress, setUploadProgress] = useState({});
  // uploadedFilesInfo: [{ name, size, fileUrl }]
  const [uploadedFilesInfo, setUploadedFilesInfo] = useState([]);
  const [showFilesDialog, setShowFilesDialog] = useState(false);
  const [isUploadingFiles, setIsUploadingFiles] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Audio recording state
  const [audioUploadResult, setAudioUploadResult] = useState(null);
  const [audioBlob, setAudioBlob] = useState(null); // Store audio blob for submission

  const firstString = (...values) =>
    values.find((value) => typeof value === "string" && value.trim() !== "");

  const resolveCatNameToId = (catNameOrId) => {
    if (!catNameOrId || !categories) return catNameOrId;
    const isNumericId = /^\d+(\.\d+)*$/.test(catNameOrId);
    if (isNumericId) return catNameOrId;
    for (const cat of categories) {
      if (cat.catName === catNameOrId) return cat.catId;
      for (const sub of cat.subCategories || []) {
        if (sub.catName === catNameOrId) return sub.catId;
        for (const subsub of sub.subCategories || []) {
          if (subsub.catName === catNameOrId) return subsub.catId;
        }
      }
    }
    return catNameOrId;
  };

  // Normalize language values coming from API/storage so they match the
  // language option values used by the select (e.g., map 'en' or 'en-US' -> 'English',
  // map 'zh' -> 'Chinese').
  const normalizeLanguageValue = (val) => {
    if (!val || typeof val !== "string") return "";
    const v = val.trim();
    // If it's already one of the display names, return it (handle 'Chinese' alias too)
    const nameMatch = languagesData.find(
      (l) => l.name === v || (l.name === "Mandarin Chinese" && v === "Chinese"),
    );
    if (nameMatch)
      return nameMatch.name === "Mandarin Chinese" ? "Chinese" : nameMatch.name;

    // If it's a region code like 'en-US' or 'en', compare by code prefix
    const codePrefix = v.split("-")[0].toLowerCase();
    const codeMatch = languagesData.find(
      (l) => l.code.toLowerCase() === codePrefix,
    );
    if (codeMatch)
      return codeMatch.name === "Mandarin Chinese" ? "Chinese" : codeMatch.name;

    return v; // fallback to raw value
  };

  // Select the first browser language supported by the request language dropdown.
  // Fall back to the resolved UI language, then English, if the browser locale is unsupported.
  const getBrowserLanguagePreference = () => {
    const browserLanguages =
      typeof navigator === "undefined"
        ? []
        : [
            ...(Array.isArray(navigator.languages) ? navigator.languages : []),
            navigator.language,
          ];
    const candidates = [
      ...browserLanguages,
      i18n.resolvedLanguage,
      i18n.language,
      "en",
    ];

    const supportedLanguage = candidates
      .map(normalizeLanguageValue)
      .find((normalized) =>
        languagesData.some((language) => {
          const optionValue =
            language.name === "Mandarin Chinese" ? "Chinese" : language.name;
          return optionValue === normalized;
        }),
      );

    return supportedLanguage || "English";
  };

  const additionalFieldsRequestId =
    editRequestData?.requestId || editRequestData?.id;

  const additionalFieldsRequesterId =
    editRequestData?.creatorId || editRequestData?.requesterId || userDbId;

  // Restore request for edit
  useEffect(() => {
    const requestData = editRequestData;

    if (requestData) {
      // Normalize language fields so the select options match (code -> display name)
      if (requestData.request_language) {
        requestData.request_language = normalizeLanguageValue(
          requestData.request_language,
        );
      }
      if (requestData.preferred_language) {
        requestData.preferred_language = normalizeLanguageValue(
          requestData.preferred_language,
        );
      }
      const rawCategory =
        requestData.helpCategory?.catId ||
        requestData.catId ||
        requestData.reqCatId ||
        requestData.category ||
        requestData.requestCategory ||
        "General";
      const category = resolveCatNameToId(rawCategory);

      // Pick a sensible default language from stored preferences or user profile
      const storedPrefs = JSON.parse(
        localStorage.getItem("userPreferences") || "{}",
      );
      const defaultPrefLang =
        storedPrefs.languagePreference1 ||
        user?.["custom:pref_first_language"] ||
        user?.first_language_preference ||
        user?.languagePreference1 ||
        user?.preferred_language ||
        getBrowserLanguagePreference();

      setFormData({
        ...requestData,
        category,
        description:
          requestData.description ||
          requestData.reqDesc ||
          requestData.requestDescription,
        subject: requestData.subject || requestData.requestSubject,
        is_calamity: requestData.is_calamity ?? requestData.calamity ?? false,
        phone: requestData.phone || "",
        age: requestData.age || "",
        gender: requestData.gender || "Select",
        location: requestData.location || "",
        // Map paginated API and nested detail API values to flat form fields.
        request_type: firstString(
          requestData.request_type,
          requestData.type,
          requestData.requestType,
          requestData.requestType?.type,
          requestData.requestType?.requestType,
        ),
        priority: firstString(
          requestData.priority,
          requestData.requestPriority,
          requestData.requestPriority?.priority,
        ),
        request_for:
          firstString(
            requestData.request_for,
            requestData.requestFor,
            requestData.requestFor?.requestFor,
          ) || "SELF",
        preferred_language: requestData.preferred_language
          ? normalizeLanguageValue(requestData.preferred_language)
          : normalizeLanguageValue(defaultPrefLang),
        request_language: requestData.request_language
          ? normalizeLanguageValue(requestData.request_language)
          : normalizeLanguageValue(defaultPrefLang),
      });

      // Preserve the original numeric catId for edit mode (category is locked)
      if (category) {
        setSelectedCategoryId(category);
      }

      // If editing and attachments present in requestData, show them as uploadedFilesInfo
      if (requestData.attachments && Array.isArray(requestData.attachments)) {
        setUploadedFilesInfo(
          requestData.attachments.map((url, idx) => ({
            name: `Attachment-${idx + 1}`,
            size: 0,
            fileUrl: url,
          })),
        );
      }
    }
  }, [editRequestData]);

  useEffect(() => {
    if (!isEdit) return undefined;

    if (!additionalFieldsRequestId || !additionalFieldsRequesterId) {
      return undefined;
    }

    let isCancelled = false;
    hasUserEditedAdditionalFieldsRef.current = false;

    const loadAdditionalFields = async () => {
      try {
        const response = await getAdditionalFields({
          requestId: additionalFieldsRequestId,
          requesterId: additionalFieldsRequesterId,
        });
        if (isCancelled || hasUserEditedAdditionalFieldsRef.current) return;

        let metadata = [];
        try {
          metadata = JSON.parse(localStorage.getItem("metadata") || "[]");
        } catch {
          metadata = [];
        }

        setAdditionalFieldValues(
          normalizeAdditionalFieldValues(
            extractAdditionalFieldsFromResponse(response),
            metadata,
          ),
        );
      } catch (error) {
        if (!isCancelled) {
          console.error("Error fetching additional fields:", error);
        }
      }
    };

    loadAdditionalFields();

    return () => {
      isCancelled = true;
    };
  }, [isEdit, additionalFieldsRequestId, additionalFieldsRequesterId]);

  // Converts API snake_case category names to title-case for display.
  // e.g. "GROCERY_SHOPPING_AND_DELIVERY" → "Grocery Shopping And Delivery"
  const formatApiCategoryName = (name) =>
    name
      .toLowerCase()
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());

  // Fetch predicted categories when category is "General" and description is filled
  const fetchPredictedCategories = async () => {
    if (!formData.description) return;

    try {
      const response = await predictCategories({
        description: formData.description,
      });

      const rawCategories = response?.body?.categories ?? [];
      const formattedCategories = rawCategories.map((cat) => ({
        id: cat.category_name,
        name: cat.category_name,
        category_number: cat.category_number,
        displayName: formatApiCategoryName(cat.category_name),
        hierarchy: cat.hierarchy,
        confidence: cat.confidence,
      }));

      const categoriesWithGeneral = [
        { id: "general", name: "General", displayName: "General" },
        ...formattedCategories,
      ];
      setSuggestedCategories(categoriesWithGeneral);
    } catch (error) {
      console.error("Error fetching predicted categories:", error);
      setSuggestedCategories([
        { id: "general", name: "General", displayName: "General" },
      ]);
    }
  };

  // Auto-generate subject from description using the genai API (debounced).
  // Skipped in edit mode (preserves saved subject) and when the user has
  // manually typed their own subject.
  /*useEffect(() => {
    if (isEdit) return;
    if (hasUserEditedSubjectRef.current) return;
    if (!formData.description || formData.description.trim().length < 10)
      return;

    const timer = setTimeout(async () => {
      try {
        const response = await generateSubject(formData.description);
        const generatedSubject = response?.body?.subject;
        if (generatedSubject) {
          setFormData((prev) => ({ ...prev, subject: generatedSubject }));
        }
      } catch (error) {
        console.error("Error generating subject:", error);
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [formData.description]); */

  // handleChange
  const handleChange = (e) => {
    const { id, value } = e.target;
    if (id === "subject") hasUserEditedSubjectRef.current = true;
    setFormData((prev) => ({ ...prev, [id]: value }));
  };

  const getUserLocation = () => {
    console.log("getUserLocation called");
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          //Using OpenStreetMap Nominatim - FREE, no API key needed
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`,
            {
              headers: {
                "Accept-Language": "en",
                "User-Agent": "SaayamForAll/1.0",
              },
            },
          );
          const data = await response.json();
          if (data.display_name) {
            setLocation(data.display_name);
            setFormData((prev) => ({
              ...prev,
              location: data.display_name,
              locationCoordinates: { latitude, longitude },
            }));
          }
          console.log("Coordinates stored:", { latitude, longitude });
        },
        (error) => {
          console.error("Location error:", error);
        },
      );
    }
  };

  const closeForm = () => {
    navigate("/dashboard");
  };

  // Categories fetch & languages logic (kept same as original, slight tweaks)
  useEffect(() => {
    // Build languages options directly from languagesData.js
    const languageOptions = languagesData.map((lang) => {
      const value = lang.name === "Mandarin Chinese" ? "Chinese" : lang.name;
      let label;
      try {
        const locale = i18n.language || "en";
        if (typeof Intl !== "undefined" && Intl.DisplayNames) {
          const dn = new Intl.DisplayNames([locale], { type: "language" });
          label = dn.of(lang.code) || t(lang.name);
        } else {
          label = t(lang.name);
        }
      } catch (e) {
        label = t(lang.name);
      }
      return { value, label };
    });
    setLanguages(languageOptions);
    /*   const fetchLanguages = async () => {
      try {
        const response = await fetch("https://restcountries.com/v3.1/all");

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();

        // Ensure data is an array before processing
        if (!Array.isArray(data)) {
          console.warn("Languages API returned non-array data, using fallback");
          setLanguages([
            { value: "English", label: "English" },
            { value: "Spanish", label: "Spanish" },
            { value: "French", label: "French" },
            { value: "German", label: "German" },
            { value: "Hindi", label: "Hindi" },
          ]);
          return;
        }

        const languageSet = new Set();
        data.forEach((country) => {
          if (country.languages) {
            Object.values(country.languages).forEach((language) =>
              languageSet.add(language),
            );
          }
        });
        setLanguages(
          [...languageSet].map((lang) => ({ value: lang, label: lang })),
        );
      } catch (error) {
        console.warn(
          "Error fetching languages, using fallback:",
          error.message,
        );
        // Fallback to common languages if API fails
        setLanguages([
          { value: "English", label: "English" },
          { value: "Spanish", label: "Spanish" },
          { value: "French", label: "French" },
          { value: "German", label: "German" },
          { value: "Hindi", label: "Hindi" },
          { value: "Chinese", label: "Chinese" },
          { value: "Arabic", label: "Arabic" },
          { value: "Portuguese", label: "Portuguese" },
          { value: "Russian", label: "Russian" },
          { value: "Japanese", label: "Japanese" },
        ]);
      }
    };*/

    // Fetch categories from localStorage first, then API if not already fetched
    const fetchCategoriesData = async () => {
      if (!categoriesFetched) {
        // Check localStorage first (similar to enums)
        const storedCategories = localStorage.getItem("categories");
        if (storedCategories) {
          try {
            const validCategories = JSON.parse(storedCategories);
            dispatch(loadCategories(validCategories));
            return; // Exit early if we got categories from localStorage
          } catch (parseError) {
            console.warn(
              "Failed to parse categories from localStorage:",
              parseError,
            );
            // Continue to API fetch if localStorage parse fails
          }
        }

        // If not in localStorage, fetch from API
        try {
          const categoriesData = await getCategories(); // Direct API call like checkProfanity and predictCategories

          // Extract categories array from API response
          let categoriesArray;
          if (Array.isArray(categoriesData)) {
            categoriesArray = categoriesData;
          } else if (
            categoriesData &&
            Array.isArray(categoriesData.categories)
          ) {
            categoriesArray = categoriesData.categories;
          } else if (categoriesData && typeof categoriesData === "object") {
            throw new Error(
              "Invalid API response format - expected array or object with categories array",
            );
          } else {
            throw new Error("Invalid API response format - expected array");
          }

          // Filter out invalid/header entries (like cat_name, cat_id placeholders)
          const validCategories = categoriesArray.filter(
            (cat) =>
              cat.catName &&
              cat.catName !== "cat_name" &&
              cat.catId !== "cat_id" &&
              cat.catId !== "﻿cat_id" && // Handle BOM characters
              !cat.catName.toLowerCase().includes("cat_name") &&
              !cat.catId.toLowerCase().includes("cat_id"),
          );

          // Store in localStorage for future use
          localStorage.setItem("categories", JSON.stringify(validCategories));
          dispatch(loadCategories(validCategories));
        } catch (error) {
          console.warn("Categories API failed:", error.message);
        }
      }
    };

    fetchCategoriesData();

    //fetchLanguages();
  }, [dispatch, categoriesFetched]);

  // Resolve category label function
  const resolveCategoryLabel = (selectedKeyOrText) => {
    if (!selectedKeyOrText) return "";

    if (selectedKeyOrText === "General") {
      return t("categories:REQUEST_CATEGORIES.GENERAL_CATEGORY.LABEL", {
        defaultValue: "General",
      });
    }

    // Ensure categories is an array before using array methods
    const categoriesArray = Array.isArray(categories) ? categories : [];

    // Check if matches a category catName
    const cat = categoriesArray.find(
      (c) => c.catName === selectedKeyOrText || c.catId === selectedKeyOrText,
    );
    if (cat) {
      // Try new API key first, fall back to old key mapping for backward compatibility
      const newKey = cat.catName;
      const oldKeyMap = {
        FOOD_AND_ESSENTIALS_SUPPORT: "FOOD_ESSENTIALS",
        CLOTHING_SUPPORT: "CLOTHING_AND_SUPPORT",
        HOUSING_SUPPORT: "HOUSING_ASSISTANCE",
        EDUCATION_CAREER_SUPPORT: "EDUCATION_CAREER_SUPPORT",
        HEALTHCARE_WELLNESS_SUPPORT: "HEALTHCARE_WELLBEING",
        ELDERLY_SUPPORT: "ELDERLY_COMMUNITY_SUPPORT",
        GENERAL_CATEGORY: "GENERAL",
      };

      // Try new key first
      const newKeyResult = t(`categories:REQUEST_CATEGORIES.${newKey}.LABEL`, {
        defaultValue: null,
      });
      if (newKeyResult && newKeyResult !== newKey) {
        return newKeyResult;
      }

      // Fall back to old key if new key translation doesn't exist
      const oldKey = oldKeyMap[newKey] || newKey;
      return t(`categories:REQUEST_CATEGORIES.${oldKey}.LABEL`, {
        defaultValue: cat.catName,
      });
    }

    // Check if matches a subcategory catName
    for (const c of categoriesArray) {
      const subs = c.subCategories || [];
      const match = subs.find(
        (s) => s.catName === selectedKeyOrText || s.catId === selectedKeyOrText,
      );
      if (match) {
        // Apply same fallback logic for subcategories
        const newCatKey = c.catName;
        const newSubKey = match.catName;
        const oldKeyMap = {
          FOOD_AND_ESSENTIALS_SUPPORT: "FOOD_ESSENTIALS",
          CLOTHING_SUPPORT: "CLOTHING_AND_SUPPORT",
          HOUSING_SUPPORT: "HOUSING_ASSISTANCE",
          EDUCATION_CAREER_SUPPORT: "EDUCATION_CAREER_SUPPORT",
          HEALTHCARE_WELLNESS_SUPPORT: "HEALTHCARE_WELLBEING",
          ELDERLY_SUPPORT: "ELDERLY_COMMUNITY_SUPPORT",
          GENERAL_CATEGORY: "GENERAL",
        };

        // Get parent category label for "Category → Subcategory" display
        const parentNewResult = t(
          `categories:REQUEST_CATEGORIES.${newCatKey}.LABEL`,
          { defaultValue: null },
        );
        const parentLabel =
          parentNewResult && parentNewResult !== newCatKey
            ? parentNewResult
            : t(
                `categories:REQUEST_CATEGORIES.${oldKeyMap[newCatKey] || newCatKey}.LABEL`,
                { defaultValue: c.catName },
              );

        // Try new key first
        const newResult = t(
          `categories:REQUEST_CATEGORIES.${newCatKey}.SUBCATEGORIES.${newSubKey}.LABEL`,
          { defaultValue: null },
        );
        if (newResult && newResult !== newSubKey) {
          return `${parentLabel} \u2192 ${newResult}`;
        }

        // Fall back to old key structure
        const oldCatKey = oldKeyMap[newCatKey] || newCatKey;
        const subLabel = t(
          `categories:REQUEST_CATEGORIES.${oldCatKey}.SUBCATEGORIES.${newSubKey}.LABEL`,
          { defaultValue: match.catName },
        );
        return `${parentLabel} \u2192 ${subLabel}`;
      }
    }

    // Check if matches a sub-sub-category catName or catId
    for (const c of categoriesArray) {
      for (const sub of c.subCategories || []) {
        const match = (sub.subCategories || []).find(
          (ss) =>
            ss.catName === selectedKeyOrText || ss.catId === selectedKeyOrText,
        );
        if (match) {
          const catLabel = t(
            `categories:REQUEST_CATEGORIES.${c.catName}.LABEL`,
            { defaultValue: c.catName },
          );
          const subLabel = t(
            `categories:REQUEST_CATEGORIES.${c.catName}.SUBCATEGORIES.${sub.catName}.LABEL`,
            { defaultValue: sub.catName },
          );
          const subSubLabel = t(
            `categories:REQUEST_CATEGORIES.${c.catName}.SUBCATEGORIES.${sub.catName}.SUBCATEGORIES.${match.catName}.LABEL`,
            { defaultValue: match.catName },
          );
          return `${catLabel} \u2192 ${subLabel} \u2192 ${subSubLabel}`;
        }
      }
    }

    // Fallback to free text typed by user
    return selectedKeyOrText;
  };

  // Sort & filtered categories effect
  useEffect(() => {
    if (categories && categories.length > 0) {
      const general = categories.find(
        (cat) => cat.catName === "GENERAL_CATEGORY",
      );
      const others = categories.filter(
        (cat) => cat.catName !== "GENERAL_CATEGORY",
      );
      const resolvedLabel = (cat) =>
        t(`categories:REQUEST_CATEGORIES.${cat.catName}.LABEL`, {
          defaultValue: cat.catName,
        });
      const sorted = others.sort((a, b) =>
        resolvedLabel(a).localeCompare(resolvedLabel(b), i18n.language || "en"),
      );
      if (general) sorted.push(general);
      setFilteredCategories(sorted);
    }
  }, [categories, i18n.language, t]);

  const handleSearchInput = (e) => {
    const searchTerm = e.target.value;
    setSearchInput(searchTerm);
    setFormData({
      ...formData,
      category: searchTerm,
    });
    setCategoryConfirmed(false);

    const resolvedLabel = (cat) =>
      t(`categories:REQUEST_CATEGORIES.${cat.catName}.LABEL`, {
        defaultValue: cat.catName,
      });

    if (searchTerm.trim() === "") {
      const general = categories.find(
        (cat) => cat.catName === "GENERAL_CATEGORY",
      );
      const others = categories.filter(
        (cat) => cat.catName !== "GENERAL_CATEGORY",
      );
      const sorted = others.sort((a, b) =>
        resolvedLabel(a).localeCompare(resolvedLabel(b), i18n.language || "en"),
      );
      if (general) sorted.push(general);
      setFilteredCategories(sorted);
    } else {
      const filtered = categories.filter((category) =>
        resolvedLabel(category)
          .toLowerCase()
          .startsWith(searchTerm.toLowerCase()),
      );
      const general = filtered.find(
        (cat) => cat.catName === "GENERAL_CATEGORY",
      );
      const others = filtered.filter(
        (cat) => cat.catName !== "GENERAL_CATEGORY",
      );
      const sorted = others.sort((a, b) =>
        resolvedLabel(a).localeCompare(resolvedLabel(b), i18n.language || "en"),
      );
      if (general) sorted.push(general);
      setFilteredCategories(sorted);
    }
    setShowDropdown(true);
  };

  const handleClickOutside = (event) => {
    if (inputRef.current && inputRef.current.getPlaces) {
      const inputNode = inputRef.current.input;
      if (inputNode && !inputNode.contains(event.target)) {
        setShowDropdown(false);
      }
    }
  };

  useEffect(() => {
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const resetAdditionalFields = () => {
    setAdditionalFieldValues({});
  };

  const resetAdditionalFieldsForCategoryChange = (nextCategoryId) => {
    if (nextCategoryId !== selectedCategoryId) {
      resetAdditionalFields();
    }
  };

  const handleCategoryClick = (categoryKeyOrId) => {
    const resolvedId = resolveCatNameToId(categoryKeyOrId);
    resetAdditionalFieldsForCategoryChange(resolvedId);
    setFormData({
      ...formData,
      category: categoryKeyOrId,
    });
    setSelectedCategoryId(resolvedId);
    setShowDropdown(false);
    setHoveredCategory(null);
    setCategoryConfirmed(false);
  };

  // Popup modal for subcategory - Handle subcategory click, check if Elderly Support
  const handleSubcategoryClick = (
    subcategoryId,
    subcategoryName,
    parentCategoryName,
  ) => {
    // Popup modal for subcategory - Check if this is an Elderly Support subcategory
    if (
      parentCategoryName === "ELDERLY_SUPPORT" ||
      hoveredCategory?.catName === "ELDERLY_SUPPORT"
    ) {
      // Popup modal for subcategory - Check if another subcategory is already saved
      if (savedSubcategoryId && savedSubcategoryId !== subcategoryId) {
        // Popup modal for subcategory - Show warning snackbar
        setSnackbar({
          open: true,
          message:
            "Only one subcategory can be saved per request. Please delete the existing subcategory data first to select another one.",
          severity: "warning",
        });
        return;
      }

      // set the category input immediately so the category field shows the selected subcategory
      resetAdditionalFieldsForCategoryChange(subcategoryId);
      setFormData({
        ...formData,
        category: subcategoryId,
      });
      setSelectedCategoryId(subcategoryId);
      setCategoryConfirmed(false);

      setSelectedElderlySubcategory({
        id: subcategoryId,
        name: subcategoryName,
      });
      setShowElderlySupportForm(true);
      setShowDropdown(false);
      setHoveredCategory(null);
      setHoveredSubcategory(null);
      return;
    } else {
      // Popup modal for subcategory - For other categories, proceed normally
      resetAdditionalFieldsForCategoryChange(subcategoryId);
      setFormData({
        ...formData,
        category: subcategoryId,
      });
      setSelectedCategoryId(subcategoryId);
      setCategoryConfirmed(false);
      setShowDropdown(false);
      setHoveredCategory(null);
      setHoveredSubcategory(null);
    }
  };

  // Popup modal for subcategory - Handle save from ElderlySupport modal
  const handleElderlySupportSave = (data, subcategory) => {
    // Popup modal for subcategory - Check if another subcategory is already saved
    if (savedSubcategoryId && savedSubcategoryId !== subcategory.id) {
      // Popup modal for subcategory - Show warning snackbar
      setSnackbar({
        open: true,
        message:
          "Only one subcategory can be saved per request. Please delete the existing subcategory data first to select another one.",
        severity: "warning",
      });
      return;
    }

    // Popup modal for subcategory - Store the data with the subcategory ID as key
    setElderlySupportData((prev) => ({
      ...prev,
      [subcategory.id]: data,
    }));

    // Popup modal for subcategory - Track saved subcategory
    setSavedSubcategoryId(subcategory.id);

    // Popup modal for subcategory - Set the category in formData
    setFormData({
      ...formData,
      category: subcategory.id,
    });
    resetAdditionalFieldsForCategoryChange(subcategory.id);
    setSelectedCategoryId(subcategory.id);
    setCategoryConfirmed(false);

    // Popup modal for subcategory - Close dropdown and modal
    setShowDropdown(false);
    setHoveredCategory(null);

    // Popup modal for subcategory - You can also log or send this data to your backend here
    console.log("Elderly Support Data Saved:", {
      subcategory: subcategory.name,
      data: data,
    });
  };

  // Popup modal for subcategory - Handle delete from ElderlySupport modal
  const handleElderlySupportDelete = (subcategoryId) => {
    // Popup modal for subcategory - Remove the data
    setElderlySupportData((prev) => {
      const newData = { ...prev };
      delete newData[subcategoryId];
      return newData;
    });

    // Popup modal for subcategory - Clear saved subcategory if it matches
    if (savedSubcategoryId === subcategoryId) {
      setSavedSubcategoryId(null);
      // Popup modal for subcategory - Reset category in formData
      setFormData({
        ...formData,
        category: "",
      });
      resetAdditionalFields();
      setSelectedCategoryId(null);
      setCategoryConfirmed(false);
    }

    // Popup modal for subcategory - Hide inline panel
    setShowElderlySupportForm(false);
    setSelectedElderlySubcategory(null);
  };

  // Popup modal for subcategory - Handle close from ElderlySupport modal
  const handleElderlySupportClose = () => {
    setShowElderlySupportForm(false);
    setSelectedElderlySubcategory(null);
  };

  const [selfFlag, setSelfFlag] = useState(true);

  const handleConfirmCategorySelection = () => {
    const oldCategory = "General";
    const newCategory = formData.category;
    const matched = suggestedCategories.find(
      (c) => (c.category_number ?? c.name) === newCategory,
    );
    const nextCategoryId = matched?.category_number ?? newCategory;
    const newCategoryDisplay =
      matched?.hierarchy ?? matched?.displayName ?? newCategory;
    setFormData({ ...formData, category: newCategoryDisplay });
    resetAdditionalFieldsForCategoryChange(nextCategoryId);
    setSelectedCategoryId(nextCategoryId);
    setCategoryConfirmed(true); // unlock submission
    setShowModal(false);

    if (oldCategory !== newCategoryDisplay) {
      setSnackbar({
        open: true,
        message: `Category updated from \"${oldCategory}\" to \"${newCategoryDisplay}\". Click Submit to continue.`,
        severity: "info",
      });
    }
  };

  // ---------- FILE UPLOAD HANDLERS ----------

  // Validate a single file
  const validateFile = (file) => {
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return {
        ok: false,
        code: 2034,
        message: `${file.name} is not an allowed format. Please select PNG, JPG, JPEG, or PDF.`,
      };
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return {
        ok: false,
        code: 2035,
        message: `${file.name} exceeds the 2MB size limit. Please select a smaller file.`,
      };
    }
    return { ok: true };
  };

  // When user picks files from the hidden input (selection only, not uploaded yet)
  const handleFileSelection = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    // reset previous file errors
    setFileErrorMessages([]);

    // enforce total count
    if (attachedFiles.length + files.length > MAX_FILES) {
      setFileErrorMessages([
        t(
          "SAAYAM-2036: You can only attach up to {{max}} files (including already attached files). Please try again.",
          { max: MAX_FILES },
        ),
      ]);
      return;
    }

    const validated = [];
    const errors = [];

    for (const file of files) {
      //prevent duplicate attachments
      const isDuplicate = attachedFiles.some(
        (f) =>
          f.name === file.name &&
          f.size === file.size &&
          f.lastModified === file.lastModified,
      );
      //duplicate check
      if (isDuplicate) {
        errors.push(
          t(
            "SAAYAM-2037: The file '{{fileName}}' is already attached. Please choose a different file.",
            { fileName: file.name },
          ),
        );
        continue;
      }

      const v = validateFile(file);
      if (!v.ok) {
        errors.push(t(`SAAYAM-${v.code}: ${v.message}`));
        continue; // skip invalid file
      }
      validated.push(file);
    }

    // show all errors
    if (errors.length > 0) {
      setFileErrorMessages(errors);
    }

    if (validated.length === 0) return;
    setAttachedFiles((prev) => [...prev, ...validated]);
    // reset input so same file can be reselected if removed later
    e.target.value = "";
  };

  const removeAttachedFile = (index) => {
    setAttachedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const removeUploadedFile = (index) => {
    setUploadedFilesInfo((prev) => prev.filter((_, i) => i !== index));
  };

  // Format long file names (keep first 45 chars + extension)
  const formatFileName = (fileName) => {
    const maxLen = 43;
    const dotIndex = fileName.lastIndexOf(".");
    const ext = dotIndex !== -1 ? fileName.slice(dotIndex) : "";
    const base = dotIndex !== -1 ? fileName.slice(0, dotIndex) : fileName;

    if (base.length > maxLen) {
      return base.slice(0, maxLen) + "..." + ext;
    }

    return fileName;
  };

  // Format file size into KB/MB
  const formatFileSize = (bytes) => {
    if (bytes >= 1024 * 1024) {
      return (bytes / (1024 * 1024)).toFixed(2) + " MB";
    }
    return (bytes / 1024).toFixed(2) + " KB";
  };

  // Upload single file to backend and return the file URL
  const uploadSingleFile = async (file, index) => {
    return new Promise(async (resolve, reject) => {
      try {
        // Upload using axios interceptor (requestServices.js)
        const res = await uploadRequestFile(file);

        // assume response contains { fileUrl: "..." } or { url: "..." } - adapt if different
        const fileUrl = res?.fileUrl || res?.url || res?.fileUrl?.[0] || null;

        if (!fileUrl) {
          // Backend didn't return expected URL
          console.warn("Upload response:", res);
          reject(new Error("Upload failed - no file URL returned"));
          return;
        }

        // mark progress as 100%
        setUploadProgress((prev) => ({ ...prev, [file.name || index]: 100 }));

        resolve(fileUrl);
      } catch (err) {
        console.error("Upload error for file:", file.name, err);
        setUploadProgress((prev) => ({ ...prev, [file.name || index]: 0 }));
        reject(err);
      }
    });
  };

  // Upload all attached files (called during submit)
  const uploadAllAttachedFiles = async () => {
    if (!attachedFiles || attachedFiles.length === 0) return [];

    setIsUploadingFiles(true);
    setUploadProgress({});
    const uploadedUrls = [];
    const uploadedInfo = [];

    for (let i = 0; i < attachedFiles.length; i++) {
      const file = attachedFiles[i];
      try {
        const url = await uploadSingleFile(file, i);
        uploadedUrls.push(url);
        uploadedInfo.push({
          name: file.name,
          size: file.size,
          fileUrl: url,
        });
      } catch (err) {
        // If one file fails, show error but continue uploading others (you can change to abort instead)
        setSnackbar({
          open: true,
          message: `Failed to upload ${file.name}. Please try again.`,
          severity: "error",
        });
      }
    }

    setIsUploadingFiles(false);
    // append to uploadedFilesInfo (persist uploaded results)
    setUploadedFilesInfo((prev) => [...prev, ...uploadedInfo]);
    // clear attachedFiles since they are uploaded now (but only if you want to clear them)
    // We will clear them so UI shows uploadedFilesInfo instead
    setAttachedFiles([]);
    return uploadedUrls;
  };

  // ---------- SUBMIT HANDLER (modified to upload files before creating request) ----------
  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validate required fields from Description tab (mandatory tab)
    if (!formData.description || formData.description.trim() === "") {
      setSnackbar({
        open: true,
        message:
          "Description is required. Please fill out the Description tab.",
        severity: "error",
      });
      return;
    }
    if (otherPersonPhoneError) {
      setSnackbar({
        open: true,
        message: "Please enter a valid phone number,or leave it blank.",
        severity: "error",
      });
      return;
    }

    if (otherPersonAgeError) {
      setSnackbar({
        open: true,
        message: "Please enter a valid age(1-120), or leave it blank.",
        severity: "error",
      });
      return;
    }

    // Show spinner immediately so the user knows the form is being processed,
    // even while the generateSubject API call is still in-flight (#1548 follow-up).
    setIsSubmitting(true);

    // Capture the resolved subject in a local variable so it is available
    // synchronously for submissionData regardless of whether React has
    // flushed the setFormData state update yet.
    let resolvedSubject = formData.subject;

    if (
      !isEdit &&
      !hasUserEditedSubjectRef.current &&
      formData.description.trim().length >= 10
    ) {
      try {
        const response = await generateSubject(formData.description);
        const generatedSubject = response?.body?.subject;
        if (generatedSubject) {
          resolvedSubject = generatedSubject;
          setFormData((prev) => ({ ...prev, subject: generatedSubject }));
        }
      } catch (error) {
        console.error("Error generating subject:", error);
      }
    }

    // Fallback: if the API failed or returned nothing and the user left the
    // subject blank, derive a subject from the description so it is never null.
    if (!resolvedSubject || resolvedSubject.trim() === "") {
      resolvedSubject = formData.description.trim().slice(0, 70);
      setFormData((prev) => ({ ...prev, subject: resolvedSubject }));
    }

    // NOTE (SAAYAM-1622): otherPersonLocation / otherPersonLocationCoordinates
    // are intentionally NOT added here. There is no API/DB field mapped for
    // the "Other" requester's location yet. Once the backend adds support
    // (geography column), add them to submissionData below, e.g.:
    //   other_person_location: otherPersonLocation,
    //   other_person_location_coordinates: otherPersonLocationCoordinates,
    const submissionData = {
      ...formData,
      subject: resolvedSubject,
      location,
    };
    try {
      // In edit mode, skip the predict-categories modal since category is locked
      if (
        !isEdit &&
        (formData.category === "General" ||
          resolveCatNameToId(formData.category) ===
            resolveCatNameToId("GENERAL_CATEGORY")) &&
        formData.description.trim() !== "" &&
        !categoryConfirmed
      ) {
        await fetchPredictedCategories();
        setShowModal(true);
        return; // Don’t submit yet
      }

      // Create: send files inside the request as base64 (new API).
      // Edit: keep the existing upload behavior until the edit API is confirmed.
      let filesPayload = [];
      if (!isEdit) {
        if (attachedFiles.length > 0) {
          filesPayload = await Promise.all(attachedFiles.map(fileToPayload));
        }
      } else {
        let uploadedFileUrls = [];

        // If user selected new files (attachedFiles) -> upload them
        if (attachedFiles.length > 0) {
          const urls = await uploadAllAttachedFiles();
          uploadedFileUrls = uploadedFileUrls.concat(urls);
        }

        // Also include previously uploaded files (uploadedFilesInfo)
        if (uploadedFilesInfo.length > 0) {
          const prevUrls = uploadedFilesInfo
            .map((f) => f.fileUrl)
            .filter(Boolean);
          uploadedFileUrls = [...uploadedFileUrls, ...prevUrls];
        }

        // include attachments in submission payload (if any)
        if (uploadedFileUrls.length > 0) {
          submissionData.attachments = uploadedFileUrls;
        }
      }

      // Edit request API expects `creatorId`, create request API expects `requesterId`
      const userIdKey = isEdit ? "creatorId" : "requesterId";

      // Build the API payload
      const payload = mapHelpRequestPayload({
        formData: submissionData,
        selectedCategoryId: selectedCategoryId ?? formData.category,
        [userIdKey]: isEdit ? editRequestData?.creatorId || userDbId : userDbId,
        enumMaps,
        additionalFields: additionalFieldValues,
        files: filesPayload,
        requestId: isEdit
          ? editRequestData?.requestId || editRequestData?.id || id
          : undefined,
      });

      console.log({ payload });

      // Call updateRequest when editing, createRequest when creating
      let response;
      if (isEdit) {
        response = await updateRequest(payload);
      } else {
        response = await createRequest(payload);
      }
      const responseRequestId = response?.data?.requestId;
      const successMessage = responseRequestId
        ? isEdit
          ? `Request #${responseRequestId} updated successfully!`
          : `New Request #${responseRequestId} submitted successfully!`
        : isEdit
          ? "Help Request updated successfully!"
          : "Help Request submitted successfully!";

      if (isEdit) {
        setSnackbar({
          open: true,
          message: "Help Request updated successfully!",
          severity: "success",
        });

        setTimeout(() => {
          if (onClose) {
            onClose(response?.data);
          } else {
            navigate("/dashboard", {
              state: { successMessage },
            });
          }
        }, 1200);
      } else {
        navigate("/dashboard", {
          state: { successMessage },
        });
      }
    } catch (error) {
      console.error("Failed to process request:", error);
      setSnackbar({
        open: true,
        message: isEdit
          ? "Failed to update request!"
          : "Failed to submit request!",
        severity: "error",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // ---------- RENDER ----------
  const hasSubCats = hoveredCategory?.subCategories?.length > 0;
  const hasSubSubCats = hoveredSubcategory?.subCategories?.length > 0;
  return (
    <div className="">
      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
          sx={{ width: "100%" }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>

      <form className="w-full max-w-3xl mx-auto p-8" onSubmit={handleSubmit}>
        <div className="bg-white p-8 rounded-lg shadow-md border">
          <h1 className="text-2xl font-bold text-gray-800 text-center">
            {isEdit ? t("EDIT_HELP_REQUEST") : t("CREATE_HELP_REQUEST")}
          </h1>
          <div
            className="flex items-start gap-2 p-4 my-4 text-sm text-yellow-800 rounded-lg bg-yellow-50"
            role="alert"
          >
            <IoMdInformationCircle size={22} />
            <div>
              <span className="font-medium mr-1">{t("NOTE")}:</span>
              {t("LIFE_THREATENING_REQUESTS")}
            </div>
          </div>

          {/* Tab Structure */}
          <Tabs>
            <Tab
              label={
                <span>
                  {t("DESCRIPTION")}
                  <span className="text-red-500 ml-1">*</span>
                </span>
              }
            >
              {/* DESCRIPTION TAB CONTENT */}
              <div className="mt-3" data-testid="parentDivSix">
                <div className="flex-1 relative">
                  <div className="flex items-center gap-2 mb-1">
                    <label
                      htmlFor="category"
                      className="font-medium text-gray-700"
                    >
                      {t("CATEGORY")}
                    </label>
                    <div className="relative group cursor-pointer">
                      {/* Circle Question Mark Icon */}
                      <div className="w-4 h-4 flex items-center justify-center rounded-full bg-gray-400 text-white text-xs font-bold">
                        ?
                      </div>
                      {/* Tooltip */}
                      <div className="absolute left-5 top-0 w-52 bg-gray-700 text-white text-xs rounded py-1 px-2 opacity-0 group-hover:opacity-100 group-hover:visible transition-opacity duration-200 z-10 pointer-events-none">
                        Choose the category that best describes your need (e.g.,
                        Medical, Food, Jobs).
                        <br /> If you select 'General,' please describe your
                        need fully in the Description field.
                      </div>
                    </div>
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      id="category"
                      value={resolveCategoryLabel(formData.category)}
                      onChange={handleSearchInput}
                      disabled={isEdit}
                      className={`block w-full appearance-none border border-gray-300 rounded-lg py-2 px-3 pr-8 text-gray-700 focus:outline-none ${
                        isEdit
                          ? "bg-gray-100 cursor-not-allowed opacity-70"
                          : "bg-white"
                      }`}
                      onFocus={() => {
                        if (!isEdit) setShowDropdown(true);
                      }}
                      onBlur={(e) => {
                        if (!dropdownRef.current?.contains(e.relatedTarget)) {
                          setShowDropdown(false);
                        }
                      }}
                    />

                    {/* the dropdown arrow, pointer-events-none so it doesn't block input clicks */}
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2">
                      <HiChevronDown className="h-5 w-5 text-gray-600" />
                    </div>
                  </div>
                  {showDropdown && (
                    <div
                      className={`absolute z-30 bg-white border mt-1 rounded shadow-lg w-full flex${
                        !hasSubCats ? " flex-col" : ""
                      }`}
                      style={{
                        maxHeight: "240px",
                        minHeight: "120px",
                        overflow: "hidden",
                        zIndex: 30,
                        background: "#fff",
                      }}
                      ref={dropdownRef}
                      tabIndex={0}
                    >
                      {/* Column 1: Main categories */}
                      <div
                        className={
                          hasSubSubCats
                            ? "w-1/3 overflow-y-auto"
                            : hasSubCats
                              ? "w-1/2 overflow-y-auto"
                              : "w-full overflow-y-auto"
                        }
                        style={{ maxHeight: "240px" }}
                      >
                        {filteredCategories.map((category) => (
                          <div
                            key={category.catId}
                            className={`p-2 cursor-pointer hover:bg-gray-100 bg-white flex items-center justify-between ${
                              hoveredCategory?.catId === category.catId
                                ? "font-semibold bg-gray-50"
                                : ""
                            }`}
                            style={{ background: "#fff" }}
                            onClick={(e) => {
                              if (!category.subCategories?.length) {
                                handleCategoryClick(category.catName);
                              }
                            }}
                            onMouseEnter={() => {
                              setHoveredCategory(category);
                              setHoveredSubcategory(null);
                            }}
                          >
                            <span
                              title={t(
                                `categories:REQUEST_CATEGORIES.${category.catName}.DESC`,
                                { defaultValue: category.catDesc },
                              )}
                            >
                              {t(
                                `categories:REQUEST_CATEGORIES.${category.catName}.LABEL`,
                                { defaultValue: category.catName },
                              )}
                            </span>
                            {category.subCategories?.length > 0 && (
                              <span className="ml-2 text-gray-400">&gt;</span>
                            )}
                          </div>
                        ))}
                      </div>
                      {/* Column 2: Subcategories */}
                      {hasSubCats && (
                        <>
                          <div
                            className="w-px bg-gray-300 mx-1"
                            style={{ minHeight: "100%" }}
                          />
                          <div
                            className={
                              hasSubSubCats
                                ? "w-1/3 overflow-y-auto"
                                : "w-1/2 overflow-y-auto"
                            }
                            style={{ maxHeight: "240px" }}
                          >
                            {hoveredCategory.subCategories.map(
                              (subcategory, index) => (
                                <div
                                  key={subcategory.catId}
                                  className={`cursor-pointer hover:bg-gray-200 p-2 bg-white flex items-center justify-between${
                                    index !== 0
                                      ? " border-t border-gray-200"
                                      : ""
                                  }`}
                                  style={{
                                    background:
                                      hoveredSubcategory?.catId ===
                                      subcategory.catId
                                        ? "#f3f4f6"
                                        : "#fff",
                                    borderBottom: "none",
                                  }}
                                  onMouseEnter={() => {
                                    setHoveredSubcategory(subcategory);
                                  }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (!subcategory.subCategories?.length) {
                                      handleSubcategoryClick(
                                        subcategory.catId,
                                        subcategory.catName,
                                        hoveredCategory.catName,
                                      );
                                    } else {
                                      setHoveredSubcategory(subcategory);
                                    }
                                  }}
                                >
                                  <span
                                    title={t(
                                      `categories:REQUEST_CATEGORIES.${hoveredCategory.catName}.SUBCATEGORIES.${subcategory.catName}.DESC`,
                                      { defaultValue: subcategory.catDesc },
                                    )}
                                  >
                                    {t(
                                      `categories:REQUEST_CATEGORIES.${hoveredCategory.catName}.SUBCATEGORIES.${subcategory.catName}.LABEL`,
                                      { defaultValue: subcategory.catName },
                                    )}
                                  </span>
                                  {subcategory.subCategories?.length > 0 && (
                                    <span className="ml-2 text-gray-400">
                                      &gt;
                                    </span>
                                  )}
                                </div>
                              ),
                            )}
                          </div>
                        </>
                      )}
                      {/* Column 3: Sub-sub-categories */}
                      {hasSubSubCats && (
                        <>
                          <div
                            className="w-px bg-gray-300 mx-1"
                            style={{ minHeight: "100%" }}
                          />
                          <div
                            className="w-1/3 overflow-y-auto"
                            style={{ maxHeight: "240px" }}
                          >
                            {hoveredSubcategory.subCategories.map(
                              (subSubCat, index) => (
                                <div
                                  key={subSubCat.catId}
                                  className={`cursor-pointer hover:bg-gray-200 p-2 bg-white${
                                    index !== 0
                                      ? " border-t border-gray-200"
                                      : ""
                                  }`}
                                  style={{ background: "#fff" }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSubcategoryClick(
                                      subSubCat.catId,
                                      subSubCat.catName,
                                      hoveredCategory.catName,
                                    );
                                  }}
                                >
                                  <span
                                    title={t(
                                      `categories:REQUEST_CATEGORIES.${hoveredCategory.catName}.SUBCATEGORIES.${hoveredSubcategory.catName}.SUBCATEGORIES.${subSubCat.catName}.DESC`,
                                      { defaultValue: subSubCat.catDesc },
                                    )}
                                  >
                                    {t(
                                      `categories:REQUEST_CATEGORIES.${hoveredCategory.catName}.SUBCATEGORIES.${hoveredSubcategory.catName}.SUBCATEGORIES.${subSubCat.catName}.LABEL`,
                                      { defaultValue: subSubCat.catName },
                                    )}
                                  </span>
                                </div>
                              ),
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {showElderlySupportForm && selectedElderlySubcategory && (
                  <ElderlySupport
                    isOpen={showElderlySupportForm}
                    onClose={handleElderlySupportClose}
                    onSave={handleElderlySupportSave}
                    onDelete={handleElderlySupportDelete}
                    selectedSubcategory={selectedElderlySubcategory}
                    existingSubcategoryId={savedSubcategoryId}
                    initialData={
                      selectedElderlySubcategory
                        ? elderlySupportData[selectedElderlySubcategory.id] ||
                          null
                        : null
                    }
                    languages={languages}
                    genderOptions={genderOptions}
                  />
                )}

                {formData.category === "Jobs" && <JobsCategory />}
                {formData.category === "Housing" && <HousingCategory />}

                {/* Dynamic additional fields from metadata */}
                <DynamicAdditionalFields
                  catId={selectedCategoryId}
                  value={additionalFieldValues}
                  onChange={(values) => {
                    hasUserEditedAdditionalFieldsRef.current = true;
                    setAdditionalFieldValues(values);
                  }}
                />

                <div className="mt-3">
                  <label
                    htmlFor="subject"
                    className="block text-gray-700 font-medium mb-2"
                  >
                    {t("SUBJECT")}({t("MAX_CHARACTERS", { count: 70 })})
                  </label>
                  <input
                    type="text"
                    id="subject"
                    name="subject"
                    value={formData.subject}
                    onChange={handleChange}
                    className="border p-2 w-full rounded-lg"
                    maxLength={70}
                    placeholder={t("SUBJECT_HELP_TEXT")}
                  />
                </div>

                {/* Description + Attach npmfiles icon */}
                <div className="mt-3" data-testid="parentDivSeven">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <label
                      htmlFor="description"
                      className="text-gray-700 font-medium mb-2 flex items-center gap-2"
                    >
                      {t("DESCRIPTION")}
                      <span className="text-red-500 m-1">*</span>(
                      {t("MAX_CHARACTERS", { count: 500 })})
                    </label>
                    {/* Right side: Language Dropdown, Voice Recording Component and File Attachment */}
                    <div className="flex items-center gap-3 flex-wrap">
                      {/* Language Dropdown - indicates the language of this request's text */}
                      <select
                        id="request_language"
                        value={formData.request_language}
                        onChange={(e) => {
                          handleChange(e);
                          changeUiLanguage({
                            languagePreference1: e.target.value,
                          });
                        }}
                        className="border border-gray-300 text-gray-700 rounded-lg p-2 text-sm bg-white min-w-0 max-w-[140px] flex-shrink"
                        aria-label="Request language"
                      >
                        {languages.map((language) => (
                          <option key={language.value} value={language.value}>
                            {language.label}
                          </option>
                        ))}
                      </select>
                      {/* Voice Recording Component */}
                      <VoiceRecordingComponent
                        onTranscriptionUpdate={(text) => {
                          setFormData((prev) => ({
                            ...prev,
                            description: text,
                          }));
                        }}
                        onAudioUploaded={(uploadResult) => {
                          if (uploadResult === null) {
                            // Audio was deleted
                            setAudioUploadResult(null);
                            setAudioBlob(null);
                            console.log("Audio deleted by user");
                            return;
                          }

                          setAudioUploadResult(uploadResult);
                          // Store audio blob for submission
                          if (uploadResult.audioBlob) {
                            setAudioBlob(uploadResult.audioBlob);
                          }
                          // Store detected language in formData for translation purposes
                          if (uploadResult.detectedLanguage) {
                            setFormData((prev) => ({
                              ...prev,
                              detected_language: uploadResult.detectedLanguage,
                            }));
                            console.log(
                              "Detected language stored:",
                              uploadResult.detectedLanguage,
                            );
                          }
                          console.log("Audio uploaded:", uploadResult);
                        }}
                        maxFileSizeMB={10}
                        descriptionLimit={500}
                        maxRecordingSeconds={55}
                      />

                      {/* FILE ICON + COUNT COMBINED (Right-Aligned Box with Tooltip) */}
                      <div className="relative group">
                        <div className="flex items-center gap-2 border border-gray-300 rounded-lg bg-white shadow-sm px-2 py-1 select-none">
                          {/* Paperclip Icon */}
                          <button
                            type="button"
                            aria-label={t("ATTACH_FILES", {
                              defaultValue: "Attach Files",
                            })}
                            title={t("ATTACH_FILES", {
                              defaultValue: "Attach Files",
                            })}
                            disabled={
                              attachedFiles.length + uploadedFilesInfo.length >=
                              MAX_FILES
                            }
                            onClick={() => fileInputRef.current?.click()}
                            className={`
                              flex items-center justify-center
                              w-10 h-10 rounded-full
                              text-white
                              ${
                                attachedFiles.length +
                                  uploadedFilesInfo.length >=
                                MAX_FILES
                                  ? "bg-blue-300 cursor-not-allowed opacity-60"
                                  : "bg-blue-600 hover:bg-blue-700 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                              }
                          `}
                          >
                            <FiPaperclip size={18} aria-hidden="true" />
                          </button>

                          {(attachedFiles.length > 0 ||
                            uploadedFilesInfo.length > 0) && (
                            <button
                              type="button"
                              className="text-sm text-gray-700 hover:bg-gray-200 rounded px-1 py-1"
                              onClick={() => setShowFilesDialog(true)}
                            >
                              {attachedFiles.length + uploadedFilesInfo.length}{" "}
                              {attachedFiles.length +
                                uploadedFilesInfo.length ===
                              1
                                ? "file attached"
                                : "files attached"}
                            </button>
                          )}
                        </div>
                        {/* Tooltip for errors */}
                        {fileErrorMessages.length > 0 && (
                          <div className="absolute right-0 top-12 w-64 max-w-[16rem] text-red-500 text-xs rounded py-2 px-3 shadow-lg z-50 break-words whitespace-normal overflow-hidden">
                            {fileErrorMessages.map((msg, idx) => (
                              <div key={idx}>{msg}</div>
                            ))}
                          </div>
                        )}
                        {/* Tooltip */}
                        <div className="absolute -top-20 right-0 w-52 bg-gray-700 text-white text-xs rounded py-2 px-3 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-opacity duration-200 z-10 shadow-lg">
                          {attachedFiles.length + uploadedFilesInfo.length >=
                          MAX_FILES ? (
                            <>
                              <strong>You already attached 5 files.</strong>
                              <br />
                              Please remove a file to attach more.
                            </>
                          ) : (
                            <>
                              <strong>Attach Files</strong>
                              <br />
                              Up to <b>5 files</b> allowed.
                              <br />
                              Accepted: PNG, JPG, JPEG, PDF
                              <br />
                              Max size: <b>2MB each</b>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <textarea
                    id="description"
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    className="border p-2 w-full rounded-lg"
                    rows="5"
                    maxLength={500}
                    placeholder={t("DESCRIPTION_HELP_TEXT")}
                  ></textarea>

                  {/* Hidden file input */}
                  <input
                    ref={fileInputRef}
                    id="fileInput"
                    type="file"
                    accept=".png,.jpg,.jpeg,.pdf"
                    multiple
                    hidden
                    onChange={handleFileSelection}
                  />

                  {/* Per-file upload progress indicators (when uploading) */}
                  {isUploadingFiles &&
                    Object.keys(uploadProgress).length > 0 && (
                      <div className="mt-3">
                        <Typography variant="subtitle2">
                          Uploading files...
                        </Typography>
                        <div className="space-y-2 mt-2">
                          {Object.keys(uploadProgress).map((key) => (
                            <Box key={key} sx={{ width: "100%" }}>
                              <Typography variant="body2" sx={{ fontSize: 12 }}>
                                {key}
                              </Typography>
                              <LinearProgress
                                variant="determinate"
                                value={uploadProgress[key] || 0}
                              />
                            </Box>
                          ))}
                        </div>
                      </div>
                    )}
                </div>
              </div>
            </Tab>

            <Tab label={t("DETAILS")}>
              {/* DETAILS TAB CONTENT */}
              <div className="mt-3 flex gap-4" data-testid="parentDivOne">
                {/* For Self Dropdown */}
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <label htmlFor="self" className="text-gray-700 font-medium">
                      {t("FOR_SELF")}
                    </label>
                    <div className="relative group cursor-pointer">
                      {/* Circle Question Mark Icon */}
                      <div className="w-4 h-4 flex items-center justify-center rounded-full bg-gray-400 text-white text-xs font-bold">
                        ?
                      </div>
                      {/* Tooltip */}
                      <div className="absolute left-5 top-0 w-52 bg-gray-700 text-white text-xs rounded py-1 px-2 opacity-0 group-hover:opacity-100 group-hover:visible transition-opacity duration-200 z-10 pointer-events-none">
                        Choose 'Yes' if you're submitting this request on your
                        own behalf else 'No' if you're requesting for someone
                        else.
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 relative">
                    <select
                      disabled={isEdit}
                      id="request_for"
                      value={formData.request_for || ""}
                      className={`appearance-none border p-2 w-full rounded-lg text-gray-700 ${
                        isEdit
                          ? "bg-gray-100 cursor-not-allowed opacity-70"
                          : "bg-white"
                      }`}
                      onChange={(e) => {
                        const selected = e.target.value;
                        const isOther = selected !== enums?.requestFor?.[0]; // not SELF = OTHER
                        const savedPrefs = JSON.parse(
                          localStorage.getItem("userPreferences") || "{}",
                        );
                        const profileLang =
                          savedPrefs.languagePreference1 ||
                          user?.["custom:pref_first_language"] ||
                          user?.first_language_preference ||
                          "";
                        setFormData({
                          ...formData,
                          request_for: selected,
                          preferred_language:
                            isOther && profileLang
                              ? profileLang
                              : formData.preferred_language,
                        });
                        setSelfFlag(!isOther); // "SELF" means true, "OTHER" means false
                      }}
                    >
                      {enums?.requestFor &&
                        Object.values(enums.requestFor).map((val) => (
                          <option key={val} value={val}>
                            {t(`enums:requestFor.${val}`, val)}
                          </option>
                        ))}
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2">
                      <HiChevronDown className="h-5 w-5 text-gray-600" />
                    </div>
                  </div>
                </div>

                {/* Lead Volunteer */}
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <label
                      htmlFor="lead_volunteer"
                      className="text-gray-700 font-medium"
                    >
                      {t("LEAD_VOLUNTEER")}
                    </label>
                    <div className="relative group cursor-pointer">
                      <div className="w-4 h-4 flex items-center justify-center rounded-full bg-gray-400 text-white text-xs font-bold">
                        ?
                      </div>
                      <div
                        className="absolute left-5 top-0 w-52 bg-gray-700 text-white text-xs rounded py-1 px-2
                                      opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-10"
                      >
                        Select "Yes" if you're the main volunteer coordinating
                        this request.
                      </div>
                    </div>
                  </div>

                  {/* when editing, admins can type new name; otherwise show a dropdown */}
                  {isEdit ? (
                    <input
                      type="text"
                      id="lead_volunteer"
                      name="lead_volunteer"
                      disabled={
                        !(
                          groups?.includes("Admins") ||
                          groups?.includes("SuperAdmins")
                        )
                      }
                      value={formData.lead_volunteer}
                      onChange={handleChange}
                      className="border p-2 w-full rounded-lg disabled:text-gray-600"
                    />
                  ) : (
                    <div className="relative">
                      <select
                        id="lead_volunteer"
                        name="lead_volunteer"
                        value={formData.lead_volunteer}
                        onChange={handleChange}
                        disabled={!isVolunteer}
                        className="block w-full appearance-none bg-white border border-gray-300 rounded-lg
                                  py-2 px-3 pr-8 text-gray-700 focus:outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                      >
                        <option value="No">{t("No")}</option>
                        <option value="Yes">{t("Yes")}</option>
                      </select>
                      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2">
                        <HiChevronDown className="h-5 w-5 text-gray-600" />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {
                //Temporarily commented out as MVP only allows for self requests
                !selfFlag && (
                  <div
                    className="mt-5 ml-2 sm:ml-4 border border-gray-200 rounded-lg p-4 bg-gray-50"
                    data-testid="parentDivTwo"
                  >
                    <div className="flex items-start gap-2 mb-3 text-sm text-gray-600">
                      <IoMdInformationCircle className="text-gray-500 mr-1 mt-0.5" />
                      <div className="text-sm text-gray-600">
                        Please fill the details of the person you are submitting
                        the request for.
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="requester_first_name"
                          className="block text-gray-700 mb-1 font-medium"
                        >
                          {t("FIRST_NAME")}
                        </label>
                        <input
                          type="text"
                          id="requester_first_name"
                          value={formData.requester_first_name}
                          onChange={handleChange}
                          className="w-full rounded-lg border py-2 px-3"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="requester_last_name"
                          className="block text-gray-700 mb-1 font-medium"
                        >
                          {t("LAST_NAME")}
                        </label>
                        <input
                          type="text"
                          id="requester_last_name"
                          value={formData.requester_last_name}
                          onChange={handleChange}
                          className="w-full rounded-lg border py-2 px-3"
                        />
                      </div>
                    </div>
                    <div className="mt-3" data-testid="parentDivThree">
                      <label
                        htmlFor="email"
                        className="block text-gray-700 mb-1 font-medium"
                      >
                        {t("EMAIL")}
                      </label>
                      <input
                        type="email"
                        id="email"
                        value={formData.email}
                        onChange={handleChange}
                        className="w-full rounded-lg border py-2 px-3"
                      />
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-4">
                      {/* OLD: replaced by PhoneNumberInputWithCountry for #702 integration
                      <div>
                        <label
                          htmlFor="phone"
                          className="block text-gray-700 mb-1 font-medium"
                        >
                          {t("PHONE")}
                        </label>
                        <input
                          type="text"
                          id="phone"
                          value={formData.phone}
                          onChange={handleChange}
                          className="w-full rounded-lg border py-2 px-3"
                        />
                      </div>
                      */}
                      <div>
                        <PhoneNumberInputWithCountry
                          phone={formData.phone}
                          setPhone={(value) =>
                            setFormData((prev) => ({ ...prev, phone: value }))
                          }
                          countryCode={otherPersonCountryCode}
                          setCountryCode={setOtherPersonCountryCode}
                          error={otherPersonPhoneError}
                          setError={setOtherPersonPhoneError}
                          label={t("PHONE")}
                          required={false}
                          t={t}
                        />
                      </div>

                      {/*OLD: plain input with no validation — replaced with range-validated version (1–120).
                      <div>
                        <label
                          htmlFor="age"
                          className="block text-gray-700 mb-1 font-medium"
                        >
                          {t("AGE")}
                        </label>
                        <input
                          type="number"
                          id="age"
                          value={formData.age}
                          onChange={handleChange}
                          className="w-full rounded-lg border py-2 px-3"
                        />
                      </div>
                      */}
                      <div>
                        <label
                          htmlFor="age"
                          className="block text-gray-700 mb-1 font-medium"
                        >
                          {t("AGE")}
                        </label>
                        <input
                          type="number"
                          id="age"
                          value={formData.age}
                          onChange={(e) => {
                            handleChange(e);
                            const val = e.target.value;
                            if (val === "") {
                              setOtherPersonAgeError("");
                            } else if (
                              !/^\d+$/.test(val) ||
                              Number(val) < 1 ||
                              Number(val) > 120
                            ) {
                              setOtherPersonAgeError(
                                "Please enter a valid age (1–120)",
                              );
                            } else {
                              setOtherPersonAgeError("");
                            }
                          }}
                          className={`w-full rounded-lg border py-2 px-3 ${
                            otherPersonAgeError ? "border-red-500" : ""
                          }`}
                        />
                        {otherPersonAgeError && (
                          <p className="text-sm text-red-500">
                            {otherPersonAgeError}
                          </p>
                        )}
                      </div>
                      <div className="mt-3" data-testid="parentDivFour">
                        <label
                          htmlFor="gender"
                          className="block text-gray-700 mb-1 font-medium"
                        >
                          {t("GENDER")}
                        </label>
                        <select
                          id="gender"
                          value={formData.gender}
                          onChange={handleChange}
                          className="border border-gray-300 text-gray-700 rounded-lg p-2 w-full bg-white"
                        >
                          {genderOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="mt-3" data-testid="parentDivFive">
                        <label
                          htmlFor="language"
                          className="block text-gray-700 mb-1 font-medium"
                        >
                          {t("PREFERRED_LANGUAGE")}
                        </label>
                        <select
                          id="preferred_language"
                          value={formData.preferred_language}
                          onChange={handleChange}
                          className="border border-gray-300 text-gray-700 rounded-lg p-2 w-full bg-white"
                        >
                          {languages.map((language) => (
                            <option key={language.value} value={language.value}>
                              {language.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* NEW (SAAYAM-1622): Location field for the "Other" person.
                        Same search/suggestion UX as the "In Person" location field
                        further below, but backed by its own state and NOT included
                        in submissionData/API payload yet (no backend field exists). */}
                    <div className="mt-3" data-testid="parentDivOtherLocation">
                      <label
                        htmlFor="other_person_location"
                        className="block text-gray-700 mb-1 font-medium"
                      >
                        {t("Location")}
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          id="other_person_location"
                          ref={otherLocationInputRef}
                          value={otherPersonLocation}
                          onChange={(e) => {
                            setOtherPersonLocation(e.target.value);
                            handleOtherLocationSearchChange(e.target.value);
                          }}
                          className="border p-2 w-full rounded-lg"
                          placeholder="Search for location..."
                        />
                        {otherLocationSuggestions.length > 0 && (
                          <ul className="absolute z-10 bg-white border border-gray-300 rounded-lg w-full mt-1 max-h-48 overflow-y-auto shadow-lg">
                            {otherLocationSuggestions.map((s, i) => (
                              <li
                                key={i}
                                className="px-3 py-2 cursor-pointer hover:bg-blue-50 text-sm"
                                onClick={() => {
                                  setOtherPersonLocation(s.display_name);
                                  handleOtherLocationSelectSuggestion(s);
                                }}
                              >
                                {s.display_name}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </div>
                )
              }

              {/* Type, Priority, Is Calamity */}
              <div className="mt-3 grid grid-cols-2 gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <label
                      htmlFor="requestType"
                      className="font-medium text-gray-700"
                    >
                      {t("TYPE")}
                    </label>
                    <div className="relative group cursor-pointer">
                      {/* Circle Question Mark Icon */}
                      <div className="w-4 h-4 flex items-center justify-center rounded-full bg-gray-400 text-white text-xs font-bold">
                        ?
                      </div>
                      <div
                        className="absolute left-5 top-0 w-52 bg-gray-700 text-white text-xs rounded py-1 px-2
                                  opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-10 pointer-events-none"
                      >
                        Indicate how you’d like help delivered: “Remote” for
                        virtual support or “In Person” for onsite assistance.
                      </div>
                    </div>
                  </div>

                  <div className="relative">
                    <select
                      id="requestType"
                      disabled={isEdit}
                      value={formData.request_type || "REMOTE"}
                      onChange={(e) => {
                        const value = e.target.value;
                        setFormData({
                          ...formData,
                          request_type: value,
                        });
                        // Skip browser geolocation when requesting on behalf
                        // of someone else - the In Person location prefills
                        // from the Other person's location instead (see the
                        // hasPrefilledInPersonFromOtherRef effect above).
                        if (
                          value === "IN_PERSON" &&
                          formData.request_for !== "OTHER"
                        ) {
                          getUserLocation();
                        }
                      }}
                      className={`
                    block w-full appearance-none
                    border border-gray-300
                    rounded-lg py-2 px-3 pr-8
                    text-gray-700
                    focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500
                    ${
                      isEdit
                        ? "bg-gray-100 cursor-not-allowed opacity-70"
                        : "bg-white"
                    }
                  `}
                    >
                      {enums?.requestType &&
                        Object.values(enums.requestType).map((val) => (
                          <option key={val} value={val}>
                            {t(`enums:requestType.${val}`, val)}
                          </option>
                        ))}
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2">
                      <HiChevronDown className="h-5 w-5 text-gray-600" />
                    </div>
                  </div>
                  {formData.request_type === "IN_PERSON" && (
                    <div
                      className="mt-5 ml-2 sm:ml-4 border border-gray-200 rounded-lg p-4 bg-gray-50"
                      data-testid="parentDivTwo"
                    >
                      <label
                        htmlFor="location"
                        className="block mb-1 font-medium text-gray-700"
                      >
                        Location
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          id="location"
                          ref={inputRef}
                          value={location}
                          onChange={(e) => {
                            setLocation(e.target.value);
                            setFormData((prev) => ({
                              ...prev,
                              location: e.target.value,
                            }));
                            handleSearchChange(e.target.value);
                          }}
                          className="border p-2 w-full rounded-lg"
                          placeholder="Search for location..."
                        />
                        {suggestions.length > 0 && (
                          <ul className="absolute z-10 bg-white border border-gray-300 rounded-lg w-full mt-1 max-h-48 overflow-y-auto shadow-lg">
                            {suggestions.map((s, i) => (
                              <li
                                key={i}
                                className="px-3 py-2 cursor-pointer hover:bg-blue-50 text-sm"
                                onClick={() => {
                                  setLocation(s.display_name);
                                  setFormData((prev) => ({
                                    ...prev,
                                    location: s.display_name,
                                  }));
                                  handleSelectSuggestion(s);
                                }}
                              >
                                {s.display_name}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-3 flex gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <label
                        htmlFor="calamity"
                        className="font-medium text-gray-700"
                      >
                        {t("IS_CALAMITY")}
                      </label>
                      <div className="relative group cursor-pointer">
                        {/* Circle Question Mark Icon */}
                        <div className="w-4 h-4 flex items-center justify-center rounded-full bg-gray-400 text-white text-xs font-bold">
                          ?
                        </div>
                        <div
                          className="absolute left-5 top-0 w-52 bg-gray-700 text-white text-xs rounded py-1 px-2
                                  opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-10 pointer-events-none"
                        >
                          Indicate if it is a calamity by checking the box.
                        </div>
                      </div>
                    </div>
                    <div className="relative">
                      <input
                        id="calamity"
                        type="checkbox"
                        disabled={isEdit}
                        checked={formData.is_calamity}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            is_calamity: e.target.checked,
                          })
                        }
                        name="calamity"
                        className="w-5 h-5 inset-y-10 right-0 flex items-center pr-2"
                      />
                    </div>
                  </div>
                </div>
                <div className="flex-1 relative">
                  <div className="flex items-center gap-2 mb-1">
                    <label
                      htmlFor="requestPriority"
                      className="font-medium text-gray-700"
                    >
                      {t("PRIORITY")}
                    </label>
                    <div className="relative group cursor-pointer">
                      {/* Circle Question Mark Icon */}
                      <div className="w-4 h-4 flex items-center justify-center rounded-full bg-gray-400 text-white text-xs font-bold">
                        ?
                      </div>
                      {/* Tooltip */}
                      <div className="absolute left-5 top-0 w-52 bg-gray-700 text-white text-xs rounded py-1 px-2 opacity-0 group-hover:opacity-100 group-hover:visible transition-opacity duration-200 z-10 pointer-events-none">
                        How urgent is this request? <br />
                        • Low – Not time sensitive <br />
                        • Medium – Within few days <br />• High – Immediate
                        support
                      </div>
                    </div>
                  </div>
                  <div className="relative">
                    <select
                      id="requestPriority"
                      value={formData.priority || enums?.requestPriority?.[1]}
                      onChange={(e) =>
                        setFormData({ ...formData, priority: e.target.value })
                      }
                      className="
                    block w-full appearance-none
                    bg-white border border-gray-300
                    rounded-lg px-3 py-2 pr-8
                    text-gray-700
                    focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500
                  "
                    >
                      {enums?.requestPriority &&
                        Object.values(enums.requestPriority).map((val) => (
                          <option key={val} value={val}>
                            {t(`enums:requestPriority.${val}`, val)}
                          </option>
                        ))}
                    </select>

                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2">
                      <HiChevronDown className="h-5 w-5 text-gray-600" />
                    </div>
                  </div>
                </div>
              </div>
            </Tab>
          </Tabs>

          {/* Submit and Cancel buttons - OUTSIDE tabs */}
          <div className="mt-8 flex justify-end gap-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className={`py-2 px-4 text-white rounded-md mr-2 flex items-center ${
                isSubmitting
                  ? "bg-blue-400 cursor-not-allowed"
                  : "bg-blue-600 hover:bg-blue-700"
              }`}
            >
              <span className={isSubmitting ? "mr-2" : ""}>
                {isSubmitting
                  ? t("SUBMITTING") || "Submitting..."
                  : isEdit
                    ? t("SAVE")
                    : t("SUBMIT")}
              </span>
              {isSubmitting && <LoadingIndicator size="24px" />}
            </button>
            <button
              onClick={() => {
                if (isEdit) {
                  onClose?.(undefined);
                  return;
                }
                closeForm();
              }}
              type="button"
              className="py-2 px-4 bg-gray-500 text-white rounded-md hover:bg-gray-600"
            >
              {t("CANCEL")}
            </button>
          </div>
        </div>
      </form>
      {/* Modal Component */}
      <Dialog open={showModal} onClose={() => setShowModal(false)}>
        <DialogTitle>Select a Category</DialogTitle>
        <DialogContent>
          <Typography className="mb-4">
            Select an appropriate help category so we can match the right
            volunteers for your request.
          </Typography>

          <RadioGroup
            value={formData.category}
            onChange={(e) =>
              setFormData({ ...formData, category: e.target.value })
            }
          >
            {suggestedCategories.map((category, index) => (
              <FormControlLabel
                key={index}
                value={category.category_number ?? category.name}
                control={<Radio />}
                label={
                  category.hierarchy ?? category.displayName ?? category.name
                }
              />
            ))}
          </RadioGroup>
        </DialogContent>

        <DialogActions>
          <Button
            onClick={handleConfirmCategorySelection}
            variant="contained"
            className="bg-blue-500 hover:bg-blue-600 text-white hover:text-white"
          >
            Select
          </Button>
          <Button
            onClick={() => setShowModal(false)}
            className="bg-gray-500 hover:bg-gray-600 text-white hover:text-white"
            variant="contained"
          >
            Cancel
          </Button>
        </DialogActions>
      </Dialog>

      {/* Files dialog - shows both attached (not yet uploaded) & uploaded files */}
      <Dialog
        open={showFilesDialog}
        onClose={() => setShowFilesDialog(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Attached Files</DialogTitle>
        <DialogContent>
          <Typography variant="body2" gutterBottom>
            You can attach up to {MAX_FILES} files (PNG, JPG, JPEG, PDF). Max
            size 2MB each.
          </Typography>

          <div className="mt-2">
            {attachedFiles.length === 0 && uploadedFilesInfo.length === 0 && (
              <Typography variant="body2">No files attached.</Typography>
            )}

            {attachedFiles.length > 0 && (
              <div className="mt-2 border rounded p-2 bg-gray-50">
                <div className="flex items-center justify-between">
                  <strong>Files to be uploaded:</strong>
                  <span className="text-sm text-gray-600">
                    {attachedFiles.length}/{MAX_FILES}
                  </span>
                </div>

                <ul className="mt-2">
                  {attachedFiles.map((f, i) => (
                    <li
                      key={f.name + i}
                      className="flex items-center justify-between text-sm py-1"
                    >
                      <div>
                        <span title={f.name}>{formatFileName(f.name)}</span>
                        {" — "}
                        {formatFileSize(f.size)}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className="bg-red-500 text-white py-2 px-4 rounded-lg hover:bg-red-600"
                          onClick={() => removeAttachedFile(i)}
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/*{uploadedFilesInfo.length > 0 && (*/}
            {/*    <>*/}
            {/*      <Typography variant="subtitle2" className="mt-2">*/}
            {/*        Uploaded files:*/}
            {/*      </Typography>*/}
            {/*      <ul>*/}
            {/*        {uploadedFilesInfo.map((f, i) => (*/}
            {/*            <li key={f.fileUrl || f.name + i} className="py-1 flex items-center justify-between">*/}
            {/*              <div>*/}
            {/*                <a href={f.fileUrl} target="_blank" rel="noreferrer">*/}
            {/*                  {f.name}*/}
            {/*                </a>{" "}*/}
            {/*                {f.size ? ` — ${formatFileSize(f.size)}` : ""}*/}
            {/*              </div>*/}
            {/*              <div>*/}
            {/*                <Button size="small" onClick={() => removeUploadedFile(i)}>*/}
            {/*                  Remove*/}
            {/*                </Button>*/}
            {/*              </div>*/}
            {/*            </li>*/}
            {/*        ))}*/}
            {/*      </ul>*/}
            {/*    </>*/}
            {/*)}*/}
          </div>
        </DialogContent>
        <div className="flex items-center justify-center mt-4">
          <button
            type="button"
            className="bg-gray-500 text-white py-2 px-4 rounded-lg hover:bg-gray-600"
            onClick={() => setShowFilesDialog(false)}
          >
            Close
          </button>
        </div>
      </Dialog>
    </div>
  );
};

export default HelpRequestForm;

