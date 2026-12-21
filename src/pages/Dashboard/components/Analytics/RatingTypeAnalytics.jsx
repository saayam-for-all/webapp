import { useState } from "react";
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LabelList,
  ResponsiveContainer,
} from "recharts";
import ChartContainer from "./charts/ChartContainer";
import { useRatingTypeAnalytics } from "./useRatingTypeAnalytics";

const TIME_RANGES = [
  { id: "7d", label: "7 Days" },
  { id: "30d", label: "30 Days" },
  { id: "1Y", label: "1 Year" },
  { id: "all", label: "All" },
  { id: "custom", label: "Custom" },
];

const RATING_COLORS = ["#c4b5fd", "#a78bfa", "#8b5cf6", "#7c3aed", "#5b21b6"];
const axisTick = { fontSize: 11 };
const tooltipStyle = {
  backgroundColor: "#fff",
  border: "1px solid #e5e7eb",
  borderRadius: "0.375rem",
  fontSize: 12,
};

const RatingTypeAnalytics = () => {
  const [range, setRange] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [countryInput, setCountryInput] = useState("");
  const [country, setCountry] = useState("");

  const ratingType = useRatingTypeAnalytics({
    enabled: true,
    dateRange: range,
    startDate,
    endDate,
    country,
  });

  const applyCountry = (event) => {
    event.preventDefault();
    const code = countryInput.trim().toUpperCase();
    if (code && !/^[A-Z]{3}$/.test(code)) return;
    setCountryInput(code);
    setCountry(code);
  };

  const reset = () => {
    setRange("all");
    setStartDate("");
    setEndDate("");
    setCountryInput("");
    setCountry("");
  };

  const renderBody = (emptyMessage, rows, chart) => {
    const message =
      ratingType.status === "invalid"
        ? "Please select a valid start and end date."
        : ratingType.status === "error"
          ? "Unable to load Rating & Type analytics."
          : ratingType.status !== "success"
            ? "Loading Rating & Type analytics..."
            : rows.length === 0
              ? emptyMessage
              : null;

    return message ? (
      <div
        className="flex items-center justify-center h-56 text-sm text-gray-500"
        role="status"
      >
        {message}
      </div>
    ) : (
      chart
    );
  };

  const byRating = ratingType.data?.byRating ?? [];
  const profitTrend = ratingType.data?.profitTrend ?? [];
  const incomplete = profitTrend.some(
    (row) => row.profit === null || row.nonProfit === null,
  );

  return (
    <div>
      <form
        onSubmit={applyCountry}
        className="flex flex-wrap items-end gap-2 mb-3"
      >
        <label className="flex flex-col text-xs text-gray-500 font-medium">
          Country (ISO-3)
          <input
            type="text"
            value={countryInput}
            onChange={(event) =>
              setCountryInput(event.target.value.toUpperCase())
            }
            pattern="[A-Za-z]{3}"
            maxLength={3}
            placeholder="USA"
            aria-describedby="rating-country-help"
            className="mt-1 px-2 py-1 border border-gray-300 rounded text-xs text-gray-700 bg-white"
          />
        </label>
        <button
          type="submit"
          className="px-2 py-1 text-xs rounded border border-gray-300 hover:bg-gray-100"
        >
          Apply country
        </button>
        <button
          type="button"
          onClick={reset}
          className="px-2 py-1 text-xs rounded border border-gray-300 hover:bg-gray-100"
        >
          Reset
        </button>
        <p id="rating-country-help" className="w-full text-xs text-gray-500">
          Enter a three-letter country code, or leave blank for all countries.
          {country ? ` Applied: ${country}.` : ""}
        </p>
      </form>

      <div
        role="group"
        aria-label="Date Range"
        className="flex gap-1.5 mb-3 flex-wrap items-center"
      >
        <span className="text-xs text-gray-500 font-medium">Date Range:</span>
        {TIME_RANGES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={range === id}
            onClick={() => setRange(id)}
            className={`px-2 py-0.5 text-xs rounded ${range === id ? "bg-blue-500 text-white" : "bg-gray-200 text-gray-700 hover:bg-gray-300"}`}
          >
            {label}
          </button>
        ))}
        {range === "custom" && (
          <>
            <input
              type="date"
              aria-label="Start date"
              value={startDate}
              max={endDate || undefined}
              onChange={(event) => setStartDate(event.target.value)}
              className="px-1.5 py-0.5 border border-gray-300 rounded text-xs"
            />
            <span className="text-xs text-gray-500">to</span>
            <input
              type="date"
              aria-label="End date"
              value={endDate}
              min={startDate || undefined}
              onChange={(event) => setEndDate(event.target.value)}
              className="px-1.5 py-0.5 border border-gray-300 rounded text-xs"
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartContainer
          title="Rating Distribution"
          description="Organizations by average star rating"
        >
          {renderBody(
            "No rating distribution data for the selected period.",
            byRating,
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={byRating}
                margin={{ top: 20, right: 12, left: 0, bottom: 5 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#e5e7eb"
                  vertical={false}
                />
                <XAxis
                  dataKey="rating"
                  tick={axisTick}
                  stroke="#6b7280"
                  tickFormatter={(value) =>
                    `${value} star${value === 1 ? "" : "s"}`
                  }
                  interval={0}
                />
                <YAxis
                  allowDecimals={false}
                  tick={axisTick}
                  stroke="#6b7280"
                  width={40}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  dataKey="organizations"
                  name="Organizations"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={56}
                  isAnimationActive={false}
                >
                  {byRating.map((row) => (
                    <Cell
                      key={row.rating}
                      fill={RATING_COLORS[row.rating - 1]}
                    />
                  ))}
                  <LabelList
                    dataKey="organizations"
                    position="top"
                    style={{ fontSize: 11, fontWeight: 600 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>,
          )}
        </ChartContainer>
        <ChartContainer
          title="For Profit vs Non-Profit"
          description="Organization mix over time"
        >
          {incomplete && (
            <p className="text-xs text-gray-500 mb-2">
              Some periods have incomplete organization type data. Missing
              values are not treated as reported zero counts.
            </p>
          )}
          {renderBody(
            "No organization mix data for the selected period.",
            profitTrend,
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={profitTrend}
                margin={{ top: 20, right: 12, left: 0, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis
                  dataKey="period"
                  tick={axisTick}
                  stroke="#6b7280"
                  interval="preserveStartEnd"
                />
                <YAxis
                  allowDecimals={false}
                  tick={axisTick}
                  stroke="#6b7280"
                  width={40}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="profit"
                  name="For Profit Organizations"
                  stackId="orgs"
                  fill="#3b82f6"
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="nonProfit"
                  name="Non-Profit Organizations"
                  stackId="orgs"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>,
          )}
        </ChartContainer>
      </div>
    </div>
  );
};

export default RatingTypeAnalytics;
