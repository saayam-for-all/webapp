import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import Layout from "./Layout";

const ROUTER_FUTURE_FLAGS = {
  v7_relativeSplatPath: true,
  v7_startTransition: true,
};

jest.mock("react", () => ({
  ...jest.requireActual("react"),
  // eslint-disable-next-line react/prop-types -- Test replacement for React's Suspense.
  Suspense: ({ children }) => <mock-suspense>{children}</mock-suspense>,
}));

jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useMatches: () => [{ pathname: "/", params: {} }],
}));

// Mock all the custom components because they have their own snapshot tests
jest.mock("#components/Loader/MainLoader");
jest.mock("#components/Navbar/Navbar");
jest.mock("#components/Footer/Footer");
jest.mock("#components/LeftAds/LeftAds");
jest.mock("#components/RightAds/RightAds");
jest.mock("#components/NavigationGuard/NavigationGuard");

const NavigationControls = () => {
  const navigate = useNavigate();

  return (
    <>
      <button type="button" onClick={() => navigate("/contact")}>
        Go to Contact Us
      </button>
      <button type="button" onClick={() => navigate("/?source=test")}>
        Change query
      </button>
    </>
  );
};

describe("Layout", () => {
  it("renders correctly", () => {
    const tree = render(
      <MemoryRouter
        initialEntries={["/dashboard"]}
        future={ROUTER_FUTURE_FLAGS}
      >
        <Layout />
      </MemoryRouter>,
    );
    expect(tree).toMatchSnapshot();
  });

  it("preserves both main-branch ad rails", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/"]} future={ROUTER_FUTURE_FLAGS}>
        <Layout />
      </MemoryRouter>,
    );

    expect(container.querySelectorAll("aside")).toHaveLength(2);
    expect(container.querySelector("mock-left-ads")).toBeTruthy();
    expect(container.querySelector("mock-right-ads")).toBeTruthy();
  });

  it("uses document scrolling so the scroll-to-top button targets the page", () => {
    const { container } = render(
      <MemoryRouter
        initialEntries={["/dashboard"]}
        future={ROUTER_FUTURE_FLAGS}
      >
        <Layout />
      </MemoryRouter>,
    );
    const main = container.querySelector("main");

    expect(main.classList.contains("overflow-auto")).toBe(false);
    expect(main.classList.contains("min-w-0")).toBe(true);
  });

  it("remounts both side rails when the route pathname changes", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/"]} future={ROUTER_FUTURE_FLAGS}>
        <NavigationControls />
        <Layout />
      </MemoryRouter>,
    );
    const initialLeftRail = container.querySelector("mock-left-ads");
    const initialRightRail = container.querySelector("mock-right-ads");

    fireEvent.click(screen.getByRole("button", { name: "Go to Contact Us" }));

    expect(container.querySelector("mock-left-ads")).not.toBe(initialLeftRail);
    expect(container.querySelector("mock-right-ads")).not.toBe(
      initialRightRail,
    );
  });

  it("keeps both side rails mounted when only query parameters change", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/"]} future={ROUTER_FUTURE_FLAGS}>
        <NavigationControls />
        <Layout />
      </MemoryRouter>,
    );
    const initialLeftRail = container.querySelector("mock-left-ads");
    const initialRightRail = container.querySelector("mock-right-ads");

    fireEvent.click(screen.getByRole("button", { name: "Change query" }));

    expect(container.querySelector("mock-left-ads")).toBe(initialLeftRail);
    expect(container.querySelector("mock-right-ads")).toBe(initialRightRail);
  });
});
