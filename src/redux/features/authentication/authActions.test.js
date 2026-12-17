import { checkAuthStatus, forgotPassword, logout } from "./authActions";
import {
  loginRequest,
  loginSuccess,
  loginFailure,
  logoutSuccess,
  resetPasswordRequest,
  resetPasswordFailure,
} from "./authSlice";

// Mock all external dependencies
jest.mock("aws-amplify/auth", () => ({
  getCurrentUser: jest.fn(),
  fetchUserAttributes: jest.fn(),
  fetchAuthSession: jest.fn(),
  signOut: jest.fn(),
  resetPassword: jest.fn(),
}));

jest.mock("../../../services/requestServices", () => ({
  getEnums: jest.fn(),
  getCategories: jest.fn(),
  getEnvironment: jest.fn(),
  getAppEnv: jest.fn(),
  getMetadata: jest.fn(),
}));

jest.mock("../../../services/volunteerServices", () => ({
  getUserId: jest.fn(),
}));

jest.mock("../../../common/i18n/utils", () => ({
  changeUiLanguage: jest.fn(),
  returnDefaultLanguage: jest.fn(),
}));

jest.mock("../help_request/requestActions", () => ({
  loadCategories: jest.fn((categories) => ({
    type: "LOAD_CATEGORIES",
    payload: categories,
  })),
}));

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};

Object.defineProperty(window, "localStorage", {
  value: localStorageMock,
});

