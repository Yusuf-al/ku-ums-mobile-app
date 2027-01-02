import { OfflineNotice } from "@/components/OfflineNotice";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Card, EmptyState, ErrorState, Screen, ScreenHeader, SectionHeader, Skeleton, SkeletonList, Text } from "@/components/ui";
import { CourseResultCard } from "@/components/results/CourseResultCard";
import { useCumulativeResult, useTermResult } from "@/hooks/queries";
import { useRefresh } from "@/hooks/useRefresh";
import { useTheme } from "@/theme/ThemeProvider";
import { formatGpa, standingLabel, sumCredits } from "@/lib/results";
import { formatIsoDate } from "@/lib/datetime";
import { formatNumber } from "@/lib/format";
import type { TermHistoryItem } from "@/types/result";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text variant="subheading" color="#ffffff" numberOfLines={1}>
        {value}
      </Text>
      <Text variant="caption" color="rgba(255,255,255,0.85)">
        {label}
      </Text>
    </View>
  );
}

function TermRow({ term, selected, onPress }: { term: TermHistoryItem; selected: boolean; onPress: () => void }) {
  const { colors, radius } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${term.termName}, term GPA ${formatGpa(term.termGpa)}, CGPA ${formatGpa(term.cumulativeGpa)}`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 14,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? colors.muted : colors.card,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {term.termName}
        </Text>
        <Text variant="caption" muted>
          {term.creditsEarned === null ? "-" : formatNumber(term.creditsEarned)} credits earned
        </Text>
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <Text variant="caption" muted>
          GPA {formatGpa(term.termGpa)}
        </Text>
        <Text variant="bodyStrong" color={colors.primary}>
          CGPA {formatGpa(term.cumulativeGpa)}
        </Text>
      </View>
    </Pressable>
  );
}

export default function ResultsScreen() {
  const { colors, radius } = useTheme();
  const cumulative = useCumulativeResult();

  const terms = cumulative.data?.terms ?? [];
  const [pickedTermId, setPickedTermId] = useState<string | null>(null);
  // History is oldest to newest; default to the latest published term.
  const selectedTermId = pickedTermId ?? terms[terms.length - 1]?.termId ?? null;
  const termResult = useTermResult(selectedTermId);

  const { refreshing, onRefresh } = useRefresh(cumulative, termResult);

  const overview = cumulative.data;
  const term = termResult.data;

  return (
    <Screen
      header={<ScreenHeader title="Results" subtitle="Only published results are shown here" />}
      onRefresh={onRefresh}
      refreshing={refreshing}
    >
      <OfflineNotice query={cumulative} />
      {cumulative.isPending ? (
        <>
          <Skeleton height={140} radius={26} />
          <SkeletonList count={2} lines={4} />
        </>
      ) : cumulative.isLoadingError ? (
        <ErrorState title="Couldn't load results" onRetry={() => void cumulative.refetch()} />
      ) : !overview ? (
        <EmptyState
          icon="ribbon-outline"
          title="No results published yet"
          description="Your results will appear here once the university publishes them for a completed term."
        />
      ) : (
        <>
          <LinearGradient
            colors={[colors.heroFrom, colors.heroTo]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: radius["3xl"], padding: 18, gap: 14 }}
          >
            <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
              <Text variant="display" color="#ffffff" style={{ fontSize: 44, lineHeight: 50 }}>
                {formatGpa(overview.cgpa)}
              </Text>
              <Text variant="subheading" color="rgba(255,255,255,0.85)" style={{ paddingBottom: 6 }}>
                Cumulative GPA
              </Text>
            </View>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <Stat label="Credits attempted" value={formatNumber(overview.creditsAttempted)} />
              <Stat label="Credits earned" value={formatNumber(overview.creditsEarned)} />
              <Stat label="Standing" value={standingLabel(overview.standing)} />
            </View>
          </LinearGradient>

          {terms.length > 0 && (
            <View style={{ gap: 10 }}>
              <SectionHeader title="Term history" />
              {[...terms].reverse().map((item) => (
                <TermRow
                  key={item.termId}
                  term={item}
                  selected={item.termId === selectedTermId}
                  onPress={() => setPickedTermId(item.termId)}
                />
              ))}
            </View>
          )}

          {selectedTermId !== null && (
            <View style={{ gap: 12 }}>
              <SectionHeader title={term?.termName ?? terms.find((t) => t.termId === selectedTermId)?.termName ?? "Term result"} />
              {termResult.isPending ? (
                <SkeletonList count={2} lines={3} />
              ) : termResult.isLoadingError ? (
                <ErrorState title="Couldn't load this term" onRetry={() => void termResult.refetch()} />
              ) : !term ? (
                <EmptyState icon="ribbon-outline" title="Result not published yet" description="This term's result isn't available yet." />
              ) : (
                <>
                  <Card style={{ gap: 12 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
                      <View>
                        <Text variant="caption" muted>
                          Term GPA
                        </Text>
                        <Text variant="title">{formatGpa(term.termGpa)}</Text>
                      </View>
                      <View style={{ alignItems: "flex-end" }}>
                        <Text variant="caption" muted>
                          CGPA (as of this term)
                        </Text>
                        <Text variant="title" color={colors.primary}>
                          {formatGpa(term.cumulativeGpa)}
                        </Text>
                      </View>
                    </View>
                    <Text variant="caption" muted>
                      Credits attempted {formatNumber(term.creditsAttempted ?? sumCredits(term.courses))}
                      {term.creditsEarned !== null ? ` · earned ${formatNumber(term.creditsEarned)}` : ""}
                      {term.publishedAt ? ` · Published ${formatIsoDate(term.publishedAt)}` : ""}
                    </Text>
                  </Card>
                  {term.courses.length === 0 ? (
                    <EmptyState icon="book-outline" title="No courses" description="No course results were found for this term." />
                  ) : (
                    term.courses.map((course) => <CourseResultCard key={course.id} course={course} />)
                  )}
                </>
              )}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}
