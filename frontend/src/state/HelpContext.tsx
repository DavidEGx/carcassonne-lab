import { createContext, useEffect, useState } from "react";
import { isMobileViewport } from "../responsive";

export type HelpContextArgs = {
  ai_assistant: boolean;
  drawing_tools: boolean;
  last_played_borders: boolean;
  tile_count: boolean;
  placeholder_count: boolean;
  highlight_dead_placeholders: boolean;
  placeholder_names: boolean;
  placeholder_hover: boolean;
  show_unrealized_score: boolean;
};

type HelpContextType = {
  reviewHelp: HelpContextArgs;
  setReviewHelp: (
    setFunc: (prevState: HelpContextArgs) => HelpContextArgs,
  ) => void;
  //(prevState: HelpContextArgs) => void
};

const defaultReviewHelp: HelpContextArgs = {
  ai_assistant: true,
  drawing_tools: false,
  last_played_borders: true,
  tile_count: true,
  placeholder_count: true,
  highlight_dead_placeholders: false,
  placeholder_names: false,
  placeholder_hover: true,
  show_unrealized_score: true,
};

const REVIEW_HELP_STORAGE_KEY = "reviewHelp";

const getDefaultReviewHelp = (): HelpContextArgs => ({
  ...defaultReviewHelp,
  drawing_tools: !isMobileViewport(),
});

const getReviewHelp = (): HelpContextArgs => {
  const reviewHelpStr = localStorage.getItem(REVIEW_HELP_STORAGE_KEY) ?? "";
  const responsiveDefaults = getDefaultReviewHelp();

  if (!reviewHelpStr) {
    return responsiveDefaults;
  }

  try {
    const storedReviewHelp = JSON.parse(reviewHelpStr) as Record<
      string,
      unknown
    >;
    const showUnrealizedScore =
      typeof storedReviewHelp.show_unrealized_score === "boolean"
        ? storedReviewHelp.show_unrealized_score
        : typeof storedReviewHelp.total_score_bar === "boolean"
          ? storedReviewHelp.total_score_bar
          : typeof storedReviewHelp.unrealized_score === "boolean"
            ? storedReviewHelp.unrealized_score
            : responsiveDefaults.show_unrealized_score;
    const migratedReviewHelp = { ...storedReviewHelp };
    delete migratedReviewHelp.total_score_bar;
    delete migratedReviewHelp.unrealized_score;

    return {
      ...responsiveDefaults,
      ...migratedReviewHelp,
      drawing_tools:
        typeof storedReviewHelp.drawing_tools === "boolean"
          ? storedReviewHelp.drawing_tools
          : responsiveDefaults.drawing_tools,
      show_unrealized_score: showUnrealizedScore,
    };
  } catch {
    return responsiveDefaults;
  }
};

export const HelpContext = createContext<HelpContextType>({
  reviewHelp: defaultReviewHelp,
  setReviewHelp: () => {},
});

export default function HelpProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [reviewHelp, setReviewHelp] = useState(getReviewHelp);

  useEffect(() => {
    localStorage.setItem(REVIEW_HELP_STORAGE_KEY, JSON.stringify(reviewHelp));
  }, [reviewHelp]);

  return (
    <HelpContext.Provider value={{ reviewHelp, setReviewHelp }}>
      {children}
    </HelpContext.Provider>
  );
}
