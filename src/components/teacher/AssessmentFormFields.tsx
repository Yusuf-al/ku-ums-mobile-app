import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text, TextField } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import {
  ASSESSMENT_SECTIONS,
  ASSESSMENT_STATUSES,
  ASSESSMENT_TYPES,
  isSectionExempt,
  type AssessmentSection,
  type AssessmentType,
} from "@/lib/assessmentRules";
import type { AssessmentFormErrors, AssessmentFormValues } from "@/lib/teacher/assessmentForm";

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors, radius } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: radius.full,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? colors.primary : colors.card,
      }}
    >
      <Text variant="label" color={selected ? colors.primaryForeground : colors.mutedForeground}>
        {label}
      </Text>
    </Pressable>
  );
}

export function FieldError({ message }: { message?: string }) {
  const { colors } = useTheme();
  if (!message) return null;
  return (
    <Text variant="caption" color={colors.destructive} accessibilityRole="alert">
      {message}
    </Text>
  );
}

function CheckRow({
  label,
  checked,
  onPress,
  disabled,
}: {
  label: string;
  checked: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors, radius } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: checked ? colors.primary : colors.border,
        backgroundColor: colors.card,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Ionicons name={checked ? "checkbox" : "square-outline"} size={20} color={checked ? colors.primary : colors.mutedForeground} />
      <Text variant="label">{label}</Text>
    </Pressable>
  );
}

interface FieldsProps {
  values: AssessmentFormValues;
  errors: AssessmentFormErrors;
  /** Types offered in the dropdown. */
  types: AssessmentType[];
  onChange: <K extends keyof AssessmentFormValues>(key: K, value: AssessmentFormValues[K]) => void;
}

/** The fields of the web "New Assessment" dialog, in the same order. */
export function AssessmentFormFields({ values, errors, types, onChange }: FieldsProps) {
  const { colors, radius } = useTheme();
  const exempt = isSectionExempt(values.type);
  const options = ASSESSMENT_TYPES.filter((type) => types.includes(type.value));

  const pickType = (type: AssessmentType) => {
    onChange("type", type);
    // Midterm never belongs to a section.
    if (isSectionExempt(type)) onChange("section", null);
  };

  const pickSection = (section: AssessmentSection) => onChange("section", values.section === section ? null : section);

  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 6 }}>
        <TextField
          label="Assessment name *"
          icon="create-outline"
          value={values.name}
          onChangeText={(v) => onChange("name", v)}
          placeholder="e.g. Class Test 1"
          maxLength={100}
          returnKeyType="next"
        />
        <FieldError message={errors.name} />
      </View>

      <View style={{ gap: 8 }}>
        <Text variant="label" color={colors.secondaryForeground}>
          Type *
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {options.map((option) => (
            <Chip key={option.value} label={option.label} selected={values.type === option.value} onPress={() => pickType(option.value)} />
          ))}
        </View>
        <FieldError message={errors.type} />
      </View>

      <View style={{ gap: 8 }}>
        <Text variant="label" color={colors.secondaryForeground}>
          Status *
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {ASSESSMENT_STATUSES.map((option) => (
            <Chip key={option.value} label={option.label} selected={values.status === option.value} onPress={() => onChange("status", option.value)} />
          ))}
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <TextField
          label="Max marks *"
          icon="ribbon-outline"
          value={values.maxMarks}
          onChangeText={(v) => onChange("maxMarks", v)}
          placeholder="e.g. 20"
          keyboardType="decimal-pad"
        />
        <FieldError message={errors.maxMarks} />
      </View>

      <View style={{ gap: 8 }}>
        <Text variant="label" color={colors.secondaryForeground}>
          Section {exempt ? "" : "*"}
        </Text>
        {exempt ? (
          <Text variant="caption" muted>
            This type does not belong to a section.
          </Text>
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {ASSESSMENT_SECTIONS.map((section) => (
              <CheckRow key={section.value} label={section.label} checked={values.section === section.value} onPress={() => pickSection(section.value)} />
            ))}
          </View>
        )}
        <FieldError message={errors.section} />
      </View>

      <Pressable
        onPress={() => onChange("isRequired", !values.isRequired)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: values.isRequired }}
        style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: radius.xl, backgroundColor: colors.muted }}
      >
        <Ionicons name={values.isRequired ? "checkbox" : "square-outline"} size={22} color={values.isRequired ? colors.primary : colors.mutedForeground} />
        <Text style={{ flex: 1 }}>Students must attempt this assessment</Text>
      </Pressable>
    </View>
  );
}
