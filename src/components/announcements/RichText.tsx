import { Image, Linking, View } from "react-native";
import { Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import { htmlToBlocks, type Block, type Run } from "@/lib/announcements";
import { useMemo, useState } from "react";

function RunText({ run, linkColor }: { run: Run; linkColor: string }) {
  return (
    <Text
      onPress={run.href ? () => void Linking.openURL(run.href as string).catch(() => undefined) : undefined}
      style={{
        fontStyle: run.italic ? "italic" : undefined,
        textDecorationLine: run.underline && run.strike ? "underline line-through" : run.underline ? "underline" : run.strike ? "line-through" : undefined,
        color: run.href ? linkColor : run.color,
        fontFamily: run.code ? "monospace" : run.bold ? fonts.bodyBold : undefined,
      }}
    >
      {run.text}
    </Text>
  );
}

function BlockImage({ src, alt }: { src: string; alt: string }) {
  const { colors, radius } = useTheme();
  const [ratio, setRatio] = useState(16 / 9);
  const [broken, setBroken] = useState(false);
  if (broken) return <Text muted variant="caption">{alt || "Image unavailable"}</Text>;
  return (
    <Image
      source={{ uri: src }}
      accessibilityLabel={alt || "Announcement image"}
      resizeMode="contain"
      onLoad={(e) => {
        const { width, height } = e.nativeEvent.source;
        if (width > 0 && height > 0) setRatio(width / height);
      }}
      onError={() => setBroken(true)}
      style={{ width: "100%", aspectRatio: ratio, borderRadius: radius.lg, backgroundColor: colors.muted }}
    />
  );
}

/** The announcement body: the backend-cleaned HTML drawn as native text, no web view. */
export function RichText({ html }: { html: string }) {
  const { colors } = useTheme();
  const blocks = useMemo(() => htmlToBlocks(html), [html]);

  return (
    <View style={{ gap: 12 }}>
      {blocks.map((block: Block, index) => {
        if (block.type === "rule") return <View key={index} style={{ height: 1, backgroundColor: colors.border }} />;
        if (block.type === "image") return <BlockImage key={index} src={block.src} alt={block.alt} />;
        return (
          <View
            key={index}
            style={{
              flexDirection: "row",
              gap: 8,
              marginLeft: block.indent * 16,
              paddingLeft: block.quote ? 12 : 0,
              borderLeftWidth: block.quote ? 3 : 0,
              borderLeftColor: colors.border,
              backgroundColor: block.pre ? colors.muted : undefined,
              padding: block.pre ? 10 : undefined,
              borderRadius: block.pre ? 10 : undefined,
            }}
          >
            {block.bullet && <Text style={{ minWidth: 18 }}>{block.bullet}</Text>}
            <Text
              variant={block.heading ? "heading" : "body"}
              style={{
                flex: 1,
                textAlign: block.align,
                lineHeight: block.heading ? undefined : 23,
                fontFamily: block.heading ? fonts.heading : undefined,
                color: block.quote ? colors.mutedForeground : undefined,
              }}
            >
              {block.runs.map((run, i) => (
                <RunText key={i} run={run} linkColor={colors.primary} />
              ))}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
