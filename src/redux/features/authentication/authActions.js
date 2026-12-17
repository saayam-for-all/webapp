import {
  confirmResetPassword,
  fetchAuthSession,
  fetchUserAttributes,
  getCurrentUser,
  resetPassword,
  signOut,
  updateUserAttributes,
} from "aws-amplify/auth";

import {
  getEnums,
  getCategories,
  getEnvironment,
  getAppEnv,
  getMetadata,
} from "../../../services/requestServices";

import { getUserId } from "../../../services/volunteerServices";
import { resolveOptionalCountryIso } from "../../../utils/countryUtils";
import { loadCategories } from "../help_request/requestActions";
import {
  changeUiLanguage,
  returnDefaultLanguage,
} from "../../../common/i18n/utils";
import {
  loginFailure,
  loginRequest,
  loginSuccess,
  logoutSuccess,
  resetPasswordFailure,
  resetPasswordRequest,
  resetPasswordSuccess,
  updateUserProfileSuccess,
} from "./authSlice";

import {
  clearLinkedInLogoutPending,
  isLinkedInSession,
  markLinkedInLogoutPending,
} from "../../../utils/auth/linkedInLogout";

export const checkAuthStatus = () => async (dispatch) => {
  dispatch(loginRequest());
  try {
    const { userId } = await getCurrentUser();
    {
      /*const {
      email,
      family_name,
      given_name,
      phone_number,
      ["custom:Country"]: zoneinfo,
    } = await fetchUserAttributes();*/
    }
    const attributes = await fetchUserAttributes();
    // Log attributes for debugging social login differences (Google vs Facebook)
    console.log("User id:", userId);
    console.log("User Attributes:", attributes);
    console.log(
      "Auth provider:",
      attributes.identities
        ? (JSON.parse(attributes.identities)?.[0]?.providerName ?? "unknown")
        : "Cognito (email/password)",
    );
    const userSession = await fetchAuthSession();
    const groups = userSession.tokens.accessToken.payload["cognito:groups"];

    try {
      const enumsData = await getEnums();
      localStorage.setItem("enums", JSON.stringify(enumsData));
      console.log("Enums fetched and stored in localStorage:", enumsData);
    } catch (enumError) {
      console.warn(" Failed to fetch enums after login:", enumError.message);
    }

    try {
      const categoriesData = await getCategories();
      // Extract categories array from API response
      let categoriesArray;
      if (Array.isArray(categoriesData)) {
        categoriesArray = categoriesData;
      } else if (categoriesData && Array.isArray(categoriesData.categories)) {
        categoriesArray = categoriesData.categories;
      } else if (categoriesData && typeof categoriesData === "object") {
        console.log(
          "Categories API response structure:",
          Object.keys(categoriesData),
        );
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

      // Store in localStorage
      localStorage.setItem("categories", JSON.stringify(validCategories));
      // Also load into Redux state
      dispatch(loadCategories(validCategories));
    } catch (categoryError) {
      console.warn(
        "Failed to fetch categories after login:",
        categoryError.message,
      );
    }

    try {
      const metadataData = await getMetadata();
      const metadataPayload = metadataData?.body ?? metadataData;
      localStorage.setItem("metadata", JSON.stringify(metadataPayload));
    } catch (metadataError) {
      console.warn(
        "Failed to fetch metadata after login:",
        metadataError.message,
      );
    }

    //getEnvironment Fetching

    try {
      const environmentData = await getEnvironment();
      const envValue =
        environmentData?.body ||
        environmentData?.environment ||
        environmentData;
      localStorage.setItem("environment", JSON.stringify(envValue));
      console.log("Environment fetched and stored:", envValue);
    } catch (envError) {
      console.warn(
        "Failed to fetch environment after login:",
        envError.message,
      );
      // Setting default to production if fetch fails
      localStorage.setItem("environment", JSON.stringify("production"));
    }

    // Fetch configurable polling values after login.
    // Geospatial values fall back to .env values when unavailable.
    try {
      const appEnvData = await getAppEnv();
      const appEnvBody = appEnvData?.body ?? appEnvData;

      const notificationInterval = Number(appEnvBody?.notification_interval_ms);
      const spatialInterval = Number(appEnvBody?.spatial_interval_ms);
      const minimumDistance = Number(appEnvBody?.min_distance_meters);

      if (Number.isFinite(notificationInterval) && notificationInterval > 0) {
        localStorage.setItem(
          "notification_interval_ms",
          JSON.stringify(notificationInterval),
        );
      }

      const resolvedSpatialInterval =
        Number.isFinite(spatialInterval) && spatialInterval > 0
          ? spatialInterval
          : Number(import.meta.env.VITE_SPATIAL_INTERVAL_MS) || 300000;

      const resolvedMinimumDistance =
        Number.isFinite(minimumDistance) && minimumDistance > 0
          ? minimumDistance
          : Number(import.meta.env.VITE_MIN_DISTANCE_METERS) || 50;

      localStorage.setItem(
        "spatial_interval_ms",
        JSON.stringify(resolvedSpatialInterval),
      );

      localStorage.setItem(
        "min_distance_meters",
        JSON.stringify(resolvedMinimumDistance),
      );

      console.log("App environment fetched successfully");
    } catch (appEnvError) {
      console.warn(
        "Failed to fetch app environment. Using geospatial fallback values:",
        appEnvError.message,
      );

      localStorage.setItem(
        "spatial_interval_ms",
        JSON.stringify(
          Number(import.meta.env.VITE_SPATIAL_INTERVAL_MS) || 300000,
        ),
      );

      localStorage.setItem(
        "min_distance_meters",
        JSON.stringify(Number(import.meta.env.VITE_MIN_DISTANCE_METERS) || 50),
      );
    }

    const countryCode = resolveOptionalCountryIso(attributes["custom:Country"]);

    let userDbId = null;
    let isEu = null;
    if (attributes.email) {
      try {
        const result = await getUserId(attributes.email, countryCode);
        const rawData = result?.data ?? result;
        const userData = Array.isArray(rawData) ? rawData[0] : rawData;
        userDbId =
          userData?.user_id || userData?.userId || userData?.id || null;
        if (userDbId) {
          localStorage.setItem("userDbId", userDbId);
        }
        const rawIsEu = userData?.is_eu ?? result?.is_eu;
        if (typeof rawIsEu === "boolean") {
          isEu = rawIsEu;
          localStorage.setItem("is_eu", JSON.stringify(isEu));
        }
      } catch (dbError) {
        console.warn(
          "Database lookup failed, continuing without databaseId:",
          dbError.message,
        );
      }
    } else {
      console.warn(
        "No email attribute returned from auth provider. Skipping DB user lookup.",
      );
    }

    const user = {
      userId,
      ...attributes,
      zoneinfo: attributes["custom:Country"] ?? attributes.zoneinfo,
      attributes,
      groups,
      userDbId,
      is_eu: isEu,
      cognitoGroups: groups,
    };
    dispatch(
      loginSuccess({
        user,
      }),
    );

    changeUiLanguage();
  } catch (error) {
    returnDefaultLanguage();
    dispatch(loginFailure(error.message));
  }
};

export const updateUserProfile = (userData) => async (dispatch) => {
  try {
    if (!userData.firstName || !userData.lastName || !userData.email) {
      throw new Error("Required fields are missing");
    }

    const updatedAttributes = {
      given_name: userData.firstName,
      family_name: userData.lastName,
      email: userData.email,
      ...(userData.phone && { phone_number: userData.phone }),
      ...(userData.country && { "custom:Country": userData.country }),
    };

    await updateUserAttributes({ userAttributes: updatedAttributes });

    const updatedUser = {
      given_name: userData.firstName,
      family_name: userData.lastName,
      email: userData.email,
      ...(userData.phone && { phone_number: userData.phone }),
      ...(userData.country && { zoneinfo: userData.country }),
    };

    dispatch(updateUserProfileSuccess(updatedUser));

    return Promise.resolve({
      success: true,
      user: updatedUser,
    });
  } catch (error) {
    console.error("Error updating user profile:", error);
    return Promise.reject(error);
  }
};

export const logout = () => async (dispatch) => {
  try {
    returnDefaultLanguage();

    // Step 1: detect the provider while the ID token still exists.
    const linkedInUser = await isLinkedInSession();
    if (linkedInUser) {
      markLinkedInLogoutPending();
    }

    // Clear local state before signOut(): for federated users signOut()
    // navigates the browser away, so code after it may not run.
    localStorage.removeItem("expireTime");
    localStorage.removeItem("userDbId");
    localStorage.removeItem("is_eu");
    dispatch(logoutSuccess());

    await signOut();
  } catch (error) {
    clearLinkedInLogoutPending();
    dispatch(loginFailure(error.message));
  }
};

const RATE_LIMIT_ERROR_NAMES = new Set([
  "LimitExceededException",
  "TooManyRequestsException",
]);

export const forgotPassword = (email) => async (dispatch) => {
  dispatch(resetPasswordRequest());
  try {
    await resetPassword({ username: email });
    return { rateLimited: false };
  } catch (error) {
    const isRateLimited =
      RATE_LIMIT_ERROR_NAMES.has(error?.name) ||
      RATE_LIMIT_ERROR_NAMES.has(error?.code);
    return { rateLimited: isRateLimited };
  }
};

export const confirmForgotPassword =
  (username, confirmationCode, newPassword) => async (dispatch) => {
    try {
      await confirmResetPassword({ username, confirmationCode, newPassword });
      dispatch(resetPasswordSuccess());
    } catch (error) {
      console.log(error);
      dispatch(resetPasswordFailure(error.message));
    }
  };
