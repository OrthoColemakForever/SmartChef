import { create } from "zustand";
import { Recipe } from "@/lib/recipe-graph";

export type ActiveTimer = {
  id: string;
  label: string;
  durationSeconds: number;
  /** epoch ms when the timer was started */
  startedAt: number;
  /** expo-notifications id, so a manually-cancelled timer also cancels the alert */
  notificationId: string;
};

type CookingSessionState = {
  recipe: Recipe | null;
  scaleMultiplier: number;
  currentStepIndex: number;
  timers: ActiveTimer[];

  startSession: (recipe: Recipe, scaleMultiplier: number) => void;
  endSession: () => void;
  /**
   * Swaps in an edited version of the recipe being cooked (e.g. after a
   * voice-triggered editRecipe()) — unlike startSession, this deliberately
   * keeps the current step and running timers intact, just re-clamping the
   * step index in case the edit changed how many steps there are.
   */
  updateRecipeInSession: (recipe: Recipe) => void;
  goToStep: (index: number) => void;
  nextStep: () => void;
  previousStep: () => void;
  addTimer: (timer: ActiveTimer) => void;
  removeTimer: (id: string) => void;
};

// A module-level store, not component state — deliberately so an active
// cooking session (current step, running timers) survives navigating away
// from /cook and back, for as long as the app process stays alive. Timer
// *state* here is in-memory only; the underlying OS notification (which is
// what actually has to survive an app kill/relaunch) is scheduled
// separately via src/lib/timers.ts and doesn't depend on this store.
export const useCookingSessionStore = create<CookingSessionState>(
  (set, get) => ({
    recipe: null,
    scaleMultiplier: 1,
    currentStepIndex: 0,
    timers: [],

    startSession: (recipe, scaleMultiplier) =>
      set({ recipe, scaleMultiplier, currentStepIndex: 0, timers: [] }),

    endSession: () =>
      set({ recipe: null, scaleMultiplier: 1, currentStepIndex: 0, timers: [] }),

    updateRecipeInSession: (recipe) => {
      const currentStepIndex = Math.max(
        0,
        Math.min(get().currentStepIndex, recipe.steps.length - 1),
      );
      set({ recipe, currentStepIndex });
    },

    goToStep: (index) => {
      const { recipe } = get();
      if (!recipe || recipe.steps.length === 0) return;
      const clamped = Math.max(0, Math.min(index, recipe.steps.length - 1));
      set({ currentStepIndex: clamped });
    },

    nextStep: () => get().goToStep(get().currentStepIndex + 1),
    previousStep: () => get().goToStep(get().currentStepIndex - 1),

    addTimer: (timer) =>
      set((state) => ({ timers: [...state.timers, timer] })),

    removeTimer: (id) =>
      set((state) => ({
        timers: state.timers.filter((timer) => timer.id !== id),
      })),
  }),
);
