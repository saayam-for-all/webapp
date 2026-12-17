import React from "react";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from "@testing-library/react";
import "@testing-library/jest-dom";
import CommentsSection from "./CommentsSection";

// Mock the useTranslation hook
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key) => {
      const translations = {
        NO_COMMENTS_FOUND: "No comments found",
        NO_COMMENTS_FOR_REQUEST: "No comments found for this request",
        LOADING_COMMENTS: "Loading comments...",
        COMMENTS_LOAD_ERROR: "Could not load comments for this request.",
        SORT_BY: "Sort by",
        NEWEST: "Newest",
        OLDEST: "Oldest",
        Showing: "Showing",
        to: "to",
        of: "of",
        comments: "comments",
        "Rows per view": "Rows per view",
        writeComment: "Write a comment",
        SAVE: "Save",
        CANCEL: "Cancel",
        DELETE_ACTION: "Delete",
        EDIT_COMMENT: "Edit comment",
        DELETE_COMMENT: "Delete comment",
        DELETE_COMMENT_CONFIRM: "Are you sure you want to delete this comment?",
        COMMENT_ADD_ERROR: "Could not add your comment. Please try again.",
        COMMENT_UPDATE_ERROR: "Could not update the comment. Please try again.",
        COMMENT_DELETE_ERROR: "Could not delete the comment. Please try again.",
      };
      return translations[key] || key;
    },
  }),
}));

const renderWithI18n = (component) => {
  return render(component);
};

// The send button is the blue circular button next to the textarea.
const getSendButton = () =>
  screen
    .getAllByRole("button")
    .find((btn) => btn.className?.includes("rounded-full"));

