import "@testing-library/jest-dom";
import { fireEvent, screen, act, waitFor } from "@testing-library/react";
import { renderWithProviders, MOCK_STATE_LOGGED_IN } from "#utils/test-utils";
import RequestDetails from "./RequestDetails";
import { deleteRequest, getRequestComments } from "../../services/requestServices";

let mockLocationState = { id: "123", subject: "Test Request" };
const mockNavigate = jest.fn();

jest.mock("react-router-dom", () => ({
  useLocation: () => ({ state: mockLocationState }),
  useNavigate: () => mockNavigate,
  useParams: () => ({ id: "123" }),
}));

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key) => key,
    i18n: { changeLanguage: jest.fn() },
  }),
}));

jest.mock("../../services/requestServices", () => ({
  getMyRequests: jest.fn(() => Promise.resolve({ body: [] })),
  getComments: jest.fn(() => Promise.resolve({ body: [] })),
  getRequestComments: jest.fn(() => Promise.resolve({ data: [] })),
  deleteRequest: jest.fn(() => Promise.resolve({})),
}));

jest.mock("./CommentsSection", () => (props) => (
  <div
    data-testid="comments-section"
    data-is-loading={String(props.isLoading)}
    data-has-load-error={String(props.hasLoadError)}
  >
    {JSON.stringify(props.comments)}
  </div>
));
jest.mock("./HelpingVolunteers", () => {
  const MockHelpingVolunteers = (props) => (
    <div data-testid="helping-volunteers">
      {props.findVolunteerMode && (
        <button onClick={() => props.onNotify([{ name: "Jordan Lee" }])}>
          Notify selected volunteers
        </button>
      )}
    </div>
  );
  MockHelpingVolunteers.propTypes = {
    findVolunteerMode: require("prop-types").bool,
    onNotify: require("prop-types").func,
  };
  return MockHelpingVolunteers;
});
jest.mock("./RequestDescription", () => () => (
  <div data-testid="request-description" />
));
jest.mock("../EmergencyContact/EmergencyContact", () => () => (
  <div data-testid="emergency-contact" />
));
let capturedOnClose = null;
jest.mock("../HelpRequest/HelpRequestForm", () => (props) => {
  capturedOnClose = props.onClose;
  return <div data-testid="help-request-form" />;
});
jest.mock("../../common/components/RequestButton/RequestButton", () => () => (
  <div data-testid="request-button" />
));
jest.mock("../../common/components/BreadCrumbs/breadcrumbUtils", () => ({
  createOrganizationsPageState: jest.fn(() => ({})),
}));

