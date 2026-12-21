import "@testing-library/jest-dom";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import RatingTypeAnalytics from "./RatingTypeAnalytics";
import { getOrgRatingTypeAnalytics } from "../../../../services/analyticsServices";

jest.mock("../../../../services/analyticsServices", () => ({
  getOrgRatingTypeAnalytics: jest.fn(),
}));

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

jest.mock("recharts", () => {
  const actual = jest.requireActual("recharts");
  const types = jest.requireActual("prop-types");
  const Sized = ({ children, height }) => (
    <actual.ResponsiveContainer width={800} height={height || 240}>
      {children}
    </actual.ResponsiveContainer>
  );
  Sized.propTypes = {
    children: types.node,
    height: types.oneOfType([types.number, types.string]),
  };
  return new Proxy(actual, {
    get: (target, prop) =>
      prop === "ResponsiveContainer" ? Sized : target[prop],
  });
});

const empty = {
  rating_distribution: [],
  organization_mix_trend: { for_profit: [], non_profit: [] },
};
const sample = {
  rating_distribution: [
    { rating: 1, count: 2 },
    { rating: 2, count: 10 },
    { rating: 3, count: 35 },
    { rating: 4, count: 73 },
    { rating: 5, count: 83 },
  ],
  organization_mix_trend: {
    for_profit: [{ period: "2025-11", count: 56 }],
    non_profit: [{ period: "2025-11", count: 104 }],
  },
};
const presets = { "7D": empty, "30D": empty, "1Y": sample, All: sample };

beforeEach(() => {
  getOrgRatingTypeAnalytics.mockReset();
  getOrgRatingTypeAnalytics.mockResolvedValue({
    statusCode: 200,
    body: JSON.stringify(presets),
  });
});

it("loads both charts and renders API rating values", async () => {
  render(<RatingTypeAnalytics />);
  expect(screen.getByText("Rating Distribution")).toBeInTheDocument();
  expect(screen.getByText("For Profit vs Non-Profit")).toBeInTheDocument();
  expect(await screen.findByText("83")).toBeInTheDocument();
  expect(
    screen.getByText("2025-11", { selector: "tspan" }),
  ).toBeInTheDocument();
  expect(getOrgRatingTypeAnalytics).toHaveBeenCalledWith({});
});

it("reuses the preset response and shows empty periods", async () => {
  render(<RatingTypeAnalytics />);
  await screen.findByText("83");
  fireEvent.click(screen.getByRole("button", { name: "7 Days" }));
  expect(
    screen.getByText("No rating distribution data for the selected period."),
  ).toBeInTheDocument();
  expect(
    screen.getByText("No organization mix data for the selected period."),
  ).toBeInTheDocument();
  expect(getOrgRatingTypeAnalytics).toHaveBeenCalledTimes(1);
});

it("shows an error when the API fails", async () => {
  getOrgRatingTypeAnalytics.mockRejectedValueOnce(new Error("Network error"));
  render(<RatingTypeAnalytics />);
  expect(
    await screen.findAllByText("Unable to load Rating & Type analytics."),
  ).toHaveLength(2);
});

it("requests custom data only after both dates form a valid range", async () => {
  getOrgRatingTypeAnalytics
    .mockResolvedValueOnce(presets)
    .mockResolvedValueOnce({ Custom: sample });
  render(<RatingTypeAnalytics />);
  await screen.findByText("83");
  fireEvent.click(screen.getByRole("button", { name: "Custom" }));
  expect(
    screen.getAllByText("Please select a valid start and end date."),
  ).toHaveLength(2);
  fireEvent.change(screen.getByLabelText("Start date"), {
    target: { value: "2026-01-01" },
  });
  expect(getOrgRatingTypeAnalytics).toHaveBeenCalledTimes(1);
  fireEvent.change(screen.getByLabelText("End date"), {
    target: { value: "2026-03-31" },
  });
  await waitFor(() =>
    expect(getOrgRatingTypeAnalytics).toHaveBeenCalledWith({
      start_date: "2026-01-01",
      end_date: "2026-03-31",
    }),
  );
  expect(await screen.findByText("83")).toBeInTheDocument();
  expect(screen.getByText("For Profit Organizations")).toBeInTheDocument();
  expect(screen.getByText("Non-Profit Organizations")).toBeInTheDocument();
});

it("applies the country filter and clears it on reset", async () => {
  render(<RatingTypeAnalytics />);
  await screen.findByText("83");
  fireEvent.change(screen.getByLabelText("Country (ISO-3)"), {
    target: { value: "usa" },
  });
  expect(getOrgRatingTypeAnalytics).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Apply country" }));
  await waitFor(() =>
    expect(getOrgRatingTypeAnalytics).toHaveBeenLastCalledWith({
      country: "USA",
    }),
  );
  await screen.findByText("83");
  fireEvent.click(screen.getByRole("button", { name: "Reset" }));
  await waitFor(() =>
    expect(getOrgRatingTypeAnalytics).toHaveBeenLastCalledWith({}),
  );
  await screen.findByText("83");
});
