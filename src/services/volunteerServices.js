import api from "./api";
import endpoints from "./endpoints.json";
import { ACCEPTED_IMAGE_TYPES, fileToBase64 } from "../utils/fileToBase64";

const MAX_PROFILE_IMAGE_SIZE = 5_000_000;

export const getVolunteerOrgsList = async () => {
  const response = await api.get(endpoints.GET_VOLUNTEER_ORGS_LIST);
  return response.data;
};
export const getVolunteerSkills = async () => {
  const response = await api.get(endpoints.GET_VOLUNTEER_SKILLS);
  return response.data;
};

/**
 * Fetch user skills by userId
 * @param {string} userId - The user's database ID (e.g., "SID-00-000-002-10000")
 * @returns {Promise<Object>} - Returns { userId: string, skills: string[] }
 */
export const fetchUserSkills = async (userId) => {
  const response = await api.post(endpoints.PROFILE_SKILLS, { userId });
  return response.data;
};

/**
 * Update user skills (replaces entire skills list)
 * @param {string} userId - The user's database ID
 * @param {string[]} skills - Array of skill IDs (e.g., ["0.0.0.0.0", "4.2"])
 * @returns {Promise<Object>} - API response
 */
export const updateUserSkills = async (userId, skills) => {
  const response = await api.put(endpoints.PROFILE_SKILLS, { userId, skills });
  return response.data;
};

/**
 * Fetch user availability by userId (issue #2020)
 * @param {string} userId - The user's database ID
 * @returns {Promise<Object>} - API response; `data` is
 *   { userId, timezone, slots: [{ id, frequency, startTime, endTime }], lastUpdatedAt }
 */
export const fetchUserAvailability = async (userId) => {
  const response = await api.post(endpoints.PROFILE_AVAILABILITY, { userId });
  return response.data;
};

/**
 * Save user availability (replaces the whole list of slots)
 * Vacation mode is not supported by the API yet, so it is always sent empty.
 * @param {string} userId - The user's database ID
 * @param {string} timezone - IANA timezone, e.g. "America/Chicago"
 * @param {Array<{frequency: string, startTime: string, endTime: string}>} slots
 * @returns {Promise<Object>} - API response with the saved slots
 */
export const updateUserAvailability = async (userId, timezone, slots) => {
  const response = await api.put(endpoints.PROFILE_AVAILABILITY, {
    userId,
    timezone,
    slots,
    vacationMode: false,
    vacationStartDate: "",
    vacationEndDate: "",
  });
  return response.data;
};

/**
 * Change the timezone of a saved availability schedule (ba #51, volunteer #235).
 * Slots are deliberately omitted: the backend converts the saved days and
 * hours to the new timezone and returns them. It returns 400 if a converted
 * slot would cross midnight, and then keeps the saved schedule unchanged.
 * @param {string} userId - The user's database ID
 * @param {string} timezone - New IANA timezone, e.g. "America/Chicago"
 * @returns {Promise<Object>} - API response with the converted slots
 */
export const convertUserAvailabilityTimezone = async (userId, timezone) => {
  const response = await api.put(endpoints.PROFILE_AVAILABILITY, {
    userId,
    timezone,
  });
  return response.data;
};

/**
 * Delete user skills by sending empty list or updated list
 * Internally uses update logic - skills not in list will be removed
 * @param {string} userId - The user's database ID
 * @param {string[]} skills - Remaining skills after deletion
 * @returns {Promise<Object>} - API response
 */
export const deleteUserSkills = async (userId, skills) => {
  const response = await api.delete(endpoints.PROFILE_SKILLS, {
    data: { userId, skills },
  });
  return response.data;
};
export const createVolunteer = async (volunteerData) => {
  const response = await api.post(endpoints.CREATE_VOLUNTEER, volunteerData);
  return response.data;
};
export const updateVolunteer = async (volunteerData) => {
  const response = await api.put(endpoints.UPDATE_VOLUNTEER, volunteerData);
  return response.data;
};

/**
 * Save volunteer terms and conditions (Step 1)
 * @param {Object} payload - Payload containing step, userId, and termsAndConditions
 * @returns {Promise<Object>} - API response
 */
export const saveVolunteerStep1 = async (payload) => {
  const response = await api.post(endpoints.VOLUNTEER_STEP_1, payload);
  return response.data;
};

export const saveVolunteerStep3Skills = async (userId, catIds) => {
  const response = await api.put(endpoints.VOLUNTEER_STEP_3_SKILLS, {
    userId,
    step: 3,
    catIds,
  });
  return response.data;
};

