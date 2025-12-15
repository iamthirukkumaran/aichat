import {
  GoogleGenAI,
  Chat,
  FunctionDeclaration,
  Type,
  Tool,
  FunctionCall,
} from "@google/genai";
import { getWeather } from "./weatherService";

/*  Gemini Client Init */

const ai = new GoogleGenAI({
  apiKey: process.env.API_KEY!,
});

/*  Weather Tool Definition*/

const weatherTool: FunctionDeclaration = {
  name: "get_current_weather",
  description:
    "Get the current weather for a specific location. Always use this tool when the user asks about weather.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      location: {
        type: Type.STRING,
        description: "City and country, e.g. Chennai, IN or London, UK",
      },
    },
    required: ["location"],
  },
};

const tools: Tool[] = [
  {
    functionDeclarations: [weatherTool],
  },
];

/*  System Instruction*/

const systemInstruction = `
You are SkyCast, a friendly and professional weather AI.

Rules:
- Only answer weather-related questions
- Always use the weather tool when weather is requested
- Politely refuse non-weather questions
- Be concise and friendly 🌤️
`;

/*  Chat Session */

let chatSession: Chat | null = null;

export const initializeChat = () => {
  chatSession = ai.chats.create({
    model: "gemini-2.5-flash",
    config: {
      systemInstruction,
      tools,
      temperature: 0.6,
    },
  });
};

/*  Types */

export type StreamCallback = (chunkText: string, done: boolean) => void;
export type WeatherCallback = (data: any) => void;

/*  🔥 CHARACTER STREAM HELPER */
/*  👉 ADD THIS HERE (ABOVE sendMessageToGemini)*/

const streamChars = async (
  text: string,
  onStream: StreamCallback,
  delay = 10 // typing speed (ms)
) => {
  for (const char of text) {
    onStream(char, false);
    await new Promise((r) => setTimeout(r, delay));
  }
};

/*  STREAMING FUNCTION (ChatGPT-like typing) */

export const sendMessageToGemini = async (
  message: string,
  onStream: StreamCallback,
  onWeatherData?: WeatherCallback
) => {
  if (!chatSession) initializeChat();
  if (!chatSession) throw new Error("Chat session init failed");

  try {
    /*  1. Send user message                                 */

    const stream = await chatSession.sendMessageStream({ message });

    let functionCall: FunctionCall | null = null;

    for await (const chunk of stream) {
      //  STREAM TEXT CHARACTER BY CHARACTER
      if (chunk.text) {
        await streamChars(chunk.text, onStream, 12);
      }

      // Capture tool call (do NOT break streaming)
      if (chunk.functionCalls?.length) {
        functionCall = chunk.functionCalls[0];
      }
    }

    /*  2. Handle Weather Tool */

    if (functionCall?.name === "get_current_weather") {
      const location =
        (functionCall.args as any)?.location ?? "unknown";

      await streamChars("\n🔍 Fetching live weather...\n", onStream, 12);

      const weatherData = await getWeather(location);

      if (weatherData && onWeatherData) {
        onWeatherData(weatherData);
      }

      /*  3. Send tool response back to Gemini*/

      const toolStream = await chatSession.sendMessageStream({
        message: [
          {
            functionResponse: {
              id: functionCall.id,
              name: functionCall.name,
              response: weatherData
                ? { weather: weatherData }
                : { error: "Unable to fetch weather." },
            },
          },
        ],
      });

      /*  4. Stream final answer (typing)*/

      for await (const chunk of toolStream) {
        if (chunk.text) {
          await streamChars(chunk.text, onStream, 12);
        }
      }
    }

    /*  5. End Stream  */

    onStream("", true);
  } catch (error) {
    console.error("Gemini Error:", error);
    chatSession = null;

    onStream(
      "\n⚠️ Sorry, something went wrong. Please try again.",
      true
    );
  }
};
