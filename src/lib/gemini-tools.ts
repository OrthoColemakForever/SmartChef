import {
  FunctionCall,
  FunctionCallResponse,
} from "@/lib/gemini-live-protocol";
import { useCookingSessionStore } from "@/lib/cooking-session-store";
import { stepCommandToPlainText } from "@/lib/ing-syntax";
import { startTimer, cancelTimer } from "@/lib/timers";

// Dispatches a Gemini Live function call to the actual app action and
// returns the response to send back. Deliberately only reads/simple
// navigation + timers — see the comment on COOKING_TOOLS in
// gemini-live-protocol.ts for why structural recipe edits aren't here.

function currentStepInfo(): Record<string, unknown> {
  const { recipe, scaleMultiplier, currentStepIndex } =
    useCookingSessionStore.getState();

  if (!recipe) {
    return { error: "No recipe is currently being cooked." };
  }

  const step = recipe.steps[currentStepIndex];
  if (!step) {
    return { error: "This recipe has no steps." };
  }

  return {
    step_number: currentStepIndex + 1,
    total_steps: recipe.steps.length,
    instruction: stepCommandToPlainText(step.command, scaleMultiplier),
    is_last_step: currentStepIndex === recipe.steps.length - 1,
  };
}

export async function executeToolCall(
  call: FunctionCall,
): Promise<FunctionCallResponse> {
  const store = useCookingSessionStore.getState();

  switch (call.name) {
    case "get_current_step":
      return { id: call.id, name: call.name, response: currentStepInfo() };

    case "go_to_next_step": {
      if (!store.recipe) {
        return {
          id: call.id,
          name: call.name,
          response: { error: "No recipe is currently being cooked." },
        };
      }
      store.nextStep();
      return { id: call.id, name: call.name, response: currentStepInfo() };
    }

    case "go_to_previous_step": {
      if (!store.recipe) {
        return {
          id: call.id,
          name: call.name,
          response: { error: "No recipe is currently being cooked." },
        };
      }
      store.previousStep();
      return { id: call.id, name: call.name, response: currentStepInfo() };
    }

    case "set_timer": {
      const label = String(call.args.label ?? "Timer");
      const durationSeconds = Number(call.args.duration_seconds);

      if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
        return {
          id: call.id,
          name: call.name,
          response: { error: "duration_seconds must be a positive number." },
        };
      }

      try {
        const timer = await startTimer(label, durationSeconds);
        useCookingSessionStore.getState().addTimer(timer);
        return {
          id: call.id,
          name: call.name,
          response: { success: true, label, duration_seconds: durationSeconds },
        };
      } catch (error) {
        return {
          id: call.id,
          name: call.name,
          response: {
            error: error instanceof Error ? error.message : String(error),
          },
        };
      }
    }

    case "cancel_timer": {
      const label = String(call.args.label ?? "");
      const timer = store.timers.find(
        (t) => t.label.toLowerCase() === label.toLowerCase(),
      );

      if (!timer) {
        return {
          id: call.id,
          name: call.name,
          response: { error: `No active timer named "${label}".` },
        };
      }

      await cancelTimer(timer);
      useCookingSessionStore.getState().removeTimer(timer.id);
      return { id: call.id, name: call.name, response: { success: true } };
    }

    default:
      return {
        id: call.id,
        name: call.name,
        response: { error: `Unknown tool: ${call.name}` },
      };
  }
}