describe("authActions", () => {
  let dispatch;

  beforeEach(() => {
    jest.clearAllMocks();
    dispatch = jest.fn();
  });

  describe("checkAuthStatus", () => {
    const mockUserAttributes = {
      email: "test@example.com",
      family_name: "Doe",
      given_name: "John",
      phone_number: "+1234567890",
      "custom:Country": "US",
    };

    const mockSession = {
      tokens: {
        accessToken: {
          payload: {
            "cognito:groups": ["users"],
          },
        },
        idToken: {
          toString: () => "mock-id-token",
        },
      },
    };

    beforeEach(() => {
      const {
        getCurrentUser,
        fetchUserAttributes,
        fetchAuthSession,
      } = require("aws-amplify/auth");

      const {
        getEnums,
        getCategories,
        getEnvironment,
        getAppEnv,
        getMetadata,
      } = require("../../../services/requestServices");

      const { getUserId } = require("../../../services/volunteerServices");

      getCurrentUser.mockResolvedValue({ userId: "user-123" });
      fetchUserAttributes.mockResolvedValue(mockUserAttributes);
      fetchAuthSession.mockResolvedValue(mockSession);

      getEnums.mockResolvedValue({ enum1: "value1" });
      getCategories.mockResolvedValue([
        {
          catId: "1",
          catName: "Category 1",
        },
      ]);

      getEnvironment.mockResolvedValue({
        environment: "test",
      });

      getAppEnv.mockResolvedValue({
        notification_interval_ms: 300000,
        spatial_interval_ms: 300000,
        min_distance_meters: 50,
      });

      getMetadata.mockResolvedValue({
        body: {
          key: "value",
        },
      });

      getUserId.mockResolvedValue({
        data: {
          user_id: "SID-00-000-001",
        },
      });
    });

    it("stores geospatial values returned by getAppEnv", async () => {
      const { getAppEnv } = require("../../../services/requestServices");

      getAppEnv.mockResolvedValue({
        notification_interval_ms: 300000,
        spatial_interval_ms: 600000,
        min_distance_meters: 100,
      });

      await checkAuthStatus()(dispatch);

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        "spatial_interval_ms",
        JSON.stringify(600000),
      );

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        "min_distance_meters",
        JSON.stringify(100),
      );

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        "notification_interval_ms",
        JSON.stringify(300000),
      );
    });

    it("supports geospatial values inside the API body", async () => {
      const { getAppEnv } = require("../../../services/requestServices");

      getAppEnv.mockResolvedValue({
        body: {
          notification_interval_ms: 300000,
          spatial_interval_ms: 900000,
          min_distance_meters: 150,
        },
      });

      await checkAuthStatus()(dispatch);

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        "spatial_interval_ms",
        JSON.stringify(900000),
      );

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        "min_distance_meters",
        JSON.stringify(150),
      );
    });

    it("stores fallback geospatial values when getAppEnv fails", async () => {
      const { getAppEnv } = require("../../../services/requestServices");

      getAppEnv.mockRejectedValue(new Error("App environment API failed"));

      await checkAuthStatus()(dispatch);

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        "spatial_interval_ms",
        JSON.stringify(300000),
      );

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        "min_distance_meters",
        JSON.stringify(50),
      );
    });

    it("uses fallback values when getAppEnv returns invalid geospatial values", async () => {
      const { getAppEnv } = require("../../../services/requestServices");

      getAppEnv.mockResolvedValue({
        notification_interval_ms: 300000,
        spatial_interval_ms: 0,
        min_distance_meters: -10,
      });

      await checkAuthStatus()(dispatch);

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        "spatial_interval_ms",
        JSON.stringify(300000),
      );

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        "min_distance_meters",
        JSON.stringify(50),
      );
    });

    it("passes email and countryCode from custom:Country to getUserId and stores userDbId and is_eu", async () => {
      const { fetchUserAttributes } = require("aws-amplify/auth");
      const { getUserId } = require("../../../services/volunteerServices");

      fetchUserAttributes.mockResolvedValue({
        ...mockUserAttributes,
        email: "testeu-user@testeu1234.com",
        "custom:Country": "CH",
      });

      getUserId.mockResolvedValue({
        data: {
          user_id: "SID-EU-000-001",
          is_eu: true,
        },
      });

      await checkAuthStatus()(dispatch);

      expect(getUserId).toHaveBeenCalledWith(
        "testeu-user@testeu1234.com",
        "CH",
      );
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        "userDbId",
        "SID-EU-000-001",
      );
      expect(localStorageMock.setItem).toHaveBeenCalledWith("is_eu", "true");
      expect(dispatch).toHaveBeenCalledWith(
        loginSuccess({
          user: expect.objectContaining({
            userDbId: "SID-EU-000-001",
            is_eu: true,
          }),
        }),
      );
    });

    it("passes empty countryCode for social media logins without country info and stores is_eu false", async () => {
      const { fetchUserAttributes } = require("aws-amplify/auth");
      const { getUserId } = require("../../../services/volunteerServices");

      fetchUserAttributes.mockResolvedValue({
        email: "test11-user@yahoo.com",
        given_name: "Social",
        family_name: "User",
      });

      getUserId.mockResolvedValue({
        user_id: "SID-US-000-009",
        is_eu: false,
      });

      await checkAuthStatus()(dispatch);

      expect(getUserId).toHaveBeenCalledWith("test11-user@yahoo.com", "");
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        "userDbId",
        "SID-US-000-009",
      );
      expect(localStorageMock.setItem).toHaveBeenCalledWith("is_eu", "false");
      expect(dispatch).toHaveBeenCalledWith(
        loginSuccess({
          user: expect.objectContaining({
            userDbId: "SID-US-000-009",
            is_eu: false,
          }),
        }),
      );
    });

    it("extracts userDbId and is_eu when GetUserByEmailCountry returns data as an array", async () => {
      const { fetchUserAttributes } = require("aws-amplify/auth");
      const { getUserId } = require("../../../services/volunteerServices");

      fetchUserAttributes.mockResolvedValue({
        ...mockUserAttributes,
        email: "monesh6302@gmail.com",
        "custom:Country": "US",
      });

      getUserId.mockResolvedValue({
        success: true,
        statusCode: 200,
        data: [
          {
            is_eu: false,
            id: "SID-00-000-000-000-000-290",
            emailAddress: "monesh6302@gmail.com",
          },
          {
            is_eu: false,
            id: "SID-00-000-000-000-000-344",
            emailAddress: "monesh6302@gmail.com",
          },
        ],
      });

      await checkAuthStatus()(dispatch);

      expect(getUserId).toHaveBeenCalledWith("monesh6302@gmail.com", "US");
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        "userDbId",
        "SID-00-000-000-000-000-290",
      );
      expect(localStorageMock.setItem).toHaveBeenCalledWith("is_eu", "false");
      expect(dispatch).toHaveBeenCalledWith(
        loginSuccess({
          user: expect.objectContaining({
            userDbId: "SID-00-000-000-000-000-290",
            is_eu: false,
          }),
        }),
      );
    });

    it("handles empty data array from GetUserByEmailCountry gracefully", async () => {
      const { getUserId } = require("../../../services/volunteerServices");

      getUserId.mockResolvedValue({
        success: true,
        statusCode: 200,
        data: [],
      });

      await checkAuthStatus()(dispatch);

      expect(localStorageMock.setItem).not.toHaveBeenCalledWith(
        "userDbId",
        expect.anything(),
      );
      expect(localStorageMock.setItem).not.toHaveBeenCalledWith(
        "is_eu",
        expect.anything(),
      );
    });

    it("only reads countryCode from custom:Country and ignores zoneinfo", async () => {
      const { fetchUserAttributes } = require("aws-amplify/auth");
      const { getUserId } = require("../../../services/volunteerServices");

      fetchUserAttributes.mockResolvedValue({
        email: "switzerland@example.com",
        zoneinfo: "Switzerland",
      });

      getUserId.mockResolvedValue({
        data: [
          {
            id: "SID-US-000-002",
            is_eu: false,
          },
        ],
      });

      await checkAuthStatus()(dispatch);

      expect(getUserId).toHaveBeenCalledWith("switzerland@example.com", "");
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        "userDbId",
        "SID-US-000-002",
      );
      expect(localStorageMock.setItem).toHaveBeenCalledWith("is_eu", "false");
    });

    it("stores userDbId in localStorage when getUserId returns user_id", async () => {
      const { getUserId } = require("../../../services/volunteerServices");

      getUserId.mockResolvedValue({
        data: {
          user_id: "SID-00-000-002-622",
        },
      });

      await checkAuthStatus()(dispatch);

      expect(getUserId).toHaveBeenCalledWith("test@example.com", "US");
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        "userDbId",
        "SID-00-000-002-622",
      );
      expect(localStorageMock.setItem).not.toHaveBeenCalledWith(
        "is_eu",
        expect.anything(),
      );
    });

    it("falls back to data.id when data.user_id is not present", async () => {
      const { getUserId } = require("../../../services/volunteerServices");

      getUserId.mockResolvedValue({
        data: {
          id: "SID-00-000-001",
        },
      });

      await checkAuthStatus()(dispatch);

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        "userDbId",
        "SID-00-000-001",
      );
    });

    it("does not store userDbId in localStorage when getUserId returns null", async () => {
      const { getUserId } = require("../../../services/volunteerServices");

      getUserId.mockResolvedValue({
        data: {
          user_id: null,
        },
      });

      await checkAuthStatus()(dispatch);

      expect(localStorageMock.setItem).not.toHaveBeenCalledWith(
        "userDbId",
        expect.anything(),
      );
    });

    it("does not store userDbId when getUserId throws error", async () => {
      const { getUserId } = require("../../../services/volunteerServices");

      getUserId.mockRejectedValue(new Error("User not found"));

      await checkAuthStatus()(dispatch);

      expect(localStorageMock.setItem).not.toHaveBeenCalledWith(
        "userDbId",
        expect.anything(),
      );

      expect(dispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          type: loginSuccess.type,
        }),
      );
    });

    it("dispatches loginRequest at start", async () => {
      await checkAuthStatus()(dispatch);

      expect(dispatch).toHaveBeenCalledWith(loginRequest());
    });

    it("dispatches loginSuccess with the auth fields consumed by the app", async () => {
      const { getUserId } = require("../../../services/volunteerServices");
      getUserId.mockResolvedValue({ data: { user_id: "SID-00-000-001" } });

      await checkAuthStatus()(dispatch);

      expect(dispatch).toHaveBeenCalledWith(
        loginSuccess({
          user: expect.objectContaining({
            userId: "user-123",
            email: "test@example.com",
            family_name: "Doe",
            given_name: "John",
            phone_number: "+1234567890",
            "custom:Country": "US",
            zoneinfo: "US",
            attributes: mockUserAttributes,
            groups: ["users"],
            cognitoGroups: ["users"],
            userDbId: "SID-00-000-001",
          }),
        }),
      );
    });
  });

  describe("logout", () => {
    beforeEach(() => {
      const { signOut, fetchAuthSession } = require("aws-amplify/auth");
      signOut.mockResolvedValue({});
      fetchAuthSession.mockResolvedValue({});
      window.sessionStorage.clear();
    });

    it("removes userDbId and is_eu from localStorage on logout", async () => {
      await logout()(dispatch);

      expect(localStorageMock.removeItem).toHaveBeenCalledWith("userDbId");
      expect(localStorageMock.removeItem).toHaveBeenCalledWith("is_eu");
    });

    it("dispatches logoutSuccess after successful logout", async () => {
      await logout()(dispatch);

      expect(dispatch).toHaveBeenCalledWith(logoutSuccess());
    });

    it("flags a pending LinkedIn logout for LinkedIn users", async () => {
      const { fetchAuthSession } = require("aws-amplify/auth");
      fetchAuthSession.mockResolvedValue({
        tokens: {
          idToken: { payload: { identities: [{ providerName: "LinkedIn" }] } },
        },
      });

      await logout()(dispatch);

      expect(window.sessionStorage.getItem("pendingLinkedInLogout")).toBe(
        "auth0",
      );
    });

    it("does not flag a LinkedIn logout for non-LinkedIn users", async () => {
      const { fetchAuthSession } = require("aws-amplify/auth");
      fetchAuthSession.mockResolvedValue({
        tokens: {
          idToken: { payload: { identities: [{ providerName: "Google" }] } },
        },
      });

      await logout()(dispatch);

      expect(window.sessionStorage.getItem("pendingLinkedInLogout")).toBeNull();
    });

    it("dispatches loginFailure when logout throws error", async () => {
      const { signOut } = require("aws-amplify/auth");
      signOut.mockRejectedValue(new Error("Logout failed"));

      await logout()(dispatch);

      expect(dispatch).toHaveBeenCalledWith(loginFailure("Logout failed"));
    });
  });

  describe("forgotPassword", () => {
    it("dispatches resetPasswordRequest and returns rateLimited false on success", async () => {
      const { resetPassword } = require("aws-amplify/auth");
      resetPassword.mockResolvedValue({});

      const result = await forgotPassword("user@example.com")(dispatch);

      expect(dispatch).toHaveBeenCalledWith(resetPasswordRequest());
      expect(resetPassword).toHaveBeenCalledWith({
        username: "user@example.com",
      });
      expect(result).toEqual({ rateLimited: false });
    });

    it("returns rateLimited false without dispatching resetPasswordFailure for non-rate-limit errors", async () => {
      const { resetPassword } = require("aws-amplify/auth");
      const err = new Error("User does not exist");
      err.name = "UserNotFoundException";
      resetPassword.mockRejectedValue(err);

      const result = await forgotPassword("unknown@example.com")(dispatch);

      expect(dispatch).toHaveBeenCalledWith(resetPasswordRequest());
      expect(dispatch).not.toHaveBeenCalledWith(
        resetPasswordFailure(expect.anything()),
      );
      expect(result).toEqual({ rateLimited: false });
    });

    it("returns rateLimited true for LimitExceededException and TooManyRequestsException", async () => {
      const { resetPassword } = require("aws-amplify/auth");

      const limitErr = new Error("Attempt limit exceeded");
      limitErr.name = "LimitExceededException";
      resetPassword.mockRejectedValueOnce(limitErr);

      expect(await forgotPassword("user@example.com")(dispatch)).toEqual({
        rateLimited: true,
      });

      const tooManyErr = new Error("Too many requests");
      tooManyErr.code = "TooManyRequestsException";
      resetPassword.mockRejectedValueOnce(tooManyErr);

      expect(await forgotPassword("user@example.com")(dispatch)).toEqual({
        rateLimited: true,
      });
    });
  });
});
