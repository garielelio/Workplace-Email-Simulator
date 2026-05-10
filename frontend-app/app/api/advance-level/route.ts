import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface AdvanceLevelRequest {
  userId: string;
  score: number;
  currentLevel: number;
}

export async function POST(request: NextRequest) {
  try {
    const body: AdvanceLevelRequest = await request.json();

    const { userId, score, currentLevel } = body;

    if (!userId || score === undefined || currentLevel === undefined) {
      return NextResponse.json(
        {
          error: "Missing required fields",
        },
        { status: 400 }
      );
    }

    // ---------------------------------------
    // Get current level data
    // ---------------------------------------

    const { data: currentLevelData, error: currentLevelError } =
      await supabase
        .from("default")
        .select("*")
        .eq("level", currentLevel)
        .single();

    if (currentLevelError || !currentLevelData) {
      return NextResponse.json(
        {
          error: "Failed to fetch current level",
          details: currentLevelError?.message,
        },
        { status: 500 }
      );
    }

    const lowerEnd = currentLevelData.lowerEnd ?? 0;

    let newLevel = currentLevel;
    let advancedToNextLevel = false;
    let nextLevelEmail = null;

    // ---------------------------------------
    // Check if player beat level
    // ---------------------------------------

    if (score > lowerEnd) {
      newLevel = currentLevel + 1;
      advancedToNextLevel = true;

      // ---------------------------------------
      // Get next level template email
      // ---------------------------------------

      const { data: nextLevelData, error: nextLevelError } =
        await supabase
          .from("default")
          .select("*")
          .eq("level", newLevel)
          .single();

      if (nextLevelError) {
        console.error(nextLevelError);
      }

      if (nextLevelData) {
        nextLevelEmail = nextLevelData;

        // ---------------------------------------
        // Insert unlocked email into inbox
        // ---------------------------------------

        const { error: insertError } = await supabase
          .from("emails")
          .insert({
            profile_id: userId,
            subject: nextLevelData.subject,
            body: nextLevelData.body,
            sent_by: nextLevelData.name,
            persona_id: nextLevelData.personaId,
            thread_id: crypto.randomUUID(),
          });

        if (insertError) {
          console.error(
            "Failed to insert next level email:",
            insertError
          );
        }
      }
    }

    // ---------------------------------------
    // Update player level
    // ---------------------------------------

    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        level: newLevel,
      })
      .eq("id", userId);

    if (updateError) {
      return NextResponse.json(
        {
          error: "Failed to update level",
          details: updateError.message,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      advancedToNextLevel,
      newLevel,
      nextLevelEmail,
    });
  } catch (error) {
    console.error("Advance level error:", error);

    return NextResponse.json(
      {
        error: "Internal server error",
        details:
          error instanceof Error
            ? error.message
            : String(error),
      },
      { status: 500 }
    );
  }
}