describe("RequestDetails - Tab Translation Tests", () => {
  beforeEach(() => {
    mockLocationState = { id: "123", subject: "Test Request" };
  });

  it("renders action buttons in the orange area on Details tab", () => {
    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    fireEvent.click(screen.getByText("DETAILS"));

    expect(
      screen.getByRole("button", { name: "CHANGE_VOLUNTEER" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "DELETE" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "EDIT" })).toBeInTheDocument();
  });

  it("renders lead volunteer as clickable with LEAD_VOLUNTEER label", async () => {
    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    expect(
      await screen.findByRole("button", { name: "Ethan Marshall" }),
    ).toBeInTheDocument();
    expect(screen.getByText("LEAD_VOLUNTEER")).toBeInTheDocument();
  });

  it("shows Find Volunteer only for requests opened from Steward review", async () => {
    mockLocationState = {
      id: "123",
      subject: "Test Request",
      sourceDashboard: "STEWARD",
      sourceTab: "reviewRequests",
    };

    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    fireEvent.click(screen.getByRole("button", { name: "FIND_VOLUNTEER" }));
    const alertSpy = jest.spyOn(window, "alert").mockImplementation(() => {});

    fireEvent.click(
      screen.getByRole("button", { name: "Notify selected volunteers" }),
    );

    expect(alertSpy).toHaveBeenCalledWith("VOLUNTEER_NOTIFICATION_UNAVAILABLE");
    alertSpy.mockRestore();

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByTestId("helping-volunteers")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Jordan Lee" }),
    ).not.toBeInTheDocument();
  });

  it("hides Find Volunteer for volunteer reassignment requests", () => {
    mockLocationState = {
      id: "123",
      subject: "Test Request",
      sourceDashboard: "STEWARD",
      sourceTab: "reviewRequests",
      status: "VOLUNTEER_REASSIGNMENT",
    };

    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    expect(
      screen.queryByRole("button", { name: "FIND_VOLUNTEER" }),
    ).not.toBeInTheDocument();
  });

  it("shows Find Volunteer when no volunteer was found", () => {
    mockLocationState = {
      id: "123",
      subject: "Test Request",
      sourceDashboard: "STEWARD",
      sourceTab: "reviewRequests",
      status: "VOLUNTEER_NOT_FOUND",
    };

    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    expect(
      screen.getByRole("button", { name: "FIND_VOLUNTEER" }),
    ).toBeInTheDocument();
  });

  it("does not show Find Volunteer for requests opened from other pages", () => {
    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    expect(
      screen.queryByRole("button", { name: "FIND_VOLUNTEER" }),
    ).not.toBeInTheDocument();
  });

  it("closes the find volunteer dialog with its Close button", async () => {
    mockLocationState = {
      id: "123",
      subject: "Test Request",
      sourceDashboard: "STEWARD",
      sourceTab: "reviewRequests",
    };

    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    fireEvent.click(screen.getByRole("button", { name: "FIND_VOLUNTEER" }));
    fireEvent.click(screen.getByRole("button", { name: "CLOSE" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("closes the find volunteer dialog when Escape is pressed", async () => {
    mockLocationState = {
      id: "123",
      subject: "Test Request",
      sourceDashboard: "STEWARD",
      sourceTab: "reviewRequests",
    };

    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    fireEvent.click(screen.getByRole("button", { name: "FIND_VOLUNTEER" }));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("shows actual beneficiary and creator names for beneficiary My Requests", () => {
    mockLocationState = {
      id: "123",
      subject: "Test Request",
      sourceTab: "myRequests",
      reqFname: "Ben",
      reqLname: "Person",
    };

    renderWithProviders(<RequestDetails />, {
      preloadedState: {
        auth: {
          user: {
            userDbId: "SID-123",
            given_name: "Chris",
            family_name: "Creator",
          },
        },
      },
    });

    expect(
      screen.getByRole("button", { name: "Ben Person" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Chris Creator" }),
    ).toBeInTheDocument();
  });
});

describe("RequestDetails - Edit onClose refreshes data", () => {
  beforeEach(() => {
    capturedOnClose = null;
    mockLocationState = { id: "123", subject: "Test Request" };
  });

  it("updates displayed subject after onClose receives updated data", async () => {
    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    expect(screen.getByText("Test Request")).toBeInTheDocument();

    fireEvent.click(screen.getByText("DETAILS"));
    fireEvent.click(screen.getByRole("button", { name: "EDIT" }));

    expect(screen.getByTestId("help-request-form")).toBeInTheDocument();
    expect(capturedOnClose).toBeTruthy();

    await act(async () => {
      capturedOnClose({
        requestSubject: "Updated Subject",
        requestDescription: "Updated description",
        requestPriority: { priority: "HIGH" },
        requestType: { type: "IN_PERSON" },
      });
    });

    await waitFor(() => {
      expect(screen.getByText("Updated Subject")).toBeInTheDocument();
    });
  });

  it("closes edit modal without updating data when onClose is called with no data", async () => {
    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    fireEvent.click(screen.getByText("DETAILS"));
    fireEvent.click(screen.getByRole("button", { name: "EDIT" }));

    expect(screen.getByTestId("help-request-form")).toBeInTheDocument();

    await act(async () => {
      capturedOnClose(undefined);
    });

    expect(screen.getByText("Test Request")).toBeInTheDocument();
    expect(screen.queryByTestId("help-request-form")).not.toBeInTheDocument();
  });
});

describe("RequestDetails - Delete dialog button order and behavior", () => {
  beforeEach(() => {
    mockLocationState = {
      id: "123",
      subject: "Test Request",
      creatorId: "creator-456",
    };
  });

  it("opens the delete dialog and shows Delete before Cancel", () => {
    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    fireEvent.click(screen.getByText("DETAILS"));
    fireEvent.click(screen.getByRole("button", { name: "DELETE" }));

    const deleteActionButton = screen.getByRole("button", {
      name: "DELETE_ACTION",
    });
    const cancelButton = screen.getByRole("button", { name: "CANCEL" });

    expect(screen.getByText("DELETE_REQUEST")).toBeInTheDocument();
    expect(deleteActionButton).toBeInTheDocument();
    expect(cancelButton).toBeInTheDocument();
    expect(
      deleteActionButton.compareDocumentPosition(cancelButton) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("disables Delete until a reason is entered, then enables it", () => {
    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    fireEvent.click(screen.getByText("DETAILS"));
    fireEvent.click(screen.getByRole("button", { name: "DELETE" }));

    const deleteActionButton = screen.getByRole("button", {
      name: "DELETE_ACTION",
    });
    expect(deleteActionButton).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText("REASON"), {
      target: { value: "No longer needed" },
    });

    expect(deleteActionButton).not.toBeDisabled();
  });

  it("Cancel closes the delete dialog", async () => {
    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    fireEvent.click(screen.getByText("DETAILS"));
    fireEvent.click(screen.getByRole("button", { name: "DELETE" }));

    expect(
      screen.getByRole("button", { name: "DELETE_ACTION" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "CANCEL" }));

    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "DELETE_ACTION" }),
      ).not.toBeInTheDocument();
    });
  });
  it("deletes request and navigates to dashboard with success message", async () => {
    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    fireEvent.click(screen.getByText("DETAILS"));
    fireEvent.click(screen.getByRole("button", { name: "DELETE" }));

    fireEvent.change(screen.getByPlaceholderText("REASON"), {
      target: { value: "No longer needed" },
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "DELETE_ACTION",
      }),
    );

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith("/dashboard", {
        state: {
          successMessage: "Request #123 is deleted successfully",
        },
      });
    });
  });
  it("uses creatorId as requesterId when deleting from All Requests", async () => {
    mockLocationState = {
      id: "123",
      subject: "Test Request",
      creatorId: "creator-456",
    };

    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    fireEvent.click(screen.getByText("DETAILS"));
    fireEvent.click(screen.getByRole("button", { name: "DELETE" }));

    fireEvent.change(screen.getByPlaceholderText("REASON"), {
      target: { value: "Duplicate request" },
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "DELETE_ACTION",
      }),
    );

    await waitFor(() => {
      expect(deleteRequest).toHaveBeenCalledWith({
        requestId: "123",
        creatorId: "creator-456",
        deletionReason: "Duplicate request",
      });
    });
  });
});

describe("RequestDetails - Change Volunteer dialog button order and behavior", () => {
  beforeEach(() => {
    mockLocationState = { id: "123", subject: "Test Request" };
  });

  it("opens the change volunteer dialog and shows Save before Cancel", () => {
    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    fireEvent.click(screen.getByText("DETAILS"));
    fireEvent.click(screen.getByRole("button", { name: "CHANGE_VOLUNTEER" }));

    const saveButton = screen.getByRole("button", { name: "SAVE" });
    const cancelButton = screen.getByRole("button", { name: "CANCEL" });

    expect(saveButton).toBeInTheDocument();
    expect(cancelButton).toBeInTheDocument();
    expect(
      saveButton.compareDocumentPosition(cancelButton) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("disables Save until a reason is entered, then enables it", () => {
    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    fireEvent.click(screen.getByText("DETAILS"));
    fireEvent.click(screen.getByRole("button", { name: "CHANGE_VOLUNTEER" }));

    const saveButton = screen.getByRole("button", { name: "SAVE" });
    expect(saveButton).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText("REASON"), {
      target: { value: "Volunteer unavailable" },
    });

    expect(saveButton).not.toBeDisabled();
  });
});

it("Cancel closes the change volunteer dialog", async () => {
  renderWithProviders(<RequestDetails />, {
    preloadedState: MOCK_STATE_LOGGED_IN,
  });

  fireEvent.click(screen.getByText("DETAILS"));
  fireEvent.click(screen.getByRole("button", { name: "CHANGE_VOLUNTEER" }));

  expect(screen.getByRole("button", { name: "SAVE" })).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "CANCEL" }));

  await waitFor(() => {
    expect(
      screen.queryByRole("button", { name: "SAVE" }),
    ).not.toBeInTheDocument();
  });
});

