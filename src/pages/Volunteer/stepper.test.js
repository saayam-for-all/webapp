import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import Stepper from "./Stepper";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key) => key }),
}));

const steps = [
  "Terms and Conditions",
  "Identification",
  "Skills",
  "Availability",
  "In Review",
];

it("uses blue only for the active Review step", () => {
  const { rerender } = render(<Stepper steps={steps} currentStep={4} />);

  const getCircle = (label) => screen.getByText(label).previousElementSibling;

  expect(getCircle("Availability")).toHaveClass("bg-green-600");
  expect(getCircle("In Review")).toHaveClass("border-gray-300");

  rerender(<Stepper steps={steps} currentStep={5} />);

  for (const step of steps.slice(0, 4)) {
    expect(getCircle(step)).toHaveClass("bg-green-600");
  }
  expect(getCircle("In Review")).toHaveClass("bg-blue-600");
});
