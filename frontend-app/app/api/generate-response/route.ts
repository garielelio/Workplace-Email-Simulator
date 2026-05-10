import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

const genAI = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

interface GenerateResponseRequest {
  systemPrompt: string;
  userEmail: string;
  personaName: string;
  conversationContext: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: GenerateResponseRequest = await request.json();
    const { systemPrompt, userEmail, personaName, conversationContext } = body;

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY not configured" },
        { status: 500 }
      );
    }

    if (!systemPrompt || !userEmail) {
      return NextResponse.json(
        { error: "Missing required fields: systemPrompt, userEmail" },
        { status: 400 }
      );
    }

    const fullPrompt = `
IMPORTANT:
- Return ONLY valid JSON.
    
You are ${personaName}. Here is your system prompt:

${systemPrompt}

Below is the conversation context:
${conversationContext}

The user just sent:
"${userEmail}"

Generate a natural, in-character response as ${personaName}. Keep it concise and professional.
The score should be a number between 0 and 10 indicating how the persona would react to the email (10 being a very positive reaction, 0 being very negative).

Return your response in this JSON format:
"""
{
  "body": "The email response text here",
  "score": 0.0
}
"""`;

    const result = await genAI.models.generateContent({
        model: "gemini-3.1-flash-lite",
        contents: fullPrompt,
    });

    console.log("Gemini API result:", result.text);
    const responseText = result.text || "";

    let emailBody = "";
    let score = 0;
    try {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        emailBody = parsed.body || "";
        score = typeof parsed.score === "number" ? parsed.score : 0;
      }
    } catch (parseError) {
      console.error("Failed to parse JSON from Gemini response:", parseError);
      emailBody = responseText;
    }

    return NextResponse.json({ emailBody, score });
  } catch (error) {
    console.error("Gemini API error:", error);
    return NextResponse.json(
      {
        error: "Failed to generate response",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