describe("RequestDetails request comments list", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLocationState = { id: "123", subject: "Test Request" };
  });

  it("loads and normalizes comments for the current request", async () => {
    getRequestComments.mockResolvedValueOnce({
      data: {
        comments: [
          {
            commentId: "comment-1",
            requesterName: "Ravi Kumar",
            comment: "Thank you for the help.",
            createdAt: "2026-12-12T10:00:00Z",
          },
          {
            id: "comment-2",
            name: "Maya Patel",
            message: "A second comment.",
            date: "2026-12-12T11:00:00Z",
          },
        ],
      },
    });

    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    await waitFor(() => {
      expect(getRequestComments).toHaveBeenCalledWith({
        requesterId: "SID-00-000-001",
        requestId: "123",
      });
      expect(screen.getByTestId("comments-section")).toHaveTextContent(
        '"message":"Thank you for the help."',
      );
      expect(screen.getByTestId("comments-section")).toHaveTextContent(
        '"name":"Maya Patel"',
      );
    });

    expect(screen.getByTestId("comments-section")).toHaveAttribute(
      "data-has-load-error",
      "false",
    );
  });

  it("shows a loading state until the comments request finishes", async () => {
    let resolveRequest;
    getRequestComments.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRequest = resolve;
      }),
    );

    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    await waitFor(() => {
      expect(screen.getByTestId("comments-section")).toHaveAttribute(
        "data-is-loading",
        "true",
      );
    });

    await act(async () => resolveRequest({ data: [] }));

    await waitFor(() => {
      expect(screen.getByTestId("comments-section")).toHaveAttribute(
        "data-is-loading",
        "false",
      );
    });
  });

  it("shows the translated error state when loading comments fails", async () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    getRequestComments.mockRejectedValueOnce(new Error("Network error"));

    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    await waitFor(() => {
      expect(screen.getByTestId("comments-section")).toHaveAttribute(
        "data-has-load-error",
        "true",
      );
    });

    errorSpy.mockRestore();
  });

  it("shows an error when the comments API reports an unsuccessful response", async () => {
    getRequestComments.mockResolvedValueOnce({ success: false });

    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    await waitFor(() => {
      expect(screen.getByTestId("comments-section")).toHaveAttribute(
        "data-has-load-error",
        "true",
      );
    });
  });

  it("shows the error state when requester identity is unavailable", async () => {
    renderWithProviders(<RequestDetails />, {
      preloadedState: { auth: { user: {} } },
    });

    await waitFor(() => {
      expect(screen.getByTestId("comments-section")).toHaveAttribute(
        "data-has-load-error",
        "true",
      );
    });
    expect(getRequestComments).not.toHaveBeenCalled();
  });
});

describe("RequestDetails - Resolve beneficiary request", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLocationState = {
      id: "123",
      subject: "Test Request",
      sourceTab: "myRequests",
      status: "IN_PROGRESS",
    };
  });

  it("marks the request Resolved in the UI and hides the action", () => {
    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    fireEvent.click(screen.getByText("DETAILS"));
    fireEvent.click(
      screen.getByRole("button", { name: "enums:requestStatus.RESOLVED" }),
    );

    expect(
      screen.queryByRole("button", {
        name: "enums:requestStatus.RESOLVED",
      }),
    ).not.toBeInTheDocument();
  });

  it("does not show the resolve action for an already resolved request", () => {
    mockLocationState = {
      ...mockLocationState,
      status: "RESOLVED",
    };

    renderWithProviders(<RequestDetails />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });
    fireEvent.click(screen.getByText("DETAILS"));

    expect(
      screen.queryByRole("button", {
        name: "enums:requestStatus.RESOLVED",
      }),
    ).not.toBeInTheDocument();
  });
});
