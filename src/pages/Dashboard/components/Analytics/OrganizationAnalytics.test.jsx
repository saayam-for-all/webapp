import "@testing-library/jest-dom";
import { render, screen, fireEvent } from "@testing-library/react";
import OrganizationAnalytics from "./OrganizationAnalytics";

jest.mock("./GrowthLocationAnalytics", () => {
  const MockGrowthLocation = () => <div data-testid="growth-location" />;
  return MockGrowthLocation;
});

jest.mock("./SizeContributionAnalytics", () => {
  const MockSizeContribution = () => <div data-testid="size-contribution" />;
  return MockSizeContribution;
});

jest.mock("./RatingTypeAnalytics", () => {
  const MockRatingType = () => <div data-testid="rating-type" />;
  return MockRatingType;
});

describe("OrganizationAnalytics", () => {
  it("renders the Organization Dashboard title and sub-tabs", () => {
    render(<OrganizationAnalytics />);
    expect(screen.getByText("Organization Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Growth & Location")).toBeInTheDocument();
    expect(screen.getByText("Size & Contribution")).toBeInTheDocument();
    expect(screen.getByText("Rating & Type")).toBeInTheDocument();
  });

  it("shows Growth & Location by default and switches tabs", () => {
    render(<OrganizationAnalytics />);
    expect(screen.getByTestId("growth-location")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Size & Contribution"));
    expect(screen.queryByTestId("growth-location")).not.toBeInTheDocument();
    expect(screen.getByTestId("size-contribution")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Rating & Type"));
    expect(screen.queryByTestId("size-contribution")).not.toBeInTheDocument();
    expect(screen.getByTestId("rating-type")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Growth & Location"));
    expect(screen.getByTestId("growth-location")).toBeInTheDocument();
  });
});
