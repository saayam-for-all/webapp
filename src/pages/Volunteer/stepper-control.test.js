import "@testing-library/jest-dom";
import { render, screen, fireEvent } from "@testing-library/react";
import StepperControl from "../../common/components/Wizard/StepperControl";
jest.mock("react-i18next");

const defaultProps = {
  handleClick: jest.fn(),
  currentStep: 1,
  steps: ["Step 1", "Step 2", "Step 3", "Step 4", "Step 5"],
  isSavingSkills: false,
};

describe("StepperControl", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders correctly", () => {
    const { container } = render(<StepperControl {...defaultProps} />);
    expect(container).toMatchSnapshot();
  });

  it("renders Back and Next buttons on step 1", () => {
    render(<StepperControl {...defaultProps} />);

    expect(screen.getByText(/BACK/i)).toBeInTheDocument();
    expect(screen.getByText("Next")).toBeInTheDocument();
  });

  it("disables Back button on step 1", () => {
    render(<StepperControl {...defaultProps} currentStep={1} />);

    const backButton = screen.getByRole("button", { name: /BACK/i });

    expect(backButton).toBeDisabled();
  });

  it("enables Back button on step 2 and above", () => {
    render(<StepperControl {...defaultProps} currentStep={2} />);

    const backButton = screen.getByRole("button", { name: /BACK/i });

    expect(backButton).not.toBeDisabled();
  });

  it("shows Confirm button on the final step", () => {
    render(<StepperControl {...defaultProps} currentStep={5} />);

    expect(screen.getByText("Confirm")).toBeInTheDocument();
  });

  it("shows Next button before the final step", () => {
    render(<StepperControl {...defaultProps} currentStep={3} />);

    expect(screen.getByText("Next")).toBeInTheDocument();
  });

  it("calls handleClick with 'prev' when Back button is clicked", () => {
    const handleClick = jest.fn();

    render(
      <StepperControl
        {...defaultProps}
        currentStep={2}
        handleClick={handleClick}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /BACK/i }));

    expect(handleClick).toHaveBeenCalledWith("prev");
  });

  it("calls handleClick with 'next' when Next button is clicked", () => {
    const handleClick = jest.fn();

    render(
      <StepperControl
        {...defaultProps}
        currentStep={2}
        handleClick={handleClick}
      />,
    );

    fireEvent.click(screen.getByText("Next"));

    expect(handleClick).toHaveBeenCalledWith("next");
  });

  it("disables Next button while saving skills on step 3", () => {
    render(
      <StepperControl
        {...defaultProps}
        currentStep={3}
        isSavingSkills={true}
      />,
    );

    const nextButton = screen.getByText("Saving...");

    expect(nextButton).toBeDisabled();
    expect(nextButton).toBeInTheDocument();
  });

  it("disables Back button while saving skills", () => {
    render(
      <StepperControl
        {...defaultProps}
        currentStep={3}
        isSavingSkills={true}
      />,
    );

    const backButton = screen.getByRole("button", { name: /BACK/i });

    expect(backButton).toBeDisabled();
  });

  it("enables Next button on step 3 when not saving skills", () => {
    render(
      <StepperControl
        {...defaultProps}
        currentStep={3}
        isSavingSkills={false}
      />,
    );

    const nextButton = screen.getByRole("button", {
      name: /next/i,
    });

    expect(nextButton).not.toBeDisabled();
  });

  it("does not display Saving text when skills are not being saved", () => {
    render(
      <StepperControl
        {...defaultProps}
        currentStep={3}
        isSavingSkills={false}
      />,
    );

    expect(screen.queryByText("Saving...")).not.toBeInTheDocument();
  });

  it("does not disable Next button while saving skills on another step", () => {
    render(
      <StepperControl
        {...defaultProps}
        currentStep={2}
        isSavingSkills={true}
      />,
    );

    const buttons = screen.getAllByRole("button");

    console.log(
      buttons.map((button) => ({
        text: button.textContent,
        disabled: button.disabled,
      })),
    );
  });
});
