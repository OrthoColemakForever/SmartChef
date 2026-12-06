import { useEffect, useRef, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { RecipeForm, RecipeFormHandle } from "@/components/recipe-form";
import { deleteRecipe, getRecipeById, updateRecipe } from "@/lib/database";
import { Recipe } from "@/lib/recipe-graph";
import { Colors, Spacing } from "@/constants/theme";
import { IconPencil } from "@/components/icons/icon-pencil";
import { IconTrash } from "@/components/icons/icon-trash";
import { useCookingSessionStore } from "@/lib/cooking-session-store";

export default function RecipeDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const [recipe, setRecipe] = useState<Recipe | null | undefined>(undefined);
  const [isEditing, setIsEditing] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [scaleMultiplier, setScaleMultiplier] = useState(1);
  const formRef = useRef<RecipeFormHandle>(null);

  useEffect(() => {
    async function loadRecipe() {
      const loaded = await getRecipeById(db, id);
      setRecipe(loaded);
    }
    loadRecipe();
  }, [db, id]);

  async function handleSubmit(updated: Recipe) {
    await updateRecipe(db, updated);
    setRecipe(updated);
    setIsEditing(false);
  }

  function handlePencilPress() {
    if (!isEditing) {
      setScaleMultiplier(1);
      setIsEditing(true);
      return;
    }

    if (!formRef.current?.hasChanges()) {
      setIsEditing(false);
      return;
    }

    Alert.alert(
      "Unsaved Changes",
      "You have unsaved changes. Use the Save Changes button if you want to keep them, or discard them now.",
      [
        { text: "Keep Editing", style: "cancel" },
        {
          text: "Discard",
          style: "destructive",
          onPress: () => {
            setFormKey((key) => key + 1);
            setIsEditing(false);
          },
        },
      ],
    );
  }

  function handleDelete() {
    Alert.alert(
      "Delete Recipe",
      "Are you sure you want to delete this recipe? This can't be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteRecipe(db, id);
            router.back();
          },
        },
      ],
    );
  }

  function handleStartCooking() {
    if (!recipe) return;
    useCookingSessionStore.getState().startSession(recipe, scaleMultiplier);
    router.push("/cook");
  }

  if (recipe === undefined) {
    return <View style={styles.container} />;
  }

  if (recipe === null) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.notFoundText}>Recipe not found.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        {isEditing && <Text style={styles.editingLabel}>Editing</Text>}
        <View style={styles.toolbarIcons}>
          <Pressable
            onPress={handlePencilPress}
            style={[
              styles.toolbarButton,
              isEditing && styles.toolbarButtonActive,
            ]}
          >
            <IconPencil size={56} />
          </Pressable>
          <Pressable onPress={handleDelete} style={styles.toolbarButton}>
            <IconTrash size={56} />
          </Pressable>
        </View>
      </View>

      {!isEditing && recipe.steps.length > 0 && (
        <Pressable
          onPress={handleStartCooking}
          style={styles.startCookingButton}
        >
          <Text style={styles.startCookingText}>Start Cooking</Text>
        </Pressable>
      )}

      <RecipeForm
        key={formKey}
        ref={formRef}
        initialRecipe={recipe}
        editable={isEditing}
        scaleMultiplier={isEditing ? 1 : scaleMultiplier}
        onScaleChange={setScaleMultiplier}
        submitLabel="Save Changes"
        onSubmit={handleSubmit}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  centered: {
    alignItems: "center",
    justifyContent: "center",
  },
  notFoundText: {
    fontSize: 24,
    color: Colors.textSecondary,
  },
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.four,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  editingLabel: {
    fontSize: 22,
    fontWeight: "700",
    color: Colors.accent,
  },
  toolbarIcons: {
    flexDirection: "row",
    gap: Spacing.four,
    marginLeft: "auto",
  },
  toolbarButton: {
    width: 76,
    height: 76,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Spacing.two,
  },
  toolbarButtonActive: {
    backgroundColor: Colors.backgroundSelected,
  },
  startCookingButton: {
    backgroundColor: Colors.accent,
    marginHorizontal: Spacing.three,
    marginTop: Spacing.two,
    paddingVertical: Spacing.three,
    borderRadius: Spacing.three,
    alignItems: "center",
  },
  startCookingText: {
    color: "#ffffff",
    fontSize: 24,
    fontWeight: "700",
  },
});
