import * as React from 'react';
// BaseText, not the themed Text: the crab uses raw per-pixel hex colors.
import { Box, BaseText as Text } from '../../ink.js';
import { CRAB_COLS, CRAB_ROWS, crabCell, rgbToHex } from './crabArt.js';

/** One terminal line of the crab: quadrant blocks composited 2x2 per cell. */
function CrabRow({ row }: { row: number }): React.ReactElement {
  const spans: React.ReactElement[] = [];
  for (let col = 0; col < CRAB_COLS; col++) {
    const { char, fg, bg } = crabCell(row, col);
    if (char === ' ') {
      spans.push(<Text key={col}>{' '}</Text>);
    } else {
      spans.push(
        <Text
          key={col}
          color={rgbToHex(fg!)}
          backgroundColor={bg ? rgbToHex(bg) : undefined}
        >
          {char}
        </Text>,
      );
    }
  }
  return <Text>{spans}</Text>;
}

/** Small purple cat-eared crab shown at startup. */
export function StartupCrab(): React.ReactElement {
  const rows: React.ReactElement[] = [];
  for (let row = 0; row < CRAB_ROWS; row++) {
    rows.push(<CrabRow key={row} row={row} />);
  }
  return (
    <Box flexDirection="column" flexShrink={0}>
      {rows}
    </Box>
  );
}
