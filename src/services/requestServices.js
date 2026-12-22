import api from "./api";
// import axios from "axios";
import endpoints from "./endpoints.json";

const inFlightAllRequests = new Map();

export const getMyRequests = async (request) => {
  const response = await api.post(endpoints.GET_MY_REQUESTS, request);
  return response.data;
};

export const getOthersRequests = async () => {
  const response = await api.get(endpoints.GET_OTHERS_REQUESTS);
  return response.data;
};

export const getManagedRequests = async ({
  volunteerId,
  page = 0,
  size = 10,
} = {}) => {
  const url = endpoints.GET_MANAGED_REQUESTS.replace(
    "{volunteerId}",
    encodeURIComponent(volunteerId),
  );
  const response = await api.get(url, { params: { page, size } });
  return response.data;
};

export const getAllPaginatedRequests = async ({ page = 0, size = 10 } = {}) => {
  const requestKey = `${page}:${size}`;
  if (inFlightAllRequests.has(requestKey)) {
    return inFlightAllRequests.get(requestKey);
  }

  const request = api
    .get(endpoints.GET_ALL_REQUESTS, {
      params: { page, size },
    })
    .then((response) => response.data)
    .finally(() => {
      inFlightAllRequests.delete(requestKey);
    });

  inFlightAllRequests.set(requestKey, request);
  return request;
};

export const getComments = async () => {
  const response = await api.get(endpoints.GET_REQUEST_COMMENTS);
  return response.data;
};

export const getRequestComments = async (payload) => {
  const response = await api.post(endpoints.REQUEST_COMMENTS_LIST, payload);
  return response.data;
};

export const addRequestComment = async (payload) => {
  const response = await api.post(endpoints.REQUEST_COMMENTS, payload);
  return response.data;
};

export const updateRequestComment = async (payload) => {
  const response = await api.put(endpoints.REQUEST_COMMENTS, payload);
  return response.data;
};

export const deleteRequestComment = async (payload) => {
  const response = await api.delete(endpoints.REQUEST_COMMENTS, {
    data: payload,
  });
  return response.data;
};

export const checkProfanity = async (content) => {
  const response = await api.post(endpoints.CHECK_PROFANITY, content);
  return response.data;
};

export const createRequest = async (request) => {
  const response = await api.post(endpoints.CREATE_HELP_REQUEST, request);
  return response.data;
};

export const updateRequest = async (request) => {
  const response = await api.put(endpoints.UPDATE_HELP_REQUEST, request);
  return response.data;
};

export const deleteRequest = async (payload) => {
  // SAAYAM-1700: API only accepts { requestId, requesterId } for now.
  // "reason" is not yet supported by the backend — add it here once available.
  const response = await api.delete(endpoints.DELETE_HELP_REQUEST, {
    data: payload,
  });
  return response.data;
};

export const getAdditionalFields = async (request) => {
  const response = await api.post(endpoints.GET_ADDITIONAL_FIELDS, request);
  return response.data;
};

export const getEmergencyContactInfo = async ({ lat, lng, country } = {}) => {
  const params = {};
  if (typeof lat === "number" && typeof lng === "number") {
    params.lat = lat;
    params.lng = lng;
  }
  if (country) {
    params.country = country;
  }
  const response = await api.get(endpoints.GET_EMERGENCY_CONTACT, {
    params: Object.keys(params).length > 0 ? params : undefined,
  });
  return response.data;
};

export const predictCategories = async (request) => {
  const response = await api.post(endpoints.PREDICT_CATEGORIES, request);
  return response.data;
};

export const generateSubject = async (description) => {
  const response = await api.post(endpoints.GENERATE_SUBJECT, { description });
  return response.data;
};

export const GET_NOTIFICATIONS = async () => {
  const response = await api.get(endpoints.GET_NOTIFICATIONS);
  return response.data;
};

export const moreInformation = async (request) => {
  const response = await api.post(endpoints.GENERATE_ANSWER, request);
  return response.data;
};

export const moreInformationChat = async (payload) => {
  const response = await api.post(endpoints.GENERATE_ANSWER_API, payload);
  return response.data;
};

export const getCategories = async () => {
  const response = await api.get(endpoints.GET_CATEGORIES);
  return response.data;
};

export const getEnums = async () => {
  const response = await api.get(endpoints.GET_ENUMS);
  return response.data;
};

export const getMetadata = async () => {
  const response = await api.get(endpoints.GET_METADATA);
  return response.data;
};

export const getEnvironment = async () => {
  const response = await api.get(endpoints.GET_ENVIRONMENT);
  return response.data;
};

export const getAppEnv = async () => {
  const response = await api.get(endpoints.GET_APP_ENV);
  return response.data;
};

export const uploadRequestFile = async (file) => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await api.post(
    endpoints.UPLOAD_REQUEST_FILE, // <-- add this key to endpoints.json
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    },
  );

  return response.data;
};

export const speechDetectV2 = async (audioContent) => {
  const response = await api.post(endpoints.SPEECH_DETECT_V2, {
    audioContent,
  });
  return response.data;
};
