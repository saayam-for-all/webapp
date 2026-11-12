import { fileToPayload } from "./fileToPayload";

describe("fileToPayload", () => {
  it("converts a file to the payload shape", async () => {
    const file = new File(["hello"], "note.txt", { type: "text/plain" });
    const result = await fileToPayload(file);
    expect(result).toEqual({
      fileName: "note.txt",
      contentType: "text/plain",
      base64: "aGVsbG8=",
    });
  });

  it("handles a pdf", async () => {
    const file = new File(["x"], "file.pdf", { type: "application/pdf" });
    const result = await fileToPayload(file);
    expect(result.contentType).toBe("application/pdf");
    expect(result.fileName).toBe("file.pdf");
  });

  it("rejects when the input is not a File", async () => {
    await expect(fileToPayload(null)).rejects.toThrow("Invalid file");
  });
});
