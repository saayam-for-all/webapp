// Reads a File and returns { fileName, contentType, base64 }
// base64 is the raw string with no "data:...;base64," prefix.
export const fileToPayload = (file) =>
  new Promise((resolve, reject) => {
    if (!(file instanceof File)) {
      reject(new Error("Invalid file"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      resolve({
        fileName: file.name,
        contentType: file.type || "application/octet-stream",
        base64: result.includes(",") ? result.split(",")[1] : result,
      });
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
