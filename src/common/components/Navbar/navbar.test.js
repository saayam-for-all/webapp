import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "#utils/test-utils";
import {
  MOCK_STATE_LOGGED_IN,
  MOCK_STATE_LOGGED_OUT,
} from "#utils/test-utils.jsx";
import {
  loginSuccess,
  logoutSuccess,
} from "../../../redux/features/authentication/authSlice";
import Navbar from "./Navbar";

const mockNavigate = jest.fn();
let mockLocation;

jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => mockNavigate,
  useLocation: () => mockLocation,
}));

beforeEach(() => {
  mockNavigate.mockClear();
  mockLocation = { pathname: "/", state: null };
  localStorage.clear();
});

beforeAll(() => {
  if (!global.crypto) global.crypto = {};
  global.crypto.randomUUID = () => "mock-uuid";
});

jest.mock("../../../redux/features/authentication/authActions", () => ({
  logout: jest.fn(),
}));

jest.mock("../../../services/requestServices", () => ({
  GET_NOTIFICATION_COUNT: jest.fn().mockResolvedValue({ count: 0 }),
  GET_NOTIFICATIONS: jest.fn().mockResolvedValue({ notifications: [] }),
}));

jest.mock("../../../services/volunteerServices", () => ({
  fetchProfileImage: jest.fn().mockResolvedValue(null),
  GET_NOTIFICATION_COUNT: jest.fn().mockResolvedValue({
    data: { newNotificationsCount: 0 },
  }),
}));

describe("Navbar", () => {
  it("renders correctly when user is logged in", () => {
    const tree = renderWithProviders(<Navbar />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });
    expect(tree).toMatchSnapshot();
  });

  it("renders correctly when user is logged out", () => {
    const tree = renderWithProviders(<Navbar />, {
      preloadedState: MOCK_STATE_LOGGED_OUT,
    });
    expect(tree).toMatchSnapshot();
  });

  it("does not populate search text when an autofill-like event with an email value fires", () => {
    renderWithProviders(<Navbar />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    const searchInput = screen.getAllByRole("textbox")[0];

    // Simulate a Chrome credential-autofill event: no inputType + email value.
    // The handler should reject this and leave searchText empty.
    fireEvent.change(searchInput, {
      target: { value: "user@example.com" },
      nativeEvent: { inputType: undefined },
    });

    expect(searchInput.value).toBe("");
  });

  it("clears the navbar search text when the user logs out and logs back in", async () => {
    const { store } = renderWithProviders(<Navbar />, {
      preloadedState: MOCK_STATE_LOGGED_IN,
    });

    const searchInput = screen.getAllByRole("textbox")[0];

    fireEvent.change(searchInput, { target: { value: "example query" } });
    expect(searchInput.value).toBe("example query");

    act(() => {
      store.dispatch(logoutSuccess());
    });

    act(() => {
      store.dispatch(
        loginSuccess({
          user: {
            userId: "mockUser2",
          },
        }),
      );
    });

    await waitFor(() =>
      expect(screen.getAllByRole("textbox")[0].value).toBe(""),
    );
  });

  describe.each(["desktop", "mobile"])("%s dashboard navigation", (menu) => {
    const clickDashboard = () => {
      if (menu === "mobile") {
        fireEvent.click(screen.getByTestId("MenuIcon").closest("button"));
      }
      fireEvent.click(
        screen.getByRole("button", { name: "mockTranslate(DASHBOARD)" }),
      );
    };

    it.each([
      ["beneficiary", "beneficiary"],
      ["volunteer", "volunteer"],
      ["STEWARD", "steward"],
      ["admin", "admin"],
      ["superAdmin", "superAdmin"],
    ])("returns from request details to %s", (sourceDashboard, view) => {
      localStorage.setItem(
        "userPreferences",
        JSON.stringify({ defaultDashboard: "beneficiary" }),
      );
      mockLocation = {
        pathname: "/request/REQ-001",
        state: { sourceDashboard },
      };
      renderWithProviders(<Navbar />, {
        preloadedState: MOCK_STATE_LOGGED_IN,
      });

      clickDashboard();

      expect(mockNavigate).toHaveBeenCalledWith(`/dashboard?view=${view}`);
    });

    it.each([
      ["/request/REQ-001", null],
      ["/request/REQ-001", { sourceDashboard: "unknown" }],
      ["/profile", { sourceDashboard: "STEWARD" }],
      ["/request", { sourceDashboard: "STEWARD" }],
    ])("uses normal dashboard navigation for %s with %j", (pathname, state) => {
      mockLocation = { pathname, state };
      renderWithProviders(<Navbar />, {
        preloadedState: MOCK_STATE_LOGGED_IN,
      });

      clickDashboard();

      expect(mockNavigate).toHaveBeenCalledWith("/dashboard");
    });
  });
});
