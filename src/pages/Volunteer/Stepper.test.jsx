import { render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import Stepper from "./Stepper";

describe("Volunteer Stepper", () => {
  it("shows the current review step in a different color from completed steps", async () => {
    render(
      <Stepper
        steps={[
          "Terms and Conditions",
          "Identification",
          "Skills",
          "Availability",
          "Review",
        ]}
        currentStep={5}
      />,
    );

    await waitFor(() => {
      const reviewStep = screen
        .getByText("Review")
        .parentElement.querySelector(".rounded-full");
      const availabilityStep = screen
        .getByText("Availability")
        .parentElement.querySelector(".rounded-full");

      expect(reviewStep).toHaveClass("bg-blue-600");
      expect(reviewStep).not.toHaveClass("bg-green-600");
      expect(availabilityStep).toHaveClass("bg-green-600");
    });
  });
});
