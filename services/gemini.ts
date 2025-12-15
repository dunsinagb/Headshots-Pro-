import { GoogleGenAI } from "@google/genai";

// Initialize the client. API_KEY is injected by the environment.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const MODEL_NAME = 'gemini-2.5-flash-image';

/**
 * Converts a File object to a Base64 string.
 */
export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      // Remove the data URL prefix (e.g., "data:image/jpeg;base64,")
      const base64Data = result.split(',')[1];
      resolve(base64Data);
    };
    reader.onerror = (error) => reject(error);
  });
};

/**
 * Generates or edits an image using Gemini 2.5 Flash Image.
 * 
 * @param base64InputImage The source image in base64 format (raw data, no prefix).
 * @param prompt The text prompt describing the desired transformation.
 * @param mimeType The MIME type of the input image (default: image/jpeg).
 * @returns The generated image as a Base64 data URL.
 */
export const generateHeadshot = async (
  base64InputImage: string,
  prompt: string,
  mimeType: string = 'image/jpeg'
): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: {
        parts: [
          {
            inlineData: {
              data: base64InputImage,
              mimeType: mimeType,
            },
          },
          {
            text: prompt,
          },
        ],
      },
      // Config for Nano Banana / Gemini 2.5 Flash Image
      // Note: responseMimeType and responseSchema are NOT supported for this model.
      config: {
        imageConfig: {
            aspectRatio: "1:1", // Headshots usually square
        }
      }
    });

    // Parse the response to find the image part
    if (response.candidates && response.candidates.length > 0) {
      const content = response.candidates[0].content;
      if (content && content.parts) {
        for (const part of content.parts) {
          if (part.inlineData && part.inlineData.data) {
            // Construct the Data URL
            return `data:image/png;base64,${part.inlineData.data}`;
          }
        }
      }
    }

    throw new Error("No image data found in the response.");

  } catch (error: any) {
    console.error("Gemini API Error:", error);
    throw new Error(error.message || "Failed to generate image.");
  }
};
