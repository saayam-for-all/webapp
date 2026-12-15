import api from "./api";
import {
  moreInformationChat,
  moreInformation,
  generateSubject,
  getAdditionalFields,
  getAllPaginatedRequests,
  getManagedRequests,
  getMyRequests,
  updateRequest,
  getEmergencyContactInfo,
  addRequestComment,
  getRequestComments,
  updateRequestComment,
  deleteRequestComment,
} from "./requestServices";

jest.mock("./api");

describe("requestServices", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("updateRequest", () => {
    it("calls PUT to UPDATE_HELP_REQUEST with payload and returns data", async () => {
      const mockData = { success: true };
      api.put.mockResolvedValue({ data: mockData });

      const payload = { id: "123", requestSubject: "Help" };
      const result = await updateRequest(payload);

      expect(api.put).toHaveBeenCalledWith(
        "v1/request/updateHelpRequest",
        payload,
      );
      expect(result).toEqual(mockData);
    });

    it("propagates errors from api", async () => {
      api.put.mockRejectedValue(new Error("Network error"));
      await expect(updateRequest({})).rejects.toThrow("Network error");
    });
  });

  describe("request comments", () => {
    const requesterId = "SID-00-000-000-000-000-008";
    const requestId = "REQ-000-000-000-0697";

    it("getRequestComments posts to the list endpoint and returns data", async () => {
      const mockData = { success: true, data: [] };
      api.post.mockResolvedValue({ data: mockData });

      const payload = { requesterId, requestId };
      const result = await getRequestComments(payload);

      expect(api.post).toHaveBeenCalledWith(
        "v1/request/comments/list",
        payload,
      );
      expect(result).toEqual(mockData);
    });

    it("addRequestComment posts the comment and returns data", async () => {
      const mockData = { success: true, statusCode: 201 };
      api.post.mockResolvedValue({ data: mockData });

      const payload = { requesterId, requestId, comment: "Test comment" };
      const result = await addRequestComment(payload);

      expect(api.post).toHaveBeenCalledWith("v1/request/comments/", payload);
      expect(result).toEqual(mockData);
    });

    it("updateRequestComment puts the updated comment and returns data", async () => {
      const mockData = { success: true, statusCode: 200 };
      api.put.mockResolvedValue({ data: mockData });

      const payload = { requesterId, commentId: 2, comment: "Updated comment" };
      const result = await updateRequestComment(payload);

      expect(api.put).toHaveBeenCalledWith("v1/request/comments/", payload);
      expect(result).toEqual(mockData);
    });

    it("deleteRequestComment sends the payload as the delete body", async () => {
      const mockData = { success: true, statusCode: 200 };
      api.delete.mockResolvedValue({ data: mockData });

      const payload = { requesterId, commentId: 2 };
      const result = await deleteRequestComment(payload);

      expect(api.delete).toHaveBeenCalledWith("v1/request/comments/", {
        data: payload,
      });
      expect(result).toEqual(mockData);
    });

    it("propagates errors from api", async () => {
      api.post.mockRejectedValue(new Error("Network error"));
      await expect(getRequestComments({})).rejects.toThrow("Network error");
    });
  });

  describe("getAdditionalFields", () => {
    it("posts the request and requester IDs and returns the response data", async () => {
      const mockData = {
        success: true,
        data: { "1.1.C": "4" },
      };
      api.post.mockResolvedValue({ data: mockData });

      const payload = {
        requestId: "REQ-00-000-000-0467",
        requesterId: "SID-00-000-003-161",
      };
      const result = await getAdditionalFields(payload);

      expect(api.post).toHaveBeenCalledWith(
        "v1/request/getAdditionalFields",
        payload,
      );
      expect(result).toEqual(mockData);
    });
  });

  describe("moreInformationChat", () => {
    it("calls POST to GENERATE_ANSWER_API with payload and returns data", async () => {
      const mockData = { body: { answer: "Here is your answer." } };
      api.post.mockResolvedValue({ data: mockData });

      const payload = {
        category_id: "6.5",
        subject: "Test",
        description: "Test description",
      };
      const result = await moreInformationChat(payload);

      expect(api.post).toHaveBeenCalledWith(
        "v1/genai/generate_answer_api",
        payload,
      );
      expect(result).toEqual(mockData);
    });

    it("propagates errors from api", async () => {
      api.post.mockRejectedValue(new Error("Network error"));

      await expect(moreInformationChat({ category_id: "1.1" })).rejects.toThrow(
        "Network error",
      );
    });
  });

  describe("generateSubject", () => {
    it("calls POST to generate_subject_api with description and returns data", async () => {
      const mockData = {
        body: {
          subject: "Grocery Pickup Help",
          max_length: 70,
          description_length: 60,
        },
      };
      api.post.mockResolvedValue({ data: mockData });

      const result = await generateSubject(
        "I need help picking up groceries from the store.",
      );

      expect(api.post).toHaveBeenCalledWith("v1/genai/generate_subject_api", {
        description: "I need help picking up groceries from the store.",
      });
      expect(result).toEqual(mockData);
    });

    it("propagates errors from api", async () => {
      api.post.mockRejectedValue(new Error("Network error"));
      await expect(generateSubject("some description")).rejects.toThrow(
        "Network error",
      );
    });
  });

  describe("moreInformation", () => {
    it("calls POST to GENERATE_ANSWER with request and returns data", async () => {
      const mockData = { body: { answer: "Initial response." } };
      api.post.mockResolvedValue({ data: mockData });

      const request = { subject: "Test" };
      const result = await moreInformation(request);

      expect(api.post).toHaveBeenCalledWith(
        "v1/genai/generate_answer",
        request,
      );
      expect(result).toEqual(mockData);
    });
  });

  describe("getMyRequests", () => {
    it("calls POST to help-requests with userId, page, and size", async () => {
      const mockData = {
        data: { content: [{ requestId: "REQ-1" }], totalPages: 1 },
      };
      api.post.mockResolvedValue({ data: mockData });

      const payload = { userId: "SID-00-000-003-016", page: 0, size: 10 };
      const result = await getMyRequests(payload);

      expect(api.post).toHaveBeenCalledWith(
        "v1/request/help-requests",
        payload,
      );
      expect(result).toEqual(mockData);
    });

    it("propagates errors from api", async () => {
      api.post.mockRejectedValue(new Error("Network error"));

      await expect(
        getMyRequests({ userId: "SID-1", page: 0, size: 5 }),
      ).rejects.toThrow("Network error");
    });
  });

  describe("getAllPaginatedRequests", () => {
    it("calls GET with default params (page=0, size=10) and returns data", async () => {
      const mockData = { body: { requests: [{ id: 1 }] } };
      api.get.mockResolvedValue({ data: mockData });

      const result = await getAllPaginatedRequests();

      expect(api.get).toHaveBeenCalledWith("v1/request/help-requests", {
        params: { page: 0, size: 10 },
      });
      expect(result).toEqual(mockData);
    });

    it("calls GET with custom page/size params", async () => {
      const mockData = { body: { requests: [{ id: 2 }] } };
      api.get.mockResolvedValue({ data: mockData });

      const result = await getAllPaginatedRequests({ page: 3, size: 25 });

      expect(api.get).toHaveBeenCalledWith("v1/request/help-requests", {
        params: { page: 3, size: 25 },
      });
      expect(result).toEqual(mockData);
    });

    it("shares an in-flight request for the same page and size", async () => {
      const mockData = { data: { content: [{ requestId: "REQ-1" }] } };
      let resolveRequest;
      api.get.mockReturnValue(
        new Promise((resolve) => {
          resolveRequest = resolve;
        }),
      );

      const firstRequest = getAllPaginatedRequests({ page: 0, size: 5 });
      const secondRequest = getAllPaginatedRequests({ page: 0, size: 5 });

      expect(api.get).toHaveBeenCalledTimes(1);

      resolveRequest({ data: mockData });
      await expect(Promise.all([firstRequest, secondRequest])).resolves.toEqual(
        [mockData, mockData],
      );
    });

    it("propagates errors from api", async () => {
      api.get.mockRejectedValue(new Error("Network error"));

      await expect(getAllPaginatedRequests()).rejects.toThrow("Network error");
    });
  });

  describe("getEmergencyContactInfo", () => {
    it("calls API without params when none are provided", async () => {
      api.get.mockResolvedValue({ data: { country: "US" } });
      const result = await getEmergencyContactInfo();
      expect(api.get).toHaveBeenCalledWith(expect.any(String), {
        params: undefined,
      });
      expect(result).toEqual({ country: "US" });
    });

    it("calls API with lat and lng params", async () => {
      api.get.mockResolvedValue({ data: { country: "DE" } });
      await getEmergencyContactInfo({ lat: 50.0, lng: 8.5 });
      expect(api.get).toHaveBeenCalledWith(expect.any(String), {
        params: { lat: 50.0, lng: 8.5 },
      });
    });

    it("calls API with country param", async () => {
      api.get.mockResolvedValue({ data: { country: "CZ" } });
      await getEmergencyContactInfo({ country: "CZ" });
      expect(api.get).toHaveBeenCalledWith(expect.any(String), {
        params: { country: "CZ" },
      });
    });

    it("calls API with both coordinates and country", async () => {
      api.get.mockResolvedValue({ data: { country: "IN" } });
      await getEmergencyContactInfo({ lat: 12.9, lng: 77.5, country: "IN" });
      expect(api.get).toHaveBeenCalledWith(expect.any(String), {
        params: { lat: 12.9, lng: 77.5, country: "IN" },
      });
    });
  });

  describe("getEmergencyContactInfo", () => {
    it("calls API without params when none are provided", async () => {
      api.get.mockResolvedValue({ data: { country: "US" } });
      const result = await getEmergencyContactInfo();
      expect(api.get).toHaveBeenCalledWith(expect.any(String), {
        params: undefined,
      });
      expect(result).toEqual({ country: "US" });
    });

    it("calls API with lat and lng params", async () => {
      api.get.mockResolvedValue({ data: { country: "DE" } });
      await getEmergencyContactInfo({ lat: 50.0, lng: 8.5 });
      expect(api.get).toHaveBeenCalledWith(expect.any(String), {
        params: { lat: 50.0, lng: 8.5 },
      });
    });

    it("calls API with country param", async () => {
      api.get.mockResolvedValue({ data: { country: "CZ" } });
      await getEmergencyContactInfo({ country: "CZ" });
      expect(api.get).toHaveBeenCalledWith(expect.any(String), {
        params: { country: "CZ" },
      });
    });

    it("calls API with both coordinates and country", async () => {
      api.get.mockResolvedValue({ data: { country: "IN" } });
      await getEmergencyContactInfo({ lat: 12.9, lng: 77.5, country: "IN" });
      expect(api.get).toHaveBeenCalledWith(expect.any(String), {
        params: { lat: 12.9, lng: 77.5, country: "IN" },
      });
    });
  });
  describe("getManagedRequests", () => {
    it("fetches requests for a volunteer with correct pagination", async () => {
      // Arrange
      const mockData = {
        content: [{ requestId: "REQ-123" }],
        totalPages: 1,
      };

      api.get.mockResolvedValue({ data: mockData });

      // Act
      const result = await getManagedRequests({
        volunteerId: "SID-123",
        page: 0,
        size: 10,
      });

      // Assert
      expect(api.get).toHaveBeenCalledWith(expect.stringContaining("SID-123"), {
        params: { page: 0, size: 10 },
      });

      expect(result).toEqual(mockData);
    });
    it("uses default pagination when page and size are not provided", async () => {
      // Arrange
      const mockData = {
        content: [{ requestId: "REQ-456" }],
        totalPages: 1,
      };

      api.get.mockResolvedValue({ data: mockData });

      // Act
      const result = await getManagedRequests({
        volunteerId: "SID-456",
      });

      // Assert
      expect(api.get).toHaveBeenCalledWith(expect.stringContaining("SID-456"), {
        params: { page: 0, size: 10 },
      });

      expect(result).toEqual(mockData);
    });
  });
});