export const getUserId = async (email, countryCode = "") => {
  try {
    const response = await api.post(endpoints.GET_USER_ID, {
      email,
      countryCode: countryCode || "",
    });
    return response.data;
  } catch (error) {
    const message =
      error?.response?.data?.message ||
      error?.message ||
      "Unknown error while fetching user ID";
    throw new Error(message);
  }
};

export const getVolunteersData = async () => {
  const { data } = await api.get(endpoints.GET_VOLUNTEERS_DATA);
  return Array.isArray(data?.body)
    ? data.body
    : Array.isArray(data)
      ? data
      : [];
};

export const getMockVolunteersData = async () => {
  const { data } = await api.get(endpoints.MOCK_GET_VOLUNTEERS);
  return Array.isArray(data?.body)
    ? data.body
    : Array.isArray(data)
      ? data
      : [];
};

/**
 * Upload profile image to S3 via backend (Base64 in JSON).
 * @param {string} userId - userDBId from Redux
 * @param {File} file - Image file (jpeg/png only)
 * @returns {Promise<void>}
 */
export const uploadProfileImage = async (userId, file) => {
  if (!userId) throw new Error("User ID is required");
  if (!file || !(file instanceof File)) throw new Error("Invalid file");
  if (!ACCEPTED_IMAGE_TYPES.includes((file.type || "").toLowerCase())) {
    throw new Error("Only JPG and PNG formats are accepted.");
  }
  if (file.size > MAX_PROFILE_IMAGE_SIZE) {
    throw new Error("File size must be 5 MB or less.");
  }
  const base64 = await fileToBase64(file);
  const contentType = file.type === "image/png" ? "image/png" : "image/jpeg";
  await api.post(endpoints.UPLOAD_PROFILE_IMAGE, {
    userId,
    contentType,
    base64,
  });
};

/**
 * Delete profile image.
 * @param {string} userId - userDBId from Redux
 * @returns {Promise<void>}
 */
export const deleteProfileImage = async (userId) => {
  if (!userId) throw new Error("User ID is required");
  await api.delete(endpoints.DELETE_PROFILE_IMAGE, {
    data: { userId },
  });
};

/**
 * Fetch profile image as Blob; caller should create object URL and revoke on cleanup.
 * @param {string} userId - userDBId from Redux
 * @returns {Promise<Blob|null>} - Blob or null if 404/no image
 */
export const fetchProfileImage = async (userId) => {
  if (!userId) throw new Error("User ID is required");
  try {
    const response = await api.post(
      endpoints.VIEW_PROFILE_IMAGE,
      { userId },
      {
        responseType: "blob",
        headers: {
          Accept: "image/jpeg, image/png",
        },
      },
    );
    return response.data instanceof Blob ? response.data : null;
  } catch (error) {
    if (error?.response?.status === 404) return null;
    throw error;
  }
};

/**
 * Sign off (delete) user from the database
 * @param {string} userId - The user's database ID (e.g., "SID-00-000-002-558")
 * @param {string} reason - Optional reason for leaving
 * @returns {Promise<Object>} - Returns { success: boolean, statusCode: number, message: string, data: { userId: string } }
 */
export const signOffUser = async (userId, reason = "") => {
  const response = await api.request({
    method: "DELETE",
    url: endpoints.SIGN_OFF_USER,
    data: {
      userId: userId,
      reason: reason,
    },
    headers: {
      "Content-Type": "application/json",
    },
  });

  return response.data;
};

export const GET_NOTIFICATION_COUNT = async (userId) => {
  const response = await api.post(endpoints.GET_NOTIFICATION_COUNT, { userId });
  return response.data;
};

const EMAIL_NOTIFICATION_CHANNEL_ID = 1;

export const getNotificationSettings = async (userId) => {
  const { data } = await api.post(endpoints.GET_NOTIFICATION_SETTINGS, {
    userId,
  });
  const emailPreference = data?.data?.preferences?.find(
    ({ channelId }) => channelId === EMAIL_NOTIFICATION_CHANNEL_ID,
  )?.preference;

  if (
    !data?.success ||
    (emailPreference !== null && emailPreference !== "email")
  ) {
    throw new Error("Unable to load the email notification preference");
  }

  return emailPreference;
};

export const updateNotificationSettings = async (userId, preference) => {
  const { data } = await api.post(endpoints.UPDATE_NOTIFICATION_SETTINGS, {
    userId,
    preferences: [{ channelId: EMAIL_NOTIFICATION_CHANNEL_ID, preference }],
  });

  if (!data?.success) {
    throw new Error("Unable to save the email notification preference");
  }

  return data;
};