describe("CommentsSection", () => {
  const mockComments = [
    {
      id: 1,
      name: "John Doe",
      message: "Test comment message",
      date: "2024-01-15T10:00:00Z",
    },
    {
      id: 2,
      name: "Jane Smith",
      message: "Another test comment",
      date: "2024-01-14T09:00:00Z",
    },
    {
      id: 3,
      name: "Bob Wilson",
      message: "Third comment here",
      date: "2024-01-16T11:00:00Z",
    },
  ];

  it("renders without crashing", () => {
    renderWithI18n(<CommentsSection comments={mockComments} />);
    expect(screen.getByPlaceholderText(/search/i)).toBeInTheDocument();
  });

  it("displays NO_COMMENTS_FOUND when comments array is empty", () => {
    renderWithI18n(<CommentsSection comments={[]} />);
    expect(
      screen.getByText("No comments found for this request"),
    ).toBeInTheDocument();
  });

  it("displays the loading state while comments are loading", () => {
    renderWithI18n(<CommentsSection comments={[]} isLoading />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading comments...");
  });

  it("displays an error state when comments cannot be loaded", () => {
    renderWithI18n(<CommentsSection comments={[]} hasLoadError />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not load comments for this request.",
    );
  });

  it("displays NO_COMMENTS_FOUND when search returns no results", () => {
    renderWithI18n(<CommentsSection comments={mockComments} />);

    const searchInput = screen.getByPlaceholderText(/search/i);
    fireEvent.change(searchInput, { target: { value: "nonexistent" } });

    expect(screen.getByText("No comments found")).toBeInTheDocument();
  });

  it("filters comments based on search text (name)", () => {
    renderWithI18n(<CommentsSection comments={mockComments} />);

    const searchInput = screen.getByPlaceholderText(/search/i);
    fireEvent.change(searchInput, { target: { value: "John" } });

    expect(screen.getByText("Test comment message")).toBeInTheDocument();
    expect(screen.queryByText("Another test comment")).not.toBeInTheDocument();
  });

  it("filters comments based on search text (message content)", () => {
    renderWithI18n(<CommentsSection comments={mockComments} />);

    const searchInput = screen.getByPlaceholderText(/search/i);
    fireEvent.change(searchInput, { target: { value: "Third" } });

    expect(screen.getByText("Third comment here")).toBeInTheDocument();
    expect(screen.queryByText("Test comment message")).not.toBeInTheDocument();
  });

  it("clears search when cancel button is clicked", () => {
    renderWithI18n(<CommentsSection comments={mockComments} />);

    const searchInput = screen.getByPlaceholderText(/search/i);
    fireEvent.change(searchInput, { target: { value: "test" } });

    const cancelButton = screen.getByLabelText(/clear/i);
    fireEvent.click(cancelButton);

    expect(searchInput.value).toBe("");
  });

  it("sorts comments by newest by default", () => {
    renderWithI18n(<CommentsSection comments={mockComments} />);
    const sortButton = screen.getByText(/Sort by/i);
    expect(sortButton).toBeInTheDocument();
  });

  it("toggles sort order when sort button is clicked", () => {
    renderWithI18n(<CommentsSection comments={mockComments} />);

    const sortButton = screen.getByText(/Sort by/i);
    fireEvent.click(sortButton);

    expect(screen.getByText(/Oldest/i)).toBeInTheDocument();
  });

  it("resets to page 1 when search text changes", () => {
    renderWithI18n(<CommentsSection comments={mockComments} />);

    const searchInput = screen.getByPlaceholderText(/search/i);
    fireEvent.change(searchInput, { target: { value: "John" } });

    expect(screen.getByText(/Showing.*1.*to.*1/i)).toBeInTheDocument();
  });

  it("displays pagination when there are multiple pages", () => {
    const manyComments = Array.from({ length: 10 }, (_, i) => ({
      id: i,
      name: `User ${i}`,
      message: `Message ${i}`,
      date: "2024-01-15T10:00:00Z",
    }));

    renderWithI18n(<CommentsSection comments={manyComments} />);

    expect(screen.getByRole("button", { name: "1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "2" })).toBeInTheDocument();
  });

  it("handles comment submission", async () => {
    const onAddComment = jest.fn(() => Promise.resolve());
    renderWithI18n(
      <CommentsSection comments={mockComments} onAddComment={onAddComment} />,
    );

    const textarea = screen.getByPlaceholderText(/Write a comment/i);
    fireEvent.change(textarea, { target: { value: "  New comment  " } });

    fireEvent.click(getSendButton());

    expect(onAddComment).toHaveBeenCalledWith("New comment");
    await waitFor(() => expect(textarea.value).toBe(""));
  });

  it("disables the send button until a comment is typed", () => {
    const onAddComment = jest.fn();
    renderWithI18n(
      <CommentsSection comments={mockComments} onAddComment={onAddComment} />,
    );

    expect(getSendButton()).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText(/Write a comment/i), {
      target: { value: "   " },
    });
    expect(getSendButton()).toBeDisabled();

    fireEvent.click(getSendButton());
    expect(onAddComment).not.toHaveBeenCalled();
  });

  it("keeps the typed comment and shows an error when adding fails", async () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    const onAddComment = jest.fn(() => Promise.reject(new Error("fail")));
    renderWithI18n(
      <CommentsSection comments={mockComments} onAddComment={onAddComment} />,
    );

    const textarea = screen.getByPlaceholderText(/Write a comment/i);
    fireEvent.change(textarea, { target: { value: "New comment" } });
    fireEvent.click(getSendButton());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not add your comment. Please try again.",
    );
    expect(textarea.value).toBe("New comment");
    errorSpy.mockRestore();
  });

  it("disables the input while a comment is being added", async () => {
    let resolveAdd;
    const onAddComment = jest.fn(
      () =>
        new Promise((resolve) => {
          resolveAdd = resolve;
        }),
    );
    renderWithI18n(
      <CommentsSection comments={mockComments} onAddComment={onAddComment} />,
    );

    const textarea = screen.getByPlaceholderText(/Write a comment/i);
    fireEvent.change(textarea, { target: { value: "New comment" } });
    fireEvent.click(getSendButton());

    expect(textarea).toBeDisabled();
    expect(getSendButton()).toBeDisabled();

    await act(async () => resolveAdd());
    await waitFor(() => expect(textarea).not.toBeDisabled());
  });

  it("shows character count for comment input", () => {
    renderWithI18n(<CommentsSection comments={mockComments} />);

    const textarea = screen.getByPlaceholderText(/Write a comment/i);
    fireEvent.change(textarea, { target: { value: "Hello" } });

    expect(screen.getByText("5/200")).toBeInTheDocument();
  });

  it("handles rows per page change", () => {
    const manyComments = Array.from({ length: 15 }, (_, i) => ({
      id: i,
      name: `User ${i}`,
      message: `Message ${i}`,
      date: "2024-01-15T10:00:00Z",
    }));

    renderWithI18n(<CommentsSection comments={manyComments} />);

    // Find the select element by its text content instead of label
    const select = screen.getByText(/Rows per view/i).nextElementSibling;
    fireEvent.change(select, { target: { value: "10" } });

    expect(screen.getByText(/Showing.*1.*to.*10/i)).toBeInTheDocument();
  });

  it("renders edit button for each visible comment", () => {
    renderWithI18n(<CommentsSection comments={mockComments} />);

    const editButtons = screen.getAllByRole("button", {
      name: /edit comment/i,
    });
    expect(editButtons).toHaveLength(mockComments.length);
  });

  it("renders delete button for each visible comment", () => {
    renderWithI18n(<CommentsSection comments={mockComments} />);

    const deleteButtons = screen.getAllByRole("button", {
      name: /delete comment/i,
    });
    expect(deleteButtons).toHaveLength(mockComments.length);
  });

  it("clicking edit button does not throw", () => {
    renderWithI18n(<CommentsSection comments={mockComments} />);

    const editButtons = screen.getAllByRole("button", {
      name: /edit comment/i,
    });
    expect(() => fireEvent.click(editButtons[0])).not.toThrow();
  });

  it("clicking delete button does not throw", () => {
    renderWithI18n(<CommentsSection comments={mockComments} />);

    const deleteButtons = screen.getAllByRole("button", {
      name: /delete comment/i,
    });
    expect(() => fireEvent.click(deleteButtons[0])).not.toThrow();
  });

  it("edit and delete buttons only show for paginated comments, not all", () => {
    const manyComments = Array.from({ length: 10 }, (_, i) => ({
      id: i,
      name: `User ${i}`,
      message: `Message ${i}`,
      date: "2024-01-15T10:00:00Z",
    }));

    renderWithI18n(<CommentsSection comments={manyComments} />);

    // default rowsPerPage is 5, so only 5 edit/delete buttons should appear
    const editButtons = screen.getAllByRole("button", {
      name: /edit comment/i,
    });
    expect(editButtons).toHaveLength(5);
  });
});

describe("CommentsSection edit comment", () => {
  const comments = [
    {
      id: "c1",
      name: "John Doe",
      message: "Original text",
      date: "2024-01-15T10:00:00Z",
    },
  ];

  const startEditing = () => {
    fireEvent.click(screen.getByRole("button", { name: /edit comment/i }));
    return screen.getByRole("textbox", { name: "Edit comment" });
  };

  it("opens an inline editor prefilled with the comment text", () => {
    renderWithI18n(<CommentsSection comments={comments} />);

    const editor = startEditing();

    expect(editor).toHaveValue("Original text");
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /delete comment/i }),
    ).not.toBeInTheDocument();
  });

  it("saves the trimmed text through onEditComment and closes the editor", async () => {
    const onEditComment = jest.fn(() => Promise.resolve());
    renderWithI18n(
      <CommentsSection comments={comments} onEditComment={onEditComment} />,
    );

    fireEvent.change(startEditing(), { target: { value: "  Updated text " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onEditComment).toHaveBeenCalledWith("c1", "Updated text");
    await waitFor(() =>
      expect(
        screen.queryByRole("textbox", { name: "Edit comment" }),
      ).not.toBeInTheDocument(),
    );
  });

  it("does not call the API when the text is unchanged", () => {
    const onEditComment = jest.fn();
    renderWithI18n(
      <CommentsSection comments={comments} onEditComment={onEditComment} />,
    );

    startEditing();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onEditComment).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("textbox", { name: "Edit comment" }),
    ).not.toBeInTheDocument();
  });

  it("disables Save when the edited text is empty", () => {
    renderWithI18n(<CommentsSection comments={comments} />);

    fireEvent.change(startEditing(), { target: { value: "   " } });

    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("cancel closes the editor without saving", () => {
    const onEditComment = jest.fn();
    renderWithI18n(
      <CommentsSection comments={comments} onEditComment={onEditComment} />,
    );

    fireEvent.change(startEditing(), { target: { value: "Changed" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onEditComment).not.toHaveBeenCalled();
    expect(screen.getByText("Original text")).toBeInTheDocument();
  });

  it("keeps the editor open and shows an error when saving fails", async () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    const onEditComment = jest.fn(() => Promise.reject(new Error("fail")));
    renderWithI18n(
      <CommentsSection comments={comments} onEditComment={onEditComment} />,
    );

    fireEvent.change(startEditing(), { target: { value: "Updated text" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not update the comment. Please try again.",
    );
    expect(screen.getByRole("textbox", { name: "Edit comment" })).toHaveValue(
      "Updated text",
    );

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    errorSpy.mockRestore();
  });
});

describe("CommentsSection delete comment", () => {
  const comments = [
    {
      id: "c1",
      name: "John Doe",
      message: "Delete me",
      date: "2024-01-15T10:00:00Z",
    },
  ];

  const openDeleteDialog = () => {
    fireEvent.click(screen.getByRole("button", { name: /delete comment/i }));
    return screen.getByRole("dialog");
  };

  it("asks for confirmation before deleting", () => {
    const onDeleteComment = jest.fn();
    renderWithI18n(
      <CommentsSection comments={comments} onDeleteComment={onDeleteComment} />,
    );

    const dialog = openDeleteDialog();

    expect(dialog).toHaveTextContent(
      "Are you sure you want to delete this comment?",
    );
    expect(onDeleteComment).not.toHaveBeenCalled();
  });

  it("deletes the comment when confirmed", async () => {
    const onDeleteComment = jest.fn(() => Promise.resolve());
    renderWithI18n(
      <CommentsSection comments={comments} onDeleteComment={onDeleteComment} />,
    );

    openDeleteDialog();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(onDeleteComment).toHaveBeenCalledWith("c1");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("does not delete when the dialog is cancelled", async () => {
    const onDeleteComment = jest.fn();
    renderWithI18n(
      <CommentsSection comments={comments} onDeleteComment={onDeleteComment} />,
    );

    openDeleteDialog();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(onDeleteComment).not.toHaveBeenCalled();
  });

  it("shows an error when deleting fails", async () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    const onDeleteComment = jest.fn(() => Promise.reject(new Error("fail")));
    renderWithI18n(
      <CommentsSection comments={comments} onDeleteComment={onDeleteComment} />,
    );

    openDeleteDialog();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not delete the comment. Please try again.",
    );
    expect(screen.getByText("Delete me")).toBeInTheDocument();
    errorSpy.mockRestore();
  });
});
